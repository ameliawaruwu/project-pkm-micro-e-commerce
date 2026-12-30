/**
 * Modul Pengelola (/api/governance) — tata kelola, analitik, dan agen AI.
 * Rencana: docs/RENCANA-FITUR-MODUL-PENGELOLA.md. Migrasi: supabase/migrations/20261213_governance_module.sql.
 *
 * Peran:
 *   super admin (role 'admin')            seluruh platform
 *   staf komunitas (sub_admin, sub_admin_umum, community_admin, sub_admin_produk) + community_id
 *                                          hanya komunitasnya; cakupan SELALU dari sesi, bukan dari body.
 *
 *   GET  /audit            log audit (filter: action, entity, actorRole, source, storeId, from, to, page)
 *   GET  /approvals        antrean persetujuan terpadu (umur & SLA)
 *   POST /approvals/decide { type, id, decision, reason }  — alasan wajib, tercatat di log audit
 *   GET  /analytics        ringkasan, tren, perbandingan komunitas, teratas, tiket, rekonsiliasi pembayaran
 *   GET  /anomalies        deteksi anomali berbasis aturan
 *   POST /agent/chat       asisten agen AI (lihat governanceAgent.ts)
 *
 * Semua angka dihitung fungsi SQL app_private.gov_* (koneksi server). Keputusan dijalankan di sini
 * dalam satu transaksi dengan GUC lapakq.actor_id/audit_reason/audit_source, sehingga trigger audit
 * mencatat pelaku, alasan, dan sumbernya.
 */
import { Router, Request, Response } from 'express';
import { pool, safeIdentifier } from './publicApiController';
import { requireSession, SessionUser } from './sessionAuth';

export const COMMUNITY_STAFF_ROLES = new Set(['sub_admin', 'sub_admin_umum', 'community_admin', 'sub_admin_produk']);
/** Sub-Admin Utama: boleh suspend/aktifkan toko binaan & memutuskan permintaan gabung. */
export const COMMUNITY_LEAD_ROLES = new Set(['sub_admin', 'sub_admin_umum']);

export type GovScope = {
  user: SessionUser;
  isAdmin: boolean;
  isLead: boolean;
  /** null = seluruh platform (super admin). */
  communityId: string | null;
};

export const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ success: false, code, error: message, message });

/** Sesi + peran pengelola. Mengirim 401/403 bila gagal. */
export async function requireGovernance(req: Request, res: Response): Promise<GovScope | null> {
  const user = await requireSession(req, res);
  if (!user) return null;
  if (user.role === 'admin') return { user, isAdmin: true, isLead: true, communityId: null };
  if (COMMUNITY_STAFF_ROLES.has(user.role) && user.communityId) {
    return { user, isAdmin: false, isLead: COMMUNITY_LEAD_ROLES.has(user.role), communityId: user.communityId };
  }
  fail(res, 403, 'forbidden', 'Hanya pengelola platform atau komunitas.');
  return null;
}

const rateWindows = new Map<string, number[]>();
/** true bila batas terlampaui (jendela geser per kunci). */
export function hitLimit(key: string, limit: number, windowMs = 60_000): boolean {
  const now = Date.now();
  const hits = (rateWindows.get(key) || []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    rateWindows.set(key, hits);
    return true;
  }
  hits.push(now);
  rateWindows.set(key, hits);
  if (rateWindows.size > 5000) {
    for (const [k, v] of rateWindows) if (!v.some((t) => now - t < windowMs)) rateWindows.delete(k);
  }
  return false;
}

const clampInt = (v: unknown, def: number, min: number, max: number) => {
  const n = Number.parseInt(String(v ?? ''), 10);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
};

/** Komunitas yang boleh dilihat: staf = komunitasnya; super admin boleh memfilter satu komunitas. */
function effectiveCommunity(scope: GovScope, requested: unknown): string | null {
  if (!scope.isAdmin) return scope.communityId;
  const id = typeof requested === 'string' ? requested.trim() : '';
  return id && safeIdentifier(id) ? id : null;
}

/** Toko termasuk cakupan pengelola (super admin: semua toko yang ada). */
export async function storeInScope(scope: GovScope, storeId: string, db: { query: Function } = pool): Promise<boolean> {
  if (!safeIdentifier(storeId)) return false;
  if (scope.isAdmin) {
    const r = await db.query('SELECT 1 FROM stores WHERE id = $1', [storeId]);
    return r.rows.length > 0;
  }
  const r = await db.query(
    `SELECT 1 FROM stores s
      WHERE s.id = $1
        AND (s.community_id = $2 OR EXISTS (SELECT 1 FROM store_communities sc WHERE sc.store_id = s.id AND sc.community_id = $2))`,
    [storeId, scope.communityId]
  );
  return r.rows.length > 0;
}

/** Komunitas yang dicatat untuk toko di cakupan staf (komunitas staf); super admin: komunitas utama toko. */
async function communityForStore(scope: GovScope, storeId: string | null, db: { query: Function } = pool): Promise<string | null> {
  if (!scope.isAdmin) return scope.communityId;
  if (!storeId) return null;
  const r = await db.query('SELECT community_id FROM stores WHERE id = $1', [storeId]);
  return r.rows[0]?.community_id || null;
}

/** Jalankan fn di transaksi dengan konteks audit (pelaku, alasan, sumber). */
export async function withAuditTx<T>(
  actorId: string,
  reason: string,
  source: 'queue' | 'agent' | 'panel',
  fn: (client: any) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `SELECT set_config('lapakq.actor_id', $1, true), set_config('lapakq.audit_reason', $2, true), set_config('lapakq.audit_source', $3, true)`,
      [actorId, reason, source]
    );
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {}
    throw err;
  } finally {
    client.release();
  }
}

/** Tulis satu baris audit eksplisit (untuk keputusan yang efeknya dijalankan modul lain). */
async function writeAudit(scope: GovScope, action: string, entityType: string, entityId: string, storeId: string | null, reason: string, after: Record<string, unknown>) {
  await withAuditTx(scope.user.id, reason, 'queue', async (client) => {
    const community = await communityForStore(scope, storeId, client);
    await client.query('SELECT app_private.audit_write($1, $2, $3, $4, $5, NULL, $6::jsonb, NULL)', [
      action, entityType, entityId, storeId, community, JSON.stringify(after),
    ]);
  });
}

class DecisionError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

// ---------------------------------------------------------------------------
// Antrean persetujuan
// ---------------------------------------------------------------------------
export type QueueType = 'domain_request' | 'domain_payment' | 'ticket' | 'withdrawal' | 'join_request' | 'agent_proposal';
export type QueueAction = 'approve' | 'reject' | 'progress';

const SLA_HOURS: Record<QueueType, number> = {
  domain_request: 48,
  domain_payment: 24,
  ticket: 72,
  withdrawal: 72,
  join_request: 72,
  agent_proposal: 24,
};

export type QueueItem = {
  type: QueueType;
  id: string;
  storeId: string | null;
  storeName: string | null;
  communityId: string | null;
  createdAt: string;
  ageHours: number;
  slaHours: number;
  overdue: boolean;
  actions: QueueAction[];
  /** Tab panel lama untuk aksi yang butuh langkah tambahan (mis. unggah bukti transfer). */
  link?: string;
  data: Record<string, unknown>;
};

const ageHours = (iso: string | Date | null) => {
  const t = iso ? new Date(iso).getTime() : Date.now();
  return Math.max(0, Math.round(((Date.now() - t) / 3_600_000) * 10) / 10);
};

function item(type: QueueType, row: any, actions: QueueAction[], data: Record<string, unknown>, extra: Partial<QueueItem> = {}): QueueItem {
  const created = row.created_at ? new Date(row.created_at).toISOString() : new Date().toISOString();
  const age = ageHours(created);
  const sla = extra.slaHours ?? SLA_HOURS[type];
  return {
    type,
    id: String(row.id),
    storeId: row.store_id || null,
    storeName: row.store_name || null,
    communityId: row.community_id || null,
    createdAt: created,
    ageHours: age,
    slaHours: sla,
    overdue: age > sla,
    actions,
    data,
    ...extra,
  };
}

export async function listApprovals(scope: GovScope): Promise<QueueItem[]> {
  const items: QueueItem[] = [];
  const community = scope.communityId;

  if (scope.isAdmin) {
    const dom = await pool.query(
      `SELECT d.id, d.store_id, s.name AS store_name, s.community_id, d.requested_domain, d.tld, d.tld_price, d.status,
              d.payment_status, d.payment_proof_url IS NOT NULL AS has_proof,
              CASE WHEN d.status = 'pending' THEN d.requested_at ELSE coalesce(d.payment_proof_submitted_at, d.updated_at) END AS created_at
         FROM domain_requests d LEFT JOIN stores s ON s.id = d.store_id
        WHERE d.status = 'pending'
           OR (d.status = 'approved' AND coalesce(d.payment_status, 'unpaid') <> 'paid' AND d.payment_proof_url IS NOT NULL)
        ORDER BY created_at ASC LIMIT 100`
    );
    for (const r of dom.rows) {
      const data = { domain: `${r.requested_domain || ''}${r.tld || ''}`, price: Number(r.tld_price || 0) };
      if (r.status === 'pending') items.push(item('domain_request', r, ['approve', 'reject'], data, { link: 'domain-requests' }));
      else items.push(item('domain_payment', r, ['approve', 'reject'], data, { link: 'domain-requests' }));
    }

    const tix = await pool.query(
      `SELECT t.id, t.store_id, t.store_name, t.community_id, t.ticket_number, t.subject, t.category, t.priority, t.status, t.created_at
         FROM support_tickets t WHERE t.status <> 'resolved' ORDER BY t.created_at ASC LIMIT 100`
    );
    for (const r of tix.rows) {
      const actions: QueueAction[] = r.status === 'pending' ? ['progress', 'approve'] : ['approve'];
      items.push(
        item('ticket', r, actions, { ticketNumber: r.ticket_number, subject: r.subject, category: r.category, priority: r.priority, status: r.status }, {
          slaHours: r.priority === 'high' ? 24 : SLA_HOURS.ticket,
          link: 'tickets',
        })
      );
    }

    const wd = await pool.query(
      `SELECT w.id, w.store_id, coalesce(s.name, w.store_name) AS store_name, s.community_id, w.amount, w.net_amount, w.requested_at AS created_at
         FROM withdrawals w LEFT JOIN stores s ON s.id = w.store_id
        WHERE w.status = 'pending' ORDER BY w.requested_at ASC LIMIT 100`
    );
    for (const r of wd.rows) {
      // Setujui butuh unggah bukti transfer → di tab Pencairan; tolak bisa langsung dari antrean.
      items.push(item('withdrawal', r, ['reject'], { amount: Number(r.amount || 0), netAmount: Number(r.net_amount || 0) }, { link: 'withdrawals' }));
    }
  }

  if (scope.isAdmin || scope.isLead) {
    const jr = await pool.query(
      `SELECT j.id, j.store_id, s.name AS store_name, j.community_id, c.name AS community_name, j.created_at
         FROM community_join_requests j
         LEFT JOIN stores s ON s.id = j.store_id
         LEFT JOIN communities c ON c.id = j.community_id
        WHERE j.status = 'pending' AND ($1::text IS NULL OR j.community_id = $1)
        ORDER BY j.created_at ASC LIMIT 100`,
      [community]
    );
    for (const r of jr.rows) items.push(item('join_request', r, ['approve', 'reject'], { communityName: r.community_name }));
  }

  const ap = await pool.query(
    `SELECT p.id, p.store_id, s.name AS store_name, p.community_id, p.ticket_id, t.ticket_number, p.action_type, p.payload,
            p.rationale, p.evidence, p.created_at, u.name AS requested_by_name
       FROM admin_agent_proposals p
       LEFT JOIN stores s ON s.id = p.store_id
       LEFT JOIN support_tickets t ON t.id = p.ticket_id
       LEFT JOIN users u ON u.id = p.requested_by
      WHERE p.status = 'pending' AND ($1::text IS NULL OR p.community_id = $1)
      ORDER BY p.created_at ASC LIMIT 100`,
    [community]
  );
  for (const r of ap.rows) {
    const canAct = canExecuteProposal(scope, r.action_type);
    items.push(
      item('agent_proposal', r, canAct ? ['approve', 'reject'] : ['reject'], {
        actionType: r.action_type,
        ticketNumber: r.ticket_number,
        payload: r.payload || {},
        rationale: r.rationale,
        evidence: r.evidence || {},
        requestedBy: r.requested_by_name,
      })
    );
  }

  items.sort((a, b) => Number(b.overdue) - Number(a.overdue) || b.ageHours / b.slaHours - a.ageHours / a.slaHours);
  return items;
}

function canExecuteProposal(scope: GovScope, actionType: string): boolean {
  if (scope.isAdmin) return true;
  if (actionType === 'escalate_ticket' || actionType === 'queue_decision') return false;
  return scope.isLead;
}

export const PROPOSAL_ACTIONS = ['suspend_store', 'reactivate_store', 'escalate_ticket', 'notify_merchant', 'queue_decision'] as const;

/** Keputusan antrean yang boleh dijalankan lewat usulan agen (dicek lagi saat eksekusi). */
const AGENT_QUEUE_DECISIONS: Record<string, QueueAction[]> = {
  domain_request: ['approve', 'reject'],
  join_request: ['approve', 'reject'],
  withdrawal: ['reject'],
  ticket: ['approve'],
};
export type ProposalAction = (typeof PROPOSAL_ACTIONS)[number];

/** Patch cache permintaan domain di theme_settings.domainRequest (dipakai UI merchant lama). */
async function syncDomainCache(client: any, requestId: string, storeId: string, patch: Record<string, unknown>) {
  await client.query(
    `UPDATE stores
        SET theme_settings = jsonb_set(theme_settings, '{domainRequest}', (theme_settings->'domainRequest') || $3::jsonb),
            updated_at = now()
      WHERE id = $1 AND jsonb_typeof(theme_settings->'domainRequest') = 'object'
        AND theme_settings->'domainRequest'->>'id' = $2`,
    [storeId, requestId, JSON.stringify({ ...patch, updatedAt: new Date().toISOString() })]
  );
}

type DecideResult = { status: string; connectDomain?: { storeId: string; hostname: string } };

async function decide(scope: GovScope, type: QueueType, id: string, action: QueueAction, reason: string): Promise<DecideResult> {
  const actor = scope.user.id;
  const needAdmin = () => {
    if (!scope.isAdmin) throw new DecisionError(403, 'forbidden', 'Hanya super admin.');
  };

  switch (type) {
    case 'domain_request': {
      needAdmin();
      if (action !== 'approve' && action !== 'reject') throw new DecisionError(400, 'invalid_action', 'Aksi tidak valid.');
      return withAuditTx(actor, reason, 'queue', async (c) => {
        if (action === 'approve') {
          const invoice = `INV-DOM-${Date.now().toString().slice(-6)}`;
          const notes = 'Domain tersedia dan telah disetujui. Silakan lakukan pembayaran.';
          const r = await c.query(
            `UPDATE domain_requests SET status = 'approved', invoice_number = $2, admin_notes = $3, approved_at = now(), updated_at = now()
              WHERE id = $1 AND status = 'pending' RETURNING store_id, tld_price`,
            [id, invoice, notes]
          );
          if (!r.rows[0]) throw new DecisionError(409, 'not_pending', 'Permintaan sudah diproses.');
          await syncDomainCache(c, id, r.rows[0].store_id, { status: 'approved', invoiceNumber: invoice, adminNotes: notes, price: Number(r.rows[0].tld_price || 0) });
          return { status: 'approved' };
        }
        const r = await c.query(
          `UPDATE domain_requests SET status = 'rejected', admin_notes = $2, suggestions = '[]'::jsonb, updated_at = now()
            WHERE id = $1 AND status = 'pending' RETURNING store_id`,
          [id, reason]
        );
        if (!r.rows[0]) throw new DecisionError(409, 'not_pending', 'Permintaan sudah diproses.');
        await syncDomainCache(c, id, r.rows[0].store_id, { status: 'rejected', adminNotes: reason, adminSuggestions: [] });
        return { status: 'rejected' };
      });
    }

    case 'domain_payment': {
      needAdmin();
      if (action !== 'approve' && action !== 'reject') throw new DecisionError(400, 'invalid_action', 'Aksi tidak valid.');
      return withAuditTx(actor, reason, 'queue', async (c) => {
        if (action === 'approve') {
          // Bukti transfer QRIS manual diverifikasi super admin (alur yang sama dengan tab Domain).
          const r = await c.query(
            `UPDATE domain_requests SET status = 'active', payment_status = 'paid', activated_at = now(), updated_at = now()
              WHERE id = $1 AND status = 'approved' AND coalesce(payment_status, 'unpaid') <> 'paid' AND payment_proof_url IS NOT NULL
              RETURNING store_id, requested_domain, tld`,
            [id]
          );
          const row = r.rows[0];
          if (!row) throw new DecisionError(409, 'not_pending', 'Bukti pembayaran sudah diproses.');
          const hostname = `${row.requested_domain || ''}${row.tld || ''}`.toLowerCase();
          await c.query('UPDATE stores SET custom_domain = $2, updated_at = now() WHERE id = $1', [row.store_id, hostname]);
          await syncDomainCache(c, id, row.store_id, { status: 'active' });
          return { status: 'active', connectDomain: { storeId: row.store_id, hostname } };
        }
        const r = await c.query(
          `UPDATE domain_requests SET payment_proof_url = NULL, payment_proof_submitted_at = NULL, admin_notes = $2, updated_at = now()
            WHERE id = $1 AND status = 'approved' AND payment_proof_url IS NOT NULL RETURNING store_id`,
          [id, reason]
        );
        if (!r.rows[0]) throw new DecisionError(409, 'not_pending', 'Bukti pembayaran sudah diproses.');
        return { status: 'proof_rejected' };
      });
    }

    case 'ticket': {
      needAdmin();
      if (action !== 'approve' && action !== 'progress') throw new DecisionError(400, 'invalid_action', 'Aksi tidak valid.');
      const next = action === 'approve' ? 'resolved' : 'in_progress';
      const handler = await pool.query('SELECT coalesce(name, email) AS n FROM users WHERE id = $1', [actor]);
      return withAuditTx(actor, reason, 'queue', async (c) => {
        const r = await c.query(
          `UPDATE support_tickets SET status = $2, admin_response = $3, handled_by = $4
            WHERE id = $1 AND status <> 'resolved' AND status <> $2 RETURNING id`,
          [id, next, reason, handler.rows[0]?.n || 'Super Admin']
        );
        if (!r.rows[0]) throw new DecisionError(409, 'not_pending', 'Tiket sudah diproses.');
        return { status: next };
      });
    }

    case 'withdrawal': {
      needAdmin();
      if (action !== 'reject') throw new DecisionError(400, 'proof_required', 'Setujui pencairan dari tab Pencairan Dana (wajib unggah bukti transfer).');
      // Sama dengan admin_process_withdrawal(p_approve=false): saldo dikembalikan sekali saja.
      return withAuditTx(actor, reason, 'queue', async (c) => {
        const r = await c.query(
          `UPDATE withdrawals SET status = 'rejected', processed_at = now(), processed_by = $2, proof_url = NULL, admin_note = $3
            WHERE id = $1 AND status = 'pending' RETURNING id, store_id, amount`,
          [id, actor, reason.slice(0, 500)]
        );
        const wd = r.rows[0];
        if (!wd) throw new DecisionError(409, 'not_pending', 'Penarikan sudah diproses.');
        await c.query(`UPDATE wallet_transactions SET status = 'rejected' WHERE reference_id = $1 AND type = 'withdrawal'`, [wd.id]);
        await c.query('UPDATE stores SET balance = balance + $2, updated_at = now() WHERE id = $1', [wd.store_id, wd.amount]);
        return { status: 'rejected' };
      });
    }

    case 'join_request': {
      if (!scope.isAdmin && !scope.isLead) throw new DecisionError(403, 'forbidden', 'Hanya Sub-Admin Utama.');
      if (action !== 'approve' && action !== 'reject') throw new DecisionError(400, 'invalid_action', 'Aksi tidak valid.');
      return withAuditTx(actor, reason, 'queue', async (c) => {
        const r = await c.query(
          `SELECT id, store_id, community_id FROM community_join_requests
            WHERE id = $1 AND status = 'pending' AND ($2::text IS NULL OR community_id = $2) FOR UPDATE`,
          [id, scope.communityId]
        );
        const jr = r.rows[0];
        if (!jr) throw new DecisionError(409, 'not_pending', 'Permintaan sudah diproses.');
        if (action === 'approve') {
          const cm = await c.query(`SELECT name FROM communities WHERE id = $1 AND status = 'active'`, [jr.community_id]);
          if (!cm.rows[0]) throw new DecisionError(409, 'community_inactive', 'Komunitas tidak aktif.');
          await c.query('SELECT id FROM stores WHERE id = $1 FOR UPDATE', [jr.store_id]);
          await c.query(
            'UPDATE stores SET community_id = $1, community_name = $2, updated_at = now() WHERE id = $3 AND community_id IS NULL',
            [jr.community_id, cm.rows[0].name, jr.store_id]
          );
          await c.query(
            `INSERT INTO store_communities (store_id, community_id, source)
             SELECT $1, $2, 'staff' WHERE NOT EXISTS (SELECT 1 FROM stores WHERE id = $1 AND community_id = $2)
             ON CONFLICT (store_id, community_id) DO NOTHING`,
            [jr.store_id, jr.community_id]
          );
        }
        await c.query(
          `UPDATE community_join_requests SET status = $2, decided_by = $3, decided_at = now(), decision_note = $4, updated_at = now() WHERE id = $1`,
          [id, action === 'approve' ? 'approved' : 'rejected', actor, reason.slice(0, 500)]
        );
        return { status: action === 'approve' ? 'approved' : 'rejected' };
      });
    }

    case 'agent_proposal':
      return decideProposal(scope, id, action, reason);
  }
  throw new DecisionError(400, 'invalid_type', 'Jenis antrean tidak dikenal.');
}

/** Jalankan / tolak usulan agen. Aksi dieksekusi server hanya setelah persetujuan manusia. */
async function decideProposal(scope: GovScope, id: string, action: QueueAction, reason: string): Promise<DecideResult> {
  if (action !== 'approve' && action !== 'reject') throw new DecisionError(400, 'invalid_action', 'Aksi tidak valid.');
  const actor = scope.user.id;
  const found = await pool.query(
    `SELECT * FROM admin_agent_proposals WHERE id = $1 AND status = 'pending' AND ($2::text IS NULL OR community_id = $2)`,
    [id, scope.communityId]
  );
  const p = found.rows[0];
  if (!p) throw new DecisionError(409, 'not_pending', 'Usulan sudah diputuskan.');

  if (action === 'reject') {
    return withAuditTx(actor, reason, 'agent', async (c) => {
      await c.query(
        `UPDATE admin_agent_proposals SET status = 'rejected', decided_by = $2, decided_at = now(), decision_reason = $3 WHERE id = $1 AND status = 'pending'`,
        [id, actor, reason]
      );
      return { status: 'rejected' };
    });
  }

  if (!canExecuteProposal(scope, p.action_type)) throw new DecisionError(403, 'forbidden', 'Peran Anda tidak boleh menjalankan tindakan ini.');
  if (p.store_id && !(await storeInScope(scope, p.store_id))) throw new DecisionError(403, 'forbidden', 'Toko di luar cakupan Anda.');

  try {
    if (p.action_type === 'queue_decision') {
      // Jalankan keputusan antrean dengan logika yang sama seperti tombol manual.
      const qt = String(p.payload?.queue_type || '') as QueueType;
      const decision = String(p.payload?.decision || '') as QueueAction;
      const itemId = String(p.payload?.item_id || '');
      const note = String(p.payload?.note || '').trim().slice(0, 1000);
      if (!AGENT_QUEUE_DECISIONS[qt]?.includes(decision) || !/^[A-Za-z0-9_-]{1,80}$/.test(itemId) || note.length < 5) {
        throw new DecisionError(400, 'invalid_action', 'Isi usulan tidak valid.');
      }
      const out = await decide(scope, qt, itemId, decision, note);
      await withAuditTx(actor, reason, 'agent', async (c) => {
        await c.query(
          `UPDATE admin_agent_proposals SET status = 'executed', decided_by = $2, decided_at = now(), decision_reason = $3, result = $4::jsonb
            WHERE id = $1 AND status = 'pending'`,
          [id, actor, reason, JSON.stringify({ queue_type: qt, item_id: itemId, decision, status: out.status })]
        );
      });
      return { status: 'executed' };
    }
    return await withAuditTx(actor, reason, 'agent', async (c) => {
      let result: Record<string, unknown> = {};
      switch (p.action_type as ProposalAction) {
        case 'suspend_store':
        case 'reactivate_store': {
          const suspend = p.action_type === 'suspend_store';
          const r = await c.query('UPDATE stores SET is_suspended = $2, updated_at = now() WHERE id = $1 RETURNING id', [p.store_id, suspend]);
          if (!r.rows[0]) throw new DecisionError(404, 'store_not_found', 'Toko tidak ditemukan.');
          result = { is_suspended: suspend };
          break;
        }
        case 'escalate_ticket': {
          const r = await c.query(
            `UPDATE support_tickets SET priority = 'high', status = CASE WHEN status = 'pending' THEN 'in_progress' ELSE status END
              WHERE id = $1 AND status <> 'resolved' RETURNING status`,
            [p.ticket_id]
          );
          if (!r.rows[0]) throw new DecisionError(409, 'ticket_closed', 'Tiket sudah selesai atau tidak ditemukan.');
          result = { priority: 'high', status: r.rows[0].status };
          break;
        }
        case 'notify_merchant': {
          const message = String(p.payload?.message || '').trim().slice(0, 500);
          if (!message) throw new DecisionError(400, 'empty_message', 'Pesan kosong.');
          const owner = await c.query('SELECT user_id, name FROM stores WHERE id = $1', [p.store_id]);
          if (!owner.rows[0]?.user_id) throw new DecisionError(404, 'store_not_found', 'Toko tidak ditemukan.');
          await c.query(
            `SELECT app_private.notify_user($1, 'governance_notice', 'Pesan dari pengelola', $2, 'beranda', $3, $4::jsonb)`,
            [owner.rows[0].user_id, message, p.store_id, JSON.stringify({ message, store: owner.rows[0].name })]
          );
          result = { notified: true };
          break;
        }
        default:
          throw new DecisionError(400, 'invalid_action', 'Jenis tindakan tidak dikenal.');
      }
      await c.query(
        `UPDATE admin_agent_proposals SET status = 'executed', decided_by = $2, decided_at = now(), decision_reason = $3, result = $4::jsonb
          WHERE id = $1 AND status = 'pending'`,
        [id, actor, reason, JSON.stringify(result)]
      );
      return { status: 'executed' };
    });
  } catch (err: any) {
    // Gagal dijalankan: catat sebagai 'failed' agar jejak keputusan tetap ada.
    const code = err instanceof DecisionError ? err.code : 'execution_error';
    await withAuditTx(actor, reason, 'agent', async (c) => {
      await c.query(
        `UPDATE admin_agent_proposals SET status = 'failed', decided_by = $2, decided_at = now(), decision_reason = $3, result = $4::jsonb
          WHERE id = $1 AND status = 'pending'`,
        [id, actor, reason, JSON.stringify({ error: code })]
      );
    }).catch((e) => console.error('[governance] gagal menandai usulan failed:', e?.message));
    if (err instanceof DecisionError) throw err;
    console.error('[governance] eksekusi usulan gagal:', err?.message);
    throw new DecisionError(500, 'execution_error', 'Tindakan gagal dijalankan.');
  }
}

// ---------------------------------------------------------------------------
// Data analitik (dipakai endpoint & tool agen)
// ---------------------------------------------------------------------------
const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

export async function getSummary(community: string | null, days: number) {
  const r = await pool.query('SELECT app_private.gov_ecosystem_summary($1, $2) AS s', [community, days]);
  return r.rows[0]?.s || {};
}

export async function getTrend(community: string | null, bucket: 'week' | 'month', periods: number) {
  // period_start dikirim sebagai teks YYYY-MM-DD agar tidak bergeser zona waktu saat diparse node-pg.
  const r = await pool.query(
    `SELECT to_char(period_start, 'YYYY-MM-DD') AS period_start, orders, paid_orders, cancelled_orders, gmv
       FROM app_private.gov_order_trend($1, $2, $3)`,
    [community, bucket, periods]
  );
  return r.rows.map((x: any) => ({
    periodStart: String(x.period_start),
    orders: num(x.orders),
    paidOrders: num(x.paid_orders),
    cancelledOrders: num(x.cancelled_orders),
    gmv: num(x.gmv),
  }));
}

export async function getCommunityComparison(scope: GovScope, days: number) {
  const r = await pool.query('SELECT * FROM app_private.gov_community_comparison($1)', [days]);
  const rows = r.rows.map((x: any) => ({
    communityId: x.community_id as string | null,
    communityName: x.community_name as string | null,
    stores: num(x.stores),
    activeStores: num(x.active_stores),
    orders: num(x.orders),
    paidOrders: num(x.paid_orders),
    cancelledOrders: num(x.cancelled_orders),
    expiredPayments: num(x.expired_payments),
    gmv: num(x.gmv),
    openTickets: num(x.open_tickets),
  }));
  // Staf komunitas: hanya baris komunitasnya (komunitas lain tidak dibuka).
  return scope.isAdmin ? rows : rows.filter((x: any) => x.communityId === scope.communityId);
}

export async function getTopStores(community: string | null, days: number, limit: number) {
  const r = await pool.query('SELECT * FROM app_private.gov_top_stores($1, $2, $3)', [community, days, limit]);
  return r.rows.map((x: any) => ({ storeId: x.store_id, storeName: x.store_name, slug: x.store_slug, orders: num(x.orders), gmv: num(x.gmv) }));
}

export async function getTopProducts(community: string | null, days: number, limit: number) {
  const r = await pool.query('SELECT * FROM app_private.gov_top_products($1, $2, $3)', [community, days, limit]);
  return r.rows.map((x: any) => ({
    productId: x.product_id,
    productName: x.product_name,
    storeId: x.store_id,
    storeName: x.store_name,
    quantity: num(x.quantity),
    revenue: num(x.revenue),
  }));
}

export async function getTicketStats(community: string | null, days: number) {
  const r = await pool.query('SELECT app_private.gov_ticket_stats($1, $2) AS s', [community, days]);
  return r.rows[0]?.s || {};
}

export async function getPaymentReconciliation(community: string | null, days: number) {
  const r = await pool.query('SELECT * FROM app_private.gov_payment_reconciliation($1, $2)', [community, days]);
  const stores = r.rows.map((x: any) => ({
    storeId: x.store_id,
    storeName: x.store_name,
    communityId: x.community_id,
    paid: num(x.paid),
    awaiting: num(x.awaiting),
    expired: num(x.expired),
    failed: num(x.failed),
    cancelledAfterPaid: num(x.cancelled_after_paid),
    codUnpaid: num(x.cod_unpaid),
    paidAmount: num(x.paid_amount),
    awaitingAmount: num(x.awaiting_amount),
    expiredAmount: num(x.expired_amount),
  }));
  const totals = stores.reduce(
    (a: any, s: any) => {
      for (const k of ['paid', 'awaiting', 'expired', 'failed', 'cancelledAfterPaid', 'codUnpaid', 'paidAmount', 'awaitingAmount', 'expiredAmount']) a[k] += s[k];
      return a;
    },
    { paid: 0, awaiting: 0, expired: 0, failed: 0, cancelledAfterPaid: 0, codUnpaid: 0, paidAmount: 0, awaitingAmount: 0, expiredAmount: 0 }
  );
  return { totals, stores };
}

export type Anomaly = {
  code: string;
  severity: 'high' | 'medium' | 'low';
  storeId: string | null;
  storeName: string | null;
  communityId: string | null;
  refId: string | null;
  metric: number;
  threshold: number;
  detail: Record<string, unknown>;
};

const SEVERITY_RANK: Record<string, number> = { high: 0, medium: 1, low: 2 };

export async function getAnomalies(community: string | null, idleDays = 30): Promise<Anomaly[]> {
  const r = await pool.query('SELECT * FROM app_private.gov_anomalies($1, $2)', [community, idleDays]);
  return r.rows
    .map((x: any) => ({
      code: x.code,
      severity: x.severity,
      storeId: x.store_id,
      storeName: x.store_name,
      communityId: x.community_id,
      refId: x.ref_id,
      metric: num(x.metric),
      threshold: num(x.threshold),
      detail: x.detail || {},
    }))
    .sort((a: Anomaly, b: Anomaly) => (SEVERITY_RANK[a.severity] ?? 3) - (SEVERITY_RANK[b.severity] ?? 3) || b.metric - a.metric);
}

export async function getStoreMetrics(storeId: string, days: number) {
  const r = await pool.query('SELECT app_private.gov_store_metrics($1, $2) AS m', [storeId, days]);
  return r.rows[0]?.m || null;
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
const QUEUE_TYPES = new Set<QueueType>(['domain_request', 'domain_payment', 'ticket', 'withdrawal', 'join_request', 'agent_proposal']);
const QUEUE_ACTIONS = new Set<QueueAction>(['approve', 'reject', 'progress']);
const AUDIT_ACTION_RE = /^[a-z_]{1,40}(\.[a-z_]{0,40})?$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function createGovernanceRouter(agentHandler: (req: Request, res: Response) => Promise<unknown>) {
  const router = Router();

  router.get('/audit', async (req: Request, res: Response) => {
    const scope = await requireGovernance(req, res);
    if (!scope) return;
    try {
      const where: string[] = [];
      const params: unknown[] = [];
      const add = (sql: string, v: unknown) => {
        params.push(v);
        where.push(sql.replace('$?', `$${params.length}`));
      };
      const community = effectiveCommunity(scope, req.query.communityId);
      if (community) add('community_id = $?', community);
      const action = String(req.query.action || '').trim();
      if (action && AUDIT_ACTION_RE.test(action)) {
        if (action.endsWith('.') || !action.includes('.')) add('action LIKE $?', `${action.replace(/\.$/, '')}.%`);
        else add('action = $?', action);
      }
      const source = String(req.query.source || '').trim();
      if (['panel', 'queue', 'agent', 'system'].includes(source)) add('source = $?', source);
      const actorRole = String(req.query.actorRole || '').trim();
      if (actorRole && /^[a-z_]{1,32}$/.test(actorRole)) add('actor_role = $?', actorRole);
      const storeId = String(req.query.storeId || '').trim();
      if (storeId && safeIdentifier(storeId)) add('store_id = $?', storeId);
      const from = String(req.query.from || '').trim();
      if (DATE_RE.test(from)) add("occurred_at >= $?::date", from);
      const to = String(req.query.to || '').trim();
      if (DATE_RE.test(to)) add("occurred_at < ($?::date + 1)", to);

      const pageSize = 25;
      const page = clampInt(req.query.page, 1, 1, 1000);
      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const total = await pool.query(`SELECT count(*)::int AS n FROM admin_audit_log ${whereSql}`, params);
      const rows = await pool.query(
        `SELECT l.id, l.occurred_at, l.actor_id, l.actor_role, u.name AS actor_name, l.action, l.entity_type, l.entity_id,
                l.store_id, s.name AS store_name, l.community_id, c.name AS community_name,
                l.before_data, l.after_data, l.reason, l.source
           FROM (SELECT * FROM admin_audit_log ${whereSql} ORDER BY occurred_at DESC, id DESC LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}) l
           LEFT JOIN users u ON u.id = l.actor_id
           LEFT JOIN stores s ON s.id = l.store_id
           LEFT JOIN communities c ON c.id = l.community_id
          ORDER BY l.occurred_at DESC, l.id DESC`,
        params
      );
      return res.json({
        success: true,
        page,
        pageSize,
        total: total.rows[0]?.n || 0,
        entries: rows.rows.map((r: any) => ({
          id: String(r.id),
          occurredAt: r.occurred_at,
          actorId: r.actor_id,
          actorName: r.actor_name,
          actorRole: r.actor_role,
          action: r.action,
          entityType: r.entity_type,
          entityId: r.entity_id,
          storeId: r.store_id,
          storeName: r.store_name,
          communityId: r.community_id,
          communityName: r.community_name,
          before: r.before_data,
          after: r.after_data,
          reason: r.reason,
          source: r.source,
        })),
      });
    } catch (err: any) {
      console.error('[governance GET /audit]', err?.message);
      return fail(res, 500, 'server_error', 'Gagal memuat log audit.');
    }
  });

  router.get('/approvals', async (req: Request, res: Response) => {
    const scope = await requireGovernance(req, res);
    if (!scope) return;
    try {
      const items = await listApprovals(scope);
      return res.json({ success: true, items, role: { isAdmin: scope.isAdmin, isLead: scope.isLead } });
    } catch (err: any) {
      console.error('[governance GET /approvals]', err?.message);
      return fail(res, 500, 'server_error', 'Gagal memuat antrean persetujuan.');
    }
  });

  router.post('/approvals/decide', async (req: Request, res: Response) => {
    const scope = await requireGovernance(req, res);
    if (!scope) return;
    if (hitLimit(`decide:${scope.user.id}`, 30)) return fail(res, 429, 'rate_limited', 'Terlalu banyak permintaan.');
    const type = String(req.body?.type || '') as QueueType;
    const id = String(req.body?.id || '').trim();
    const decision = String(req.body?.decision || '') as QueueAction;
    const reason = String(req.body?.reason || '').trim();
    if (!QUEUE_TYPES.has(type) || !QUEUE_ACTIONS.has(decision) || !/^[A-Za-z0-9_-]{1,80}$/.test(id)) {
      return fail(res, 400, 'invalid_input', 'Data keputusan tidak valid.');
    }
    if (reason.length < 5 || reason.length > 1000) return fail(res, 400, 'reason_required', 'Alasan wajib diisi (5–1000 karakter).');
    try {
      const out = await decide(scope, type, id, decision, reason);
      return res.json({ success: true, ...out });
    } catch (err: any) {
      if (err instanceof DecisionError) return fail(res, err.status, err.code, err.message);
      console.error('[governance POST /approvals/decide]', err?.message);
      return fail(res, 500, 'server_error', 'Gagal menyimpan keputusan.');
    }
  });

  router.get('/analytics', async (req: Request, res: Response) => {
    const scope = await requireGovernance(req, res);
    if (!scope) return;
    try {
      const community = effectiveCommunity(scope, req.query.communityId);
      const days = clampInt(req.query.days, 30, 7, 365);
      const bucket = req.query.bucket === 'month' ? 'month' : 'week';
      const periods = bucket === 'month' ? 12 : 12;
      const [summary, trend, communities, topStores, topProducts, tickets, payments] = await Promise.all([
        getSummary(community, days),
        getTrend(community, bucket, periods),
        getCommunityComparison(scope, days),
        getTopStores(community, days, 5),
        getTopProducts(community, days, 5),
        getTicketStats(community, Math.max(days, 30)),
        getPaymentReconciliation(community, days),
      ]);
      return res.json({
        success: true,
        scope: { communityId: community, platform: !community },
        days,
        bucket,
        summary,
        trend,
        communities,
        topStores,
        topProducts,
        tickets,
        payments: { totals: payments.totals, stores: payments.stores.slice(0, 20) },
      });
    } catch (err: any) {
      console.error('[governance GET /analytics]', err?.message);
      return fail(res, 500, 'server_error', 'Gagal memuat analitik.');
    }
  });

  router.get('/anomalies', async (req: Request, res: Response) => {
    const scope = await requireGovernance(req, res);
    if (!scope) return;
    try {
      const community = effectiveCommunity(scope, req.query.communityId);
      const idleDays = clampInt(req.query.idleDays, 30, 7, 365);
      return res.json({ success: true, idleDays, anomalies: await getAnomalies(community, idleDays) });
    } catch (err: any) {
      console.error('[governance GET /anomalies]', err?.message);
      return fail(res, 500, 'server_error', 'Gagal memuat anomali.');
    }
  });

  router.post('/agent/chat', agentHandler);

  return router;
}
