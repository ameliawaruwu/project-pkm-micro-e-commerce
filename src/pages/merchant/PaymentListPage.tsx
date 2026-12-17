import SearchableSelect from '../../components/common/SearchableSelect';
import React, { useState, useMemo } from 'react';
import {
  CreditCard,
  Search,
  Lock,
  Sparkles,
  Banknote,
  QrCode,
  Building2,
  Save,
  Loader2,
  AlertCircle,
  HelpCircle,
  Image as ImageIcon,
} from 'lucide-react';
import { useKroomoneyMethods } from '../../components/payment/KroomoneyPayment';
import { Breadcrumb } from '../../components/common/Breadcrumb';
import { useLanguage } from '../../contexts/LanguageContext';
import { Store, StorePaymentConfig } from '../../types';
import { storeService } from '../../services/storeService';
import { adminService } from '../../services/adminService';
import { DEFAULT_MANUAL_INSTRUCTIONS, QRIS_MAX_FILE_BYTES, resolveManualInstructions } from '../../utils/manualPayment';

interface PaymentListPageProps {
  store?: Store;
  onUpdateStore?: (updated: Store) => Promise<void> | void;
  onNavigateBilling?: () => void;
  onShowNotification?: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onNavigateDashboard?: () => void;
}

const COMMON_BANKS = [
  'BCA (Bank Central Asia)',
  'Bank Mandiri',
  'BRI (Bank Rakyat Indonesia)',
  'BNI (Bank Negara Indonesia)',
  'BSI (Bank Syariah Indonesia)',
  'CIMB Niaga',
  'Bank Permata',
  'Bank Danamon',
  'Bank Jago',
  'SeaBank',
  'BCA Syariah',
  'GoPay / GoPay Merchant',
  'OVO',
  'DANA',
  'ShopeePay',
  'Lainnya / Bank Daerah',
];

export const PaymentListPage: React.FC<PaymentListPageProps> = ({
  store,
  onUpdateStore,
  onNavigateBilling,
  onShowNotification,
  onNavigateDashboard,
}) => {
  const { t, language } = useLanguage();
  const isEn = language === 'en';

  // Status Master Payment Gateway dari Pengaturan Admin
  const [isGatewayEnabledOnPlatform, setIsGatewayEnabledOnPlatform] = useState<boolean>(() => {
    return adminService.getPlatformSettings().paymentGatewayEnabled ?? true;
  });

  React.useEffect(() => {
    adminService.fetchPlatformSettingsFromDatabase().then((settings) => {
      setIsGatewayEnabledOnPlatform(settings.paymentGatewayEnabled ?? true);
    });

    const handleSettingsUpdated = () => {
      setIsGatewayEnabledOnPlatform(adminService.getPlatformSettings().paymentGatewayEnabled ?? true);
    };
    window.addEventListener('storage', handleSettingsUpdated);
    return () => {
      window.removeEventListener('storage', handleSettingsUpdated);
    };
  }, []);

  // Load store's saved payment configuration with resilient defaults
  const currentConfig: StorePaymentConfig = useMemo(() => {
    return (
      store?.paymentConfig || {
        enableCod: true,
        codInstructions: 'Siapkan uang pas saat barang diantar oleh kurir/penjual.',
        enableManualTransfer: true,
        manualBankName: 'BCA (Bank Central Asia)',
        manualBankAccountNumber: '',
        manualBankAccountHolder: '',
        manualQrisImageUrl: '',
        manualInstructions: DEFAULT_MANUAL_INSTRUCTIONS,
        enablePaymentGateway: true,
      }
    );
  }, [store?.paymentConfig]);

  // Form states
  const [enableCod, setEnableCod] = useState<boolean>(currentConfig.enableCod ?? true);
  const [codInstructions, setCodInstructions] = useState<string>(
    currentConfig.codInstructions || 'Siapkan uang pas saat barang diantar oleh kurir/penjual.'
  );

  const [enableManualTransfer, setEnableManualTransfer] = useState<boolean>(currentConfig.enableManualTransfer ?? true);
  const [manualBankName, setManualBankName] = useState<string>(
    currentConfig.manualBankName || 'BCA (Bank Central Asia)'
  );
  const [manualBankAccountNumber, setManualBankAccountNumber] = useState<string>(
    currentConfig.manualBankAccountNumber || ''
  );
  const [manualBankAccountHolder, setManualBankAccountHolder] = useState<string>(
    currentConfig.manualBankAccountHolder || ''
  );
  const [manualQrisImageUrl, setManualQrisImageUrl] = useState<string>(currentConfig.manualQrisImageUrl || '');
  const [manualInstructions, setManualInstructions] = useState<string>(
    resolveManualInstructions(currentConfig.manualInstructions)
  );
  const [isUploadingQris, setIsUploadingQris] = useState(false);
  const qrisFileInputRef = React.useRef<HTMLInputElement>(null);

  const handleQrisFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !store?.id) return;

    if (!file.type.startsWith('image/')) {
      onShowNotification?.(isEn ? 'File must be an image (JPG, PNG, or WEBP).' : 'File harus berupa gambar (JPG, PNG, atau WEBP).', 'error');
      return;
    }
    if (file.size > QRIS_MAX_FILE_BYTES) {
      onShowNotification?.(isEn ? 'QRIS photo must be 2 MB or smaller.' : 'Ukuran foto QRIS maksimal 2 MB.', 'error');
      return;
    }

    setIsUploadingQris(true);
    try {
      const url = await storeService.uploadQrisImage(store.id, file);
      setManualQrisImageUrl(url);
      markDirty();
      onShowNotification?.(isEn ? 'QRIS photo uploaded. Click Save to apply.' : 'Foto QRIS berhasil diupload. Klik Simpan untuk menerapkan.', 'success');
    } catch (err: any) {
      console.error('Upload QRIS gagal:', err);
      onShowNotification?.(err?.message || (isEn ? 'Failed to upload QRIS photo.' : 'Gagal mengupload foto QRIS.'), 'error');
    } finally {
      setIsUploadingQris(false);
    }
  };

  const [enablePaymentGateway, setEnablePaymentGateway] = useState<boolean>(
    currentConfig.enablePaymentGateway ?? true
  );

  // Metode pembayaran online = daftar asli dari Kroomoney (biaya per metode untuk contoh tagihan).
  const [searchQuery, setSearchQuery] = useState('');
  const [isMasterActive, setIsMasterActive] = useState(currentConfig.enablePaymentGateway ?? true);
  const KM_SAMPLE_AMOUNT = 100000;
  const km = useKroomoneyMethods({ amount: KM_SAMPLE_AMOUNT, enabled: isGatewayEnabledOnPlatform });

  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const markDirty = () => {
    if (!hasUnsavedChanges) setHasUnsavedChanges(true);
  };

  const filteredMethods = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return km.methods;
    return km.methods.filter((m) => `${m.name} ${m.group || ''} ${m.code}`.toLowerCase().includes(q));
  }, [km.methods, searchQuery]);

  const handleToggleMaster = () => {
    const nextState = !isMasterActive;
    setIsMasterActive(nextState);
    setEnablePaymentGateway(nextState);
    markDirty();
  };

  const handleSaveAll = async () => {
    if (!store?.id) return;
    setIsSaving(true);
    try {
      const updatedConfig: StorePaymentConfig = {
        enableCod,
        codInstructions,
        enableManualTransfer,
        manualBankName,
        manualBankAccountNumber,
        manualBankAccountHolder,
        manualQrisImageUrl,
        manualInstructions,
        enablePaymentGateway,
      };

      const updatedStore: Store = {
        ...store,
        paymentConfig: updatedConfig,
      };

      if (onUpdateStore) {
        await onUpdateStore(updatedStore);
      } else {
        await storeService.updateStore(store.id, { paymentConfig: updatedConfig });
      }

      setHasUnsavedChanges(false);
      if (onShowNotification) {
        onShowNotification(
          isEn
            ? 'Payment settings updated successfully!'
            : 'Pengaturan metode pembayaran toko berhasil disimpan!',
          'success'
        );
      }
    } catch (err: any) {
      console.error('Failed to save payment settings:', err);
      if (onShowNotification) {
        onShowNotification(
          isEn
            ? 'Failed to save settings: ' + (err?.message || '')
            : 'Gagal menyimpan pengaturan: ' + (err?.message || ''),
          'error'
        );
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200 font-sans pb-28 lg:pb-12 text-left w-full max-w-5xl mx-auto">
      {/* Breadcrumb Navigation */}
      <Breadcrumb
        items={[
          { label: t('nav_dashboard', 'Dashboard'), onClick: onNavigateDashboard },
          { label: t('nav_payment', 'Pengaturan Pembayaran'), isActive: true },
        ]}
      />

      {/* 1. Header Bar */}
      <div className="pb-3 border-b border-[#E5E0DD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold text-[#1F1F1F] tracking-tight flex items-center gap-2.5">
            <CreditCard className="w-5 h-5 text-[#66000E]" />
            <span>{isEn ? 'Payment Methods' : 'Metode Pembayaran'}</span>
          </h1>
          <p className="text-xs text-[#706866] mt-1">{isEn ? 'Choose the payment options available in your store.' : 'Pilih cara bayar yang tersedia di toko Anda.'}</p>
        </div>

        <button
          type="button"
          disabled={isSaving}
          onClick={handleSaveAll}
          className={`shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold text-xs transition cursor-pointer shadow-sm ${
            hasUnsavedChanges
              ? 'bg-[#66000E] hover:bg-[#55000C] text-white ring-2 ring-[#66000E]/30 animate-pulse'
              : 'bg-[#241A1A] hover:bg-black text-white'
          } disabled:opacity-50`}
        >
          {isSaving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-amber-300" />
              <span>{isEn ? 'Saving...' : 'Menyimpan...'}</span>
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              <span>{hasUnsavedChanges ? (isEn ? 'Save Changes *' : 'Simpan Perubahan *') : (isEn ? 'Save Settings' : 'Simpan Pengaturan')}</span>
            </>
          )}
        </button>
      </div>

      {/* ========================================================================= */}
      {/* KARTU 1: BAYAR DI TEMPAT (COD / CASH ON DELIVERY)                         */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl border border-[#E5E0DD] shadow-2xs overflow-hidden transition">
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-white via-white to-amber-50/30">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 border border-amber-200 shadow-2xs">
              <Banknote className="w-5 h-5 text-amber-700" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#241A1A]">{isEn ? 'Cash on Delivery (COD)' : 'Bayar di Tempat (COD)'}</h2>
              <p className="text-xs text-[#706866] mt-0.5">{isEn ? 'Pay in cash when the item is received.' : 'Bayar tunai saat barang diterima.'}</p>
            </div>
          </div>

          {/* Toggle Switch COD */}
          <div className="flex items-center justify-end gap-2 shrink-0">
            <span className="text-xs font-semibold text-[#706866] hidden sm:inline">
              {enableCod ? (isEn ? 'Active' : 'Aktif') : (isEn ? 'Inactive' : 'Nonaktif')}
            </span>
            <button
              type="button"
              onClick={() => {
                setEnableCod(!enableCod);
                markDirty();
              }}
              role="switch"
              aria-checked={enableCod}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                enableCod ? 'bg-[#027A48]' : 'bg-[#D1C9C5]'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                  enableCod ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Form Pengaturan COD jika aktif */}
        {enableCod && (
          <div className="p-4 sm:p-5 border-t border-[#E5E0DD] bg-[#FAF7F7] space-y-3">
            <label className="block text-xs font-bold text-[#241A1A]">{isEn ? 'COD Note for Buyers' : 'Catatan COD untuk Pembeli'}</label>
            <textarea
              rows={2}
              value={codInstructions}
              onChange={(e) => {
                setCodInstructions(e.target.value);
                markDirty();
              }}
              placeholder={isEn ? 'Example: Please prepare exact change upon delivery.' : 'Contoh: Siapkan uang pas saat barang diantar.'}
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E0DD] bg-white text-xs font-medium text-[#241A1A] placeholder:text-[#706866] focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition resize-none"
            />
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* KARTU 2: QRIS STATIS & REKENING BANK TOKO (MANUAL DIRECT TRANSFER)        */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl border border-[#E5E0DD] shadow-2xs overflow-hidden transition">
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-white via-white to-blue-50/30">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0 border border-blue-200 shadow-2xs">
              <QrCode className="w-5 h-5 text-blue-700" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#241A1A]">{isEn ? 'QRIS & Bank Transfer' : 'QRIS & Transfer Bank'}</h2>
              <p className="text-xs text-[#706866] mt-0.5">{isEn ? 'Funds go directly to your account.' : 'Dana langsung masuk ke rekening Anda.'}</p>
            </div>
          </div>

          {/* Toggle Switch Manual Transfer */}
          <div className="flex items-center justify-end gap-2 shrink-0">
            <span className="text-xs font-semibold text-[#706866] hidden sm:inline">
              {enableManualTransfer ? (isEn ? 'Active' : 'Aktif') : (isEn ? 'Inactive' : 'Nonaktif')}
            </span>
            <button
              type="button"
              onClick={() => {
                setEnableManualTransfer(!enableManualTransfer);
                markDirty();
              }}
              role="switch"
              aria-checked={enableManualTransfer}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                enableManualTransfer ? 'bg-[#027A48]' : 'bg-[#D1C9C5]'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                  enableManualTransfer ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Form Pengaturan QRIS & Rekening Toko jika aktif */}
        {enableManualTransfer && (
          <div className="p-4 sm:p-5 border-t border-[#E5E0DD] bg-[#FAF7F7] space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              {/* Nama Bank */}
              <div>
                <label className="block text-xs font-bold text-[#241A1A] mb-1.5">
                  Bank / E-Wallet *
                </label>
                <SearchableSelect
                  value={manualBankName}
                  onChange={(e) => {
                    setManualBankName(e.target.value);
                    markDirty();
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#E5E0DD] bg-white text-xs font-semibold text-[#241A1A] focus:outline-none focus:border-blue-600 cursor-pointer"
                >
                  {COMMON_BANKS.map((b) => (
                    <option key={b} value={b}>
                      {isEn && b === 'Lainnya / Bank Daerah' ? 'Other / Regional Bank' : b}
                    </option>
                  ))}
                </SearchableSelect>
              </div>

              {/* Nomor Rekening */}
              <div>
                <label className="block text-xs font-bold text-[#241A1A] mb-1.5">
                  {isEn ? 'Account / Phone No. *' : 'No. Rekening / HP *'}
                </label>
                <input
                  type="text"
                  value={manualBankAccountNumber}
                  onChange={(e) => {
                    setManualBankAccountNumber(e.target.value);
                    markDirty();
                  }}
                  placeholder={isEn ? 'Example: 1234567890 or 08123456789' : 'Contoh: 1234567890 atau 08123456789'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E0DD] bg-white text-xs font-semibold text-[#241A1A] placeholder:text-[#706866] focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                />
              </div>

              {/* Atas Nama Rekening */}
              <div>
                <label className="block text-xs font-bold text-[#241A1A] mb-1.5">
                  {isEn ? 'Account Holder *' : 'Atas Nama *'}
                </label>
                <input
                  type="text"
                  value={manualBankAccountHolder}
                  onChange={(e) => {
                    setManualBankAccountHolder(e.target.value);
                    markDirty();
                  }}
                  placeholder={isEn ? 'Example: Budi Santoso / Community Store' : 'Contoh: Budi Santoso / Toko Komunitas'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E0DD] bg-white text-xs font-semibold text-[#241A1A] placeholder:text-[#706866] focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition"
                />
              </div>
            </div>

            {/* Upload Foto QRIS Statis */}
            <div className="pt-2 border-t border-[#E5E0DD]/80">
              <label className="block text-xs font-bold text-[#241A1A] mb-1.5 flex items-center justify-between">
                <span>{isEn ? 'QRIS Photo (Optional)' : 'Foto QRIS (Opsional)'}</span>
                <span className="text-[11px] text-[#706866] font-normal">
                  {isEn ? 'JPG, PNG, or WEBP • max. 2 MB' : 'JPG, PNG, atau WEBP • maks. 2 MB'}
                </span>
              </label>

              <input
                ref={qrisFileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={handleQrisFileSelected}
              />

              {manualQrisImageUrl ? (
                <div className="p-3 bg-white rounded-xl border border-[#E5E0DD] flex flex-col sm:flex-row sm:items-center gap-3">
                  <img
                    src={manualQrisImageUrl}
                    alt={isEn ? 'QRIS barcode photo' : 'Foto Barcode QRIS'}
                    className="w-24 h-24 object-contain rounded-lg border border-gray-100 bg-white"
                  />
                  <div className="flex-1">
                    <span className="text-xs font-bold text-gray-900 block">{isEn ? 'Store QRIS Photo' : 'Foto QRIS Toko'}</span>
                    <span className="text-[11px] text-emerald-700 font-semibold">{isEn ? 'Shown at checkout' : 'Tampil saat checkout'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isUploadingQris}
                      onClick={() => qrisFileInputRef.current?.click()}
                      className="px-3 py-2 rounded-lg border border-[#E5E0DD] text-xs font-semibold text-[#241A1A] hover:bg-[#FAF7F7] transition cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                    >
                      {isUploadingQris ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImageIcon className="w-3.5 h-3.5" />}
                      <span>{isUploadingQris ? (isEn ? 'Uploading...' : 'Mengupload...') : (isEn ? 'Change Photo' : 'Ganti Foto')}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isUploadingQris}
                      onClick={() => {
                        setManualQrisImageUrl('');
                        markDirty();
                      }}
                      className="px-3 py-2 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50 transition cursor-pointer disabled:opacity-60"
                    >
                      {isEn ? 'Remove' : 'Hapus'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isUploadingQris || !store?.id}
                  onClick={() => qrisFileInputRef.current?.click()}
                  className="w-full py-6 rounded-xl border-2 border-dashed border-[#D1C9C5] bg-white hover:border-blue-500 hover:bg-blue-50/40 transition cursor-pointer disabled:opacity-60 flex flex-col items-center justify-center gap-1.5 text-[#706866]"
                >
                  {isUploadingQris ? (
                    <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-blue-600" />
                  )}
                  <span className="text-xs font-bold text-[#241A1A]">
                    {isUploadingQris ? (isEn ? 'Uploading QRIS photo...' : 'Mengupload foto QRIS...') : (isEn ? 'Upload QRIS Photo' : 'Upload Foto QRIS')}
                  </span>
                </button>
              )}
            </div>

            {/* Petunjuk Tambahan */}
            <div>
              <label className="block text-xs font-bold text-[#241A1A] mb-1.5">
                {isEn ? 'Payment Instructions' : 'Petunjuk Pembayaran'}
              </label>
              <textarea
                rows={2}
                value={manualInstructions}
                onChange={(e) => {
                  setManualInstructions(e.target.value);
                  markDirty();
                }}
                placeholder={DEFAULT_MANUAL_INSTRUCTIONS}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#E5E0DD] bg-white text-xs font-medium text-[#241A1A] placeholder:text-[#706866] focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600 transition resize-none"
              />
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* KARTU 3: PAYMENT GATEWAY OTOMATIS (KROOMONEY)                              */}
      {/* ========================================================================= */}
      {!isGatewayEnabledOnPlatform ? (
        <div className="bg-amber-50/75 border border-amber-300 rounded-2xl p-5 text-amber-950 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-2xs">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0 border border-amber-300/80 shadow-2xs">
              <CreditCard className="w-5 h-5 text-amber-800" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-amber-950">{isEn ? 'Payment Gateway Not Yet Available' : 'Payment Gateway Belum Tersedia'}</h3>
              <p className="text-xs text-amber-800 mt-1">{isEn ? 'For now, use COD or QRIS & Bank Transfer.' : 'Untuk sementara gunakan COD atau QRIS & Transfer Bank.'}</p>
            </div>
          </div>
        </div>
      ) : (
      <div className="bg-white rounded-2xl border border-[#E5E0DD] shadow-2xs overflow-hidden transition">
        {/* Top Header Card */}
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#F5E8EA] text-[#66000E] flex items-center justify-center shrink-0 shadow-2xs border border-[#E6DDDA]">
              <CreditCard className="w-5 h-5 text-[#66000E]" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#241A1A]">
                {isEn ? 'Online Payment (Kroomoney)' : 'Pembayaran Online (Kroomoney)'}
              </h2>
              <p className="text-xs text-[#706866] mt-0.5">
                {!enablePaymentGateway
                  ? isEn ? 'Disabled for your store' : 'Dinonaktifkan untuk toko Anda'
                  : km.loading
                  ? isEn ? 'Loading payment methods…' : 'Memuat metode pembayaran…'
                  : isEn
                  ? `${km.methods.length} methods available to buyers`
                  : `${km.methods.length} metode tersedia untuk pembeli`}
              </p>
            </div>
          </div>

          {/* Master Toggle Switch Gateway */}
          <div className="flex items-center justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-[#E5E0DD]">
            <button
              type="button"
              onClick={handleToggleMaster}
              role="switch"
              aria-checked={isMasterActive}
              aria-label={isEn ? 'Kroomoney online payment' : 'Pembayaran online Kroomoney'}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                isMasterActive ? 'bg-[#66000E]' : 'bg-[#D1C9C5]'
              }`}
              title={isMasterActive ? (isEn ? 'Disable online payment' : 'Nonaktifkan pembayaran online') : isEn ? 'Enable online payment' : 'Aktifkan pembayaran online'}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                  isMasterActive ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Daftar metode dari Kroomoney (hanya tampilan; diatur oleh Kroomoney) */}
        <div className="border-t border-[#E5E0DD] bg-[#FAF7F7] p-4 sm:p-5 space-y-4">
          <p className="text-[11px] text-[#706866] leading-relaxed">
            {isEn
              ? 'Buyers pay through Kroomoney, LapakQ\'s payment gateway. Payments are confirmed automatically and the order is marked paid. The methods below are provided by Kroomoney; fees are shown for a sample bill of Rp100.000.'
              : 'Pembeli membayar lewat Kroomoney, payment gateway LapakQ. Pembayaran dikonfirmasi otomatis dan pesanan langsung berstatus lunas. Metode di bawah disediakan Kroomoney; biaya ditampilkan untuk contoh tagihan Rp100.000.'}
            {km.sandbox && (
              <span className="ml-1 font-semibold text-amber-700">{isEn ? '(Sandbox mode)' : '(Mode sandbox)'}</span>
            )}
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
                  ? isEn ? 'Kroomoney chooses the method on its payment page.' : 'Metode dipilih pembeli di halaman pembayaran Kroomoney.'
                  : isEn ? 'No payment methods found' : 'Metode pembayaran tidak ditemukan'}
              </p>
            </div>
          ) : (
            <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 ${enablePaymentGateway ? '' : 'opacity-60'}`}>
              {filteredMethods.map((m) => (
                <div key={m.code} className="p-3 rounded-xl border border-[#E5E0DD] bg-white flex items-center gap-3 shadow-2xs">
                  <div className="w-14 h-9 rounded-lg bg-white border border-[#E5E0DD] flex items-center justify-center p-1 shrink-0">
                    {m.image ? (
                      <img src={m.image} alt={m.name} className="max-w-full max-h-full object-contain" loading="lazy" />
                    ) : (
                      <CreditCard className="w-4 h-4 text-[#706866]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-[#241A1A] leading-snug truncate">{m.name}</h4>
                    <p className="text-[10px] text-[#706866] truncate">
                      {[m.group, m.fee > 0 ? (isEn ? `Fee Rp${m.fee.toLocaleString('id-ID')}` : `Biaya Rp${m.fee.toLocaleString('id-ID')}`) : isEn ? 'No fee' : 'Tanpa biaya'].filter(Boolean).join(' · ')}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      )}
    </div>
  );
};
