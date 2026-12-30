-- Hapus alur paket langganan (billing plan). Penagihan UMKM kini bulanan berdasarkan omset,
-- jadi tabel paket & langganan toko tidak dipakai lagi.
--
-- TERAPKAN SETELAH kode baru live (rilis yang tidak lagi membaca/menulis tabel ini).
-- Saat dibuat: billing_plans 5 baris, store_subscriptions 0 baris. Kolom stores.plan TIDAK dihapus.
-- Tidak memakai CASCADE agar tidak ada objek lain yang ikut terhapus tanpa disadari.

-- 1. Trigger & fungsi audit khusus langganan
DROP TRIGGER IF EXISTS trg_audit_subscriptions ON public.store_subscriptions;
DROP FUNCTION IF EXISTS app_private.trg_audit_subscriptions();

-- 2. Tabel (store_subscriptions punya FK ke billing_plans, jadi dihapus lebih dulu).
--    Policy RLS dan trigger ID ikut terhapus bersama tabelnya.
DROP TABLE IF EXISTS public.store_subscriptions;
DROP TABLE IF EXISTS public.billing_plans;

-- 3. Sequence ID (SUB-/PLN-). Cabang 'store_subscriptions'/'billing_plans' di get_next_id()
--    tidak dipanggil lagi oleh aplikasi.
DROP SEQUENCE IF EXISTS public.seq_store_subscriptions_id;
DROP SEQUENCE IF EXISTS public.seq_billing_plans_id;
