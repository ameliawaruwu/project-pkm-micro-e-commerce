import { sessionHeaders } from './supabaseClient';
import type { CurationStatus } from './curationService';

/**
 * Asisten Belanja Komunitas (Modul Komunitas) — POST /api/community/assistant/chat.
 * Hanya untuk Sub-Admin Utama & Sub-Admin Produk. Lihat backend/communityAssistant.ts.
 */

export interface AssistantProposal {
  productId: string;
  productName: string;
  storeName: string | null;
  status: CurationStatus;
  note: string | null;
  isFeatured: boolean;
}

export interface AssistantRecItem {
  id: string;
  name: string;
  storeName: string | null;
  category: string | null;
  price: number;
  stock: number;
  imageUrl: string | null;
  curationStatus: CurationStatus | null;
  isFeatured: boolean;
}

export interface AssistantRecommendation {
  title: string;
  reason: string | null;
  items: AssistantRecItem[];
  total: number;
}

export type ProductFixField = 'name' | 'description' | 'category';

/** Dikirim setelah draf perbaikan diterapkan; tab Produk & Kurasi yang terbuka memuat ulang datanya. */
export const PRODUCTS_CHANGED_EVENT = 'lapakq:products-changed';

/** Draf perbaikan produk dari agen (Sub-Admin Produk). Belum mengubah data sampai "Terapkan". */
export interface AssistantProductFix {
  token: string;
  productId: string;
  productName: string;
  storeName: string | null;
  changes: { field: ProductFixField; before: string; after: string }[];
  photoMissing: boolean;
  reason: string | null;
  expiresAt: string;
  /** Status lokal kartu (disimpan bersama riwayat chat). */
  state?: 'pending' | 'applied' | 'cancelled' | 'expired';
}

/** Batas panjang tiap kolom (sama dengan server, backend/productFixActions.ts). */
export const PRODUCT_FIX_LIMITS: Record<ProductFixField, { min: number; max: number }> = {
  name: { min: 4, max: 120 },
  description: { min: 40, max: 3000 },
  category: { min: 2, max: 60 },
};

export function productFixFieldLabel(field: ProductFixField, isEn: boolean): string {
  const map: Record<ProductFixField, [string, string]> = {
    name: ['Nama produk', 'Product name'],
    description: ['Deskripsi', 'Description'],
    category: ['Kategori', 'Category'],
  };
  return isEn ? map[field][1] : map[field][0];
}

/** Jumlah data pribadi yang disamarkan server dari pertanyaan terakhir. */
export interface AssistantMaskCounts {
  email: number;
  phone: number;
  nik: number;
  account: number;
}

export interface AssistantMessage {
  role: 'user' | 'assistant';
  text: string;
  /** Pesan pengguna yang data pribadinya disamarkan sebelum dikirim ke AI. */
  masked?: AssistantMaskCounts;
  toolCalls?: { name: string; ok: boolean }[];
  proposals?: AssistantProposal[];
  recommendations?: AssistantRecommendation[];
  fixes?: AssistantProductFix[];
}

export class AssistantError extends Error {
  constructor(public code: string, public status: number, message: string) {
    super(message);
  }
}

export function assistantErrorText(err: unknown, isEn: boolean): string {
  const code = err instanceof AssistantError ? err.code : 'network';
  const map: Record<string, [string, string]> = {
    forbidden: ['Asisten Belanja hanya untuk Sub-Admin Utama dan Sub-Admin Produk.', 'The Shopping Assistant is only for General and Product Admins.'],
    rate_limited: ['Terlalu banyak pertanyaan. Coba lagi sebentar lagi.', 'Too many questions. Please try again shortly.'],
    invalid_input: ['Pertanyaan kosong.', 'The question is empty.'],
    agent_not_configured: ['Asisten AI belum dikonfigurasi di server. Hubungi pengelola LapakQ.', 'The AI assistant is not configured on the server. Please contact the LapakQ team.'],
    agent_error: ['Asisten AI sedang tidak dapat dihubungi.', 'The AI assistant is currently unreachable.'],
    agent_timeout: ['Asisten AI terlalu lama menjawab. Coba pertanyaan yang lebih spesifik.', 'The AI assistant took too long to answer. Try a more specific question.'],
    agent_quota: ['Kuota harian Asisten AI sudah habis. Coba lagi nanti atau hubungi pengelola LapakQ.', 'The AI assistant has reached its daily quota. Try again later or contact the LapakQ team.'],
    agent_no_answer: ['Asisten tidak menghasilkan jawaban.', 'The assistant produced no answer.'],
    http_401: ['Sesi login berakhir. Silakan masuk kembali.', 'Your session expired. Please sign in again.'],
    http_429: ['Terlalu banyak permintaan. Coba lagi sebentar lagi.', 'Too many requests. Please try again shortly.'],
    http_502: ['Server sedang sibuk atau dimuat ulang. Coba lagi sebentar lagi.', 'The server is busy or restarting. Please try again shortly.'],
    http_503: ['Server sedang sibuk atau dimuat ulang. Coba lagi sebentar lagi.', 'The server is busy or restarting. Please try again shortly.'],
    http_504: ['Asisten AI terlalu lama menjawab. Coba pertanyaan yang lebih spesifik.', 'The AI assistant took too long to answer. Try a more specific question.'],
    http_524: ['Asisten AI terlalu lama menjawab. Coba pertanyaan yang lebih spesifik.', 'The AI assistant took too long to answer. Try a more specific question.'],
    http_404: ['Layanan Asisten Belanja belum tersedia di server.', 'The Shopping Assistant service is not available on the server yet.'],
    fix_expired: ['Draf perbaikan sudah kedaluwarsa (15 menit). Minta draf baru ke asisten.', 'The fix draft has expired (15 minutes). Ask the assistant for a new draft.'],
    product_changed: ['Produk sudah diubah sejak draf dibuat. Minta draf baru ke asisten.', 'The product changed after the draft was made. Ask the assistant for a new draft.'],
    product_not_in_community: ['Produk tidak lagi termasuk toko binaan komunitas Anda.', 'This product no longer belongs to a member store of your community.'],
    invalid_value: ['Isi perbaikan belum sesuai: periksa panjang nama (4–120), deskripsi (40–3000), dan kategori (2–60, bukan "Umum").', 'The fix is not valid: check the name (4–120), description (40–3000), and category (2–60, not "General") lengths.'],
    apply_failed: ['Perbaikan produk gagal diterapkan. Coba lagi.', 'The product fix could not be applied. Please try again.'],
  };
  const hit = map[code];
  if (hit) return isEn ? hit[1] : hit[0];
  // Sertakan kode HTTP agar penyebab (mis. 500, 502, 524) langsung terlihat.
  const status = err instanceof AssistantError && err.status ? err.status : 0;
  if (status) {
    return isEn
      ? `Request failed (HTTP ${status}). Please try again.`
      : `Permintaan gagal (HTTP ${status}). Silakan coba lagi.`;
  }
  return isEn
    ? 'Request failed: could not reach the server. Please try again.'
    : 'Permintaan gagal: server tidak dapat dihubungi. Silakan coba lagi.';
}

/** Keterangan dua bahasa untuk data pribadi yang disamarkan. */
export function maskedNoteText(c: AssistantMaskCounts, isEn: boolean): string {
  const parts: string[] = [];
  if (c.email) parts.push(isEn ? 'email' : 'email');
  if (c.phone) parts.push(isEn ? 'phone number' : 'nomor HP');
  if (c.nik) parts.push(isEn ? 'ID number (NIK)' : 'NIK');
  if (c.account) parts.push(isEn ? 'account/card number' : 'nomor rekening/kartu');
  const list = parts.join(', ');
  return isEn
    ? `Personal data (${list}) was hidden before being sent to the AI. The assistant does not need personal data.`
    : `Data pribadi (${list}) disamarkan sebelum dikirim ke AI. Asisten tidak memerlukan data pribadi.`;
}

/** Label dua bahasa untuk nama tool (sumber data) yang dipakai agen. */
export function assistantToolLabel(name: string, isEn: boolean): string {
  const map: Record<string, [string, string]> = {
    search_products: ['Pencarian produk', 'Product search'],
    get_product_detail: ['Detail produk', 'Product details'],
    check_product_quality: ['Cek kelengkapan', 'Completeness check'],
    get_curation_summary: ['Ringkasan kurasi', 'Curation summary'],
    list_categories: ['Kategori produk', 'Product categories'],
    recommend_products: ['Daftar rekomendasi', 'Recommendation list'],
    propose_curation: ['Usulan kurasi', 'Curation proposal'],
    draft_product_fix: ['Draf perbaikan produk', 'Product fix draft'],
  };
  const hit = map[name];
  return hit ? (isEn ? hit[1] : hit[0]) : name;
}

export const communityAssistantService = {
  async chat(
    messages: AssistantMessage[],
    language: 'id' | 'en'
  ): Promise<{
    reply: string;
    toolCalls: AssistantMessage['toolCalls'];
    proposals: AssistantProposal[];
    recommendations: AssistantRecommendation[];
    fixes: AssistantProductFix[];
    maskedQuestion?: string;
    masked?: AssistantMaskCounts;
  }> {
    const res = await fetch('/api/community/assistant/chat', {
      method: 'POST',
      headers: sessionHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ language, messages: messages.map((m) => ({ role: m.role, text: m.text })) }),
    });
    let json: any = null;
    try {
      json = await res.json();
    } catch {
      // bukan JSON
    }
    if (!res.ok || !json?.success) {
      throw new AssistantError(json?.code || `http_${res.status}`, res.status, json?.message || `HTTP ${res.status}`);
    }
    return {
      reply: String(json.reply || ''),
      toolCalls: Array.isArray(json.toolCalls) ? json.toolCalls : [],
      proposals: Array.isArray(json.proposals) ? json.proposals : [],
      recommendations: Array.isArray(json.recommendations) ? json.recommendations : [],
      fixes: Array.isArray(json.fixes) ? json.fixes.map((f: AssistantProductFix) => ({ ...f, state: 'pending' as const })) : [],
      maskedQuestion: typeof json.maskedQuestion === 'string' ? json.maskedQuestion : undefined,
      masked: json.masked && typeof json.masked === 'object' ? json.masked : undefined,
    };
  },

  /** Terapkan draf perbaikan produk (opsional dengan teks hasil sunting). */
  async applyFix(token: string, edited: Partial<Record<ProductFixField, string>>): Promise<{ applied: ProductFixField[]; notified: boolean }> {
    const json = await postFix(`/api/community/assistant/fixes/${encodeURIComponent(token)}/apply`, { edited });
    return { applied: Array.isArray(json.applied) ? json.applied : [], notified: !!json.notified };
  },

  async cancelFix(token: string): Promise<void> {
    await postFix(`/api/community/assistant/fixes/${encodeURIComponent(token)}/cancel`, {});
  },
};

async function postFix(url: string, body: unknown): Promise<any> {
  const res = await fetch(url, {
    method: 'POST',
    headers: sessionHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body),
  });
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // bukan JSON
  }
  if (!res.ok || !json?.success) {
    throw new AssistantError(json?.code || `http_${res.status}`, res.status, json?.message || `HTTP ${res.status}`);
  }
  return json;
}
