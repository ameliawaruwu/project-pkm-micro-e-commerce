import React, { useState } from 'react';
import { Wand2, Check, X, Pencil, Loader2, ImageOff, CheckCircle2, Clock, ClipboardCheck } from 'lucide-react';
import {
  communityAssistantService,
  assistantErrorText,
  productFixFieldLabel,
  PRODUCT_FIX_LIMITS,
  PRODUCTS_CHANGED_EVENT,
  AssistantProductFix,
  ProductFixField,
} from '../../../services/communityAssistantService';

/**
 * Kartu draf perbaikan produk dari Asisten Belanja (Sub-Admin Produk).
 * Menampilkan nilai sebelum → sesudah; data produk baru berubah setelah "Terapkan"
 * (POST /api/community/assistant/fixes/:token/apply, dicek ulang di server).
 */
export interface ProductFixCardProps {
  fix: AssistantProductFix;
  isEn: boolean;
  canApply: boolean;
  onStateChange: (state: NonNullable<AssistantProductFix['state']>) => void;
  /** Setelah diterapkan: buka produk ini di Kurasi Produk untuk dinilai ulang. */
  onRecurate?: () => void;
}

export const ProductFixCard: React.FC<ProductFixCardProps> = ({ fix, isEn, canApply, onStateChange, onRecurate }) => {
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Record<string, string>>(() => Object.fromEntries(fix.changes.map((c) => [c.field, c.after])));
  const [busy, setBusy] = useState<'apply' | 'cancel' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notified, setNotified] = useState<boolean | null>(null);

  const expired = fix.state === 'expired' || (fix.state === 'pending' && new Date(fix.expiresAt).getTime() < Date.now());
  const state = expired && fix.state === 'pending' ? 'expired' : fix.state || 'pending';

  const invalidField = fix.changes.find((c) => {
    const v = (values[c.field] || '').trim();
    const { min, max } = PRODUCT_FIX_LIMITS[c.field];
    return v.length < min || v.length > max;
  });

  const apply = async () => {
    if (busy || invalidField) return;
    setBusy('apply');
    setError(null);
    try {
      const edited: Partial<Record<ProductFixField, string>> = {};
      for (const c of fix.changes) if (values[c.field] !== c.after) edited[c.field] = values[c.field];
      const res = await communityAssistantService.applyFix(fix.token, edited);
      setNotified(res.notified);
      onStateChange('applied');
      window.dispatchEvent(new CustomEvent(PRODUCTS_CHANGED_EVENT, { detail: { productId: fix.productId } }));
    } catch (err: any) {
      const code = err?.code;
      if (code === 'fix_expired' || code === 'product_changed' || code === 'product_not_in_community') onStateChange('expired');
      setError(assistantErrorText(err, isEn));
    } finally {
      setBusy(null);
    }
  };

  const cancel = async () => {
    if (busy) return;
    setBusy('cancel');
    setError(null);
    try {
      await communityAssistantService.cancelFix(fix.token);
    } catch {
      // Draf tetap kedaluwarsa sendiri di server; cukup tandai batal di layar.
    } finally {
      setBusy(null);
      onStateChange('cancelled');
    }
  };

  const statusBadge =
    state === 'applied' ? (
      <span className="flex items-center gap-1 text-[10px] font-semibold text-green-700">
        <CheckCircle2 className="w-3 h-3" />
        {isEn ? 'Applied' : 'Diterapkan'}
      </span>
    ) : state === 'cancelled' ? (
      <span className="text-[10px] text-gray-500">{isEn ? 'Cancelled' : 'Dibatalkan'}</span>
    ) : state === 'expired' ? (
      <span className="flex items-center gap-1 text-[10px] text-gray-500">
        <Clock className="w-3 h-3" />
        {isEn ? 'No longer valid' : 'Tidak berlaku lagi'}
      </span>
    ) : null;

  return (
    <div className="bg-white border border-[#66000E]/20 rounded-lg overflow-hidden">
      <div className="px-2.5 py-2 border-b border-gray-100 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold text-gray-900 flex items-center gap-1">
            <Wand2 className="w-3.5 h-3.5 text-[#66000E] shrink-0" />
            <span className="truncate">{fix.productName}</span>
          </p>
          <p className="text-[10px] text-gray-500 truncate">
            {isEn ? 'Product fix draft' : 'Draf perbaikan produk'}
            {fix.storeName ? ` · ${fix.storeName}` : ''}
          </p>
        </div>
        {statusBadge}
      </div>

      {fix.reason && <p className="px-2.5 pt-2 text-[11px] text-gray-600">{fix.reason}</p>}

      <div className="px-2.5 py-2 space-y-2">
        {fix.changes.map((c) => {
          const limit = PRODUCT_FIX_LIMITS[c.field];
          const len = (values[c.field] || '').trim().length;
          const multiline = c.field === 'description';
          return (
            <div key={c.field} className="space-y-1">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-500">{productFixFieldLabel(c.field, isEn)}</p>
              <p className="text-[11px] text-gray-400 line-through line-clamp-2 break-words">
                {c.before.trim() || (isEn ? '(empty)' : '(kosong)')}
              </p>
              {editing && state === 'pending' ? (
                <div>
                  {multiline ? (
                    <textarea
                      value={values[c.field]}
                      onChange={(e) => setValues((v) => ({ ...v, [c.field]: e.target.value }))}
                      rows={5}
                      maxLength={limit.max}
                      aria-label={productFixFieldLabel(c.field, isEn)}
                      className="w-full text-[11px] border border-gray-200 rounded-md p-1.5 focus:outline-none focus:ring-2 focus:ring-[#66000E]/20"
                    />
                  ) : (
                    <input
                      value={values[c.field]}
                      onChange={(e) => setValues((v) => ({ ...v, [c.field]: e.target.value }))}
                      maxLength={limit.max}
                      aria-label={productFixFieldLabel(c.field, isEn)}
                      className="w-full text-[11px] border border-gray-200 rounded-md p-1.5 focus:outline-none focus:ring-2 focus:ring-[#66000E]/20"
                    />
                  )}
                  <p className={`text-[10px] ${len < limit.min || len > limit.max ? 'text-red-600' : 'text-gray-400'}`}>
                    {len}/{limit.max} · {isEn ? `min. ${limit.min}` : `min. ${limit.min}`}
                  </p>
                </div>
              ) : (
                <p className="text-[11px] text-gray-900 whitespace-pre-wrap break-words">{values[c.field]}</p>
              )}
            </div>
          );
        })}

        {fix.photoMissing && (
          <p className="flex items-start gap-1 text-[10px] text-amber-700 bg-amber-50 border border-amber-200 rounded p-1.5">
            <ImageOff className="w-3 h-3 shrink-0 mt-px" />
            {isEn
              ? 'This product has no photo. The assistant cannot add photos; the merchant will be reminded to add one.'
              : 'Produk ini belum punya foto. Asisten tidak bisa menambah foto; merchant akan diingatkan untuk menambahkannya.'}
          </p>
        )}

        {error && <p className="text-[10px] text-red-700">{error}</p>}
        {state === 'applied' && (
          <p className="text-[10px] text-green-700">
            {notified === false
              ? isEn
                ? 'The product was updated. The merchant notification could not be sent.'
                : 'Produk sudah diperbarui. Notifikasi ke merchant gagal dikirim.'
              : isEn
              ? 'The product was updated and the merchant was notified.'
              : 'Produk sudah diperbarui dan merchant sudah diberi tahu.'}
          </p>
        )}
      </div>

      {state === 'applied' && canApply && onRecurate && (
        <div className="px-2.5 py-2 bg-gray-50 flex items-center justify-between gap-2">
          <span className="text-[10px] text-gray-500">
            {isEn ? 'The curation result is unchanged until you re-assess it.' : 'Hasil kurasi belum berubah sampai Anda menilai ulang.'}
          </span>
          <button
            type="button"
            onClick={onRecurate}
            className="text-[11px] font-semibold text-[#66000E] flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            {isEn ? 'Re-assess in Curation' : 'Nilai ulang di Kurasi'}
          </button>
        </div>
      )}

      {state === 'pending' && canApply && (
        <div className="px-2.5 py-2 bg-gray-50 flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={cancel}
            disabled={!!busy}
            className="text-[11px] text-gray-600 flex items-center gap-1 disabled:opacity-50 cursor-pointer"
          >
            {busy === 'cancel' ? <Loader2 className="w-3 h-3 animate-spin" /> : <X className="w-3 h-3" />}
            {isEn ? 'Cancel' : 'Batalkan'}
          </button>
          <button
            type="button"
            onClick={() => setEditing((e) => !e)}
            disabled={!!busy}
            className="text-[11px] text-gray-700 flex items-center gap-1 disabled:opacity-50 cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
            {editing ? (isEn ? 'Done editing' : 'Selesai sunting') : isEn ? 'Edit' : 'Sunting'}
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={!!busy || !!invalidField}
            className="text-[11px] font-semibold px-2.5 py-1 rounded-md bg-[#66000E] text-white flex items-center gap-1 disabled:opacity-50 cursor-pointer"
          >
            {busy === 'apply' ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
            {isEn ? 'Apply' : 'Terapkan'}
          </button>
        </div>
      )}
    </div>
  );
};
