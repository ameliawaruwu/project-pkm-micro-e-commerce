/**
 * Anggaran waktu agen AI (Gemini function calling).
 *
 * Tanpa batas, model bisa memanggil tool berulang kali (terukur 7 putaran / 110 detik) sehingga
 * melewati batas respons Cloudflare (100 detik) dan browser tidak pernah menerima jawaban.
 * - Setelah FINAL_ANSWER_AFTER_MS atau putaran terakhir, tool dimatikan (mode NONE) supaya model
 *   wajib menjawab dengan teks dari data yang sudah terkumpul.
 * - Setiap panggilan model dibatalkan bila melewati sisa AGENT_BUDGET_MS.
 */
import { FunctionCallingConfigMode, type FunctionDeclaration, type GenerateContentConfig } from '@google/genai';

export const AGENT_BUDGET_MS = 80_000;
export const FINAL_ANSWER_AFTER_MS = 40_000;
const MIN_CALL_MS = 15_000;

export function agentRoundConfig(
  startedAt: number,
  round: number,
  maxRounds: number,
  declarations: FunctionDeclaration[],
  /** Batas waktu satu panggilan (dipakai untuk model utama agar cepat pindah ke model cadangan). */
  capMs?: number
): { final: boolean; config: Pick<GenerateContentConfig, 'tools' | 'toolConfig' | 'abortSignal'> } {
  const elapsed = Date.now() - startedAt;
  const final = round >= maxRounds || elapsed >= FINAL_ANSWER_AFTER_MS;
  const remaining = Math.min(capMs ?? Infinity, Math.max(MIN_CALL_MS, AGENT_BUDGET_MS - elapsed));
  return {
    final,
    config: {
      // Deklarasi tool tetap dikirim agar riwayat functionCall/functionResponse valid; mode NONE melarang panggilan baru.
      tools: [{ functionDeclarations: declarations }],
      toolConfig: final ? { functionCallingConfig: { mode: FunctionCallingConfigMode.NONE } } : undefined,
      abortSignal: AbortSignal.timeout(remaining),
    },
  };
}

/** Panggilan model dibatalkan karena anggaran waktu habis. */
export const isAgentTimeout = (err: any) =>
  err?.name === 'TimeoutError' || err?.name === 'AbortError' || /\babort(ed)?\b/i.test(String(err?.message || ''));

/** Instruksi tambahan di putaran terakhir. */
export const FINAL_ROUND_NOTE =
  'Batas waktu/putaran tercapai: JANGAN memanggil tool lagi. Jawab sekarang dari data yang sudah ada; bila datanya belum cukup, katakan apa yang sudah ditemukan dan sarankan pertanyaan yang lebih spesifik.';

/** Gangguan jaringan/server sesaat (bukan kesalahan permintaan) yang layak dicoba ulang sekali. */
const isTransient = (err: any) =>
  !isAgentTimeout(err) &&
  (/fetch failed|ECONNRESET|ETIMEDOUT|EAI_AGAIN|socket hang up/i.test(`${err?.message} ${err?.cause?.code || ''}`) ||
    [500, 502, 503].includes(Number(err?.status)));

/**
 * Jalankan satu panggilan model; bila gagal karena gangguan sesaat dan anggaran waktu masih cukup,
 * coba ulang sekali (panggilan model tidak punya efek samping).
 */
export async function withTransientRetry<T>(startedAt: number, call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (err) {
    if (!isTransient(err) || Date.now() - startedAt > AGENT_BUDGET_MS - MIN_CALL_MS * 2) throw err;
    await new Promise((r) => setTimeout(r, 800));
    return call();
  }
}

/** Kuota Gemini habis (HTTP 429 / RESOURCE_EXHAUSTED), mis. batas harian paket gratis. */
export const isQuotaExceeded = (err: any) =>
  Number(err?.status) === 429 || /RESOURCE_EXHAUSTED|"code":\s*429/.test(String(err?.message || ''));

// ---------------------------------------------------------------------------
// Model cadangan
// ---------------------------------------------------------------------------
// Model utama (GEMINI_MODEL, default gemini-3.5-flash) bisa sangat lambat atau menolak dengan 503
// "high demand" (terukur 52 dtk untuk satu jawaban pendek). Bila itu terjadi, agen pindah ke
// model cadangan (GEMINI_FALLBACK_MODEL, default gemini-3.5-flash-lite, ~1 dtk) dalam permintaan
// yang sama, dan permintaan berikutnya langsung memakai cadangan selama PRIMARY_COOLDOWN_MS (15 menit).

const PRIMARY_CALL_MS = 12_000;
const PRIMARY_COOLDOWN_MS = 15 * 60_000;
let primaryDownUntil = 0;

export const primaryModel = () => (process.env.GEMINI_MODEL || 'gemini-3.5-flash').trim();
export const fallbackModel = () => (process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite').trim();

/** Model yang dipakai satu percakapan agen; bisa berubah ke cadangan di tengah jalan. */
export type ModelState = { model: string };

export function newModelState(): ModelState {
  const primary = primaryModel();
  const fallback = fallbackModel();
  return { model: fallback && fallback !== primary && Date.now() < primaryDownUntil ? fallback : primary };
}

/**
 * Satu panggilan model dengan cadangan: model utama dibatasi PRIMARY_CALL_MS; bila lambat,
 * 503/500, gangguan jaringan, atau kuota habis, panggilan diulang dengan model cadangan.
 */
export async function callModel<T>(
  startedAt: number,
  state: ModelState,
  call: (model: string, capMs?: number) => Promise<T>
): Promise<T> {
  const fallback = fallbackModel();
  if (!fallback || state.model === fallback) return withTransientRetry(startedAt, () => call(state.model));
  try {
    return await call(state.model, PRIMARY_CALL_MS);
  } catch (err: any) {
    const budgetLeft = AGENT_BUDGET_MS - (Date.now() - startedAt);
    const switchable = isTransient(err) || isAgentTimeout(err) || isQuotaExceeded(err);
    if (!switchable || budgetLeft < MIN_CALL_MS) throw err;
    const why = isQuotaExceeded(err) ? 'kuota habis' : isAgentTimeout(err) ? 'terlalu lambat' : `status ${err?.status || 'jaringan'}`;
    console.warn(`[agent] model ${state.model} gagal (${why}), pindah ke ${fallback}`);
    primaryDownUntil = Date.now() + PRIMARY_COOLDOWN_MS;
    state.model = fallback;
    return withTransientRetry(startedAt, () => call(fallback));
  }
}
