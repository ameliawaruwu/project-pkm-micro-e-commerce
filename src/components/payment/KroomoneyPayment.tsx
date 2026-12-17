import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, CreditCard, ExternalLink, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import {
  kroomoneyService,
  KroomoneyError,
  KroomoneyMethod,
  navigateToPayment,
  openPaymentTab,
} from '../../services/kroomoneyService';

const rupiah = (n: number) => `Rp ${Math.round(n || 0).toLocaleString('id-ID')}`;

/**
 * Muat daftar metode Kroomoney untuk nominal / ID tagihan (dibatasi ulang bila nominal berubah).
 * `exclude`: kode metode yang dinonaktifkan toko (disembunyikan dari pembeli; server juga menolaknya).
 */
export function useKroomoneyMethods(params: { amount?: number; id?: string; enabled?: boolean; exclude?: string[] }) {
  const { amount, id, enabled = true, exclude } = params;
  const excludeKey = (exclude || []).join(',');
  const [methods, setMethods] = useState<KroomoneyMethod[]>([]);
  const [methodRequired, setMethodRequired] = useState(true);
  const [sandbox, setSandbox] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!enabled || (!id && !(amount && amount > 0))) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    const t = setTimeout(async () => {
      try {
        const list = await kroomoneyService.getMethods(id ? { id } : { amount });
        if (cancelled) return;
        setMethods(list.methods);
        setMethodRequired(list.methodRequired);
        setSandbox(list.sandbox);
      } catch (err: any) {
        if (!cancelled) {
          setMethods([]);
          setError(err?.message || 'error');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [amount, id, enabled, reloadKey]);

  const visibleMethods = useMemo(() => {
    if (!excludeKey) return methods;
    const hidden = new Set(excludeKey.split(','));
    return methods.filter((m) => !hidden.has(m.code));
  }, [methods, excludeKey]);

  return { methods: visibleMethods, methodRequired, sandbox, loading, error, reload: () => setReloadKey((k) => k + 1) };
}

interface MethodPickerProps {
  methods: KroomoneyMethod[];
  methodRequired: boolean;
  sandbox?: boolean;
  loading: boolean;
  error: string;
  selected: string;
  onSelect: (code: string) => void;
  onRetry?: () => void;
}

/** Daftar metode pembayaran Kroomoney (QRIS, VA, e-wallet, dll.) beserta biaya layanan. */
export const KroomoneyMethodPicker: React.FC<MethodPickerProps> = ({
  methods,
  methodRequired,
  sandbox,
  loading,
  error,
  selected,
  onSelect,
  onRetry,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';

  if (loading) {
    return (
      <div className="flex items-center gap-2 p-4 text-xs text-[var(--sf-muted,#6b7280)]">
        <Loader2 className="w-4 h-4 animate-spin" />
        <span>{isEn ? 'Loading payment methods…' : 'Memuat metode pembayaran…'}</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-[var(--sf-radius,12px)] border border-red-200 bg-red-50 text-xs text-red-800 space-y-2">
        <p>
          {isEn
            ? 'Online payment methods could not be loaded right now.'
            : 'Metode pembayaran online belum bisa dimuat saat ini.'}
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 font-semibold underline cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {isEn ? 'Try again' : 'Coba lagi'}
          </button>
        )}
      </div>
    );
  }

  if (methods.length === 0) {
    return methodRequired ? (
      <div className="p-4 rounded-[var(--sf-radius,12px)] border border-amber-200 bg-amber-50 text-xs text-amber-900">
        {isEn ? 'No online payment methods are available.' : 'Belum ada metode pembayaran online yang tersedia.'}
      </div>
    ) : (
      <div className="p-4 rounded-[var(--sf-radius,12px)] border border-[var(--sf-border,#e5e7eb)] text-xs text-[var(--sf-text-soft,#374151)] flex items-start gap-2">
        <CreditCard className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          {isEn
            ? 'You will choose QRIS, virtual account, or e-wallet on the secure Kroomoney payment page.'
            : 'Anda akan memilih QRIS, virtual account, atau e-wallet di halaman pembayaran aman Kroomoney.'}
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {sandbox && (
        <p className="text-[11px] font-semibold text-amber-700">
          {isEn ? 'Sandbox mode: payments are simulated.' : 'Mode sandbox: pembayaran hanya simulasi.'}
        </p>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {methods.map((m) => {
          const active = selected === m.code;
          return (
            <button
              type="button"
              key={m.code}
              onClick={() => onSelect(m.code)}
              aria-pressed={active}
              className={`flex items-center gap-3 p-3 rounded-[var(--sf-radius,12px)] border text-left transition cursor-pointer ${
                active
                  ? 'border-[var(--sf-primary,#4f46e5)] bg-[var(--sf-primary-soft,#eef2ff)]'
                  : 'border-[var(--sf-border,#e5e7eb)] hover:border-[var(--sf-primary-border,#c7d2fe)]'
              }`}
            >
              <span className="w-12 h-8 shrink-0 rounded bg-white border border-[var(--sf-border,#e5e7eb)] flex items-center justify-center overflow-hidden">
                {m.image ? (
                  <img src={m.image} alt={m.name} className="max-w-full max-h-full object-contain" loading="lazy" />
                ) : (
                  <CreditCard className="w-4 h-4 text-gray-500" />
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-[var(--sf-text,#111827)] truncate">{m.name}</span>
                <span className="block text-[11px] text-[var(--sf-muted,#6b7280)]">
                  {m.fee > 0
                    ? isEn
                      ? `Fee ${rupiah(m.fee)}`
                      : `Biaya ${rupiah(m.fee)}`
                    : isEn
                    ? 'No fee'
                    : 'Tanpa biaya'}
                </span>
              </span>
              {active && <Check className="w-4 h-4 text-[var(--sf-primary,#4f46e5)] shrink-0" />}
            </button>
          );
        })}
      </div>
    </div>
  );
};

interface PayPanelProps {
  /** Nomor pesanan / ID tagihan dasar (sufiks percobaan ditambahkan otomatis). */
  baseId: string;
  amount: number;
  paymentMethod?: string;
  methodName?: string;
  /** Langsung buat tagihan & buka halaman bayar saat panel pertama tampil (setelah klik checkout). */
  autoStart?: boolean;
  /** Tab yang sudah dibuka sinkron saat klik (untuk autoStart). */
  preopenedTab?: Window | null;
  alreadyPaid?: boolean;
  onPaid?: () => void;
  /** Tampilkan pilihan metode bila paymentMethod kosong (mis. bayar ulang dari halaman lacak pesanan). */
  allowMethodChoice?: boolean;
}

/**
 * Panel bayar Kroomoney: membuka halaman pembayaran di tab baru, lalu memeriksa status ke server
 * secara berkala (hanya saat tab terlihat) sampai lunas. Lunas hanya dari server, bukan return_url.
 */
export const KroomoneyPayPanel: React.FC<PayPanelProps> = ({
  baseId,
  amount,
  paymentMethod,
  methodName,
  autoStart,
  preopenedTab,
  alreadyPaid,
  onPaid,
  allowMethodChoice,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const [paid, setPaid] = useState(Boolean(alreadyPaid));
  const choosing = Boolean(allowMethodChoice && !paymentMethod);
  const picker = useKroomoneyMethods({ id: baseId, enabled: choosing && !paid });
  const [chosenMethod, setChosenMethod] = useState('');
  const effectiveMethod = paymentMethod || chosenMethod || undefined;
  const mustChoose = choosing && picker.methodRequired && !chosenMethod;
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  const [totalWithFee, setTotalWithFee] = useState<number | null>(null);
  const started = useRef(false);
  const onPaidRef = useRef(onPaid);
  onPaidRef.current = onPaid;

  const markPaid = useCallback(() => {
    setPaid(true);
    onPaidRef.current?.();
  }, []);

  const startPayment = useCallback(
    async (tab: Window | null) => {
      setBusy(true);
      setError('');
      try {
        const payment = await kroomoneyService.createPayment({ baseId, paymentMethod: effectiveMethod });
        setPaymentUrl(payment.paymentUrl);
        setTotalWithFee(payment.totalAmount || null);
        navigateToPayment(payment.paymentUrl, tab);
      } catch (err: any) {
        if (tab && !tab.closed) tab.close();
        if (err instanceof KroomoneyError && err.code === 'ALREADY_PAID') {
          markPaid();
        } else {
          setError(err?.message || (isEn ? 'Failed to open the payment page.' : 'Gagal membuka halaman pembayaran.'));
        }
      } finally {
        setBusy(false);
      }
    },
    [baseId, effectiveMethod, isEn, markPaid]
  );

  const checkNow = useCallback(
    async (silent = false) => {
      if (paid) return;
      if (!silent) setChecking(true);
      try {
        const res = await kroomoneyService.checkLatest(baseId);
        if (res.paid) markPaid();
        else if (!silent) {
          setError(
            isEn
              ? 'Payment has not been received yet. Finish paying on the Kroomoney page, then check again.'
              : 'Pembayaran belum diterima. Selesaikan pembayaran di halaman Kroomoney, lalu cek lagi.'
          );
        }
      } catch (err: any) {
        if (!silent) setError(err?.message || (isEn ? 'Failed to check payment status.' : 'Gagal memeriksa status pembayaran.'));
      } finally {
        if (!silent) setChecking(false);
      }
    },
    [baseId, paid, isEn, markPaid]
  );

  useEffect(() => {
    if (autoStart && !started.current && !alreadyPaid) {
      started.current = true;
      void startPayment(preopenedTab ?? null);
    }
  }, [autoStart, alreadyPaid, preopenedTab, startPayment]);

  // Cek status berkala selama tagihan belum lunas, hanya saat tab ini terlihat, maks. 45 menit.
  useEffect(() => {
    if (paid) return;
    const startedAt = Date.now();
    const tick = () => {
      if (document.visibilityState === 'hidden') return;
      if (Date.now() - startedAt > 45 * 60 * 1000) return;
      if (!kroomoneyService.getAttemptId(baseId)) return;
      void checkNow(true);
    };
    const interval = window.setInterval(tick, 7000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [paid, baseId, checkNow]);

  if (paid) {
    return (
      <div className="w-full p-4 rounded-[var(--sf-radius,12px)] bg-emerald-50 border border-emerald-200 text-left flex items-start gap-3">
        <Check className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="text-sm font-bold text-emerald-900">{isEn ? 'Payment received' : 'Pembayaran diterima'}</p>
          <p className="text-xs text-emerald-800 leading-relaxed">
            {isEn ? 'Thank you! Your payment has been confirmed automatically.' : 'Terima kasih! Pembayaran Anda sudah terkonfirmasi otomatis.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full p-4 rounded-[var(--sf-radius,12px)] border border-[var(--sf-border,#e5e7eb)] bg-[var(--sf-card,#fff)] text-left space-y-3">
      <div className="flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-[var(--sf-primary,#4f46e5)] shrink-0 mt-0.5" />
        <div className="space-y-0.5 text-xs text-[var(--sf-text-soft,#374151)]">
          <p className="text-sm font-bold text-[var(--sf-text,#111827)]">
            {isEn ? 'Pay online via Kroomoney' : 'Bayar online via Kroomoney'}
          </p>
          <p className="leading-relaxed">
            {isEn
              ? 'The payment page opens in a new tab. This page updates automatically once your payment is received.'
              : 'Halaman pembayaran terbuka di tab baru. Halaman ini diperbarui otomatis setelah pembayaran diterima.'}
          </p>
          <p>
            {methodName ? `${methodName} • ` : ''}
            <strong>{rupiah(totalWithFee ?? amount)}</strong>
            {totalWithFee && totalWithFee !== amount ? (
              <span className="text-[var(--sf-muted,#6b7280)]">
                {isEn ? ` (incl. fee ${rupiah(totalWithFee - amount)})` : ` (termasuk biaya ${rupiah(totalWithFee - amount)})`}
              </span>
            ) : null}
          </p>
        </div>
      </div>

      {choosing && !paymentUrl && (
        <KroomoneyMethodPicker
          methods={picker.methods}
          methodRequired={picker.methodRequired}
          sandbox={picker.sandbox}
          loading={picker.loading}
          error={picker.error}
          selected={chosenMethod}
          onSelect={setChosenMethod}
          onRetry={picker.reload}
        />
      )}

      {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg p-2.5">{error}</p>}

      <div className="flex flex-col sm:flex-row gap-2">
        <button
          type="button"
          disabled={busy || (mustChoose && !paymentUrl)}
          onClick={() => {
            if (paymentUrl) {
              window.open(paymentUrl, '_blank', 'noopener,noreferrer');
              return;
            }
            void startPayment(openPaymentTab());
          }}
          className="flex-1 py-3 px-4 bg-[var(--sf-primary,#4f46e5)] text-white font-bold rounded-[var(--sf-radius,12px)] flex items-center justify-center gap-2 text-xs cursor-pointer disabled:opacity-60"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
          <span>
            {busy
              ? isEn
                ? 'Preparing payment…'
                : 'Menyiapkan pembayaran…'
              : paymentUrl
              ? isEn
                ? 'Open payment page again'
                : 'Buka lagi halaman pembayaran'
              : isEn
              ? 'Pay now'
              : 'Bayar sekarang'}
          </span>
        </button>
        <button
          type="button"
          disabled={checking}
          onClick={() => void checkNow(false)}
          className="flex-1 py-3 px-4 bg-[var(--sf-subtle,#f3f4f6)] text-[var(--sf-text,#111827)] font-bold rounded-[var(--sf-radius,12px)] flex items-center justify-center gap-2 text-xs cursor-pointer disabled:opacity-60"
        >
          {checking ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          <span>{isEn ? 'I have paid, check status' : 'Saya sudah bayar, cek status'}</span>
        </button>
      </div>
    </div>
  );
};
