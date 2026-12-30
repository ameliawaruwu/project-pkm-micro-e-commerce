import React, { useState, useMemo } from 'react';
import { CreditCard, Search, Save, Loader2, AlertCircle } from 'lucide-react';
import { useKroomoneyMethods } from '../../components/payment/KroomoneyPayment';
import { Breadcrumb } from '../../components/common/Breadcrumb';
import { useLanguage } from '../../contexts/LanguageContext';
import { Store, StorePaymentConfig } from '../../types';
import { storeService } from '../../services/storeService';
import { adminService } from '../../services/adminService';

interface PaymentListPageProps {
  store?: Store;
  onUpdateStore?: (updated: Store) => Promise<void> | void;
  onShowNotification?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onNavigateDashboard?: () => void;
}

/** Nominal contoh untuk menampilkan biaya per metode. */
const KM_SAMPLE_AMOUNT = 100000;

/**
 * Pengaturan pembayaran merchant: daftar metode dari Kroomoney (payment gateway LapakQ),
 * masing-masing bisa diaktifkan/nonaktifkan. Yang disimpan hanya daftar kode metode yang
 * dinonaktifkan, jadi metode baru dari Kroomoney otomatis aktif. Server menolak pembayaran
 * pesanan dengan metode yang dinonaktifkan toko.
 */
export const PaymentListPage: React.FC<PaymentListPageProps> = ({
  store,
  onUpdateStore,
  onShowNotification,
  onNavigateDashboard,
}) => {
  const { t, language } = useLanguage();
  const isEn = language === 'en';

  // Status payment gateway dari pengaturan platform (super admin)
  const [isGatewayEnabledOnPlatform, setIsGatewayEnabledOnPlatform] = useState<boolean>(
    () => adminService.getPlatformSettings().paymentGatewayEnabled ?? true
  );

  React.useEffect(() => {
    adminService.fetchPlatformSettingsFromDatabase().then((settings) => {
      setIsGatewayEnabledOnPlatform(settings.paymentGatewayEnabled ?? true);
    });
    const handleSettingsUpdated = () => {
      setIsGatewayEnabledOnPlatform(adminService.getPlatformSettings().paymentGatewayEnabled ?? true);
    };
    window.addEventListener('storage', handleSettingsUpdated);
    return () => window.removeEventListener('storage', handleSettingsUpdated);
  }, []);

  const km = useKroomoneyMethods({ amount: KM_SAMPLE_AMOUNT, enabled: isGatewayEnabledOnPlatform });

  const [disabledCodes, setDisabledCodes] = useState<string[]>(
    () => store?.paymentConfig?.disabledGatewayMethods || []
  );
  React.useEffect(() => {
    setDisabledCodes(store?.paymentConfig?.disabledGatewayMethods || []);
  }, [store?.id]);

  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const disabledSet = useMemo(() => new Set(disabledCodes), [disabledCodes]);
  const activeCount = km.methods.filter((m) => !disabledSet.has(m.code)).length;

  const filteredMethods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return km.methods;
    return km.methods.filter((m) => `${m.name} ${m.group || ''} ${m.code}`.toLowerCase().includes(q));
  }, [km.methods, searchQuery]);

  const toggleMethod = (code: string) => {
    setDisabledCodes((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]));
    setHasUnsavedChanges(true);
  };

  const handleSaveAll = async () => {
    if (!store?.id) return;
    if (km.methods.length > 0 && activeCount === 0) {
      onShowNotification?.(
        isEn ? 'Keep at least one payment method active.' : 'Aktifkan minimal satu metode pembayaran.',
        'error'
      );
      return;
    }
    setIsSaving(true);
    try {
      const updatedConfig: StorePaymentConfig = {
        ...(store.paymentConfig || {}),
        enableCod: false,
        enableManualTransfer: false,
        enablePaymentGateway: true,
        disabledGatewayMethods: disabledCodes,
      };
      const updatedStore: Store = { ...store, paymentConfig: updatedConfig };
      if (onUpdateStore) {
        await onUpdateStore(updatedStore);
      } else {
        await storeService.updateStore(store.id, { paymentConfig: updatedConfig });
      }
      setHasUnsavedChanges(false);
      onShowNotification?.(
        isEn ? 'Payment settings saved.' : 'Pengaturan metode pembayaran berhasil disimpan.',
        'success'
      );
    } catch (err: any) {
      console.error('Failed to save payment settings:', err);
      onShowNotification?.(
        isEn ? 'Failed to save payment settings. Please try again.' : 'Gagal menyimpan pengaturan pembayaran. Silakan coba lagi.',
        'error'
      );
    } finally {
      setIsSaving(false);
    }
  };

  const feeText = (fee: number) =>
    fee > 0
      ? isEn
        ? `Fee Rp${fee.toLocaleString('id-ID')}`
        : `Biaya Rp${fee.toLocaleString('id-ID')}`
      : isEn
      ? 'No fee'
      : 'Tanpa biaya';

  return (
    <div className="space-y-5 animate-in fade-in duration-200 font-sans pb-28 lg:pb-12 text-left w-full max-w-5xl mx-auto">
      <Breadcrumb
        items={[
          { label: t('nav_dashboard', 'Dashboard'), onClick: onNavigateDashboard },
          { label: t('nav_payment', 'Pengaturan Pembayaran'), isActive: true },
        ]}
      />

      {/* Header */}
      <div className="pb-3 border-b border-[#E5E0DD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-[#1F1F1F] tracking-tight flex items-center gap-2.5">
            <CreditCard className="w-5 h-5 text-[#66000E]" />
            <span>{isEn ? 'Payment Methods' : 'Metode Pembayaran'}</span>
          </h1>
          <p className="text-xs text-[#706866] mt-1">
            {isEn
              ? 'Choose which Kroomoney payment methods buyers can use in your store.'
              : 'Pilih metode pembayaran Kroomoney yang bisa dipakai pembeli di toko Anda.'}
          </p>
        </div>

        {isGatewayEnabledOnPlatform && (
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveAll}
            className={`shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition cursor-pointer shadow-sm ${
              hasUnsavedChanges
                ? 'bg-[#66000E] hover:bg-[#55000C] text-white ring-2 ring-[#66000E]/30'
                : 'bg-[#241A1A] hover:bg-black text-white'
            } disabled:opacity-50`}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{isEn ? 'Saving...' : 'Menyimpan...'}</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>
                  {hasUnsavedChanges
                    ? isEn ? 'Save Changes *' : 'Simpan Perubahan *'
                    : isEn ? 'Save Settings' : 'Simpan Pengaturan'}
                </span>
              </>
            )}
          </button>
        )}
      </div>

      {!isGatewayEnabledOnPlatform ? (
        <div className="bg-amber-50/75 border border-amber-300 rounded-2xl p-5 text-amber-950 flex items-start gap-3.5 shadow-2xs">
          <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 border border-amber-300/80">
            <CreditCard className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-bold text-sm">
              {isEn ? 'Online payment is temporarily unavailable' : 'Pembayaran online sedang tidak tersedia'}
            </h3>
            <p className="text-xs text-amber-800 mt-1">
              {isEn
                ? 'The platform administrator has paused Kroomoney payments. Please check again later.'
                : 'Admin platform sedang menonaktifkan pembayaran Kroomoney. Silakan cek kembali nanti.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E5E0DD] shadow-2xs overflow-hidden">
          <div className="p-4 sm:p-5 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#F5E8EA] text-[#66000E] flex items-center justify-center shrink-0 border border-[#E6DDDA]">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#241A1A]">
                {isEn ? 'Online Payment (Kroomoney)' : 'Pembayaran Online (Kroomoney)'}
              </h2>
              <p className="text-xs text-[#706866] mt-0.5">
                {km.loading
                  ? isEn ? 'Loading payment methods…' : 'Memuat metode pembayaran…'
                  : isEn
                  ? `${activeCount} of ${km.methods.length} methods active`
                  : `${activeCount} dari ${km.methods.length} metode aktif`}
                {km.sandbox && (
                  <span className="ml-1 font-semibold text-amber-700">{isEn ? '(Sandbox mode)' : '(Mode sandbox)'}</span>
                )}
              </p>
            </div>
          </div>

          <div className="border-t border-[#E5E0DD] bg-[#FAF7F7] p-4 sm:p-5 space-y-4">
            <p className="text-[11px] text-[#706866] leading-relaxed">
              {isEn
                ? 'Payments are confirmed automatically and the order is marked paid. Fees are shown for a sample bill of Rp100.000.'
                : 'Pembayaran dikonfirmasi otomatis dan pesanan langsung berstatus lunas. Biaya ditampilkan untuk contoh tagihan Rp100.000.'}
            </p>

            <div className="relative">
              <Search className="w-4 h-4 text-[#706866] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={isEn ? 'Search (e.g. BCA, QRIS)...' : 'Cari (contoh: BCA, QRIS)...'}
                aria-label={isEn ? 'Search payment methods' : 'Cari metode pembayaran'}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#E5E0DD] bg-white text-xs sm:text-sm text-[#241A1A] placeholder:text-[#706866] focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E] transition"
              />
            </div>

            {km.loading ? (
              <div className="p-8 flex items-center justify-center gap-2 text-xs text-[#706866] bg-white rounded-xl border border-[#E5E0DD]">
                <Loader2 className="w-4 h-4 animate-spin" />
                {isEn ? 'Loading Kroomoney methods…' : 'Memuat metode Kroomoney…'}
              </div>
            ) : km.error ? (
              <div className="p-6 text-center bg-white rounded-xl border border-[#E5E0DD] space-y-2">
                <AlertCircle className="w-6 h-6 text-amber-600 mx-auto" />
                <p className="text-xs font-semibold text-[#241A1A]">
                  {isEn ? 'Could not load Kroomoney payment methods.' : 'Metode pembayaran Kroomoney gagal dimuat.'}
                </p>
                <button type="button" onClick={km.reload} className="text-xs font-semibold text-[#66000E] hover:underline">
                  {isEn ? 'Try again' : 'Coba lagi'}
                </button>
              </div>
            ) : filteredMethods.length === 0 ? (
              <div className="p-8 text-center bg-white rounded-xl border border-[#E5E0DD]">
                <Search className="w-8 h-8 text-[#706866] mx-auto mb-2 opacity-50" />
                <p className="text-xs font-semibold text-[#241A1A]">
                  {km.methods.length === 0
                    ? isEn ? 'Buyers choose the method on the Kroomoney payment page.' : 'Metode dipilih pembeli di halaman pembayaran Kroomoney.'
                    : isEn ? 'No payment methods found' : 'Metode pembayaran tidak ditemukan'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredMethods.map((m) => {
                  const active = !disabledSet.has(m.code);
                  return (
                    <div
                      key={m.code}
                      className={`p-3 rounded-xl border bg-white flex items-center gap-3 shadow-2xs transition ${
                        active ? 'border-[#E5E0DD]' : 'border-[#E5E0DD] opacity-60'
                      }`}
                    >
                      <div className="w-14 h-9 rounded-lg bg-white border border-[#E5E0DD] flex items-center justify-center p-1 shrink-0">
                        {m.image ? (
                          <img src={m.image} alt={m.name} className="max-w-full max-h-full object-contain" loading="lazy" />
                        ) : (
                          <CreditCard className="w-4 h-4 text-[#706866]" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-[#241A1A] leading-snug truncate">{m.name}</h4>
                        <p className="text-[10px] text-[#706866] truncate">
                          {[m.group, feeText(m.fee)].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className={`text-[10px] font-bold ${active ? 'text-[#027A48]' : 'text-[#706866]'}`}>
                          {active ? (isEn ? 'Active' : 'Aktif') : isEn ? 'Inactive' : 'Nonaktif'}
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={active}
                          aria-label={isEn ? `Toggle ${m.name}` : `Aktif/nonaktifkan ${m.name}`}
                          onClick={() => toggleMethod(m.code)}
                          className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-[#66000E]/40 ${
                            active ? 'bg-[#027A48]' : 'bg-[#D1C9C5]'
                          }`}
                        >
                          <span
                            className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition duration-200 ease-in-out ${
                              active ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
