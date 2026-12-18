/**
 * Penyamar data pribadi untuk agen AI: Asisten Belanja Komunitas (backend/communityAssistant.ts)
 * dan agen Modul Pengelola (backend/governanceAgent.ts).
 * Dipisah ke file sendiri (tanpa import database/AI) agar bisa dites:
 *   npx tsx --test backend/personalDataMask.test.ts
 */
// Asisten tidak membutuhkan data pribadi. Bila pengguna tidak sengaja mengetik email, nomor HP,
// NIK, atau nomor rekening/kartu, nilainya disamarkan di SERVER sebelum dikirim ke model AI.
// Urutan penting: NIK (16 digit) & nomor HP diperiksa sebelum deretan angka panjang umum.
export type MaskKind = 'email' | 'phone' | 'nik' | 'account';
export type MaskCounts = Record<MaskKind, number>;

const MASK_RULES: { kind: MaskKind; re: RegExp; label: string }[] = [
  { kind: 'email', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, label: '[EMAIL DISAMARKAN]' },
  { kind: 'nik', re: /(?<![\d])\d{16}(?![\d])/g, label: '[NIK DISAMARKAN]' },
  { kind: 'phone', re: /(?<![\w+])(?:\+62|62|0)[\s.-]?8\d(?:[\s.-]?\d){6,11}(?![\d])/g, label: '[NOMOR HP DISAMARKAN]' },
  { kind: 'account', re: /(?<![\d])\d(?:[\s.-]?\d){9,}(?![\d])/g, label: '[NOMOR REKENING/KARTU DISAMARKAN]' },
];

export function maskPersonalData(text: string): { text: string; counts: MaskCounts } {
  const counts: MaskCounts = { email: 0, phone: 0, nik: 0, account: 0 };
  let out = text;
  for (const rule of MASK_RULES) {
    out = out.replace(rule.re, (match) => {
      // Deretan angka berformat harga (mis. 1.500.000.000) bukan rekening: titik ribuan dibiarkan.
      if (rule.kind === 'account' && /^\d{1,3}(?:\.\d{3})+$/.test(match)) return match;
      counts[rule.kind] += 1;
      return rule.label;
    });
  }
  return { text: out, counts };
}


// Penanda peran/instruksi yang sering dipakai untuk menyusupkan perintah lewat teks merchant.
const INJECTION_MARKERS = /<\|[^|]{0,40}\|>|\b(?:system|assistant|model|developer)\s*:/gi;

/** Teks bebas tulisan pengguna/merchant sebelum dikirim ke model: data pribadi disamarkan, penanda peran dinetralkan. */
export function cleanTextForModel(text: string): string {
  return maskPersonalData(text).text.replace(INJECTION_MARKERS, '[...]');
}

/**
 * Bersihkan hanya string di bawah kunci teks bebas (nama, subjek, deskripsi, catatan, alasan, ...).
 * ID, tanggal, dan angka (termasuk total bigint/numeric yang dikirim pg sebagai string) dibiarkan,
 * supaya tidak salah disamarkan sebagai nomor rekening.
 */
const FREE_TEXT_KEY = /(name|subject|description|response|reason|notes?|title|message|detail|text|comment)$/i;

export function sanitizeTextFields(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || typeof value !== 'object' || value instanceof Date) return value;
  if (Array.isArray(value)) return value.map((v) => sanitizeTextFields(v, depth + 1));
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    out[k] = typeof v === 'string' && FREE_TEXT_KEY.test(k) ? cleanTextForModel(v) : sanitizeTextFields(v, depth + 1);
  }
  return out;
}
