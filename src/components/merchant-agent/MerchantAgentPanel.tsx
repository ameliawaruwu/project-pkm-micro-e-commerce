import React, { useEffect, useRef, useState } from 'react';
import { Bot, X, Send, Loader2, Database, Trash2, ShieldCheck, Check, Ban, ArrowRight, User as UserIcon } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { formatRupiah } from '../../utils/formatters';
import { AgentRichText } from '../common/AgentRichText';
import {
  merchantAgentService,
  merchantAgentErrorText,
  MerchantAgentMessage,
  MerchantAgentProposal,
} from '../../services/merchantAgentService';

interface Props {
  onClose: () => void;
  storeId: string;
  storeName?: string;
  /** Dipanggil setelah usulan berhasil diterapkan, agar data produk di dashboard dimuat ulang. */
  onDataChanged?: () => void;
  onShowToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const storageKey = (storeId: string) => `lapakq_merchant_agent_chat:${storeId}`;

const TOOL_LABELS: Record<string, [string, string]> = {
  get_store_summary: ['Ringkasan toko', 'Store summary'],
  get_sales_trend: ['Tren penjualan', 'Sales trend'],
  get_top_products: ['Produk terlaris', 'Top products'],
  list_low_stock: ['Stok menipis', 'Low stock'],
  list_orders_to_process: ['Pesanan perlu diproses', 'Orders to process'],
  find_products: ['Katalog produk', 'Product catalog'],
  propose_product_change: ['Usulan perubahan', 'Change proposal'],
};

const ACTION_LABELS: Record<MerchantAgentProposal['actionType'], [string, string]> = {
  update_stock: ['Ubah stok', 'Update stock'],
  update_price: ['Ubah harga', 'Update price'],
  update_description: ['Ubah deskripsi', 'Update description'],
};

const loadHistory = (storeId: string): MerchantAgentMessage[] => {
  try {
    const raw = sessionStorage.getItem(storageKey(storeId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(-30) : [];
  } catch {
    return [];
  }
};

export const MerchantAgentPanel: React.FC<Props> = ({ onClose, storeId, storeName, onDataChanged, onShowToast }) => {
  const { isEn, language } = useLanguage();
  const [messages, setMessages] = useState<MerchantAgentMessage[]>(() => loadHistory(storeId));
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Riwayat percakapan terpisah per toko.
  useEffect(() => {
    setMessages(loadHistory(storeId));
  }, [storeId]);

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey(storeId), JSON.stringify(messages.slice(-30)));
    } catch {}
    if (messages.length > 0) endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, storeId]);

  const suggestions = isEn
    ? ['How is my store doing this month?', 'Which orders do I need to process now?', 'Which products are running low on stock?', 'Write a better description for my best-selling product.']
    : ['Bagaimana kinerja toko saya bulan ini?', 'Pesanan mana yang harus saya proses sekarang?', 'Produk apa saja yang stoknya menipis?', 'Buatkan deskripsi yang lebih menarik untuk produk terlaris saya.'];

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    const next: MerchantAgentMessage[] = [...messages, { role: 'user', text: q.slice(0, 2000) }];
    setMessages(next);
    setInput('');
    setBusy(true);
    // Bila panel sudah ditutup saat jawaban tiba, simpan ke riwayat agar tidak hilang.
    const addReply = (reply: MerchantAgentMessage) => {
      if (mountedRef.current) {
        setMessages((m) => [...m, reply]);
        return;
      }
      try {
        sessionStorage.setItem(storageKey(storeId), JSON.stringify([...loadHistory(storeId), reply].slice(-30)));
      } catch {}
    };
    try {
      const res = await merchantAgentService.chat(storeId, next, language);
      addReply({ role: 'assistant', text: res.reply, toolCalls: res.toolCalls, proposals: res.proposals });
    } catch (err) {
      addReply({ role: 'assistant', text: `⚠️ ${merchantAgentErrorText(err, isEn)}` });
    } finally {
      setBusy(false);
    }
  };

  const setProposalState = (msgIndex: number, propIndex: number, state: MerchantAgentProposal['state']) =>
    setMessages((all) =>
      all.map((m, i) =>
        i === msgIndex && m.proposals ? { ...m, proposals: m.proposals.map((p, j) => (j === propIndex ? { ...p, state } : p)) } : m
      )
    );

  const apply = async (msgIndex: number, propIndex: number, p: MerchantAgentProposal) => {
    const key = `${msgIndex}:${propIndex}`;
    setApplying(key);
    try {
      await merchantAgentService.apply(storeId, p);
      setProposalState(msgIndex, propIndex, 'applied');
      onShowToast?.(isEn ? `Saved: ${p.productName}` : `Tersimpan: ${p.productName}`, 'success');
      onDataChanged?.();
    } catch (err) {
      onShowToast?.(merchantAgentErrorText(err, isEn), 'error');
    } finally {
      setApplying(null);
    }
  };

  const formatValue = (p: MerchantAgentProposal, v: number | string | null) => {
    if (v === null || v === '') return '—';
    if (p.actionType === 'update_price') return formatRupiah(Number(v));
    if (p.actionType === 'update_stock') return `${v} pcs`;
    return String(v);
  };

  return (
    <div className="flex flex-col h-full min-h-0 font-poppins">
      <div className="shrink-0 px-4 py-3 border-b border-gray-200 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-[#1F1F1F] flex items-center gap-2">
            <Bot className="w-4 h-4 text-[#66000E] shrink-0" />
            <span>{isEn ? 'AI Store Assistant' : 'Asisten AI Toko'}</span>
          </h2>
          {storeName && <p className="text-[11px] text-gray-500 mt-0.5 truncate">{storeName}</p>}
          <p className="text-[10px] text-gray-500 mt-0.5 flex items-start gap-1 leading-snug">
            <ShieldCheck className="w-3 h-3 shrink-0 mt-px" />
            {isEn ? 'Nothing changes until you press Apply.' : 'Tidak ada yang berubah sebelum Anda menekan Terapkan.'}
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {messages.length > 0 && (
            <button
              onClick={() => setMessages([])}
              className="p-1.5 rounded-lg text-gray-500 hover:text-[#66000E] hover:bg-gray-50 cursor-pointer"
              aria-label={isEn ? 'Clear chat' : 'Hapus percakapan'}
              title={isEn ? 'Clear chat' : 'Hapus percakapan'}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-gray-500 hover:text-[#66000E] hover:bg-gray-50 cursor-pointer"
            aria-label={isEn ? 'Close AI Assistant' : 'Tutup Asisten AI'}
            title={isEn ? 'Close AI Assistant' : 'Tutup Asisten AI'}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 min-h-0 flex flex-col">
        <div className="flex-1 min-h-0 p-4 space-y-4 overflow-y-auto">
          {messages.length === 0 && (
            <div className="text-center py-8 space-y-3">
              <Bot className="w-8 h-8 text-[#66000E] mx-auto" />
              <p className="text-sm text-gray-600">
                {isEn ? 'Hi! I can read your store data and help you run it.' : 'Halo! Saya bisa membaca data toko Anda dan membantu mengelolanya.'}
              </p>
              <div className="flex flex-col items-stretch gap-2">
                {suggestions.map((s) => (
                  <button key={s} onClick={() => send(s)} className="text-xs px-3 py-1.5 rounded-xl border border-gray-200 hover:bg-gray-50 text-gray-700 cursor-pointer text-left">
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
                className={`max-w-[85%] rounded-xl px-3 py-2 text-xs leading-relaxed ${
                  m.role === 'user' ? 'bg-[#66000E] text-white' : 'bg-gray-50 border border-gray-100 text-gray-800'
                }`}
              >
                {m.role === 'user' ? <p className="whitespace-pre-wrap">{m.text}</p> : <AgentRichText text={m.text} />}

                {m.toolCalls && m.toolCalls.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-gray-200 flex flex-wrap items-center gap-1">
                    <span className="text-[10px] text-gray-500 flex items-center gap-1">
                      <Database className="w-3 h-3" />
                      {isEn ? 'Data sources:' : 'Sumber data:'}
                    </span>
                    {Array.from(new Set(m.toolCalls.map((t) => t.name))).map((n) => (
                      <span key={n} className="text-[10px] px-1.5 py-0.5 rounded bg-white border border-gray-200 text-gray-600">
                        {TOOL_LABELS[n] ? TOOL_LABELS[n][isEn ? 1 : 0] : n}
                      </span>
                    ))}
                  </div>
                )}

                {m.proposals && m.proposals.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {m.proposals.map((p, j) => {
                      const key = `${i}:${j}`;
                      const isDesc = p.actionType === 'update_description';
                      return (
                        <div key={key} className="rounded-lg border border-amber-200 bg-amber-50 p-2 space-y-1.5">
                          <div className="text-[11px] font-semibold text-gray-800">
                            {ACTION_LABELS[p.actionType][isEn ? 1 : 0]} · {p.productName}
                          </div>
                          {isDesc ? (
                            <p className="text-[11px] whitespace-pre-wrap bg-white border border-amber-100 rounded p-1.5 max-h-40 overflow-y-auto">{String(p.newValue)}</p>
                          ) : (
                            <div className="text-[11px] flex items-center gap-1.5">
                              <span className="line-through text-gray-500">{formatValue(p, p.currentValue)}</span>
                              <ArrowRight className="w-3 h-3 text-gray-500" />
                              <span className="font-semibold text-[#66000E]">{formatValue(p, p.newValue)}</span>
                            </div>
                          )}
                          {p.rationale && <p className="text-[10.5px] text-gray-500">{p.rationale}</p>}
                          {p.state === 'applied' ? (
                            <p className="text-[11px] font-medium text-emerald-700 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              {isEn ? 'Applied' : 'Sudah diterapkan'}
                            </p>
                          ) : p.state === 'dismissed' ? (
                            <p className="text-[11px] text-gray-500 flex items-center gap-1">
                              <Ban className="w-3.5 h-3.5" />
                              {isEn ? 'Dismissed' : 'Diabaikan'}
                            </p>
                          ) : (
                            <div className="flex gap-1.5">
                              <button
                                onClick={() => apply(i, j, p)}
                                disabled={applying !== null}
                                className="flex-1 px-2 py-1 rounded-md bg-[#66000E] text-white text-[11px] font-semibold flex items-center justify-center gap-1 disabled:opacity-50 cursor-pointer"
                              >
                                {applying === key ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                {isEn ? 'Apply' : 'Terapkan'}
                              </button>
                              <button
                                onClick={() => setProposalState(i, j, 'dismissed')}
                                disabled={applying !== null}
                                className="px-2 py-1 rounded-md border border-gray-200 bg-white text-[11px] font-medium text-gray-500 disabled:opacity-50 cursor-pointer"
                              >
                                {isEn ? 'Dismiss' : 'Abaikan'}
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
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
              {isEn ? 'Checking your store data…' : 'Sedang memeriksa data toko…'}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          className="shrink-0 border-t border-gray-100 p-3 flex gap-2"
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
            placeholder={isEn ? 'Ask about sales, orders, stock, or products…' : 'Tanyakan penjualan, pesanan, stok, atau produk…'}
            aria-label={isEn ? 'Question for the assistant' : 'Pertanyaan untuk asisten'}
            className="flex-1 min-w-0 text-xs border border-gray-200 rounded-lg p-2 resize-none focus:outline-none focus:ring-2 focus:ring-[#66000E]/20"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="px-3 bg-[#66000E] text-white rounded-lg disabled:opacity-50 flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            aria-label={isEn ? 'Send' : 'Kirim'}
          >
            <Send className="w-3.5 h-3.5" />
            {isEn ? 'Send' : 'Kirim'}
          </button>
        </form>
      </div>
    </div>
  );
};
