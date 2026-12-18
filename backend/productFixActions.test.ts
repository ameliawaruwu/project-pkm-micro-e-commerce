/**
 * Tes draf perbaikan produk (Asisten Belanja, Sub-Admin Produk).
 * Jalankan: npx tsx --test backend/productFixActions.test.ts
 * Uji alur penuh dengan database (PGlite): backend/productFixActions.e2e.test.ts
 * Hanya bagian yang tidak butuh database: pembersihan & validasi teks, dan token.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanFixText, validateFixValue, applyProductFix, FixError } from './productFixActions';

test('tag HTML & karakter kontrol dibuang, spasi nama dirapikan', () => {
  assert.equal(cleanFixText('name', '  Keripik <b>Pedas</b>\n  Level 5\u0007 '), 'Keripik Pedas Level 5');
  assert.equal(cleanFixText('description', 'Baris satu  \n\n\n\nBaris <script>x</script>dua'), 'Baris satu\n\nBaris xdua');
});

test('batas panjang tiap kolom ditegakkan', () => {
  assert.equal(validateFixValue('name', 'Abc'), 'name_too_short');
  assert.equal(validateFixValue('name', 'Kopi Arabika'), null);
  assert.equal(validateFixValue('name', 'x'.repeat(121)), 'name_too_long');
  assert.equal(validateFixValue('description', 'terlalu pendek'), 'description_too_short');
  assert.equal(validateFixValue('description', 'd'.repeat(40)), null);
  assert.equal(validateFixValue('description', 'd'.repeat(3001)), 'description_too_long');
  assert.equal(validateFixValue('category', 'Makanan Ringan'), null);
});

test('kategori generik ditolak', () => {
  for (const c of ['Umum', 'lainnya', 'Other', 'GENERAL']) assert.equal(validateFixValue('category', c), 'category_too_generic', c);
});

test('token tidak dikenal ditolak sebelum menyentuh database', async () => {
  await assert.rejects(
    applyProductFix({ userId: 'u1', communityId: 'c1' }, 'tokenyangtidakadasamasekali'),
    (err: unknown) => err instanceof FixError && err.status === 404 && err.code === 'fix_expired'
  );
});
