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
  declarations: FunctionDeclaration[]
): { final: boolean; config: Pick<GenerateContentConfig, 'tools' | 'toolConfig' | 'abortSignal'> } {
  const elapsed = Date.now() - startedAt;
  const final = round >= maxRounds || elapsed >= FINAL_ANSWER_AFTER_MS;
  const remaining = Math.max(MIN_CALL_MS, AGENT_BUDGET_MS - elapsed);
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
