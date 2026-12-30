/**
 * Notifikasi Web Push + preferensi + job notifikasi terjadwal.
 *
 * - Baris notifikasi dibuat trigger database (app_private.notify_user). Bila penerima
 *   punya perangkat terdaftar dan jenisnya tidak dimatikan untuk push, baris ditandai
 *   push_state = 'pending'. Worker di sini mengambilnya (FOR UPDATE SKIP LOCKED, aman
 *   bila ada dua instance) lalu mengirim lewat protokol Web Push (VAPID).
 * - Teks push disusun di server dengan src/utils/notificationText.ts sesuai bahasa
 *   yang dipilih perangkat saat mendaftar, sama seperti teks di lonceng.
 * - Endpoint perangkat hanya diterima dari layanan push browser yang dikenal (cegah SSRF).
 *
 * Env server: VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:… / https://…).
 * Tanpa env itu, push nonaktif; notifikasi in-app tetap berjalan.
 */
import { Router, Request, Response } from 'express';
import webpush from 'web-push';
import { pool } from './publicApiController';
import { requireSession, SessionUser } from './sessionAuth';
import { getAnomalies, hitLimit, listApprovals, GovScope } from './governanceController';
import { buildGovernanceReport, emailReportToUser } from './governanceActions';
import { notificationText } from '../src/utils/notificationText';
import { notificationLinkPath } from '../src/utils/appRoutes';
import type { AppNotification } from '../src/services/notificationService';

// ---------------------------------------------------------------------------
// Konfigurasi VAPID
// ---------------------------------------------------------------------------
const VAPID_PUBLIC = (process.env.VAPID_PUBLIC_KEY || '').trim();
const VAPID_PRIVATE = (process.env.VAPID_PRIVATE_KEY || '').trim();
const VAPID_SUBJECT = (process.env.VAPID_SUBJECT || 'mailto:admin@lapakq.com').trim();

let pushReady = false;
if (VAPID_PUBLIC && VAPID_PRIVATE) {
  try {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC, VAPID_PRIVATE);
    pushReady = true;
  } catch (err: any) {
    console.error('[push] VAPID tidak valid:', err?.message);
  }
}

// ---------------------------------------------------------------------------
// Jenis notifikasi per peran (untuk halaman preferensi & validasi)
// ---------------------------------------------------------------------------
const LEAD_ROLES = new Set(['sub_admin', 'sub_admin_umum']);
const PRODUK_ROLES = new Set(['community_admin', 'sub_admin_produk']);

const TYPES_BY_GROUP = {
  admin: [
    'user_new', 'ticket_new', 'domain_request_new', 'domain_payment_proof', 'withdrawal_new',
    'community_invoice_paid', 'agent_proposal_new', 'approval_overdue', 'anomaly_high', 'daily_report',
  ],
  lead: [
    'community_order_paid', 'community_ticket_new', 'community_anomaly', 'agent_proposal_new',
    'join_request_new', 'community_invoice_new', 'ticket_update',
    'portal_post_new', 'portal_comment_new', // Modul Komunitas: Portal
  ],
  produk: [
    'community_store_added', 'community_order_paid', 'community_anomaly', 'ticket_update',
    'portal_post_new', 'portal_comment_new', // Modul Komunitas: Portal
  ],
  merchant: [
    'order_new', 'order_paid', 'order_cancelled', 'stock_low', 'stock_out',
    'product_added', 'store_message', 'community_joined', 'community_removed', 'store_suspended',
    'store_unsuspended', 'governance_notice', 'join_request_rejected', 'ticket_update',
    'domain_status', 'withdrawal_status',
    'curation_result', // Modul Komunitas: hasil kurasi produk
  ],
} as const;

export function notificationTypesForRole(role: string): string[] {
  if (role === 'admin') return [...TYPES_BY_GROUP.admin];
  if (LEAD_ROLES.has(role)) return [...TYPES_BY_GROUP.lead];
  if (PRODUK_ROLES.has(role)) return [...TYPES_BY_GROUP.produk];
  return [...TYPES_BY_GROUP.merchant];
}

// ---------------------------------------------------------------------------
// Validasi perangkat
// ---------------------------------------------------------------------------
/** Host layanan push browser resmi (Chrome/Edge/Firefox/Safari). Lainnya ditolak. */
const PUSH_HOST_SUFFIXES = [
  'fcm.googleapis.com',
  'android.googleapis.com',
  'push.services.mozilla.com',
  'notify.windows.com',
  'push.apple.com',
];

function validPushEndpoint(raw: unknown): string | null {
  if (typeof raw !== 'string' || raw.length < 20 || raw.length > 1000) return null;
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return null;
  const host = u.hostname.toLowerCase();
  return PUSH_HOST_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`)) ? u.toString() : null;
}

const B64URL = /^[A-Za-z0-9_-]+={0,2}$/;
const MAX_DEVICES_PER_USER = 10;

// ---------------------------------------------------------------------------
// Pengiriman
// ---------------------------------------------------------------------------
type PushSub = { id: number; endpoint: string; p256dh: string; auth: string; language: string };
type SendResult = 'sent' | 'gone' | 'error';

const URGENT_TYPES = new Set(['order_new', 'order_paid', 'stock_out', 'approval_overdue', 'anomaly_high']);

async function sendToDevice(sub: PushSub, payload: object, urgent: boolean): Promise<SendResult> {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify(payload),
      { TTL: 6 * 3600, urgency: urgent ? 'high' : 'normal', timeout: 10_000 }
    );
    await pool.query('UPDATE public.push_subscriptions SET last_success_at = now(), failure_count = 0 WHERE id = $1', [sub.id]);
    return 'sent';
  } catch (err: any) {
    const status = Number(err?.statusCode || 0);
    if (status === 404 || status === 410) {
      // Langganan sudah dicabut browser.
      await pool.query('DELETE FROM public.push_subscriptions WHERE id = $1', [sub.id]);
      return 'gone';
    }
    // 10 kegagalan beruntun → perangkat dianggap tidak aktif.
    const r = await pool.query(
      'UPDATE public.push_subscriptions SET failure_count = failure_count + 1 WHERE id = $1 RETURNING failure_count',
      [sub.id]
    );
    if (Number(r.rows[0]?.failure_count || 0) >= 10) {
      await pool.query('DELETE FROM public.push_subscriptions WHERE id = $1', [sub.id]);
    }
    console.warn('[push] gagal kirim:', status || err?.message);
    return 'error';
  }
}

const toAppNotification = (r: any): AppNotification => ({
  id: Number(r.id),
  type: String(r.type || ''),
  title: String(r.title || ''),
  body: r.body ?? null,
  link: r.link ?? null,
  storeId: r.store_id ?? null,
  data: r.data && typeof r.data === 'object' ? r.data : {},
  readAt: null,
  createdAt: String(r.created_at || ''),
});

function buildPayload(n: AppNotification, language: string) {
  const text = notificationText(n, language === 'en');
  return {
    id: n.id,
    title: text.title.slice(0, 120),
    body: text.body.slice(0, 300),
    url: notificationLinkPath(n.link),
    tag: `lapakq-${n.type}-${n.id}`,
  };
}

let workerBusy = false;
/** Setelah error (mis. migrasi belum diterapkan) worker berhenti sejenak agar log tidak banjir. */
let workerPausedUntil = 0;

async function processPushQueue(): Promise<void> {
  if (workerBusy || !pushReady || Date.now() < workerPausedUntil) return;
  workerBusy = true;
  try {
    // Antrean basi (mis. server mati lama) tidak dikirim lagi.
    await pool.query(
      `UPDATE public.notifications SET push_state = 'expired'
        WHERE push_state IN ('pending', 'sending') AND created_at < now() - interval '6 hours'`
    );
    const claimed = await pool.query(
      `UPDATE public.notifications SET push_state = 'sending'
        WHERE id IN (
          SELECT id FROM public.notifications
           WHERE push_state = 'pending'
           ORDER BY id
           LIMIT 50
           FOR UPDATE SKIP LOCKED)
       RETURNING id, user_id, type, title, body, link, store_id, data, created_at`
    );
    if (claimed.rows.length === 0) return;

    const userIds = [...new Set(claimed.rows.map((r: any) => r.user_id))];
    const subsRes = await pool.query(
      'SELECT id, user_id, endpoint, p256dh, auth, language FROM public.push_subscriptions WHERE user_id = ANY($1::text[])',
      [userIds]
    );
    const subsByUser = new Map<string, PushSub[]>();
    for (const s of subsRes.rows) {
      const list = subsByUser.get(s.user_id) || [];
      list.push({ id: Number(s.id), endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, language: s.language });
      subsByUser.set(s.user_id, list);
    }

    const finalState: Record<string, number[]> = { sent: [], failed: [], none: [] };
    await Promise.all(
      claimed.rows.map(async (row: any) => {
        const subs = subsByUser.get(row.user_id) || [];
        if (subs.length === 0) {
          finalState.none.push(Number(row.id));
          return;
        }
        const n = toAppNotification(row);
        const results = await Promise.all(subs.map((s) => sendToDevice(s, buildPayload(n, s.language), URGENT_TYPES.has(n.type))));
        (results.includes('sent') ? finalState.sent : finalState.failed).push(n.id);
      })
    );
    for (const [state, ids] of Object.entries(finalState)) {
      if (ids.length) await pool.query('UPDATE public.notifications SET push_state = $1 WHERE id = ANY($2::bigint[])', [state, ids]);
    }
  } catch (err: any) {
    console.error('[push] worker error:', err?.message);
    workerPausedUntil = Date.now() + 60_000;
  } finally {
    workerBusy = false;
  }
}

// ---------------------------------------------------------------------------
// Job notifikasi terjadwal (langganan, SLA antrean, anomali)
// ---------------------------------------------------------------------------
/** true bila penanda baru dibuat / sudah lebih tua dari `renewDays` (boleh kirim lagi). */
async function markOnce(key: string, renewDays = 3650): Promise<boolean> {
  const r = await pool.query(
    `INSERT INTO app_private.notification_job_marks (key) VALUES ($1)
     ON CONFLICT (key) DO UPDATE SET created_at = now()
       WHERE app_private.notification_job_marks.created_at < now() - make_interval(days => $2::int)
     RETURNING key`,
    [key.slice(0, 200), renewDays]
  );
  return r.rows.length > 0;
}

async function notifyUser(userId: string, type: string, title: string, body: string, link: string, storeId: string | null, data: object) {
  await pool.query('SELECT app_private.notify_user($1, $2, $3, $4, $5, $6, $7::jsonb)', [
    userId, type, title, body, link, storeId, JSON.stringify(data),
  ]);
}

async function notifyRoles(roles: string[], communityId: string | null, type: string, title: string, body: string, link: string, storeId: string | null, data: object) {
  await pool.query('SELECT app_private.notify_roles($1::text[], $2, $3, $4, $5, $6, $7, $8::jsonb)', [
    roles, communityId, type, title, body, link, storeId, JSON.stringify(data),
  ]);
}

const SYSTEM_SCOPE: GovScope = {
  user: { id: 'system', role: 'admin', communityId: null },
  isAdmin: true,
  isLead: true,
  communityId: null,
};

async function jobApprovalOverdue() {
  const items = await listApprovals(SYSTEM_SCOPE);
  for (const it of items) {
    if (!it.overdue || !(await markOnce(`overdue:${it.type}:${it.id}`))) continue;
    const subject = it.storeName || it.id;
    await notifyRoles(['admin'], null, 'approval_overdue', 'Antrean persetujuan melewati batas waktu',
      `${it.type} · ${subject} melewati target ${it.slaHours} jam.`, 'approvals', it.storeId,
      { queue_type: it.type, subject, sla_hours: it.slaHours, item_id: it.id });
  }
}

async function jobAnomalies() {
  const anomalies = await getAnomalies(null);
  for (const a of anomalies) {
    if (a.severity !== 'high' && a.severity !== 'medium') continue;
    const base = `${a.code}:${a.storeId || a.refId || '-'}`;
    const data = { code: a.code, severity: a.severity, store: a.storeName, store_id: a.storeId };
    if (a.severity === 'high' && (await markOnce(`anom_high:${base}`, 7))) {
      await notifyRoles(['admin'], null, 'anomaly_high', 'Peringatan tata kelola tingkat tinggi',
        `${a.code} · ${a.storeName || 'platform'}`, 'analytics', a.storeId, data);
    }
    if (a.communityId && (await markOnce(`anom_com:${a.communityId}:${base}`, 7))) {
      await notifyRoles(['sub_admin', 'sub_admin_umum', 'community_admin', 'sub_admin_produk'], a.communityId,
        'community_anomaly', 'Peringatan tata kelola di komunitas Anda',
        `${a.code} · ${a.storeName || '-'}`, 'analytics', a.storeId, data);
    }
  }
}

/**
 * Laporan harian super admin (mulai pukul 07.00 WIB, sekali per hari per admin):
 * notifikasi in-app/push berisi angka utama + email laporan lengkap 24 jam terakhir.
 * Dimatikan per pengguna lewat pengaturan notifikasi (jenis "daily_report").
 */
const DAILY_REPORT_HOUR_WIB = 7;

async function jobDailyReport() {
  const wib = new Date(Date.now() + 7 * 3_600_000);
  if (wib.getUTCHours() < DAILY_REPORT_HOUR_WIB) return;
  const date = wib.toISOString().slice(0, 10);
  const admins = await pool.query(
    `SELECT u.id,
            coalesce(np.muted_types, '{}') AS muted,
            (SELECT ps.language FROM public.push_subscriptions ps WHERE ps.user_id = u.id ORDER BY ps.created_at DESC LIMIT 1) AS lang
       FROM public.users u
       LEFT JOIN public.notification_preferences np ON np.user_id = u.id
      WHERE u.role = 'admin'`
  );
  let report: Awaited<ReturnType<typeof buildGovernanceReport>> | null = null;
  for (const a of admins.rows) {
    if ((a.muted as string[]).includes('daily_report')) continue;
    if (!(await markOnce(`daily_report:${a.id}:${date}`))) continue;
    report = report || (await buildGovernanceReport(SYSTEM_SCOPE, 1));
    const data = {
      date,
      gmv: report.summary.gmv,
      orders: report.summary.orders,
      anomalies_high: report.anomalies.high,
      approvals: report.approvals.total,
      overdue: report.approvals.overdue,
    };
    await notifyUser(a.id, 'daily_report', 'Laporan harian tata kelola',
      `${data.orders} pesanan, ${data.anomalies_high} anomali tinggi, ${data.approvals} antrean (${data.overdue} terlambat).`,
      'overview', null, data);
    try {
      await emailReportToUser(a.id, report, a.lang === 'en');
    } catch (err: any) {
      // Alamat tanpa mail server (mis. domain tanpa MX) dilewati diam-diam; notifikasi in-app/push tetap terkirim.
      if (err?.code === 'email_undeliverable') continue;
      console.error('[notif-job] email laporan harian gagal:', err?.code || err?.message);
    }
  }
}

let jobsBusy = false;

async function runScheduledJobs() {
  if (jobsBusy) return;
  jobsBusy = true;
  for (const [name, job] of [
    ['overdue', jobApprovalOverdue],
    ['anomalies', jobAnomalies],
    ['daily_report', jobDailyReport],
  ] as const) {
    try {
      await job();
    } catch (err: any) {
      console.error(`[notif-job] ${name} gagal:`, err?.message);
    }
  }
  jobsBusy = false;
}

/** Dipanggil sekali saat server mulai. */
export function startNotificationJobs(): void {
  if (pushReady) {
    setInterval(() => void processPushQueue(), 5_000).unref();
  } else {
    console.log('[push] VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY belum diisi: Web Push nonaktif.');
  }
  setTimeout(() => void runScheduledJobs(), 60_000).unref();
  setInterval(() => void runScheduledJobs(), 15 * 60_000).unref();
}

// ---------------------------------------------------------------------------
// Router /api/notifications
// ---------------------------------------------------------------------------
const fail = (res: Response, status: number, code: string, message: string) =>
  res.status(status).json({ success: false, code, error: message, message });

async function readSettings(user: SessionUser) {
  const [pref, devices] = await Promise.all([
    pool.query('SELECT muted_types, muted_push FROM public.notification_preferences WHERE user_id = $1', [user.id]),
    pool.query('SELECT count(*)::int AS n FROM public.push_subscriptions WHERE user_id = $1', [user.id]),
  ]);
  return {
    types: notificationTypesForRole(user.role),
    mutedTypes: (pref.rows[0]?.muted_types as string[]) || [],
    mutedPush: (pref.rows[0]?.muted_push as string[]) || [],
    devices: devices.rows[0]?.n || 0,
    push: { enabled: pushReady, publicKey: pushReady ? VAPID_PUBLIC : null },
  };
}

export function createNotificationRouter(): Router {
  const router = Router();

  router.get('/settings', async (req: Request, res: Response) => {
    const user = await requireSession(req, res);
    if (!user) return;
    try {
      res.json({ success: true, ...(await readSettings(user)) });
    } catch (err: any) {
      console.error('[notif] settings error:', err?.message);
      fail(res, 500, 'server_error', 'Gagal memuat pengaturan notifikasi.');
    }
  });

  router.put('/settings', async (req: Request, res: Response) => {
    const user = await requireSession(req, res);
    if (!user) return;
    if (hitLimit(`notif-settings:${user.id}`, 30)) return fail(res, 429, 'rate_limited', 'Terlalu banyak permintaan.');
    const allowed = new Set(notificationTypesForRole(user.role));
    const clean = (v: unknown) =>
      Array.isArray(v) ? [...new Set(v.filter((t): t is string => typeof t === 'string' && allowed.has(t)))] : null;
    const mutedTypes = clean(req.body?.mutedTypes);
    const mutedPush = clean(req.body?.mutedPush);
    if (!mutedTypes || !mutedPush) return fail(res, 400, 'invalid_input', 'Data pengaturan tidak valid.');
    try {
      await pool.query(
        `INSERT INTO public.notification_preferences (user_id, muted_types, muted_push, updated_at)
         VALUES ($1, $2::text[], $3::text[], now())
         ON CONFLICT (user_id) DO UPDATE SET muted_types = EXCLUDED.muted_types, muted_push = EXCLUDED.muted_push, updated_at = now()`,
        [user.id, mutedTypes, mutedPush]
      );
      res.json({ success: true, ...(await readSettings(user)) });
    } catch (err: any) {
      console.error('[notif] save settings error:', err?.message);
      fail(res, 500, 'server_error', 'Gagal menyimpan pengaturan notifikasi.');
    }
  });

  router.post('/push/subscribe', async (req: Request, res: Response) => {
    const user = await requireSession(req, res);
    if (!user) return;
    if (!pushReady) return fail(res, 503, 'push_not_configured', 'Notifikasi browser belum dikonfigurasi di server.');
    if (hitLimit(`push-sub:${user.id}`, 20)) return fail(res, 429, 'rate_limited', 'Terlalu banyak permintaan.');
    const endpoint = validPushEndpoint(req.body?.endpoint);
    const p256dh = String(req.body?.keys?.p256dh || '');
    const auth = String(req.body?.keys?.auth || '');
    const language = req.body?.language === 'en' ? 'en' : 'id';
    if (!endpoint || !B64URL.test(p256dh) || p256dh.length > 200 || !B64URL.test(auth) || auth.length > 100) {
      return fail(res, 400, 'invalid_subscription', 'Data perangkat tidak valid.');
    }
    const ua = String(req.headers['user-agent'] || '').slice(0, 200);
    try {
      // Endpoint yang sama dipindah ke pengguna yang sedang login (browser dipakai bergantian).
      await pool.query(
        `INSERT INTO public.push_subscriptions (user_id, endpoint, p256dh, auth, language, user_agent)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (endpoint) DO UPDATE SET user_id = EXCLUDED.user_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
           language = EXCLUDED.language, user_agent = EXCLUDED.user_agent, failure_count = 0, updated_at = now()`,
        [user.id, endpoint, p256dh, auth, language, ua]
      );
      await pool.query(
        `DELETE FROM public.push_subscriptions WHERE user_id = $1 AND id NOT IN (
           SELECT id FROM public.push_subscriptions WHERE user_id = $1 ORDER BY updated_at DESC LIMIT $2)`,
        [user.id, MAX_DEVICES_PER_USER]
      );
      res.json({ success: true });
    } catch (err: any) {
      console.error('[push] subscribe error:', err?.message);
      fail(res, 500, 'server_error', 'Gagal mendaftarkan perangkat.');
    }
  });

  router.post('/push/unsubscribe', async (req: Request, res: Response) => {
    const user = await requireSession(req, res);
    if (!user) return;
    const endpoint = typeof req.body?.endpoint === 'string' ? req.body.endpoint.slice(0, 1000) : '';
    if (!endpoint) return fail(res, 400, 'invalid_input', 'Data perangkat tidak valid.');
    try {
      await pool.query('DELETE FROM public.push_subscriptions WHERE endpoint = $1 AND user_id = $2', [endpoint, user.id]);
      res.json({ success: true });
    } catch (err: any) {
      console.error('[push] unsubscribe error:', err?.message);
      fail(res, 500, 'server_error', 'Gagal melepas perangkat.');
    }
  });

  router.post('/push/test', async (req: Request, res: Response) => {
    const user = await requireSession(req, res);
    if (!user) return;
    if (!pushReady) return fail(res, 503, 'push_not_configured', 'Notifikasi browser belum dikonfigurasi di server.');
    if (hitLimit(`push-test:${user.id}`, 5)) return fail(res, 429, 'rate_limited', 'Terlalu banyak permintaan.');
    try {
      const subs = await pool.query(
        'SELECT id, endpoint, p256dh, auth, language FROM public.push_subscriptions WHERE user_id = $1',
        [user.id]
      );
      if (subs.rows.length === 0) return fail(res, 404, 'no_device', 'Belum ada perangkat yang terdaftar.');
      const n: AppNotification = { id: 0, type: 'push_test', title: '', body: null, link: null, storeId: null, data: {}, readAt: null, createdAt: '' };
      const results = await Promise.all(
        subs.rows.map((s: any) => sendToDevice({ ...s, id: Number(s.id) }, { ...buildPayload(n, s.language), url: '/', tag: 'lapakq-test' }, true))
      );
      res.json({ success: true, sent: results.filter((r) => r === 'sent').length });
    } catch (err: any) {
      console.error('[push] test error:', err?.message);
      fail(res, 500, 'server_error', 'Gagal mengirim notifikasi uji.');
    }
  });

  return router;
}
