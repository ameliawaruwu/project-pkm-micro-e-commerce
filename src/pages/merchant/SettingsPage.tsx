import SearchableSelect from '../../components/common/SearchableSelect';
import React, { useState, useEffect } from 'react';
import { Save, Phone, MapPin, Store as StoreIcon, ExternalLink, Loader2, Sparkles, CheckCircle2 } from 'lucide-react';
import { Store } from '../../types';
import { useLanguage } from '../../contexts/LanguageContext';
import { Breadcrumb } from '../../components/common/Breadcrumb';
import { wilayahService, WilayahItem, PostalCodeItem, ReverseGeocodeResult } from '../../services/wilayahService';
import { StoreLocationPickerMap } from '../../components/merchant/StoreLocationPickerMap';
import { useStoreBaseDomain } from '../../utils/storeDomain';

export const UMKM_CATEGORIES = [
  'Kuliner & Minuman',
  'Fashion & Pakaian',
  'Kecantikan & Perawatan',
  'Elektronik & Gadget',
  'Kerajinan & Kriya',
  'Kesehatan & Farmasi',
  'Pertanian & Peternakan',
  'Jasa & Layanan',
  'UMKM & Retail',
  'Lainnya',
];

export const UMKM_CATEGORY_KEYS: Record<string, string> = {
  'Kuliner & Minuman': 'cat_culinary',
  'Fashion & Pakaian': 'cat_fashion',
  'Kecantikan & Perawatan': 'cat_beauty',
  'Elektronik & Gadget': 'cat_electronics',
  'Kerajinan & Kriya': 'cat_crafts',
  'Kesehatan & Farmasi': 'cat_health',
  'Pertanian & Peternakan': 'cat_agriculture',
  'Jasa & Layanan': 'cat_services',
  'UMKM & Retail': 'cat_retail',
  'Lainnya': 'cat_other',
};

interface SettingsPageProps {
  store: Store;
  onUpdateStore: (store: Store) => void;
  onCreateStore?: (storeData: Partial<Store>) => void;
  onPublishStore?: () => void;
  onOpenWithdraw?: () => void;
  onOpenShareModal?: () => void;
  onNavigateDashboard: () => void;
  onShowNotification: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  store,
  onUpdateStore,
  onCreateStore,
  onNavigateDashboard,
  onShowNotification,
}) => {
  const { t } = useLanguage();
  const isStoreNameEmpty =
    !store ||
    !store.id ||
    !store.name ||
    store.name === 'Belum Memiliki Toko' ||
    store.name === 'Toko Baru UMKM' ||
    store.name.trim() === '';
  const isNewStore = !store || !store.id || isStoreNameEmpty;
  const { domain: baseDomain } = useStoreBaseDomain(store);
  const storeUrl = store?.slug
    ? (store.customDomain ? `https://${store.customDomain}` : `https://${store.slug}.${baseDomain}`)
    : null;

  const [formData, setFormData] = useState({
    name: isStoreNameEmpty ? '' : store.name,
    slug: isStoreNameEmpty ? '' : (store.slug || ''),
    tagline: store?.tagline || '',
    description: store?.description || '',
    phoneWhatsApp: store?.phoneWhatsApp || '',
    category: store?.category || '',
    address: store?.address || '',
    addressDetail: store?.addressDetail || '',
    village: store?.village || store?.subdistrict || '',
    subdistrict: store?.subdistrict || store?.village || '',
    district: store?.district || '',
    city: store?.city || '',
    province: store?.province || '',
    postalCode: store?.postalCode || '',
    latitude: store?.latitude,
    longitude: store?.longitude,
    logoUrl: store?.logoUrl || '',
    bannerUrl: store?.bannerUrl || '',
  });

  // Sinkronisasi otomatis form data saat data store dari database tiba
  useEffect(() => {
    const isStoreEmpty =
      !store ||
      !store.id ||
      !store.name ||
      store.name === 'Belum Memiliki Toko' ||
      store.name === 'Toko Baru UMKM' ||
      store.name.trim() === '';

    setFormData({
      name: isStoreEmpty ? '' : (store.name || ''),
      slug: isStoreEmpty ? '' : (store.slug || ''),
      tagline: store?.tagline || '',
      description: store?.description || '',
      phoneWhatsApp: store?.phoneWhatsApp || '',
      category: store?.category || '',
      address: store?.address || '',
      addressDetail: store?.addressDetail || '',
      village: store?.village || store?.subdistrict || '',
      subdistrict: store?.subdistrict || store?.village || '',
      district: store?.district || '',
      city: store?.city || '',
      province: store?.province || '',
      postalCode: store?.postalCode || '',
      latitude: store?.latitude,
      longitude: store?.longitude,
      logoUrl: store?.logoUrl || '',
      bannerUrl: store?.bannerUrl || '',
    });
  }, [
    store?.id,
    store?.name,
    store?.slug,
    store?.tagline,
    store?.description,
    store?.phoneWhatsApp,
    store?.address,
    store?.province,
    store?.city,
    store?.category
  ]);

  // State Wilayah Indonesia Cascade Dropdown
  const [provinces, setProvinces] = useState<WilayahItem[]>([]);
  const [regencies, setRegencies] = useState<WilayahItem[]>([]);
  const [districts, setDistricts] = useState<WilayahItem[]>([]);
  const [villages, setVillages] = useState<WilayahItem[]>([]);
  const [postalCodes, setPostalCodes] = useState<PostalCodeItem[]>([]);

  const [selectedProvinceId, setSelectedProvinceId] = useState<string>('');
  const [selectedRegencyId, setSelectedRegencyId] = useState<string>('');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string>('');
  const [selectedVillageId, setSelectedVillageId] = useState<string>('');

  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [loadingRegencies, setLoadingRegencies] = useState(false);
  const [loadingDistricts, setLoadingDistricts] = useState(false);
  const [loadingVillages, setLoadingVillages] = useState(false);
  const [loadingPostalCodes, setLoadingPostalCodes] = useState(false);

  // Inisialisasi daftar Provinsi & sinkronisasi data toko yang sudah ada
  useEffect(() => {
    let isMounted = true;
    const initWilayah = async () => {
      setLoadingProvinces(true);
      try {
        const provs = await wilayahService.getProvinces();
        if (!isMounted) return;
        setProvinces(provs);

        // Jika toko sudah punya data provinsi, cari ID yang cocok
        if (formData.province) {
          const matchedProv = provs.find(
            (p) => p.name.toLowerCase() === formData.province.toLowerCase() ||
                   formData.province.toLowerCase().includes(p.name.toLowerCase())
          );
          if (matchedProv) {
            setSelectedProvinceId(matchedProv.id);
            setLoadingRegencies(true);
            const regs = await wilayahService.getRegencies(matchedProv.id);
            if (!isMounted) return;
            setRegencies(regs);

            // Cocokkan Kabupaten / Kota
            if (formData.city) {
              const matchedReg = regs.find(
                (r) => r.name.toLowerCase() === formData.city.toLowerCase() ||
                       formData.city.toLowerCase().includes(r.name.toLowerCase())
              );
              if (matchedReg) {
                setSelectedRegencyId(matchedReg.id);
                setLoadingDistricts(true);
                const dists = await wilayahService.getDistricts(matchedReg.id);
                if (!isMounted) return;
                setDistricts(dists);

                // Cocokkan Kecamatan
                if (formData.district) {
                  const matchedDist = dists.find(
                    (d) => d.name.toLowerCase() === formData.district.toLowerCase() ||
                           formData.district.toLowerCase().includes(d.name.toLowerCase())
                  );
                  if (matchedDist) {
                    setSelectedDistrictId(matchedDist.id);
                    setLoadingVillages(true);
                    const vills = await wilayahService.getVillages(matchedDist.id);
                    if (!isMounted) return;
                    setVillages(vills);

                    // Cocokkan Desa/Kelurahan
                    const currentVill = formData.village || formData.subdistrict;
                    if (currentVill) {
                      const matchedVill = vills.find(
                        (v) => v.name.toLowerCase() === currentVill.toLowerCase() ||
                               currentVill.toLowerCase().includes(v.name.toLowerCase())
                      );
                      if (matchedVill) {
                        setSelectedVillageId(matchedVill.id);
                        // Muat opsi daftar kode pos untuk dropdown
                        setLoadingPostalCodes(true);
                        const codes = await wilayahService.getPostalCodes(
                          matchedVill.name,
                          matchedDist.name,
                          matchedReg.name
                        );
                        if (isMounted) setPostalCodes(codes);
                        setLoadingPostalCodes(false);
                      }
                    }
                  }
                }
              }
            }
          }
        }
      } catch (err) {
        console.warn('Error loading initial wilayah:', err);
      } finally {
        if (isMounted) {
          setLoadingProvinces(false);
          setLoadingRegencies(false);
          setLoadingDistricts(false);
          setLoadingVillages(false);
        }
      }
    };

    initWilayah();
    return () => {
      isMounted = false;
    };
  }, []);

  // Handler pergantian Provinsi
  const handleProvinceChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const provId = e.target.value;
    setSelectedProvinceId(provId);
    setSelectedRegencyId('');
    setSelectedDistrictId('');
    setSelectedVillageId('');
    setRegencies([]);
    setDistricts([]);
    setVillages([]);
    setPostalCodes([]);

    const foundProv = provinces.find((p) => p.id === provId);
    const provName = foundProv ? foundProv.name : '';
    setFormData((prev) => ({
      ...prev,
      province: provName,
      city: '',
      district: '',
      subdistrict: '',
      village: '',
      postalCode: '',
    }));

    if (provId) {
      setLoadingRegencies(true);
      const regs = await wilayahService.getRegencies(provId);
      setRegencies(regs);
      setLoadingRegencies(false);
    }
  };

  // Handler pergantian Kabupaten / Kota
  const handleRegencyChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const regId = e.target.value;
    setSelectedRegencyId(regId);
    setSelectedDistrictId('');
    setSelectedVillageId('');
    setDistricts([]);
    setVillages([]);
    setPostalCodes([]);

    const foundReg = regencies.find((r) => r.id === regId);
    const regName = foundReg ? foundReg.name : '';
    setFormData((prev) => ({
      ...prev,
      city: regName,
      district: '',
      subdistrict: '',
      village: '',
      postalCode: '',
    }));

    if (regId) {
      setLoadingDistricts(true);
      const dists = await wilayahService.getDistricts(regId);
      setDistricts(dists);
      setLoadingDistricts(false);
    }
  };

  // Handler pergantian Kecamatan
  const handleDistrictChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const distId = e.target.value;
    setSelectedDistrictId(distId);
    setSelectedVillageId('');
    setVillages([]);
    setPostalCodes([]);

    const foundDist = districts.find((d) => d.id === distId);
    const distName = foundDist ? foundDist.name : '';
    setFormData((prev) => ({
      ...prev,
      district: distName,
      subdistrict: '',
      village: '',
      postalCode: '',
    }));

    if (distId) {
      setLoadingVillages(true);
      const vills = await wilayahService.getVillages(distId);
      setVillages(vills);
      setLoadingVillages(false);
    }
  };

  // Handler pergantian Desa / Kelurahan & Memuat Pilihan Kode Pos untuk Dropdown
  const handleVillageChange = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const villId = e.target.value;
    setSelectedVillageId(villId);
    setPostalCodes([]);

    const foundVill = villages.find((v) => v.id === villId);
    const villName = foundVill ? foundVill.name : '';
    setFormData((prev) => ({
      ...prev,
      village: villName,
      subdistrict: villName,
      postalCode: '', // Tidak langsung terisi, menunggu dipilih oleh merchant dari dropdown
    }));

    if (villName) {
      setLoadingPostalCodes(true);
      try {
        const foundDist = districts.find((d) => d.id === selectedDistrictId);
        const foundReg = regencies.find((r) => r.id === selectedRegencyId);
        const codes = await wilayahService.getPostalCodes(
          villName,
          foundDist ? foundDist.name : formData.district,
          foundReg ? foundReg.name : formData.city
        );
        setPostalCodes(codes);
      } catch (err) {
        console.warn('[SettingsPage] Gagal memuat daftar kode pos:', err);
      } finally {
        setLoadingPostalCodes(false);
      }
    }
  };

  // Handler saat merchant memilih kode pos dari dropdown
  const handlePostalCodeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const codeVal = e.target.value;
    const selectedItem = postalCodes.find((p) => p.code === codeVal);
    setFormData((prev) => ({
      ...prev,
      postalCode: codeVal,
      latitude: prev.latitude ?? selectedItem?.latitude,
      longitude: prev.longitude ?? selectedItem?.longitude,
    }));
  };

  // Helper normalisasi nama wilayah agar pencocokan nama akurat
  const cleanWilayahName = (s?: string) =>
    (s || '')
      .toLowerCase()
      .replace(/^(kabupaten|kota|kecamatan|desa|kelurahan|daerah khusus ibukota|dki)\s+/i, '')
      .replace(/\s+(kabupaten|kota|regency|city)$/i, '')
      .trim();

  const findBestWilayah = (list: WilayahItem[], target?: string) => {
    if (!target || !target.trim()) return null;
    const t = cleanWilayahName(target);
    if (!t) return null;
    // 1. Exact match setelah dibersihkan
    let found = list.find((item) => cleanWilayahName(item.name) === t);
    if (found) return found;
    // 2. Substring match
    found = list.find(
      (item) =>
        cleanWilayahName(item.name).includes(t) || t.includes(cleanWilayahName(item.name))
    );
    return found || null;
  };

  // Handler otomatis ketika memilih atau menggeser pin pada live maps / Ambil Titik GPS
  const handleLocationSelectFromMap = async (loc: ReverseGeocodeResult) => {
    // 1. Langsung REPLACE seluruh nilai formData alamat dengan data deteksi GPS baru
    const newAddress = loc.address || loc.displayName || '';
    const newDetail = loc.addressDetail || '';
    const newProvince = loc.province || '';
    const newCity = loc.city || '';
    const newDistrict = loc.district || '';
    const newVillage = loc.village || '';
    const newPostalCode = loc.postalCode || '';

    setFormData((prev) => ({
      ...prev,
      latitude: loc.latitude,
      longitude: loc.longitude,
      address: newAddress,
      addressDetail: newDetail,
      province: newProvince,
      city: newCity,
      district: newDistrict,
      village: newVillage,
      subdistrict: newVillage || newDistrict,
      postalCode: newPostalCode,
    }));

    // 2. Sinkronkan cascade dropdown wilayah Indonesia secara otomatis
    try {
      let currentProvinces = provinces;
      if (!currentProvinces || currentProvinces.length === 0) {
        currentProvinces = await wilayahService.getProvinces();
        setProvinces(currentProvinces);
      }

      // Cocokkan Provinsi
      if (newProvince) {
        const matchedProv = findBestWilayah(currentProvinces, newProvince);
        if (matchedProv) {
          setSelectedProvinceId(matchedProv.id);
          setFormData((prev) => ({ ...prev, province: matchedProv.name }));
          setLoadingRegencies(true);
          const regs = await wilayahService.getRegencies(matchedProv.id);
          setRegencies(regs);
          setLoadingRegencies(false);

          // Cocokkan Kabupaten / Kota
          if (newCity) {
            const matchedReg = findBestWilayah(regs, newCity);
            if (matchedReg) {
              setSelectedRegencyId(matchedReg.id);
              setFormData((prev) => ({ ...prev, city: matchedReg.name }));
              setLoadingDistricts(true);
              const dists = await wilayahService.getDistricts(matchedReg.id);
              setDistricts(dists);
              setLoadingDistricts(false);

              // Cocokkan Kecamatan
              if (newDistrict) {
                const matchedDist = findBestWilayah(dists, newDistrict);
                if (matchedDist) {
                  setSelectedDistrictId(matchedDist.id);
                  setFormData((prev) => ({ ...prev, district: matchedDist.name }));
                  setLoadingVillages(true);
                  const vills = await wilayahService.getVillages(matchedDist.id);
                  setVillages(vills);
                  setLoadingVillages(false);

                  // Cocokkan Desa / Kelurahan
                  if (newVillage) {
                    const matchedVill = findBestWilayah(vills, newVillage);
                    if (matchedVill) {
                      setSelectedVillageId(matchedVill.id);
                      setFormData((prev) => ({
                        ...prev,
                        village: matchedVill.name,
                        subdistrict: matchedVill.name,
                      }));
                    }
                  }

                  // Muat daftar kode pos dropdown
                  const vName = newVillage || (vills[0] ? vills[0].name : '');
                  setLoadingPostalCodes(true);
                  const codes = await wilayahService.getPostalCodes(
                    vName,
                    matchedDist.name,
                    matchedReg.name
                  );
                  if (codes.length > 0) {
                    const chosenCode = (newPostalCode && codes.some((c) => c.code === newPostalCode))
                      ? newPostalCode
                      : codes[0].code;
                    setFormData((prev) => ({ ...prev, postalCode: chosenCode }));
                    if (newPostalCode && !codes.some((c) => c.code === newPostalCode)) {
                      setPostalCodes([
                        {
                          code: newPostalCode,
                          village: vName,
                          district: matchedDist.name,
                          isExact: true,
                        },
                        ...codes,
                      ]);
                    } else {
                      setPostalCodes(codes);
                    }
                  }
                  setLoadingPostalCodes(false);
                }
              }
            }
          }
        }
      }
    } catch (err) {
      console.warn('[SettingsPage] Error syncing cascade dropdown from live map:', err);
    }

    onShowNotification(t('store_address_autofilled_info', '📍 Alamat & wilayah otomatis terisi dari titik peta!'), 'info');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formData.name.trim();
    const generatedSlug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    // Slug = alamat toko (<slug>.lapakq.com). Dibuat sekali dari nama saat toko belum punya slug;
    // mengganti nama toko tidak mengubah alamat agar tautan toko yang sudah terbit tidak putus.
    const existingSlug = (store?.slug || '').trim();
    const autoSlug = existingSlug || generatedSlug;

    if (isNewStore && onCreateStore) {
      onCreateStore({
        name: formData.name.trim(),
        slug: autoSlug,
        tagline: formData.tagline.trim(),
        description: formData.description.trim(),
        phoneWhatsApp: formData.phoneWhatsApp.trim(),
        category: formData.category || 'UMKM & Retail',
        address: formData.address.trim(),
        addressDetail: formData.addressDetail.trim(),
        village: formData.village.trim(),
        subdistrict: formData.subdistrict.trim(),
        district: formData.district.trim(),
        city: formData.city.trim(),
        province: formData.province.trim(),
        postalCode: formData.postalCode.trim(),
        latitude: formData.latitude,
        longitude: formData.longitude,
      });
      onShowNotification(t('store_created_success', '🎉 Toko berhasil dibuat!'));
    } else {
      const updated: Store = {
        ...store,
        name: formData.name.trim(),
        slug: autoSlug,
        tagline: formData.tagline.trim(),
        description: formData.description.trim(),
        phoneWhatsApp: formData.phoneWhatsApp.trim(),
        category: formData.category || 'UMKM & Retail',
        address: formData.address.trim(),
        addressDetail: formData.addressDetail.trim(),
        village: formData.village.trim(),
        subdistrict: formData.subdistrict.trim(),
        district: formData.district.trim(),
        city: formData.city.trim(),
        province: formData.province.trim(),
        postalCode: formData.postalCode.trim(),
        latitude: formData.latitude,
        longitude: formData.longitude,
        logoUrl: formData.logoUrl.trim(),
        bannerUrl: formData.bannerUrl.trim(),
        onboarding: {
          storeNameSet: true,
          productUploaded: Boolean(store.onboarding?.productUploaded),
          paymentConnected: Boolean(store.onboarding?.paymentConnected),
        },
      };
      onUpdateStore(updated);
      onShowNotification(t('settings_saved_notif', 'Pengaturan toko berhasil disimpan!'));
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-200 font-sans pb-24 lg:pb-8 w-full text-left">
      <Breadcrumb
        items={[
          { label: t('nav_dashboard', 'Dashboard'), onClick: onNavigateDashboard },
          { label: t('nav_settings', 'Pengaturan Toko'), isActive: true },
        ]}
      />

      <div className="pb-3 border-b border-[#E5E0DD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <h1 className="text-lg sm:text-xl font-semibold text-[#1F1F1F] tracking-tight flex items-center gap-2.5">
          <StoreIcon className="w-5 h-5 text-[#66000E]" />
          <span>{isNewStore ? t('create_store_title', 'Buat Toko Online') : t('nav_settings', 'Pengaturan Toko')}</span>
        </h1>
        {!isNewStore && storeUrl && Boolean(store.isPublished) && (
          <a
            href={store.customDomain ? `https://${store.customDomain}` : storeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#66000E] hover:bg-[#801010] text-white text-xs font-semibold shadow-xs transition cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{t('open_store_browser', 'Buka Toko di Browser')}</span>
          </a>
        )}
      </div>

      <div className="w-full">
        <div className="bg-white rounded-2xl p-5 sm:p-6 border border-[#EAEAEA] shadow-xs space-y-5">
          <div className="pb-3 border-b border-[#EAEAEA] flex items-center justify-between">
            <div>
              <h2 className="font-bold text-sm sm:text-base text-[#1F1F1F]">
                {isNewStore ? t('fill_store_data', 'Isi Data Toko Anda') : t('store_information_online', 'Informasi Toko Online')}
              </h2>
              <p className="text-[11px] sm:text-xs text-[#777777] mt-0.5">
                {t('fill_store_data_desc', 'Lengkapi identitas toko dan alamat lengkap operasional usaha Anda')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {!isNewStore && (
                <span className={`text-[10px] sm:text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
                  Boolean(store.isPublished)
                    ? 'bg-[#ECFDF3] text-[#027A48] border-[#ABEFC6]'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}>
                  {Boolean(store.isPublished) ? t('badge_store_active', 'Etalase Aktif') : t('badge_store_draft', 'Draf (Belum Publikasi)')}
                </span>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* SECTION 1: PROFIL & KONTAK TOKO (2-COLUMN GRID) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              {/* Nama Toko */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] mb-1">
                  {t('store_name_umkm', 'Nama Toko UMKM')} <span className="text-[#66000E]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder={t('store_name_placeholder', 'Masukkan nama toko online Anda')}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E0DD] text-xs font-semibold text-[#1F1F1F] bg-white focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E]"
                />
              </div>

              {/* Kategori Usaha UMKM */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] mb-1">
                  {t('store_category', 'Kategori Usaha UMKM')} <span className="text-[#66000E]">*</span>
                </label>
                <SearchableSelect
                  required
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E0DD] text-xs font-medium text-[#1F1F1F] bg-white focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E] cursor-pointer"
                >
                  <option value="" disabled>{t('store_category_select', '-- Pilih Kategori Usaha --')}</option>
                  {UMKM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {t(UMKM_CATEGORY_KEYS[cat] || '', cat)}
                    </option>
                  ))}
                </SearchableSelect>
              </div>

              {/* Nomor WhatsApp Toko */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] mb-1">
                  {t('store_wa_number', 'Nomor WhatsApp Toko')} <span className="text-[#66000E]">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-3.5 h-3.5 text-[#777777] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    required
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={16}
                    value={formData.phoneWhatsApp}
                    onChange={(e) => {
                      const numericOnly = e.target.value.replace(/\D/g, '');
                      setFormData({ ...formData, phoneWhatsApp: numericOnly });
                    }}
                    onKeyDown={(e) => {
                      if (
                        ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Enter', 'Home', 'End'].includes(e.key) ||
                        ((e.ctrlKey || e.metaKey) && ['a', 'c', 'v', 'x'].includes(e.key.toLowerCase()))
                      ) {
                        return;
                      }
                      if (!/^[0-9]$/.test(e.key)) {
                        e.preventDefault();
                      }
                    }}
                    onPaste={(e) => {
                      e.preventDefault();
                      const pastedData = e.clipboardData.getData('text');
                      const digits = pastedData.replace(/\D/g, '');
                      const target = e.target as HTMLInputElement;
                      const start = target.selectionStart || 0;
                      const end = target.selectionEnd || 0;
                      const current = formData.phoneWhatsApp;
                      const updated = (current.substring(0, start) + digits + current.substring(end)).slice(0, 16);
                      setFormData({ ...formData, phoneWhatsApp: updated });
                    }}
                    placeholder={t('store_wa_placeholder', 'Contoh: 081234567890')}
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#E5E0DD] text-xs text-[#1F1F1F] bg-white focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E]"
                  />
                </div>
              </div>

              {/* Tagline Singkat */}
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] mb-1">
                  {t('store_tagline', 'Tagline Singkat')}
                </label>
                <input
                  type="text"
                  value={formData.tagline}
                  onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                  placeholder={t('store_tagline_placeholder', 'Misal: Toko Resmi Oleh-oleh Khas Nusantara')}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E0DD] text-xs text-[#1F1F1F] bg-white focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E]"
                />
              </div>

              {/* Deskripsi Toko (Full width) */}
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] mb-1">
                  {t('store_desc', 'Deskripsi Toko')}
                </label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder={t('store_desc_placeholder', 'Tuliskan deskripsi singkat mengenai produk dan keunggulan toko Anda...')}
                  className="w-full px-3 py-2 rounded-lg border border-[#E5E0DD] text-xs text-[#1F1F1F] bg-white focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E] resize-y min-h-[52px]"
                />
              </div>
            </div>

            {/* SECTION 2: HIERARKI ALAMAT TOKO (MENGERUCUT DARI PROVINSI HINGGA DETAIL) */}
            <div className="pt-3.5 border-t border-[#EAEAEA] space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#66000E]" />
                  <h3 className="text-xs font-bold text-[#1F1F1F] uppercase tracking-wide">
                    {t('store_operational_address', 'Alamat Lengkap Operasional Toko')}
                  </h3>
                </div>
                <span className="text-[10.5px] font-medium text-gray-500 hidden sm:inline-block">
                  {t('store_address_step_hint', 'Pilih berurutan: Provinsi ➔ Kabupaten ➔ Kecamatan ➔ Desa')}
                </span>
              </div>

              {/* Provinsi & Kabupaten/Kota (Cascade) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {/* Dropdown Provinsi */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] mb-1 flex items-center justify-between">
                    <span>{t('store_province', 'Provinsi')} <span className="text-[#66000E]">*</span></span>
                    {loadingProvinces && <Loader2 className="w-3 h-3 animate-spin text-[#66000E]" />}
                  </label>
                  <SearchableSelect
                    required
                    value={selectedProvinceId}
                    onChange={handleProvinceChange}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E0DD] text-xs font-medium text-[#1F1F1F] bg-white focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E] cursor-pointer"
                  >
                    <option value="">{t('store_select_province', '-- Pilih Provinsi --')}</option>
                    {provinces.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                    {formData.province && !provinces.some((p) => p.id === selectedProvinceId) && (
                      <option value="custom-prov">{formData.province}</option>
                    )}
                  </SearchableSelect>
                </div>

                {/* Dropdown Kabupaten / Kota */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] mb-1 flex items-center justify-between">
                    <span>{t('store_city', 'Kabupaten / Kota')} <span className="text-[#66000E]">*</span></span>
                    {loadingRegencies && <Loader2 className="w-3 h-3 animate-spin text-[#66000E]" />}
                  </label>
                  <SearchableSelect
                    required
                    disabled={!selectedProvinceId && regencies.length === 0}
                    value={selectedRegencyId}
                    onChange={handleRegencyChange}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E0DD] text-xs font-medium text-[#1F1F1F] bg-white disabled:bg-gray-50 disabled:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E] cursor-pointer"
                  >
                    <option value="">
                      {!selectedProvinceId
                        ? t('store_select_city_first', '-- Pilih Provinsi Terlebih Dahulu --')
                        : t('store_select_city', '-- Pilih Kabupaten / Kota --')}
                    </option>
                    {regencies.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                    {formData.city && !regencies.some((r) => r.id === selectedRegencyId) && (
                      <option value="custom-city">{formData.city}</option>
                    )}
                  </SearchableSelect>
                </div>
              </div>

              {/* Kecamatan, Desa / Kelurahan & Kode Pos */}
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
                {/* Dropdown Kecamatan */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] mb-1 flex items-center justify-between">
                    <span>{t('store_district', 'Kecamatan')} <span className="text-[#66000E]">*</span></span>
                    {loadingDistricts && <Loader2 className="w-3 h-3 animate-spin text-[#66000E]" />}
                  </label>
                  <SearchableSelect
                    required
                    disabled={!selectedRegencyId && districts.length === 0}
                    value={selectedDistrictId}
                    onChange={handleDistrictChange}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E0DD] text-xs font-medium text-[#1F1F1F] bg-white disabled:bg-gray-50 disabled:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E] cursor-pointer"
                  >
                    <option value="">
                      {!selectedRegencyId
                        ? t('store_select_district_first', '-- Pilih Kabupaten Dahulu --')
                        : t('store_select_district', '-- Pilih Kecamatan --')}
                    </option>
                    {districts.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                    {formData.district && !districts.some((d) => d.id === selectedDistrictId) && (
                      <option value="custom-dist">{formData.district}</option>
                    )}
                  </SearchableSelect>
                </div>

                {/* Dropdown Desa / Kelurahan */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] mb-1 flex items-center justify-between">
                    <span>{t('store_village', 'Desa / Kelurahan')} <span className="text-[#66000E]">*</span></span>
                    {loadingVillages && <Loader2 className="w-3 h-3 animate-spin text-[#66000E]" />}
                  </label>
                  <SearchableSelect
                    required
                    disabled={!selectedDistrictId && villages.length === 0}
                    value={selectedVillageId}
                    onChange={handleVillageChange}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E0DD] text-xs font-medium text-[#1F1F1F] bg-white disabled:bg-gray-50 disabled:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E] cursor-pointer"
                  >
                    <option value="">
                      {!selectedDistrictId
                        ? t('store_select_village_first', '-- Pilih Kecamatan Dahulu --')
                        : t('store_select_village', '-- Pilih Desa / Kelurahan --')}
                    </option>
                    {villages.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                    {(formData.village || formData.subdistrict) && !villages.some((v) => v.id === selectedVillageId) && (
                      <option value="custom-vill">{formData.village || formData.subdistrict}</option>
                    )}
                  </SearchableSelect>
                </div>

                {/* Kode Pos (Dropdown Pilihan) */}
                <div className="sm:col-span-2 md:col-span-1">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] mb-1 flex items-center gap-1.5">
                    <span>{t('store_postal_code', 'Kode Pos')} <span className="text-[#66000E]">*</span></span>
                    {loadingPostalCodes && (
                      <Loader2 className="w-3 h-3 animate-spin text-[#66000E]" />
                    )}
                  </label>
                  <SearchableSelect
                    required
                    disabled={!selectedVillageId && postalCodes.length === 0}
                    value={formData.postalCode}
                    onChange={handlePostalCodeChange}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E0DD] text-xs font-medium text-[#1F1F1F] bg-white disabled:bg-gray-50 disabled:text-gray-400 focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E] cursor-pointer"
                  >
                    <option value="">
                      {!selectedVillageId
                        ? t('store_select_postal_code_first', '-- Pilih Kelurahan Dahulu --')
                        : loadingPostalCodes
                        ? t('store_loading_postal_code', '-- Memuat... --')
                        : postalCodes.length === 0
                        ? t('store_postal_code_not_available', '-- Tidak Tersedia --')
                        : t('store_select_postal_code', '-- Pilih Kode Pos --')}
                    </option>
                    {postalCodes.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.code}
                      </option>
                    ))}
                    {formData.postalCode && !postalCodes.some((p) => p.code === formData.postalCode) && (
                      <option value={formData.postalCode}>{formData.postalCode}</option>
                    )}
                  </SearchableSelect>
                </div>
              </div>

              {/* Alamat Jalan & Detail Alamat (2 Columns) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {/* Alamat Jalan / Utama */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] mb-1">
                    {t('store_street_address', 'Alamat (Nama Jalan, No. Bangunan, RT/RW)')} <span className="text-[#66000E]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    placeholder={t('store_street_address_placeholder', 'Contoh: Jl. Riau No. 112, RT 03/RW 02')}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E0DD] text-xs text-[#1F1F1F] bg-white focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E]"
                  />
                </div>

                {/* Detail Alamat (Patokan / Blok / Gedung) */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#666666] mb-1">
                    {t('store_address_detail', 'Detail Alamat (Patokan / Blok / Gedung / Unit)')}
                  </label>
                  <input
                    type="text"
                    value={formData.addressDetail}
                    onChange={(e) => setFormData({ ...formData, addressDetail: e.target.value })}
                    placeholder={t('store_address_detail_placeholder', 'Contoh: Ruko Sentra Niaga Blok B-12')}
                    className="w-full px-3 py-2 rounded-lg border border-[#E5E0DD] text-xs text-[#1F1F1F] bg-white focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E]"
                  />
                </div>
              </div>

              {/* PETA TITIK KEAKURATAN LOKASI TOKO (MAPS + GPS) */}
              <div className="pt-1">
                <StoreLocationPickerMap
                  latitude={formData.latitude}
                  longitude={formData.longitude}
                  fullAddressString={[
                    formData.address,
                    formData.village,
                    formData.district,
                    formData.city,
                    formData.province,
                  ].filter(Boolean).join(', ')}
                  onChangeCoordinates={(lat, lng) => {
                    setFormData((prev) => ({
                      ...prev,
                      latitude: lat,
                      longitude: lng,
                    }));
                  }}
                  onLocationSelect={handleLocationSelectFromMap}
                />
              </div>
            </div>

            <div className="pt-3.5 border-t border-[#EAEAEA] flex justify-end">
              <button
                type="submit"
                className="px-5 py-2 min-h-[38px] rounded-lg bg-[#66000E] hover:bg-[#801010] text-white font-semibold text-xs flex items-center gap-2 shadow-xs transition cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isNewStore ? t('btn_create_store_now', 'Buat Toko Sekarang') : t('btn_save_settings', 'Simpan Pengaturan')}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
