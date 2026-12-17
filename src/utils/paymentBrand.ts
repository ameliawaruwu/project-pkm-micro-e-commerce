/**
 * Pembayaran platform LapakQ hanya lewat Kroomoney. Teks lama yang tersimpan di database
 * (fitur paket, label invoice) masih bisa menyebut Midtrans/Duitku; tampilkan sebagai Kroomoney.
 */
export const toKroomoneyLabel = (text: string): string =>
  typeof text === 'string' ? text.replace(/\b(?:Midtrans|Duitku)\b/gi, 'Kroomoney') : text;
