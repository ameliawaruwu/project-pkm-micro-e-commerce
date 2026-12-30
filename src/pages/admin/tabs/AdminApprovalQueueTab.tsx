import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ClipboardCheck, RefreshCw, Clock, AlertTriangle, Bot, ExternalLink, X, Loader2 } from 'lucide-react';
import { governanceService, governanceErrorText, QueueItem, QueueType, QueueAction } from '../../../services/governanceService';
import { domainService } from '../../../services/domainService';
import { AdminTab } from '../types';
import { QUEUE_TYPE_LABELS, queueTitle, queueActionLabel, formatAge } from '../governanceText';

interface Props {
  isEn: boolean;
  onShowToast: (msg: string) => void;
  onNavigate: (tab: AdminTab) => void;
  onChanged?: () => void;
}

const FILTERS: ('all' | QueueType)[] = ['all', 'agent_proposal', 'domain_request', 'domain_payment', 'ticket', 'withdrawal', 'join_request'];

export const AdminApprovalQueueTab: React.FC<Props> = ({ isEn, onShowToast, onNavigate, onChanged }) => {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | QueueType>('all');
  const [pending, setPending] = useState<{ item: QueueItem; action: QueueAction } | null>(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await governanceService.getApprovals();
      setItems(res.items);
    } catch (err) {
      setError(governanceErrorText(err, isEn));
    } finally {
      setLoading(false);
    }
  }, [isEn]);

  useEffect(() => {
    load();
  }, [load]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: items.length };
    for (const i of items) c[i.type] = (c[i.type] || 0) + 1;
    return c;
  }, [items]);
  const overdue = items.filter((i) => i.overdue).length;
  const visible = filter === 'all' ? items : items.filter((i) => i.type === filter);

  const submit = async () => {
    if (!pending) return;
    const text = reason.trim();
    if (text.length < 5) {
      onShowToast(isEn ? 'A reason is required (at least 5 characters).' : 'Alasan wajib diisi (minimal 5 karakter).');
      return;
    }
    setSaving(true);
    try {
      const out = await governanceService.decide(pending.item.type, pending.item.id, pending.action, text);
      let connected = true;
      if (out.connectDomain) {
        // Domain lunas: daftarkan host ke panel (alur yang sama dengan tab Permintaan Domain).
        connected = await domainService
          .connectCustomDomain(out.connectDomain.storeId, out.connectDomain.hostname)
          .then((r) => r.success)
          .catch(() => false);
      }
      onShowToast(
        connected
          ? isEn
            ? 'Decision saved and recorded in the audit log.'
            : 'Keputusan disimpan dan tercatat di log audit.'
          : isEn
          ? 'Payment confirmed, but connecting the domain failed. Retry from Domain Requests.'
          : 'Pembayaran dikonfirmasi, tetapi domain gagal dihubungkan. Ulangi dari menu Permintaan Domain.'
      );
      setPending(null);
      setReason('');
      await load();
      onChanged?.();
    } catch (err) {
      onShowToast(governanceErrorText(err, isEn));
    } finally {
      setSaving(false);
    }
  };

  const typeLabel = (t: 'all' | QueueType) => (t === 'all' ? (isEn ? 'All' : 'Semua') : isEn ? QUEUE_TYPE_LABELS[t][1] : QUEUE_TYPE_LABELS[t][0]);

  return (
    <div className="space-y-4">
      <div className="pb-3 border-b border-[#E5E0DD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#1F1F1F] tracking-tight flex items-center gap-2.5">
            <ClipboardCheck className="w-5 h-5 text-[#66000E]" />
            <span>{isEn ? 'Approval Queue' : 'Antrean Persetujuan'}</span>
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {isEn
              ? 'All requests awaiting a decision in one place. Every decision needs a reason and is written to the audit log.'
              : 'Semua permintaan yang menunggu keputusan dalam satu halaman. Setiap keputusan wajib beralasan dan tercatat di log audit.'}
          </p>
        </div>
        <button
          onClick={load}
          className="px-3 py-1.5 bg-white border border-gray-200 hover:bg-gray-50 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          {isEn ? 'Refresh' : 'Muat ulang'}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-xs">
          <p className="text-xs text-gray-500">{isEn ? 'Awaiting decision' : 'Menunggu keputusan'}</p>
          <p className="text-xl font-bold text-gray-900 mt-1">{items.length}</p>
        </div>
        <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-xs">
          <p className="text-xs text-gray-500 flex items-center gap-1">
            <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
            {isEn ? 'Past SLA' : 'Melewati SLA'}
          </p>
          <p className={`text-xl font-bold mt-1 ${overdue ? 'text-rose-600' : 'text-gray-900'}`}>{overdue}</p>
        </div>
        <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-xs col-span-2 sm:col-span-1">
          <p className="text-xs text-gray-500 flex items-center gap-1">
            <Bot className="w-3.5 h-3.5 text-[#66000E]" />
            {isEn ? 'AI agent proposals' : 'Usulan agen AI'}
          </p>
          <p className="text-xl font-bold text-gray-900 mt-1">{counts.agent_proposal || 0}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.filter((f) => f === 'all' || counts[f]).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
              filter === f ? 'bg-[#66000E] text-white border-[#66000E]' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
            }`}
          >
            {typeLabel(f)} ({counts[f] || 0})
          </button>
        ))}
      </div>

      {error && <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg p-3">{error}</div>}

      <div className="bg-white rounded-lg border border-gray-200 shadow-xs divide-y divide-gray-100">
        {loading && !items.length ? (
          <div className="p-6 text-center text-xs text-gray-500 flex items-center justify-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            {isEn ? 'Loading…' : 'Memuat…'}
          </div>
        ) : visible.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">{isEn ? 'Nothing is waiting for a decision.' : 'Tidak ada yang menunggu keputusan.'}</div>
        ) : (
          visible.map((i) => (
            <div key={`${i.type}-${i.id}`} className="p-3 sm:p-4 flex flex-col lg:flex-row lg:items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-gray-100 text-gray-600">{typeLabel(i.type)}</span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border flex items-center gap-1 ${
                      i.overdue ? 'bg-rose-50 text-rose-700 border-rose-200' : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                    title={isEn ? `SLA ${i.slaHours} hours` : `SLA ${i.slaHours} jam`}
                  >
                    <Clock className="w-3 h-3" />
                    {formatAge(i.ageHours, isEn)} / SLA {formatAge(i.slaHours, isEn)}
                    {i.overdue ? (isEn ? ' · overdue' : ' · terlambat') : ''}
                  </span>
                </div>
                <p className="text-sm font-semibold text-gray-900 mt-1 truncate">{queueTitle(i, isEn)}</p>
                {i.storeName && <p className="text-[11px] text-gray-500">{isEn ? 'Store' : 'Toko'}: {i.storeName}</p>}
                {i.type === 'agent_proposal' && (
                  <div className="mt-1.5 text-[11px] text-gray-700 bg-amber-50/60 border border-amber-100 rounded p-2 space-y-1">
                    <p>
                      <span className="font-semibold">{isEn ? 'Agent rationale' : 'Alasan agen'}:</span> {i.data.rationale}
                    </p>
                    {i.data.payload?.note && (
                      <p>
                        <span className="font-semibold">{isEn ? 'Decision note (seen by the merchant)' : 'Catatan keputusan (dilihat merchant)'}:</span> “{i.data.payload.note}”
                      </p>
                    )}
                    {i.data.payload?.message && (
                      <p>
                        <span className="font-semibold">{isEn ? 'Message to merchant' : 'Pesan ke merchant'}:</span> “{i.data.payload.message}”
                      </p>
                    )}
                    {i.data.requestedBy && (
                      <p className="text-gray-500">
                        {isEn ? 'Requested in a chat by' : 'Diminta lewat chat oleh'} {i.data.requestedBy}
                      </p>
                    )}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5 shrink-0">
                {i.actions.map((a) => (
                  <button
                    key={a}
                    onClick={() => {
                      setPending({ item: i, action: a });
                      setReason('');
                    }}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                      a === 'reject'
                        ? 'bg-white border border-rose-200 text-rose-700 hover:bg-rose-50'
                        : a === 'progress'
                        ? 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50'
                        : 'bg-[#66000E] text-white hover:bg-[#4d000a]'
                    }`}
                  >
                    {queueActionLabel(i.type, a, isEn)}
                  </button>
                ))}
                {i.link && (
                  <button
                    onClick={() => onNavigate(i.link as AdminTab)}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 text-gray-600 hover:bg-gray-50 flex items-center gap-1 cursor-pointer"
                    title={isEn ? 'Open the detailed page' : 'Buka halaman rincian'}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {i.type === 'withdrawal' ? (isEn ? 'Approve with proof' : 'Setujui dengan bukti') : isEn ? 'Details' : 'Rincian'}
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {pending && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-5 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-gray-900">
                  {queueActionLabel(pending.item.type, pending.action, isEn)} — {typeLabel(pending.item.type)}
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">{queueTitle(pending.item, isEn)}</p>
              </div>
              <button onClick={() => setPending(null)} className="p-1 rounded hover:bg-gray-100 cursor-pointer" aria-label={isEn ? 'Close' : 'Tutup'}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block">
              <span className="text-xs font-semibold text-gray-700">{isEn ? 'Reason (required)' : 'Alasan (wajib)'}</span>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={4}
                maxLength={1000}
                autoFocus
                placeholder={
                  pending.item.type === 'ticket'
                    ? isEn
                      ? 'Response to the requester (also used as the decision reason)…'
                      : 'Tanggapan untuk pengaju (juga dipakai sebagai alasan keputusan)…'
                    : isEn
                    ? 'Why are you making this decision?'
                    : 'Mengapa keputusan ini diambil?'
                }
                className="mt-1 w-full text-xs border border-gray-200 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-[#66000E]/20"
              />
            </label>
            {pending.item.type === 'agent_proposal' && pending.action === 'approve' && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-100 rounded p-2">
                {isEn
                  ? 'The server will execute this action now on your behalf. The agent cannot run it without your approval.'
                  : 'Server akan menjalankan tindakan ini sekarang atas nama Anda. Agen tidak dapat menjalankannya tanpa persetujuan Anda.'}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setPending(null)} className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer">
                {isEn ? 'Cancel' : 'Batal'}
              </button>
              <button
                onClick={submit}
                disabled={saving || reason.trim().length < 5}
                className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#66000E] text-white hover:bg-[#4d000a] disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isEn ? 'Save decision' : 'Simpan keputusan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
