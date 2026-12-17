import React, { useState, useEffect, useId } from 'react';
import {
  X,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Check,
  ShieldCheck,
  Server,
  Lock,
  Sparkles,
  RotateCcw,
  Rocket,
  Zap,
  Terminal,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  Sliders,
  Radio,
  Wifi,
  EyeOff,
} from 'lucide-react';
import { Store } from '../../types';
import { domainRequestService, DomainRequest } from '../../services/domainRequestService';
import { billingPlanService } from '../../services/billingPlanService';
import { storeService } from '../../services/storeService';
import { useStoreBaseDomain } from '../../utils/storeDomain';
import confetti from 'canvas-confetti';
import { sessionHeaders } from '../../services/supabaseClient';
import { useLanguage } from '../../contexts/LanguageContext';

interface PublishStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  store: Store;
  products?: any[];
  onNavigateDomain?: () => void;
  onPublish?: () => void;
  onUnpublish?: () => void;
}

type PublishModalStep = 'choose_domain' | 'confirm_subdomain' | 'auto_deploy' | 'published';

interface DeployStage {
  id: string;
  name: string;
  detail: string;
  status: 'pending' | 'running' | 'success' | 'failed';
}


export const PublishStoreModal: React.FC<PublishStoreModalProps> = ({
  isOpen,
  onClose,
  store,
  products = [],
  onNavigateDomain,
  onPublish,
  onUnpublish,
}) => {
  const { isEn } = useLanguage();
  const [step, setStep] = useState<PublishModalStep>('choose_domain');
  const [copied, setCopied] = useState(false);
  const [domainRequest, setDomainRequest] = useState<DomainRequest | null>(null);
  const [selectedDomainType, setSelectedDomainType] = useState<'random' | 'custom'>('random');

  // Subdomain selection & regeneration states
  const [randomSubdomain, setRandomSubdomain] = useState('');
  // Toko anggota komunitas memakai domain komunitasnya; toko tanpa komunitas memakai lapakq.com.
  const {
    domain: selectedBaseDomain,
    communityName: domainCommunityName,
    loading: isBaseDomainLoading,
  } = useStoreBaseDomain(store);
  const [isRegenerating, setIsRegenerating] = useState(false);

  // Auto Deploy states
  const [deployProgress, setDeployProgress] = useState(0);
  const [deployStages, setDeployStages] = useState<DeployStage[]>([]);
  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const [deployError, setDeployError] = useState<string | null>(null);

  // Function to generate creative, catchy subdomains based on store name
  const generateNewSubdomain = (storeName: string): string => {
    if (!storeName || !storeName.trim() || storeName === 'Belum Memiliki Toko' || storeName === 'Toko Baru UMKM') {
      return '';
    }

    const cleanName = storeName
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');

    if (!cleanName) return '';

    const tags = ['id', 'store', 'official', 'pro', 'shop', 'mart', 'jaya', 'hub', 'outlet', 'berkah', 'ku'];
    const randomTag = tags[Math.floor(Math.random() * tags.length)];
    const randomNum = Math.floor(100 + Math.random() * 900); // 3-digit number

    const patterns = [
      `${cleanName}-${randomNum}`,
      `${cleanName}-${randomTag}`,
      `${cleanName}-${randomTag}-${randomNum}`,
      `${randomTag}-${cleanName}-${randomNum}`,
    ];

    return patterns[Math.floor(Math.random() * patterns.length)];
  };

  const handleRegenerateSubdomain = () => {
    setIsRegenerating(true);
    setTimeout(() => {
      const generated = generateNewSubdomain(store.name);
      setRandomSubdomain(generated);
      setIsRegenerating(false);
    }, 280);
  };

  // Initialize modal state when opened
  useEffect(() => {
    if (!isOpen) return;
    setStep('choose_domain');
    setDeployProgress(0);
    setTerminalLogs([]);
    setDeployError(null);

    // Set initial random subdomain based on existing slug or generated
    const hasName = !!(store.name && store.name.trim() && store.name !== 'Belum Memiliki Toko' && store.name !== 'Toko Baru UMKM');
    const initialSlug = hasName
      ? (store.slug && !store.slug.startsWith('store-') ? store.slug : generateNewSubdomain(store.name))
      : '';
    setRandomSubdomain(initialSlug);

    domainRequestService.getRequestByStore(store.id).then((req) => {
      setDomainRequest(req);
      if (req && (req.status === 'active' || req.status === 'paid')) {
        setSelectedDomainType('custom');
      } else if (store.customDomain && store.domainStatus === 'connected') {
        setSelectedDomainType('custom');
      } else {
        setSelectedDomainType('random');
      }
    });
  }, [isOpen, store.id, store.name, store.slug, store.customDomain, store.domainStatus]);

  // Handle Auto Deploy Execution
  const startAutoDeploySimulation = async () => {
    // Langganan di muka dinonaktifkan: Publikasi toko terbuka penuh untuk semua merchant
    const isPaidPlan = true;

    setDeployError(null);
    setStep('auto_deploy');
    setDeployProgress(10);

    const cleanSlug = (randomSubdomain || store.slug || 'store').toLowerCase().replace(/[^a-z0-9-]/g, '');
    const cleanCustomDomain = selectedDomainType === 'custom' && activeCustomDomainName
      ? activeCustomDomainName.toLowerCase().replace(/^https?:\/\//, '').replace(/\/+$/, '').trim()
      : undefined;
    const primaryDomain = `${cleanSlug}.${selectedBaseDomain}`;
    const targetHost = cleanCustomDomain || primaryDomain;

    // Only real steps are shown: the server reports each one, nothing is ticked on a timer.
    // WHY: a timer marked Nginx/Tunnel/smoke test "done" while the store host had no DNS yet.
    setDeployStages([
      { id: '1', name: isEn ? 'Registering store address' : 'Mendaftarkan alamat toko', detail: targetHost, status: 'running' },
      { id: '2', name: isEn ? 'Public DNS' : 'DNS publik', detail: isEn ? 'Waiting for the domain to resolve' : 'Menunggu domain ter-resolve', status: 'pending' },
      { id: '3', name: isEn ? 'HTTPS access test' : 'Uji akses HTTPS', detail: `https://${primaryDomain}`, status: 'pending' },
    ]);
    const now = () => new Date().toLocaleTimeString(isEn ? 'en-US' : 'id-ID');
    setTerminalLogs([
      isEn
        ? `[${now()}] Registering ${primaryDomain}${cleanCustomDomain ? ` + ${cleanCustomDomain}` : ''} with the server...`
        : `[${now()}] Mendaftarkan ${primaryDomain}${cleanCustomDomain ? ` + ${cleanCustomDomain}` : ''} ke server...`,
      isEn
        ? `[${now()}] The server is checking public DNS and HTTPS access (max. ±45 seconds).`
        : `[${now()}] Server memeriksa DNS publik dan akses HTTPS (maks. ±45 detik).`,
    ]);
    setDeployProgress(30);

    const serverStages = (raw: unknown): DeployStage[] =>
      Array.isArray(raw)
        ? raw.map((s: any, idx: number) => ({
            id: String(idx + 1),
            name: String(s?.name || ''),
            detail: String(s?.detail || ''),
            status: s?.status === 'success' || s?.status === 'failed' ? s.status : 'pending',
          }))
        : [];

    try {
      const response = await fetch('/api/deploy/publish', {
        method: 'POST',
        headers: sessionHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          storeId: store.id,
          slug: cleanSlug,
          baseDomain: selectedBaseDomain,
          customDomain: cleanCustomDomain,
        }),
      });

      const resData = await response.json().catch(() => ({}));
      const reported = serverStages(resData.stages);
      if (reported.length) setDeployStages(reported);
      setTerminalLogs((prev) => [
        ...prev,
        ...reported.map((s) => `[${now()}] ${s.name}: ${s.status.toUpperCase()} — ${s.detail}`),
      ]);

      if (!response.ok || !resData.success) {
        if (!reported.length) {
          setDeployStages((prev) => prev.map((s) => (s.status === 'running' ? { ...s, status: 'failed' } : s)));
        }
        if (resData.code === 'DOMAIN_QUOTA_FULL') {
          throw new Error(
            isEn
              ? `The address quota for ${selectedBaseDomain} is full on the hosting panel. Contact the LapakQ admin to raise this domain's quota.`
              : `Kuota alamat di domain ${selectedBaseDomain} sudah penuh di server panel. Hubungi admin LapakQ agar kuota domain ini ditambah.`
          );
        }
        throw new Error(resData.error || resData.message || (isEn ? 'Failed to publish the store' : 'Gagal mempublikasikan toko'));
      }

      setDeployProgress(90);
      // The store is only marked live once its address answered; a failed save is reported, not hidden.
      await storeService.updateStore(
        store.id,
        {
          slug: cleanSlug,
          isPublished: true,
          customDomain: cleanCustomDomain || store.customDomain,
          domainStatus: cleanCustomDomain ? (resData.customDomainUrl ? 'connected' : 'pending') : store.domainStatus,
        },
        store.merchantId
      );
      await storeService.setPublishedStatus(store.id, true, store.merchantId);

      setDeployProgress(100);
      setTerminalLogs((prev) => [
        ...prev,
        `[${now()}] LIVE: ${resData.customDomainUrl || resData.primaryUrl}`,
      ]);

      if (onPublish) onPublish();

      setTimeout(() => {
        try {
          confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        } catch {}
        setStep('published');
      }, 500);
    } catch (err: any) {
      const errMsg = err?.message || (isEn ? 'An error occurred while publishing' : 'Terjadi kesalahan saat memproses publikasi');
      setDeployError(errMsg);
      setTerminalLogs((prev) => [
        ...prev,
        `[${now()}] ERROR: ${errMsg}`,
      ]);
    }
  };

  if (!isOpen) return null;

  const hasActiveCustomDomain = !!(
    (store.customDomain && store.domainStatus === 'connected') ||
    domainRequest?.status === 'active' ||
    domainRequest?.status === 'paid'
  );
  const activeCustomDomainName = store.customDomain || domainRequest?.fullDomain || '';

  // Final URL calculation
  const activeSlug = randomSubdomain || store.slug || '';
  const confirmedSubdomainUrl = activeSlug ? `https://${activeSlug}.${selectedBaseDomain}` : '';
  const liveStoreUrl =
    selectedDomainType === 'custom' && activeCustomDomainName
      ? `https://${activeCustomDomainName.replace(/^https?:\/\//, '')}`
      : confirmedSubdomainUrl || `https://${store.slug || 'toko'}.${selectedBaseDomain}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(liveStoreUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in duration-200 text-left font-sans">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-200 border border-[#E5E0DD] flex flex-col max-h-[92vh]">

        {/* ═══════════ MODAL HEADER ═══════════ */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-[#EBE5E2] bg-[#FAF7F7] shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                step === 'published'
                  ? 'bg-emerald-100 text-emerald-700'
                  : step === 'auto_deploy'
                  ? 'bg-blue-100 text-blue-700'
                  : 'bg-[#F5E8EA] text-[#66000E]'
              }`}
            >
              {step === 'published' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : step === 'auto_deploy' ? (
                <Rocket className="w-5 h-5 text-blue-600 animate-pulse" />
              ) : (
                <Globe className="w-5 h-5 text-[#66000E]" />
              )}
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#241A1A]">
                {step === 'choose_domain'
                  ? (isEn ? 'Choose Store Domain Address' : 'Pilih Alamat Domain Toko')
                  : step === 'confirm_subdomain'
                  ? (isEn ? 'Confirm Subdomain Choice' : 'Konfirmasi Pemilihan Subdomain')
                  : step === 'auto_deploy'
                  ? (isEn ? 'Auto Deploying to External API...' : 'Auto Deploying ke API Eksternal...')
                  : (isEn ? 'Store Published Successfully' : 'Toko Berhasil Dipublikasikan')}
              </h2>
              <p className="text-[11px] text-[#706866]">
                {step === 'choose_domain'
                  ? (isEn ? 'Choose the type of address for your online store' : 'Tentukan jenis alamat yang ingin digunakan untuk toko online Anda')
                  : step === 'confirm_subdomain'
                  ? (isEn ? 'Check the automatic subdomain or shuffle for a new combination' : 'Periksa subdomain otomatis atau acak ulang untuk kombinasi baru')
                  : step === 'auto_deploy'
                  ? (isEn ? 'Registering the address, then making sure the store actually opens' : 'Mendaftarkan alamat lalu memastikan toko benar-benar bisa dibuka')
                  : (isEn ? 'Your store website is now online and accessible to buyers' : 'Website toko Anda kini online dan dapat diakses pembeli')}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Tutup'}
            className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* ═══════════ MODAL BODY ═══════════ */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">

          {/* ─────────────────── TAHAP 1: PILIH ALAMAT DOMAIN ─────────────────── */}
          {step === 'choose_domain' && (
            <div className="space-y-3">
              {/* Opsi 1: Domain Random (Subdomain Otomatis) */}
              <div
                onClick={() => setSelectedDomainType('random')}
                className={`p-3.5 sm:p-4 rounded-xl border-2 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  selectedDomainType === 'random'
                    ? 'border-[#66000E] bg-rose-50/25 shadow-xs'
                    : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      selectedDomainType === 'random'
                        ? 'bg-[#F5E8EA] text-[#66000E]'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    <Globe className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-gray-900">
                      {isEn ? 'Random Domain' : 'Domain Random'}
                    </h4>
                    <p className="text-[11px] text-gray-500 truncate mt-0.5 font-mono">
                      {randomSubdomain || store.slug
                        ? `https://${randomSubdomain || store.slug}.${selectedBaseDomain}`
                        : (isEn ? `https://[store-name].${selectedBaseDomain}` : `https://[nama-toko].${selectedBaseDomain}`)}
                    </p>
                    <p className="text-[10px] text-gray-400 mt-1">
                      {isEn ? 'You can shuffle it again in the next confirmation step.' : 'Bisa diacak ulang di tahap konfirmasi berikutnya.'}
                    </p>
                  </div>
                </div>
                <div
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                    selectedDomainType === 'random' ? 'border-[#66000E]' : 'border-gray-300'
                  }`}
                >
                  {selectedDomainType === 'random' && (
                    <div className="w-2.5 h-2.5 rounded-full bg-[#66000E]" />
                  )}
                </div>
              </div>

              {/* Opsi 2: Custom Domain (.com / .id) */}
              <div
                onClick={() => setSelectedDomainType('custom')}
                className={`p-3.5 sm:p-4 rounded-xl border-2 transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  selectedDomainType === 'custom'
                    ? 'border-[#66000E] bg-rose-50/25 shadow-xs'
                    : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      selectedDomainType === 'custom'
                        ? 'bg-[#F5E8EA] text-[#66000E]'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    <Globe className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs sm:text-sm font-bold text-gray-900">{isEn ? 'Personal Custom Domain' : 'Custom Domain Pribadi'}</h4>
                    <p className="text-[11px] text-gray-500 truncate mt-0.5">
                      {hasActiveCustomDomain
                        ? `https://${activeCustomDomainName}`
                        : (isEn ? 'Use your own business brand domain name' : 'Gunakan nama domain brand bisnis Anda sendiri')}
                    </p>
                  </div>
                </div>
                <div
                  className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                    selectedDomainType === 'custom' ? 'border-[#66000E]' : 'border-gray-300'
                  }`}
                >
                  {selectedDomainType === 'custom' && (
                    <div className="w-2.5 h-2.5 rounded-full bg-[#66000E]" />
                  )}
                </div>
              </div>

              {/* Tautan Atur Domain jika belum terhubung */}
              {selectedDomainType === 'custom' && !hasActiveCustomDomain && onNavigateDomain && (
                <div className="p-3 bg-gray-50 border border-gray-200 rounded-xl flex items-center justify-between gap-3 text-xs animate-in fade-in duration-200">
                  <span className="text-gray-600 text-[11px]">{isEn ? "Don't have your own domain connected yet?" : 'Belum memiliki domain sendiri terhubung?'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigateDomain();
                    }}
                    className="font-bold text-[#66000E] hover:underline flex items-center gap-1 cursor-pointer shrink-0 text-xs"
                  >
                    <span>{isEn ? 'Set Up in Domain Menu' : 'Atur di Menu Domain'}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ─────────────────── TAHAP 2: KONFIRMASI SUBDOMAIN RANDOM & REGENERATE ─────────────────── */}
          {step === 'confirm_subdomain' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Kartu Subdomain Utama */}
              <div className="bg-gradient-to-br from-[#FAF7F7] to-rose-50/40 p-4 rounded-2xl border border-[#E5E0DD] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#706866] uppercase tracking-wider flex items-center gap-1.5">
                    <Globe className="w-3.5 h-3.5 text-[#66000E]" />
                    <span>{isEn ? 'Selected Store Subdomain' : 'Subdomain Toko Terpilih'}</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" />
                      SSL HTTPS Auto
                    </span>
                  </div>
                </div>

                {/* Subdomain Input & Regenerate Button */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0 flex items-center bg-white border border-[#D5CEC8] focus-within:border-[#66000E] focus-within:ring-1 focus-within:ring-[#66000E] rounded-xl px-3 py-2 shadow-2xs transition-colors">
                      <span className="text-xs font-medium text-gray-400 select-none shrink-0">https://</span>
                      <input
                        type="text"
                        value={randomSubdomain}
                        onChange={(e) =>
                          setRandomSubdomain(
                            e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
                          )
                        }
                        className="w-full min-w-0 text-xs font-bold text-gray-900 outline-none px-1.5 font-mono"
                        placeholder={isEn ? 'subdomain-name' : 'nama-subdomain'}
                      />
                      <span className="text-xs font-medium text-gray-500 select-none shrink-0">
                        .{selectedBaseDomain}
                      </span>
                    </div>

                    {/* Tombol Regenerate / Acak Ulang */}
                    <button
                      type="button"
                      onClick={handleRegenerateSubdomain}
                      disabled={isRegenerating}
                      title={isEn ? 'Shuffle subdomain' : 'Acak ulang subdomain'}
                      className="px-3 py-2 rounded-xl bg-white hover:bg-rose-50 border border-gray-200 hover:border-[#66000E] text-[#66000E] text-xs font-semibold transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer shrink-0 active:scale-95"
                    >
                      <RotateCcw
                        className={`w-3.5 h-3.5 shrink-0 ${isRegenerating ? 'animate-spin' : ''}`}
                      />
                      <span className="whitespace-nowrap">{isEn ? 'Shuffle' : 'Acak Ulang'}</span>
                    </button>
                  </div>
                  <p className="text-[10px] text-gray-500">
                    {isEn ? (
                      <>Click <strong>Shuffle</strong> to get a new random name variation, or edit the word above directly.</>
                    ) : (
                      <>Klik <strong>Acak Ulang</strong> untuk mendapatkan variasi nama acak baru, atau sesuaikan langsung kata di atas.</>
                    )}
                  </p>
                </div>

                {/* Domain Jaringan */}
                <div className="space-y-1.5 pt-1">
                  <label className="text-[11px] font-bold text-gray-700">{isEn ? 'Network Domain:' : 'Domain Jaringan:'}</label>
                  <div className="p-2.5 rounded-xl border border-[#66000E] bg-white shadow-xs ring-1 ring-[#66000E] flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-gray-900 font-mono truncate">
                      {isBaseDomainLoading ? (isEn ? 'Checking community domain…' : 'Memeriksa domain komunitas…') : `.${selectedBaseDomain}`}
                    </div>
                    {!isBaseDomainLoading && (
                      <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#F5E8EA] text-[#66000E]">
                        {domainCommunityName ? (isEn ? `${domainCommunityName} community domain` : `Domain komunitas ${domainCommunityName}`) : (isEn ? 'Default domain' : 'Domain default')}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-gray-500">
                    {domainCommunityName
                      ? (isEn ? "Community member stores automatically use their community's domain." : 'Toko anggota komunitas otomatis memakai domain komunitasnya.')
                      : (isEn ? 'Stores without a community use the default domain lapakq.com.' : 'Toko tanpa komunitas memakai domain default lapakq.com.')}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ─────────────────── TAHAP 3: SIMULASI AUTO DEPLOY ─────────────────── */}
          {step === 'auto_deploy' && (
            <div className="space-y-4 animate-in fade-in duration-200">
              {/* Progress Header */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-gray-800">
                  <span className="flex items-center gap-1.5">
                    <Rocket className="w-3.5 h-3.5 text-blue-600 animate-bounce" />
                    <span>Auto Deploying via Kroombox API...</span>
                  </span>
                  <span className="font-mono text-blue-600">{deployProgress}%</span>
                </div>
                {/* Progress Bar */}
                <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden border border-gray-200">
                  <div
                    className="bg-gradient-to-r from-blue-600 via-indigo-600 to-[#66000E] h-full rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${deployProgress}%` }}
                  />
                </div>
              </div>

              {/* Deployment Stages Checklist */}
              <div className="space-y-2 bg-gray-50 p-3.5 rounded-xl border border-gray-200">
                {deployStages.map((stage) => (
                  <div key={stage.id} className="flex items-center justify-between text-xs gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {stage.status === 'success' ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : stage.status === 'running' ? (
                        <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin shrink-0" />
                      ) : stage.status === 'failed' ? (
                        <X className="w-4 h-4 text-rose-600 shrink-0" />
                      ) : (
                        <div className="w-4 h-4 rounded-full border border-gray-300 shrink-0 bg-white" />
                      )}
                      <div className="min-w-0">
                        <span className={`font-semibold block truncate ${
                          stage.status === 'running' ? 'text-blue-900 font-bold' : stage.status === 'failed' ? 'text-rose-700 font-bold' : stage.status === 'success' ? 'text-gray-900' : 'text-gray-400'
                        }`}>
                          {stage.name}
                        </span>
                        <span className="text-[10px] text-gray-500 font-mono block truncate">
                          {stage.detail}
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] uppercase font-bold shrink-0">
                      {stage.status === 'success' && <span className="text-emerald-600">{isEn ? 'Done' : 'Selesai'}</span>}
                      {stage.status === 'running' && <span className="text-blue-600">{isEn ? 'Running' : 'Berjalan'}</span>}
                      {stage.status === 'failed' && <span className="text-rose-600">{isEn ? 'Error' : 'Gagal'}</span>}
                      {stage.status === 'pending' && <span className="text-gray-400">{isEn ? 'Wait' : 'Tunggu'}</span>}
                    </span>
                  </div>
                ))}
              </div>

              {/* Terminal Logs Simulation */}
              <div className="bg-[#0A2540] text-emerald-400 rounded-xl p-3 font-mono text-[10px] leading-relaxed max-h-32 overflow-y-auto space-y-1 shadow-inner border border-slate-700">
                <div className="text-slate-400 pb-1 border-b border-slate-700 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Terminal className="w-3 h-3 text-cyan-400" />
                    <span>External Deploy Console (v2.1)</span>
                  </span>
                  <span className="text-[9px] text-slate-500">Kroombox Cloud Hook</span>
                </div>
                {terminalLogs.map((log, idx) => (
                  <div key={idx} className="truncate">
                    {log}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─────────────────── TAHAP 4: SUKSES TERPUBLIKASIKAN ─────────────────── */}
          {step === 'published' && (
            <div className="text-center space-y-5 py-2 animate-in zoom-in-95 duration-200">
              {/* Animated Success Icon */}
              <div className="relative w-18 h-18 mx-auto">
                <div className="absolute inset-0 bg-emerald-100/80 rounded-full animate-ping opacity-30" />
                <div className="relative w-18 h-18 bg-emerald-50 border-2 border-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-sm">
                  <CheckCircle2 className="w-9 h-9 text-emerald-600" />
                </div>
              </div>

              <div className="space-y-1">
                <h3 className="text-base sm:text-lg font-bold text-[#241A1A]">
                  {isEn ? 'Congratulations! Your Online Store Is Officially Live' : 'Selamat! Toko Online Anda Resmi Live'}
                </h3>
                <p className="text-xs text-[#706866] max-w-sm mx-auto leading-relaxed">
                  {isEn ? (
                    <>
                      The subdomain is confirmed and the full catalog for{' '}
                      <span className="font-bold text-[#241A1A]">{store.name}</span> has been deployed to the public cloud network.
                    </>
                  ) : (
                    <>
                      Subdomain terkonfirmasi dan seluruh katalog untuk{' '}
                      <span className="font-bold text-[#241A1A]">{store.name}</span> telah selesai dideploy ke jaringan cloud publik.
                    </>
                  )}
                </p>
              </div>

              {/* URL Box */}
              <div className="bg-[#FAF7F7] rounded-xl p-4 border border-[#EBE5E2] text-left space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#706866] uppercase tracking-wider">
                    {isEn ? 'Official Website Address' : 'Alamat Website Resmi'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <ShieldCheck className="w-3 h-3" />
                    Auto Deploy Active
                  </span>
                </div>

                <div className="flex items-center justify-between bg-white border border-[#D5CEC8] rounded-xl p-2.5 shadow-2xs gap-2">
                  <span className="text-xs font-semibold text-[#241A1A] truncate flex-1 select-all font-mono">
                    {liveStoreUrl}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
                      copied
                        ? 'bg-emerald-600 text-white'
                        : 'bg-gray-100 hover:bg-gray-200 text-[#241A1A]'
                    }`}
                    title={isEn ? 'Copy Link' : 'Salin Tautan'}
                  >
                    {copied ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Copied!' : 'Tersalin!'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Copy' : 'Salin'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Unpublish & Reconfigure Options */}
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStep('choose_domain')}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold text-[#706866] hover:text-[#241A1A] hover:bg-[#F2EDEA] border border-[#E5E0DD] transition cursor-pointer flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Reconfigure Domain / Deploy' : 'Atur Ulang Domain / Deploy'}</span>
                </button>
                {onUnpublish && (
                  <button
                    type="button"
                    onClick={() => {
                      onUnpublish();
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 border border-rose-200 transition cursor-pointer flex items-center gap-1.5"
                    title={isEn ? 'Unpublish the store and return it to draft status' : 'Tarik publikasi toko dan kembalikan ke status draf'}
                  >
                    <EyeOff className="w-3.5 h-3.5 text-rose-600" />
                    <span>{isEn ? 'Unpublish Store' : 'Tarik Publikasi (Unpublish)'}</span>
                  </button>
                )}
              </div>
            </div>
          )}

        </div>

        {/* ═══════════ MODAL FOOTER ACTIONS ═══════════ */}
        <div className="p-4 border-t border-[#EBE5E2] bg-[#FAF7F7] shrink-0">
          {/* Footer choose_domain */}
          {step === 'choose_domain' && (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-[#706866] hover:text-[#241A1A] hover:bg-white rounded-xl transition cursor-pointer"
              >
                {isEn ? 'Cancel' : 'Batal'}
              </button>

              {selectedDomainType === 'random' ? (
                <button
                  type="button"
                  onClick={() => setStep('confirm_subdomain')}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#66000E] to-[#990014] hover:from-[#55000C] hover:to-[#800010] rounded-lg shadow-2xs transition active:scale-[0.98] cursor-pointer"
                >
                  <span>{isEn ? 'Continue' : 'Lanjutkan'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={startAutoDeploySimulation}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#66000E] to-[#990014] hover:from-[#55000C] hover:to-[#800010] rounded-lg shadow-2xs transition active:scale-[0.98] cursor-pointer"
                >
                  <Rocket className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Publish Store' : 'Publikasikan Toko'}</span>
                </button>
              )}
            </div>
          )}

          {/* Footer Step 2: confirm_subdomain */}
          {step === 'confirm_subdomain' && (
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setStep('choose_domain')}
                className="px-3 py-2 text-xs font-medium text-[#706866] hover:text-[#241A1A] hover:bg-white rounded-lg transition cursor-pointer flex items-center gap-1.5"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>{isEn ? 'Back' : 'Kembali'}</span>
              </button>

              <button
                type="button"
                onClick={startAutoDeploySimulation}
                disabled={isBaseDomainLoading}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-gradient-to-r from-[#66000E] to-[#990014] hover:from-[#55000C] hover:to-[#800010] rounded-lg shadow-2xs transition active:scale-[0.98] cursor-pointer disabled:opacity-60 disabled:cursor-wait"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>{isEn ? 'Confirm & Start Deploy' : 'Konfirmasi & Mulai Deploy'}</span>
              </button>
            </div>
          )}

          {/* Footer Step 3: auto_deploy */}
          {step === 'auto_deploy' && (
            <div className="flex items-center justify-between py-1 w-full">
              {deployError ? (
                <>
                  <span className="text-xs text-rose-600 font-semibold flex items-center gap-1.5">
                    <X className="w-3.5 h-3.5" />
                    <span className="break-words">{deployError}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => startAutoDeploySimulation()}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition cursor-pointer shrink-0"
                  >
                    {isEn ? 'Try again' : 'Coba lagi'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeployError(null);
                      setStep('choose_domain');
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition cursor-pointer"
                  >
                    {isEn ? 'Back' : 'Kembali'}
                  </button>
                </>
              ) : (
                <div className="flex items-center justify-center py-1 w-full">
                  <span className="text-xs text-gray-500 font-medium flex items-center gap-2">
                    <Wifi className="w-3.5 h-3.5 text-blue-500 animate-pulse" />
                    <span>{isEn ? 'Checking DNS and store access, please wait (max. ±1 minute)...' : 'Memeriksa DNS dan akses toko, harap tunggu (maks. ±1 menit)...'}</span>
                  </span>
                </div>
              )}
            </div>
          )}

          {/* Footer Step 4: published */}
          {step === 'published' && (
            <div className="flex items-center justify-end gap-2.5 w-full">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-xs font-semibold text-[#706866] hover:text-[#241A1A] hover:bg-white rounded-xl transition cursor-pointer"
              >
                {isEn ? 'Done' : 'Selesai'}
              </button>
              <a
                href={liveStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-bold text-white bg-gradient-to-r from-[#66000E] to-[#990014] hover:from-[#55000C] hover:to-[#800010] rounded-xl shadow-2xs transition cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{isEn ? 'Visit Store' : 'Kunjungi Toko'}</span>
              </a>
            </div>
          )}
        </div>

      </div>
    </div>
  );
};
