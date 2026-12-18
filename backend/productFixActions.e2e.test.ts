/**
 * Uji alur penuh draf perbaikan produk (Asisten Belanja → "Terapkan") dengan PostgreSQL di dalam
 * proses (PGlite) + server HTTP Express sungguhan. Tidak butuh database/kunci API sungguhan.
 * Skema di bawah meniru tabel & fungsi produksi yang dipakai fitur ini (bukan skema lengkap).
 * Jalankan: npx tsx --test backend/productFixActions.e2e.test.ts
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import type { AddressInfo } from 'net';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();

// --- Skema minimal yang meniru tabel/fungsi produksi yang dipakai fitur ini ---
const SCHEMA = `
CREATE TABLE communities (id text PRIMARY KEY, name text);
CREATE TABLE stores (id text PRIMARY KEY, name text, user_id text, community_id text,
  is_suspended boolean DEFAULT false, is_published boolean DEFAULT true);
CREATE TABLE store_communities (store_id text, community_id text);
CREATE TABLE products (id text PRIMARY KEY, store_id text, name text, category text, price numeric,
  stock int, status text, description text, image_url text, images jsonb, created_at timestamptz DEFAULT now());
CREATE SCHEMA app_private;
CREATE TABLE audit_calls (action text, entity_id text, store_id text, community_id text, before_data jsonb, after_data jsonb,
  actor text, source text);
CREATE TABLE notify_calls (user_id text, type text, title text, body text, link text, store_id text, data jsonb);
CREATE FUNCTION app_private.audit_write(p_action text, p_entity_type text, p_entity_id text, p_store_id text, p_community_id text,
  p_before jsonb, p_after jsonb, p_reason text DEFAULT NULL) RETURNS void LANGUAGE sql AS $$
  INSERT INTO audit_calls VALUES (p_action, p_entity_id, p_store_id, p_community_id, p_before, p_after,
    current_setting('lapakq.actor_id', true), current_setting('lapakq.audit_source', true)); $$;
CREATE FUNCTION app_private.store_owner(p text) RETURNS text LANGUAGE sql AS $$ SELECT user_id FROM stores WHERE id = p $$;
CREATE FUNCTION app_private.notify_user(p_user_id text, p_type text, p_title text, p_body text, p_link text,
  p_store_id text DEFAULT NULL, p_data jsonb DEFAULT '{}'::jsonb) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  IF p_user_id = 'u-broken' THEN RAISE EXCEPTION 'notify gagal (simulasi)'; END IF;
  INSERT INTO notify_calls VALUES (p_user_id, p_type, p_title, p_body, p_link, p_store_id, p_data);
END $$;

INSERT INTO communities VALUES ('c1', 'Komunitas Kopi Bandung'), ('c2', 'Komunitas Lain');
INSERT INTO stores (id, name, user_id, community_id) VALUES
  ('s1', 'Toko Sari Jaya', 'u-merchant1', 'c1'),
  ('s2', 'Toko Anggota Tambahan', 'u-merchant2', NULL),
  ('s3', 'Toko Komunitas Lain', 'u-merchant3', 'c2'),
  ('s4', 'Toko Notif Rusak', 'u-broken', 'c1');
INSERT INTO store_communities VALUES ('s2', 'c1');
INSERT INTO products (id, store_id, name, category, price, stock, status, description, image_url, images) VALUES
  ('p1', 's1', 'Kripik', 'Umum', 15000, 10, 'Aktif', '', NULL, '[]'),
  ('p2', 's2', 'Kopi Arabika', 'Minuman', 50000, 5, 'Aktif', 'Pendek', 'https://x/img.jpg', '[]'),
  ('p3', 's3', 'Produk Lain', 'Umum', 10000, 1, 'Aktif', '', NULL, '[]'),
  ('p4', 's4', 'Sambal', 'Umum', 20000, 3, 'Aktif', '', NULL, '[]');
`;

// --- Adaptor: pool pg proyek diarahkan ke PGlite ---
let mod: typeof import('./productFixActions');
let assistant: typeof import('./communityAssistant');
let base = '';
let server: any;

const DESC_OK = 'Keripik singkong renyah dengan bumbu gurih, cocok untuk camilan keluarga di rumah.';

before(async () => {
  await db.exec(SCHEMA);
  process.env.DATABASE_URL = 'postgres://tiruan/tidak-dipakai';
  const { pool } = await import('./publicApiController');
  // Satu koneksi PGlite: query berurutan, jadi transaksi aman dalam uji ini.
  const q = async (sql: string, params: unknown[] = []) => {
    const r = await db.query(sql, params as any[]);
    return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length };
  };
  (pool as any).query = q;
  (pool as any).connect = async () => ({ query: q, release() {} });

  mod = await import('./productFixActions');
  assistant = await import('./communityAssistant');

  // Server HTTP sungguhan; sesi disimulasikan lewat header (sessionAuth asli butuh DB sesi).
  const app = express();
  app.use(express.json());
  const users: Record<string, { userId: string; communityId: string; product: boolean }> = {
    produk1: { userId: 'sub-produk-1', communityId: 'c1', product: true },
    produk2: { userId: 'sub-produk-2', communityId: 'c1', product: true },
    utama1: { userId: 'sub-utama-1', communityId: 'c1', product: false },
  };
  let hits = 0;
  app.use(
    '/api/community/assistant',
    mod.createProductFixRouter(async (req, res) => {
      const u = users[String(req.header('x-test-user'))];
      if (!u) {
        res.status(401).json({ success: false, code: 'unauthorized' });
        return null;
      }
      if (!u.product) {
        res.status(403).json({ success: false, code: 'forbidden' });
        return null;
      }
      return { userId: u.userId, communityId: u.communityId };
    }, () => ++hits > 1000)
  );
  server = app.listen(0);
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/community/assistant`;
});

after(() => server?.close());

const post = async (path: string, user: string, body: unknown = {}) => {
  const r = await fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-test-user': user }, body: JSON.stringify(body) });
  return { status: r.status, json: (await r.json()) as any };
};
const product = async (id: string) => (await db.query<any>('SELECT * FROM products WHERE id = $1', [id])).rows[0];
const scope = (role: 'produk' | 'utama', userId = 'sub-produk-1') => ({
  user: { id: userId, role: role === 'produk' ? 'sub_admin_produk' : 'sub_admin_umum', communityId: 'c1' },
  communityId: 'c1',
  isLead: role === 'utama',
  isProduct: role === 'produk',
});
const draft = async (args: Record<string, unknown>, s = scope('produk')) => {
  const out = { proposals: [], recommendations: [], fixes: [] as any[] };
  const result: any = await assistant.runTool(s as any, 'draft_product_fix', args, out as any);
  return { result, fix: out.fixes[0] };
};

test('1. tool agen membuat draf tanpa mengubah produk', async () => {
  const { result, fix } = await draft({ product_id: 'p1', name: 'Keripik Singkong Pedas', description: DESC_OK, category: 'Makanan Ringan', reason: 'Deskripsi kosong' });
  assert.equal(result.drafted, true);
  assert.deepEqual(result.fields, ['name', 'description', 'category']);
  assert.equal(result.photo_missing, true);
  assert.equal(fix.storeName, 'Toko Sari Jaya');
  assert.equal((await product('p1')).name, 'Kripik', 'produk belum boleh berubah sebelum Terapkan');
});

test('2. Terapkan lewat HTTP: produk berubah, audit & notifikasi tercatat, token sekali pakai', async () => {
  const { fix } = await draft({ product_id: 'p1', name: 'Keripik Singkong Pedas', description: DESC_OK, category: 'Makanan Ringan', reason: 'x' });
  const r = await post(`/fixes/${fix.token}/apply`, 'produk1');
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.deepEqual(r.json.applied, ['name', 'description', 'category']);
  assert.equal(r.json.notified, true);

  const p = await product('p1');
  assert.equal(p.name, 'Keripik Singkong Pedas');
  assert.equal(p.description, DESC_OK);
  assert.equal(p.category, 'Makanan Ringan');
  assert.equal(Number(p.price), 15000, 'harga tidak boleh berubah');
  assert.equal(p.stock, 10, 'stok tidak boleh berubah');

  const audit = (await db.query<any>("SELECT * FROM audit_calls WHERE action = 'agent.product_fix'")).rows;
  assert.equal(audit.length, 1);
  assert.equal(audit[0].entity_id, 'p1');
  assert.equal(audit[0].community_id, 'c1');
  assert.equal(audit[0].actor, 'sub-produk-1');
  assert.equal(audit[0].source, 'agent');
  assert.equal(audit[0].before_data.name, 'Kripik');

  const notif = (await db.query<any>('SELECT * FROM notify_calls')).rows;
  assert.equal(notif.length, 1);
  assert.equal(notif[0].user_id, 'u-merchant1');
  assert.equal(notif[0].type, 'curation_result');
  assert.equal(notif[0].data.kind, 'product_fix');
  assert.equal(notif[0].data.photo_missing, true);

  const again = await post(`/fixes/${fix.token}/apply`, 'produk1');
  assert.equal(again.status, 404, 'token tidak boleh dipakai dua kali');
  assert.equal(again.json.code, 'fix_expired');
});

test('3. teks hasil sunting dipakai; sunting tidak valid ditolak dan draf tetap bisa dicoba lagi', async () => {
  const { fix } = await draft({ product_id: 'p2', description: DESC_OK, reason: 'Deskripsi pendek' });
  const bad = await post(`/fixes/${fix.token}/apply`, 'produk1', { edited: { description: 'kependekan' } });
  assert.equal(bad.status, 400);
  assert.equal(bad.json.code, 'invalid_value');
  const edited = 'Kopi arabika pilihan dari kebun anggota komunitas, disangrai sedang dan digiling sesuai pesanan.';
  const ok = await post(`/fixes/${fix.token}/apply`, 'produk1', { edited: { description: edited, name: 'Diabaikan karena tidak ada di draf' } });
  assert.equal(ok.status, 200, JSON.stringify(ok.json));
  const p = await product('p2');
  assert.equal(p.description, edited);
  assert.equal(p.name, 'Kopi Arabika', 'kolom di luar draf tidak boleh berubah');
  const audit = (await db.query<any>("SELECT after_data FROM audit_calls WHERE entity_id = 'p2'")).rows[0];
  assert.equal(audit.after_data.edited_by_user, true);
});

test('4. produk toko binaan lewat keanggotaan tambahan (store_communities) ikut tercakup', async () => {
  const { result } = await draft({ product_id: 'p2', name: 'Kopi Arabika Gayo', reason: 'Nama lebih jelas' });
  assert.equal(result.drafted, true);
});

test('5. produk komunitas lain ditolak', async () => {
  const { result } = await draft({ product_id: 'p3', description: DESC_OK, reason: 'x' });
  assert.equal(result.error, 'product_not_in_community');
});

test('6. Sub-Admin Utama tidak bisa membuat draf maupun menerapkan', async () => {
  const { result } = await draft({ product_id: 'p1', description: DESC_OK, reason: 'x' }, scope('utama', 'sub-utama-1'));
  assert.equal(result.error, 'not_allowed_for_role');
  const { fix } = await draft({ product_id: 'p1', name: 'Keripik Singkong Original', reason: 'x' });
  const r = await post(`/fixes/${fix.token}/apply`, 'utama1');
  assert.equal(r.status, 403);
});

test('7. token milik Sub-Admin lain tidak bisa dipakai', async () => {
  const { fix } = await draft({ product_id: 'p1', name: 'Keripik Singkong Balado', reason: 'x' });
  const r = await post(`/fixes/${fix.token}/apply`, 'produk2');
  assert.equal(r.status, 404);
  assert.equal((await product('p1')).name, 'Keripik Singkong Pedas');
});

test('8. produk diubah merchant setelah draf dibuat → 409, tidak ditimpa', async () => {
  const { fix } = await draft({ product_id: 'p1', name: 'Keripik Singkong Manis', reason: 'x' });
  await db.query("UPDATE products SET name = 'Keripik Buatan Merchant' WHERE id = 'p1'");
  const r = await post(`/fixes/${fix.token}/apply`, 'produk1');
  assert.equal(r.status, 409);
  assert.equal(r.json.code, 'product_changed');
  assert.equal((await product('p1')).name, 'Keripik Buatan Merchant');
});

test('9. toko keluar dari komunitas setelah draf dibuat → ditolak', async () => {
  const { fix } = await draft({ product_id: 'p2', name: 'Kopi Arabika Premium', reason: 'x' });
  await db.query("DELETE FROM store_communities WHERE store_id = 's2'");
  const r = await post(`/fixes/${fix.token}/apply`, 'produk1');
  assert.equal(r.status, 404);
  assert.equal(r.json.code, 'product_not_in_community');
  await db.query("INSERT INTO store_communities VALUES ('s2', 'c1')");
});

test('10. notifikasi gagal tidak membatalkan perubahan produk', async () => {
  const { fix } = await draft({ product_id: 'p4', description: 'Sambal bawang pedas buatan rumahan, cocok untuk teman makan nasi hangat.', reason: 'x' });
  const r = await post(`/fixes/${fix.token}/apply`, 'produk1');
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.notified, false);
  assert.match((await product('p4')).description, /^Sambal bawang/);
  assert.equal((await db.query<any>("SELECT count(*)::int AS n FROM audit_calls WHERE entity_id = 'p4'")).rows[0].n, 1);
});

test('11. nilai tidak valid / generik / tanpa perubahan ditolak saat membuat draf', async () => {
  assert.equal((await draft({ product_id: 'p1', category: 'Umum', reason: 'x' })).result.detail, 'category_too_generic');
  assert.equal((await draft({ product_id: 'p1', description: 'pendek', reason: 'x' })).result.detail, 'description_too_short');
  assert.equal((await draft({ product_id: 'p1', name: 'Keripik Buatan Merchant', reason: 'x' })).result.error, 'no_changes');
  assert.equal((await draft({ product_id: "p1'; DROP TABLE products;--", name: 'Apa Saja', reason: 'x' })).result.error, 'invalid_product_id');
});

test('12. HTML & instruksi titipan di teks agen dibersihkan sebelum disimpan', async () => {
  const { fix } = await draft({ product_id: 'p1', name: '<img src=x onerror=alert(1)>Keripik Renyah', reason: 'x' });
  assert.equal(fix.changes[0].after, 'Keripik Renyah');
});

test('13. Batalkan menghapus draf', async () => {
  const { fix } = await draft({ product_id: 'p1', name: 'Keripik Renyah Gurih', reason: 'x' });
  assert.equal((await post(`/fixes/${fix.token}/cancel`, 'produk1')).status, 200);
  assert.equal((await post(`/fixes/${fix.token}/apply`, 'produk1')).status, 404);
});
