-- Pembayaran platform LapakQ hanya lewat Kroomoney: ganti sebutan Midtrans/Duitku di teks fitur paket.
-- Hanya mengubah teks tampilan (billing_plans.features); harga/hak paket tidak berubah. Idempoten.
UPDATE public.billing_plans bp
   SET features = sub.new_features,
       updated_at = now()
  FROM (
    SELECT id,
           jsonb_agg(regexp_replace(f, '(Midtrans|Duitku)', 'Kroomoney', 'gi') ORDER BY ord) AS new_features
      FROM public.billing_plans,
           jsonb_array_elements_text(features::jsonb) WITH ORDINALITY AS t(f, ord)
     WHERE jsonb_typeof(features::jsonb) = 'array'
     GROUP BY id
  ) sub
 WHERE bp.id = sub.id
   AND bp.features::text ~* '(midtrans|duitku)';
