import React, { useEffect, useRef, useState } from 'react';
import { Bot, Send, Loader2, Database, User as UserIcon, ShoppingBag, BadgeCheck, Package, Star, ShieldCheck } from 'lucide-react';
import {
  communityAssistantService,
  assistantErrorText,
  assistantToolLabel,
  maskedNoteText,
  AssistantMessage,
} from '../../../services/communityAssistantService';
import { curationStatusLabel, setCurationDraft } from '../../../services/curationService';
import { formatRupiah } from '../../../utils/formatters';
import { ASSISTANT_CHAT_PREFIX, userScopedKey } from '../../../utils/communityModuleStorage';
import { AdminTab } from '../types';
import { ProductFixCard } from './ProductFixCard';

/**
 * Isi chat Asisten Belanja Komunitas (Modul Komunitas). Dipakai halaman penuh
 * (tab "Asisten Belanja") dan panel kanan dengan riwayat yang sama.
 */
export interface ShoppingAssistantChatProps {
  isEn: boolean;
  language: 'id' | 'en';
  /** Sub-Admin Produk: bantuan kurasi + usulan. Sub-Admin Utama: rekomendasi belanja. */
  canCurate: boolean;
  /** ID user sesi: riwayat disimpan per user agar akun lain di tab yang sama tidak melihatnya. */
  userId?: string;
  onNavigate: (tab: AdminTab) => void;
  variant?: 'page' | 'panel';
  /** Dipanggil setelah "Pakai usulan" (mis. menutup panel). */
  onProposalApplied?: () => void;
  /** Toolbar di atas chat (judul / tombol hapus) yang butuh status percakapan. */
  renderToolbar?: (ctx: { hasMessages: boolean; clear: () => void }) => React.ReactNode;
}

const SYNC_EVENT = 'lapakq:community-assistant-sync';

/** Merender teks jawaban: paragraf, poin "- ", dan **tebal** (gaya sama dengan asisten lain). */
const RichText: React.FC<{ text: string }> = ({ text }) => {
  const inline = (s: string) =>
    s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**') ? (
        <strong key={i}>{part.slice(2, -2)}</strong>
      ) : part.startsWith('`') && part.endsWith('`') && part.length > 1 ? (
        <code key={i} className="px-1 rounded bg-gray-100 text-[11px]">{part.slice(1, -1)}</code>
      ) : (
        <React.Fragment key={i}>{part}</React.Fragment>
      )
    );
  return (
    <div className="space-y-1">
      {text.split('\n').map((line, i) => {
        const t = line.trim();
        if (!t) return <div key={i} className="h-1" />;
        if (/^[-*•]\s+/.test(t)) return <p key={i} className="pl-3 relative before:content-['•'] before:absolute before:left-0">{inline(t.replace(/^[-*•]\s+/, ''))}</p>;
        if (/^#{1,4}\s+/.test(t)) return <p key={i} className="font-semibold">{inline(t.replace(/^#{1,4}\s+/, ''))}</p>;
        return <p key={i}>{inline(t)}</p>;
      })}
    </div>
  );
};

export const ShoppingAssistantChat: React.FC<ShoppingAssistantChatProps> = ({
  isEn,
  language,
  canCurate,
  userId,
  onNavigate,
  variant = 'page',
  onProposalApplied,
  renderToolbar,
}) => {
  // Kunci per user; tanpa ID user riwayat tidak disimpan sama sekali.
  const storageKey = userScopedKey(ASSISTANT_CHAT_PREFIX, userId);
  const [messages, setMessages] = useState<AssistantMessage[]>(() => {
    if (!storageKey) return [];
    try {
      const raw = sessionStorage.getItem(storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(-30) : [];
    } catch {
      return [];
    }
  });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const instanceId = useRef(Math.random().toString(36).slice(2));

  useEffect(() => {
    if (storageKey) {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-30)));
      } catch {}
    }
    window.dispatchEvent(new CustomEvent(SYNC_EVENT, { detail: { from: instanceId.current, userId, messages } }));
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [messages]);

  const suggestions = canCurate
    ? isEn
      ? ['Which products are still incomplete and not yet assessed?', 'Fix product descriptions that are empty or too short.', 'Check the products of one store and propose curation results.']
      : ['Produk mana yang belum lengkap dan belum dinilai?', 'Perbaiki deskripsi produk yang masih kosong atau terlalu pendek.', 'Periksa produk salah satu toko lalu usulkan hasil kurasinya.']
    : isEn
    ? ['Put together 5 community picks to promote this week.', 'Make a gift bundle under Rp100,000 from member stores.', 'How far along is product curation in my community?']
    : ['Susun 5 produk unggulan untuk dipromosikan minggu ini.', 'Buatkan paket hadiah di bawah Rp100.000 dari toko binaan.', 'Sejauh mana kurasi produk di komunitas saya?'];

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    const next: AssistantMessage[] = [...messages, { role: 'user', text: q.slice(0, 2000) }];
    setMessages(next);
    setInput('');
    setBusy(true);
    try {
      const res = await communityAssistantService.chat(next, language);
      setMessages((m) => {
        // Data pribadi disamarkan server: ganti juga di riwayat lokal agar tidak tersimpan/terkirim ulang.
        const updated = [...m];
        const last = updated.length - 1;
        if (res.maskedQuestion && res.masked && last >= 0 && updated[last].role === 'user') {
          updated[last] = { ...updated[last], text: res.maskedQuestion, masked: res.masked };
        }
        return [
          ...updated,
          { role: 'assistant', text: res.reply, toolCalls: res.toolCalls, proposals: res.proposals, recommendations: res.recommendations, fixes: res.fixes },
        ];
      });
    } catch (err) {
      setMessages((m) => [...m, { role: 'assistant', text: `⚠️ ${assistantErrorText(err, isEn)}` }]);
    } finally {
      setBusy(false);
    }
  };

  const applyProposal = (p: NonNullable<AssistantMessage['proposals']>[number]) => {
    setCurationDraft(userId, { productId: p.productId, status: p.status, note: p.note || undefined, isFeatured: p.isFeatured });
    onNavigate('curation');
    onProposalApplied?.();
  };

  /** Produk sudah diperbaiki: buka di Kurasi Produk dengan penilaian tersimpan (tanpa usulan) untuk dinilai ulang. */
  const recurate = (productId: string) => {
    setCurationDraft(userId, { productId });
    onNavigate('curation');
    onProposalApplied?.();
  };

  /** Simpan status kartu draf perbaikan (diterapkan/dibatalkan) di riwayat agar tidak bisa diklik ulang. */
  const setFixState = (msgIndex: number, token: string, state: NonNullable<NonNullable<AssistantMessage['fixes']>[number]['state']>) => {
    setMessages((all) =>
      all.map((m, i) => (i === msgIndex && m.fixes ? { ...m, fixes: m.fixes.map((f) => (f.token === token ? { ...f, state } : f)) } : m))
    );
  };

  // Halaman penuh & panel geser memakai riwayat yang sama (sessionStorage): sinkronkan antar-instans.
  useEffect(() => {
    const onSync = (e: Event) => {
      const detail = (e as CustomEvent<{ from: string; userId?: string; messages: AssistantMessage[] }>).detail;
      if (detail && detail.from !== instanceId.current && detail.userId === userId) setMessages(detail.messages);
    };
    window.addEventListener(SYNC_EVENT, onSync);
    return () => window.removeEventListener(SYNC_EVENT, onSync);
  }, [userId]);

  return (
    <>
      {renderToolbar?.({ hasMessages: messages.length > 0, clear: () => setMessages([]) })}
    <div className={variant === 'panel' ? 'flex flex-col flex-1 min-h-0' : 'bg-white rounded-lg border border-gray-200 shadow-xs flex flex-col min-h-[420px]'}>
      <div className={`flex-1 p-4 space-y-4 overflow-y-auto ${variant === 'panel' ? 'min-h-0' : 'max-h-[60vh]'}`}>
        {messages.length === 0 && (
          <div className="text-center py-8 space-y-3">
            <ShoppingBag className="w-8 h-8 text-[#66000E] mx-auto" />
            <p className="text-sm text-gray-600">
              {canCurate
                ? (isEn ? 'Ask about product quality and curation. Try:' : 'Tanyakan kualitas produk dan kurasi. Coba:')
                : (isEn ? 'Ask for shopping recommendations. Try:' : 'Minta rekomendasi belanja. Coba:')}
            </p>
            <div className={`flex flex-col gap-2 ${variant === 'panel' ? 'items-stretch' : 'items-center'}`}>
              {suggestions.map((s) => (
                <button key={s} onClick={() => send(s)} className={`text-xs px-3 py-1.5 border border-gray-200 hover:bg-gray-50 text-gray-700 cursor-pointer ${variant === 'panel' ? 'rounded-xl text-left' : 'rounded-full'}`}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : ''}`}>
            {m.role === 'assistant' && (
              <div className="w-7 h-7 rounded-full bg-[#66000E] text-white flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4" />
              </div>
            )}
            <div
              className={`${variant === 'panel' ? 'max-w-[90%]' : 'max-w-[85%]'} rounded-xl px-3 py-2 text-xs leading-relaxed ${
                m.role === 'user' ? 'bg-[#66000E] text-white' : 'bg-gray-50 border border-gray-100 text-gray-800'
              }`}
            >
              {m.role === 'user' ? <p className="whitespace-pre-wrap">{m.text}</p> : <RichText text={m.text} />}
              {m.role === 'user' && m.masked && (
                <p className="mt-1.5 pt-1.5 border-t border-white/20 text-[10px] text-white/80 flex items-start gap-1">
                  <ShieldCheck className="w-3 h-3 shrink-0 mt-px" />
                  {maskedNoteText(m.masked, isEn)}
                </p>
              )}

              {/* Daftar rekomendasi: data dari database, bukan teks AI */}
              {m.recommendations && m.recommendations.length > 0 && (
                <div className="mt-2 space-y-2">
                  {m.recommendations.map((rec, ri) => (
                    <div key={ri} className="bg-white border border-gray-200 rounded-lg overflow-hidden">
                      <div className="px-2.5 py-2 border-b border-gray-100">
                        <p className="font-semibold text-gray-900">{rec.title}</p>
                        {rec.reason && <p className="text-[11px] text-gray-500">{rec.reason}</p>}
                      </div>
                      <ul className="divide-y divide-gray-100">
                        {rec.items.map((it) => (
                          <li key={it.id} className="flex items-center gap-2.5 px-2.5 py-2">
                            <div className="w-9 h-9 rounded-md bg-gray-100 border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
                              {it.imageUrl ? (
                                <img src={it.imageUrl} alt={it.name} className="w-full h-full object-cover" />
                              ) : (
                                <Package className="w-4 h-4 text-gray-400" />
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-gray-900 truncate flex items-center gap-1">
                                {it.name}
                                {it.isFeatured && (
                                  <Star className="w-3 h-3 text-amber-500 fill-amber-400 shrink-0" aria-label={isEn ? 'Community pick' : 'Unggulan komunitas'} />
                                )}
                              </p>
                              <p className="text-[10px] text-gray-500 truncate">
                                {it.storeName || '—'} · {curationStatusLabel(it.curationStatus || 'pending', isEn)}
                                {it.stock <= 0 ? (isEn ? ' · out of stock' : ' · stok habis') : ''}
                              </p>
                            </div>
                            <span className="font-semibold text-gray-900 shrink-0">{formatRupiah(it.price)}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="px-2.5 py-1.5 bg-gray-50 flex items-center justify-between text-[11px]">
                        <span className="text-gray-500">{isEn ? `${rec.items.length} products` : `${rec.items.length} produk`}</span>
                        <span className="font-semibold text-gray-900">
                          {isEn ? 'Total' : 'Total'} {formatRupiah(rec.total)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Usulan kurasi (Sub-Admin Produk) */}
              {m.proposals && m.proposals.length > 0 && (
                <div className="mt-2 space-y-1">
                  {m.proposals.map((p, pi) => (
                    <div key={`${p.productId}-${pi}`} className="flex items-center justify-between gap-2 text-[11px] bg-amber-50 border border-amber-200 rounded p-2">
                      <span className="min-w-0">
                        <strong>{isEn ? 'Curation proposal' : 'Usulan kurasi'}:</strong>{' '}
                        {p.productName}
                        {p.storeName ? ` · ${p.storeName}` : ''} → {curationStatusLabel(p.status, isEn)}
                        {p.isFeatured ? (isEn ? ' · community pick' : ' · unggulan') : ''}
                        {p.note && <span className="block text-gray-600 truncate">{p.note}</span>}
                      </span>
                      {canCurate && (
                        <button onClick={() => applyProposal(p)} className="font-semibold text-[#66000E] flex items-center gap-1 shrink-0 cursor-pointer">
                          <BadgeCheck className="w-3.5 h-3.5" />
                          {isEn ? 'Use proposal' : 'Pakai usulan'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Draf perbaikan produk (Sub-Admin Produk): berlaku setelah "Terapkan" */}
              {m.fixes && m.fixes.length > 0 && (
                <div className="mt-2 space-y-2">
                  {m.fixes.map((f) => (
                    <ProductFixCard
                      key={f.token}
                      fix={f}
                      isEn={isEn}
                      canApply={canCurate}
                      onStateChange={(s) => setFixState(i, f.token, s)}
                      onRecurate={() => recurate(f.productId)}
                    />
                  ))}
                </div>
              )}

              {m.toolCalls && m.toolCalls.length > 0 && (
                <div className="mt-2 pt-2 border-t border-gray-200 flex flex-wrap items-center gap-1">
                  <span className="text-[10px] text-gray-500 flex items-center gap-1">
                    <Database className="w-3 h-3" />
                    {isEn ? 'Data sources:' : 'Sumber data:'}
                  </span>
                  {Array.from(new Set(m.toolCalls.map((t) => t.name))).map((n) => (
                    <span key={n} className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-gray-200 text-gray-600" title={n}>
                      {assistantToolLabel(n, isEn)}
                    </span>
                  ))}
                </div>
              )}
            </div>
            {m.role === 'user' && (
              <div className="w-7 h-7 rounded-full bg-gray-200 text-gray-600 flex items-center justify-center shrink-0">
                <UserIcon className="w-4 h-4" />
              </div>
            )}
          </div>
        ))}
        {busy && (
          <div className="flex items-center gap-2 text-xs text-gray-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            {isEn ? 'The agent is checking products…' : 'Agen sedang memeriksa produk…'}
          </div>
        )}
        <div ref={endRef} />
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="border-t border-gray-100 p-3 flex gap-2"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send(input);
            }
          }}
          rows={2}
          maxLength={2000}
          placeholder={
            canCurate
              ? (isEn ? 'Ask about product completeness, curation, or a store…' : 'Tanyakan kelengkapan produk, kurasi, atau toko tertentu…')
              : (isEn ? 'Ask for a product list, bundle, or community picks…' : 'Minta daftar produk, paket belanja, atau produk unggulan…')
          }
          className="flex-1 text-xs border border-gray-200 rounded-lg p-2 resize-none focus:outline-none focus:ring-2 focus:ring-[#66000E]/20"
          aria-label={isEn ? 'Question for the assistant' : 'Pertanyaan untuk asisten'}
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="px-3 bg-[#66000E] text-white rounded-lg disabled:opacity-50 flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
        >
          <Send className="w-3.5 h-3.5" />
          {isEn ? 'Send' : 'Kirim'}
        </button>
      </form>
    </div>
    </>
  );
};
