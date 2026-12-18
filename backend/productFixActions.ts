/**
 * Perbaikan produk toko binaan oleh agen AI (Modul Komunitas, khusus Sub-Admin Produk).
 *
 * Alur (human-in-the-loop):
 *   1. Tool agen `draft_product_fix` (backend/communityAssistant.ts) memanggil prepareProductFix():
 *      server memvalidasi produk (harus milik toko binaan komunitas user sesi), menyimpan nilai
 *      sebelum/sesudah sebagai DRAF bertoken sekali pakai (15 menit, terikat ke user & komunitas).
 *      Belum ada data yang berubah.
 *   2. Panel menampilkan kartu draf. Sub-Admin Produk boleh menyunting teksnya lalu menekan
 *      "Terapkan" → POST /api/community/assistant/fixes/:token/apply.
 *   3. Server mengecek ulang sesi, peran, token, dan bahwa produk masih di komunitasnya serta belum
 *      diubah orang lain sejak draf dibuat; lalu dalam satu transaksi: UPDATE produk, catat di
 *      admin_audit_log (source 'agent'), dan beri notifikasi ke pemilik toko.
 *
 * Hanya nama, deskripsi, dan kategori yang bisa diubah. Harga, stok, status, dan foto TIDAK
 * pernah diubah agen (AGENTS.md §6.1); produk tanpa foto hanya ditandai agar merchant menambahkannya.
 * Karena agen tidak bisa menerapkan sendiri, instruksi tersembunyi di data merchant (prompt
 * injection) tidak bisa mengubah produk tanpa persetujuan manusia.
 */
import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { pool } from './publicApiController';
import { withAuditTx } from './governanceController';

export const FIX_TTL_MS = 15 * 60_000;
const APPLY_LIMIT_PER_MIN = 30;
const TOKEN_RE = /^[A-Za-z0-9_-]{20,40}$/;

export type FixField = 'name' | 'description' | 'category';
export const FIX_FIELDS: FixField[] = ['name', 'description', 'category'];

/** Batas tiap kolom (selaras dengan form produk & aturan kelengkapan check_product_quality). */
const LIMITS: Record<FixField, { min: number; max: number }> = {
  name: { min: 4, max: 120 },
  description: { min: 40, max: 3000 },
  category: { min: 2, max: 60 },
};

export type FixChange = { field: FixField; before: string; after: string };
export type ProductFixPreview = {
  token: string;
  productId: string;
  productName: string;
  storeName: string | null;
  changes: FixChange[];
  photoMissing: boolean;
  reason: string | null;
  expiresAt: string;
};

type PendingFix = {
  userId: string;
  communityId: string;
  productId: string;
  storeId: string;
  changes: FixChange[];
  photoMissing: boolean;
  expires: number;
};

const pendingFixes = new Map<string, PendingFix>();

function sweepExpired() {
  const now = Date.now();
  for (const [k, v] of pendingFixes) if (v.expires < now) pendingFixes.delete(k);
}

/**
 * Bersihkan teks usulan: buang karakter kontrol & tag HTML, rapikan spasi.
 * Deskripsi boleh multi-baris; nama & kategori satu baris.
 */
export function cleanFixText(field: FixField, v: unknown): string {
  let s = String(v ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .replace(/<[^>]*>/g, '');
  s = field === 'description' ? s.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ');
  return s.trim();
}

/** null bila valid; selain itu kode galat. */
export function validateFixValue(field: FixField, value: string): string | null {
  const { min, max } = LIMITS[field];
  if (value.length < min) return `${field}_too_short`;
  if (value.length > max) return `${field}_too_long`;
  if (field === 'category' && /^(umum|lainnya|other|general)$/i.test(value)) return 'category_too_generic';
  return null;
}

type ProductRow = {
  id: string;
  name: string | null;
  description: string | null;
  category: string | null;
  store_id: string;
  store_name: string | null;
  photo_count: number;
};

/** Produk hanya jika milik toko binaan komunitas (komunitas utama atau keanggotaan tambahan). */
async function loadCommunityProduct(communityId: string, productId: string, client: { query: typeof pool.query } = pool): Promise<ProductRow | null> {
  const r = await client.query(
    `SELECT p.id, p.name, p.description, p.category, p.store_id, st.name AS store_name,
            (CASE WHEN jsonb_typeof(to_jsonb(p.images)) = 'array' THEN jsonb_array_length(to_jsonb(p.images)) ELSE 0 END
             + CASE WHEN coalesce(p.image_url, '') <> '' THEN 1 ELSE 0 END)::int AS photo_count
       FROM products p
       JOIN stores st ON st.id = p.store_id
      WHERE p.id = $2
        AND (st.community_id = $1
             OR EXISTS (SELECT 1 FROM store_communities sc WHERE sc.store_id = st.id AND sc.community_id = $1))`,
    [communityId, productId]
  );
  return r.rows[0] || null;
}

/**
 * Dipanggil tool agen. Membuat draf + token; belum ada data yang diubah.
 * `proposed` berisi kolom yang ingin diubah agen (nama/deskripsi/kategori).
 */
export async function prepareProductFix(
  actor: { userId: string; communityId: string },
  productId: string,
  proposed: Partial<Record<FixField, unknown>>,
  reason: string
): Promise<ProductFixPreview | { error: string; detail?: string }> {
  const row = await loadCommunityProduct(actor.communityId, productId);
  if (!row) return { error: 'product_not_in_community' };

  const changes: FixChange[] = [];
  for (const field of FIX_FIELDS) {
    if (proposed[field] === undefined || proposed[field] === null || proposed[field] === '') continue;
    const after = cleanFixText(field, proposed[field]);
    const invalid = validateFixValue(field, after);
    if (invalid) return { error: 'invalid_value', detail: invalid };
    const before = String(row[field] ?? '');
    if (after !== before.trim()) changes.push({ field, before, after });
  }
  const photoMissing = Number(row.photo_count) === 0;
  if (!changes.length) return { error: 'no_changes', detail: photoMissing ? 'only_photo_missing' : undefined };

  sweepExpired();
  const token = crypto.randomBytes(18).toString('base64url');
  const expires = Date.now() + FIX_TTL_MS;
  pendingFixes.set(token, {
    userId: actor.userId,
    communityId: actor.communityId,
    productId: row.id,
    storeId: row.store_id,
    changes,
    photoMissing,
    expires,
  });
  return {
    token,
    productId: row.id,
    productName: row.name || '-',
    storeName: row.store_name || null,
    changes,
    photoMissing,
    reason: reason ? cleanFixText('name', reason).slice(0, 300) : null,
    expiresAt: new Date(expires).toISOString(),
  };
}

export class FixError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

/**
 * Terapkan draf yang dikonfirmasi Sub-Admin Produk. `edited` (opsional) berisi teks hasil sunting
 * pengguna, hanya untuk kolom yang ada di draf; divalidasi ulang dengan aturan yang sama.
 */
export async function applyProductFix(
  actor: { userId: string; communityId: string },
  token: string,
  edited: Partial<Record<FixField, unknown>> = {}
): Promise<{ applied: FixField[]; notified: boolean }> {
  const entry = pendingFixes.get(token);
  if (!entry || entry.expires < Date.now() || entry.userId !== actor.userId || entry.communityId !== actor.communityId) {
    throw new FixError(404, 'fix_expired', 'Draf perbaikan sudah kedaluwarsa atau tidak ditemukan.');
  }
  // Sunting pengguna divalidasi dulu: bila salah, draf tetap ada dan bisa dibetulkan.
  const finalChanges = entry.changes.map((c) => {
    if (edited[c.field] === undefined) return c;
    const after = cleanFixText(c.field, edited[c.field]);
    const invalid = validateFixValue(c.field, after);
    if (invalid) throw new FixError(400, 'invalid_value', invalid);
    return { ...c, after };
  });
  // Token sekali pakai: dihapus sebelum dijalankan agar klik ganda tidak menerapkan dua kali.
  pendingFixes.delete(token);

  let notified = false;
  await withAuditTx(actor.userId, 'Perbaikan produk dari Asisten Belanja (disetujui Sub-Admin Produk)', 'agent', async (c) => {
    // Kunci baris & cek ulang cakupan: toko bisa saja sudah keluar dari komunitas sejak draf dibuat.
    await c.query('SELECT 1 FROM products WHERE id = $1 FOR UPDATE', [entry.productId]);
    const row = await loadCommunityProduct(actor.communityId, entry.productId, c);
    if (!row) throw new FixError(404, 'product_not_in_community', 'Produk tidak lagi termasuk toko binaan komunitas Anda.');
    // Jangan menimpa perubahan merchant/admin lain yang terjadi setelah draf dibuat.
    for (const ch of finalChanges) {
      if (String(row[ch.field] ?? '') !== ch.before) {
        throw new FixError(409, 'product_changed', 'Produk sudah diubah sejak draf dibuat. Minta draf baru.');
      }
    }
    const sets = finalChanges.map((ch, i) => `${ch.field} = $${i + 2}`);
    await c.query(`UPDATE products SET ${sets.join(', ')} WHERE id = $1`, [entry.productId, ...finalChanges.map((ch) => ch.after)]);

    const before = Object.fromEntries(finalChanges.map((ch) => [ch.field, ch.before.slice(0, 500)]));
    const after = Object.fromEntries(finalChanges.map((ch) => [ch.field, ch.after.slice(0, 500)]));
    await c.query('SELECT app_private.audit_write($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, NULL)', [
      'agent.product_fix',
      'product',
      entry.productId,
      entry.storeId,
      actor.communityId,
      JSON.stringify(before),
      JSON.stringify({ ...after, edited_by_user: finalChanges.some((ch, i) => ch.after !== entry.changes[i].after) }),
    ]);

    // Notifikasi ke merchant (tipe curation_result yang sudah ada; gagal notifikasi tidak membatalkan perubahan).
    try {
      await c.query('SAVEPOINT notify_fix');
      const comm = await c.query('SELECT name FROM communities WHERE id = $1', [actor.communityId]);
      const product = finalChanges.find((ch) => ch.field === 'name')?.after || row.name || '-';
      await c.query(
        `SELECT app_private.notify_user(app_private.store_owner($1), 'curation_result', 'Produk diperbarui oleh komunitas', $2, 'produk', $1, $3::jsonb)`,
        [
          entry.storeId,
          `"${product}" diperbarui oleh ${comm.rows[0]?.name || 'komunitas'}.`.slice(0, 500),
          JSON.stringify({
            kind: 'product_fix',
            product,
            product_id: entry.productId,
            fields: finalChanges.map((ch) => ch.field),
            photo_missing: entry.photoMissing,
            community: comm.rows[0]?.name || null,
          }),
        ]
      );
      await c.query('RELEASE SAVEPOINT notify_fix');
      notified = true;
    } catch (err: any) {
      await c.query('ROLLBACK TO SAVEPOINT notify_fix');
      console.warn('[product fix] notifikasi merchant gagal:', err?.message);
    }
  });
  return { applied: finalChanges.map((ch) => ch.field), notified };
}

export function cancelProductFix(actor: { userId: string }, token: string): void {
  const entry = pendingFixes.get(token);
  if (entry && entry.userId === actor.userId) pendingFixes.delete(token);
}

/** Router: /api/community/assistant/fixes/:token/(apply|cancel). Sesi & peran dicek lewat `requireProductStaff`. */
export function createProductFixRouter(
  requireProductStaff: (req: Request, res: Response) => Promise<{ userId: string; communityId: string } | null>,
  hitLimit: (key: string, limit: number) => boolean
) {
  const router = Router();
  const fail = (res: Response, status: number, code: string, message: string) =>
    res.status(status).json({ success: false, code, error: message, message });

  router.post('/fixes/:token/apply', async (req: Request, res: Response) => {
    const actor = await requireProductStaff(req, res);
    if (!actor) return;
    const token = String(req.params.token || '');
    if (!TOKEN_RE.test(token)) return fail(res, 400, 'invalid_input', 'Token tidak valid.');
    if (hitLimit(`product-fix:${actor.userId}`, APPLY_LIMIT_PER_MIN)) return fail(res, 429, 'rate_limited', 'Terlalu banyak permintaan.');
    const body = req.body?.edited && typeof req.body.edited === 'object' ? req.body.edited : {};
    const edited: Partial<Record<FixField, unknown>> = {};
    for (const f of FIX_FIELDS) if (typeof body[f] === 'string') edited[f] = body[f];
    try {
      return res.json({ success: true, ...(await applyProductFix(actor, token, edited)) });
    } catch (err: any) {
      if (err instanceof FixError) return fail(res, err.status, err.code, err.message);
      console.error('[product fix] gagal menerapkan:', err?.message);
      return fail(res, 500, 'apply_failed', 'Perbaikan produk gagal diterapkan.');
    }
  });

  router.post('/fixes/:token/cancel', async (req: Request, res: Response) => {
    const actor = await requireProductStaff(req, res);
    if (!actor) return;
    const token = String(req.params.token || '');
    if (!TOKEN_RE.test(token)) return fail(res, 400, 'invalid_input', 'Token tidak valid.');
    cancelProductFix(actor, token);
    return res.json({ success: true });
  });

  return router;
}
