import { sessionHeaders } from './supabaseClient';

/** Asisten Agentic AI merchant (/api/merchant/agent). */

export type MerchantAgentAction = 'update_stock' | 'update_price' | 'update_description';

export interface MerchantAgentProposal {
  actionType: MerchantAgentAction;
  productId: string;
  productName: string;
  currentValue: number | string | null;
  newValue: number | string;
  rationale: string;
  /** Diisi di browser setelah merchant menekan Terapkan / Abaikan. */
  state?: 'applied' | 'dismissed';
}

export interface MerchantAgentMessage {
  role: 'user' | 'assistant';
  text: string;
  toolCalls?: { name: string; ok: boolean }[];
  proposals?: MerchantAgentProposal[];
}

export class MerchantAgentError extends Error {
  constructor(public code: string, public status: number, message: string) {
    super(message);
  }
}

async function post<T = any>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/merchant/agent${path}`, {
      method: 'POST',
      headers: sessionHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(body),
    });
  } catch {
    throw new MerchantAgentError('network', 0, 'network');
  }
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    // bukan JSON
  }
  if (!res.ok || !json?.success) {
    throw new MerchantAgentError(json?.code || `http_${res.status}`, res.status, json?.message || `HTTP ${res.status}`);
  }
  return json as T;
}

export const merchantAgentService = {
  chat(storeId: string, messages: MerchantAgentMessage[], language: 'id' | 'en') {
    return post<{ reply: string; toolCalls: MerchantAgentMessage['toolCalls']; proposals: MerchantAgentProposal[] }>('/chat', {
      storeId,
      language,
      messages: messages.map((m) => ({ role: m.role, text: m.text })),
    });
  },
  apply(storeId: string, p: MerchantAgentProposal) {
    return post('/apply', { storeId, actionType: p.actionType, productId: p.productId, newValue: p.newValue });
  },
};

/** Pesan galat dua bahasa dari kode backend. */
export function merchantAgentErrorText(err: unknown, isEn: boolean): string {
  const code = err instanceof MerchantAgentError ? err.code : 'network';
  const map: Record<string, [string, string]> = {
    rate_limited: ['Terlalu banyak permintaan. Coba lagi sebentar lagi.', 'Too many requests. Please try again shortly.'],
    agent_not_configured: ['Asisten AI belum dikonfigurasi di server (GEMINI_API_KEY).', 'The AI assistant is not configured on the server (GEMINI_API_KEY).'],
    agent_error: ['Asisten AI sedang tidak dapat dihubungi.', 'The AI assistant is currently unreachable.'],
    agent_no_answer: ['Asisten tidak menghasilkan jawaban.', 'The assistant produced no answer.'],
    agent_timeout: ['Asisten AI terlalu lama menjawab. Coba pertanyaan yang lebih spesifik.', 'The AI assistant took too long to answer. Try a more specific question.'],
    agent_quota: ['Kuota harian Asisten AI sudah habis. Coba lagi nanti atau hubungi pengelola LapakQ.', 'The AI assistant has reached its daily quota. Try again later or contact the LapakQ team.'],
    http_502: ['Server sedang sibuk atau dimuat ulang. Coba lagi sebentar lagi.', 'The server is busy or restarting. Please try again shortly.'],
    http_503: ['Server sedang sibuk atau dimuat ulang. Coba lagi sebentar lagi.', 'The server is busy or restarting. Please try again shortly.'],
    http_504: ['Asisten AI terlalu lama menjawab. Coba pertanyaan yang lebih spesifik.', 'The AI assistant took too long to answer. Try a more specific question.'],
    http_524: ['Asisten AI terlalu lama menjawab. Coba pertanyaan yang lebih spesifik.', 'The AI assistant took too long to answer. Try a more specific question.'],
    product_not_found: ['Produk tidak ditemukan atau sudah dihapus.', 'The product was not found or has been deleted.'],
    invalid_number: ['Nilai usulan tidak valid.', 'The proposed value is invalid.'],
    stock_out_of_range: ['Stok di luar batas yang diizinkan.', 'Stock is out of the allowed range.'],
    price_out_of_range: ['Harga di luar batas yang diizinkan.', 'Price is out of the allowed range.'],
    description_too_short: ['Deskripsi terlalu pendek.', 'The description is too short.'],
    apply_failed: ['Perubahan gagal disimpan.', 'The change could not be saved.'],
    network: ['Tidak dapat terhubung ke server.', 'Cannot reach the server.'],
    http_401: ['Sesi login berakhir. Silakan masuk kembali.', 'Your session expired. Please sign in again.'],
    http_403: ['Anda tidak berhak mengelola toko ini.', 'You are not allowed to manage this store.'],
  };
  const hit = map[code];
  if (hit) return isEn ? hit[1] : hit[0];
  return isEn ? 'Request failed. Please try again.' : 'Permintaan gagal. Silakan coba lagi.';
}
