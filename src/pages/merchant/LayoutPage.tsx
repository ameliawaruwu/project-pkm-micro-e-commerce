import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  Store,
  StoreLayoutSettings,
  StoreSectionConfig,
  Product,
  StoreSectionOptions,
} from '../../types';
import {
  DEFAULT_STORE_LAYOUT,
  LAYOUT_PRESETS,
  getStoreSections,
  SHARED_CHROME_SECTION_IDS,
  SectionTemplateDef,
  STORE_TEMPLATES,
} from '../../utils/layoutConstants';
import { EditorTopBar } from '../../components/layout-editor/EditorTopBar';
import { LeftPanelSections } from '../../components/layout-editor/LeftPanelSections';
import { CenterPreviewCanvas } from '../../components/layout-editor/CenterPreviewCanvas';
import { RightPanelSettings } from '../../components/layout-editor/RightPanelSettings';
import { AddSectionModal } from '../../components/layout-editor/AddSectionModal';
import { StoreLayoutSetupWizard } from '../../components/layout-editor/StoreLayoutSetupWizard';
import { ThemeLibraryView, TemplateGalleryItem, SavedThemeItem, TEMPLATE_GALLERY_ITEMS } from '../../components/layout-editor/ThemeLibraryView';
import { PublishStoreModal } from '../../components/layout-editor/PublishStoreModal';
import { ArrowLeft, ArrowRight, Monitor, Tablet, Smartphone, Palette, Loader2, EyeOff, Eye } from 'lucide-react';
import { useCmsStore } from '../../cms/useCmsStore';
import { filterRealProducts } from '../../utils/demoProducts';
import { THEME_DATA_MAP } from '../../themes/themeData';
import { normalizeThemeId } from '../../themes/ThemeRegistry';
import { resolveThemeForSections, HIDDEN_SECTION_IDS } from '../../themes/sectionResolver';
import { storeService } from '../../services/storeService';
import { loadThemeDrafts, saveThemeDrafts } from '../../services/themeDraftService';
import { fetchStoreBaseDomain } from '../../utils/storeDomain';
import { fitDeviceModeToViewport, getViewportDeviceMode, type PreviewDeviceMode } from '../../utils/responsivePreview';
import { ScaledDeviceFrame, DEVICE_DESIGN_WIDTH } from '../../components/layout-editor/ScaledDeviceFrame';
import { useAuth } from '../../contexts/AuthContext';
import { sessionHeaders } from '../../services/supabaseClient';
import { useLanguage } from '../../contexts/LanguageContext';

interface LayoutPageProps {
  store: Store;
  products: Product[];
  onSaveLayout: (layoutSettings: StoreLayoutSettings) => void;
  onPublishStore?: () => void;
  onUnpublishStore?: () => void;
  onOpenStorefront: () => void;
  onOpenPhoneSimulator: () => void;
  onShowNotification: (msg: string) => void;
  onBack?: () => void;
  onNavigateDashboard?: () => void;
  onNavigateDomain?: () => void;
}

export const LayoutPage: React.FC<LayoutPageProps> = ({
  store,
  products,
  onSaveLayout,
  onPublishStore,
  onUnpublishStore,
  onOpenStorefront,
  onOpenPhoneSimulator,
  onShowNotification,
  onBack,
  onNavigateDashboard,
  onNavigateDomain,
}) => {
  const [currentStore, setCurrentStore] = useState<Store>(store);
  const { user } = useAuth();
  const { isEn } = useLanguage();
  const cmsProducts = useCmsStore(state => state.products);

  const initialSections = useMemo(
    () => getStoreSections(store.layoutSettings),
    [store.layoutSettings]
  );

  const [sections, setSections] = useState<StoreSectionConfig[]>(initialSections);
  const [selectedSectionKey, setSelectedSectionKey] = useState<string | null>(
    initialSections.length > 0 ? (initialSections[0].key || `${initialSections[0].id}-0`) : null
  );
  // Device preview awal mengikuti lebar layar: di HP langsung "Ponsel", bukan "Desktop".
  const [deviceMode, setDeviceMode] = useState<PreviewDeviceMode>(getViewportDeviceMode);
  const [activePreset, setActivePreset] = useState<string>('standard');
  const [hasChanges, setHasChanges] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [addModalCategoryFilter, setAddModalCategoryFilter] = useState<string | undefined>(undefined);
  const [primaryAccent, setPrimaryAccent] = useState<string>(
    store.layoutSettings?.primaryAccent || '#66000E'
  );
  const [isSaving, setIsSaving] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isWizardOpen, setIsWizardOpen] = useState(false);
  const [activeLeftPane, setActiveLeftPane] = useState<'sections' | 'settings'>('sections');
  const [editorMobileTab, setEditorMobileTab] = useState<'canvas' | 'sections' | 'settings'>('canvas');
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  
  // Theme Library vs Editor Mode
  const [pageMode, setPageMode] = useState<'library' | 'preview' | 'loading' | 'editor'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('mode') === 'editor' || params.get('editTheme')) {
        return 'editor';
      }
    }
    return 'library';
  });

  const [previewTemplate, setPreviewTemplate] = useState<TemplateGalleryItem | null>(null);
  const [previewDevice, setPreviewDevice] = useState<PreviewDeviceMode>(getViewportDeviceMode);

  // Saat layar menyempit (HP diputar, jendela diperkecil), turunkan device preview yang tidak lagi muat.
  useEffect(() => {
    const fitToViewport = () => {
      setDeviceMode(fitDeviceModeToViewport);
      setPreviewDevice(fitDeviceModeToViewport);
    };
    window.addEventListener('resize', fitToViewport);
    return () => window.removeEventListener('resize', fitToViewport);
  }, []);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [loadingTemplateName, setLoadingTemplateName] = useState('');
  const [activePage, setActivePage] = useState('homepage');

  const [activeThemeId, setActiveThemeId] = useState<any>(() => {
    const raw = (store.layoutSettings as any)?.activeThemeId || store.layoutSettings?.themeStyle || 'minimalist';
    return normalizeThemeId(raw);
  });

  // Tema aktif harus cocok dengan bagian-bagian layout. Bila layout berisi bagian khas template
  // lain (mis. "Koleksi Privat" milik Luxury), pakai tema pemilik bagian itu agar tidak ada
  // bagian kosong dan yang tersimpan ke toko juga benar.
  useEffect(() => {
    const resolved = resolveThemeForSections(activeThemeId, sections.map((s) => s.id));
    if (resolved !== normalizeThemeId(activeThemeId)) {
      setActiveThemeId(resolved);
    }
  }, [sections, activeThemeId]);

  // Sync template from URL parameter if opened via new tab (?mode=editor&editTheme=...)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const editTheme = params.get('editTheme');
      if (editTheme) {
        const found = TEMPLATE_GALLERY_ITEMS.find(
          (t) => t.id === editTheme || t.storeTemplate.id === editTheme
        );
        if (found) {
          const storeTemplate = found.storeTemplate;
          const newSections = storeTemplate.sections.map((s, idx) => ({
            ...s,
            key: s.key || `${s.id}-${idx}`,
            order: s.order !== undefined ? s.order : idx,
          }));
          setSections(newSections);
          setSelectedSectionKey(newSections[0]?.key || null);
          setPrimaryAccent(found.primaryAccent);
          const mappedThemeId = normalizeThemeId(found.storeTemplate.id);
          setActiveThemeId(mappedThemeId);
          useCmsStore.getState().loadThemeData(mappedThemeId);
          setPageMode('editor');
        }
      }
    }
  }, []);
  const [showGlobalSettings, setShowGlobalSettings] = useState(false);
  const [globalSettings, setGlobalSettings] = useState<any>(() => {
    const defaultSettings = {
      colors: { primary: '#2C6ECB', secondary: '#1E40AF', background: '#FFFFFF', surface: '#F6F6F7', text: '#202223', mutedText: '#6D7175', border: '#E1E3E5' },
      typography: { headingFont: store.layoutSettings?.fontFamily || 'Inter', bodyFont: store.layoutSettings?.fontFamily || 'Inter', headingSize: 'md', bodySize: 'md' },
      buttons: { radius: 'md', style: 'solid' },
      cards: { radius: 'lg', shadow: 'sm', border: true },
      layout: { contentWidth: 'normal', sectionSpacing: 'normal' }
    };
    const incoming = store.layoutSettings?.globalThemeSettings;
    if (!incoming) return defaultSettings;
    return {
      ...defaultSettings,
      ...incoming,
      colors: { ...defaultSettings.colors, ...(incoming.colors || {}) },
      typography: { ...defaultSettings.typography, ...(incoming.typography || {}) },
      buttons: { ...defaultSettings.buttons, ...(incoming.buttons || {}) },
      cards: { ...defaultSettings.cards, ...(incoming.cards || {}) },
      layout: { ...defaultSettings.layout, ...(incoming.layout || {}) },
    };
  });

  // Keep useCmsStore synchronized when merchant products are updated
  useEffect(() => {
    useCmsStore.getState().setProductsFromMerchant(products || []);
  }, [products]);

  // Sync store info to useCmsStore whenever activeThemeId or store name changes
  useEffect(() => {
    if (activeThemeId) {
      const themeData = THEME_DATA_MAP[activeThemeId] || THEME_DATA_MAP['editorial'];
      const activeName = (currentStore.name && currentStore.name !== 'Toko Sayur' && currentStore.name !== 'Green Market Indonesia')
        ? currentStore.name
        : (activeThemeId === 'editorial' ? 'LOOKSEE' : themeData.storeInfo.name);

      useCmsStore.getState().updateStoreInfo({
        name: activeName,
        description: currentStore.description || themeData.storeInfo.description,
        address: currentStore.address || '',
        email: (currentStore as any).email || user?.email || '',
        phone: '',
        logoUrl: currentStore.logoUrl || '',
      });
    }
  }, [activeThemeId, currentStore.name, currentStore.logoUrl, user?.email]);

  // 1. Cek apakah merchant memiliki produk nyata di Daftar Produk
  const hasMerchantProducts = Boolean(products && products.length > 0);

  // 2. Jika ada produk merchant, tampilkan produk merchant. Jika kosong, tampilkan mock template bawaan.
  const displayProducts = useMemo(() => {
    if (hasMerchantProducts) {
      return products;
    }
    if (cmsProducts && cmsProducts.length > 0) {
      return cmsProducts;
    }
    const themeData = THEME_DATA_MAP[activeThemeId] || THEME_DATA_MAP['minimalist'];
    return themeData?.products || [];
  }, [hasMerchantProducts, products, cmsProducts, activeThemeId]);

  // Multi-page sections map state
  const [pageSectionsMap, setPageSectionsMap] = useState<Record<string, StoreSectionConfig[]>>(() => {
    const brandName = (currentStore.name && currentStore.name !== 'Toko Sayur' && currentStore.name !== 'Green Market Indonesia')
      ? currentStore.name
      : (activeThemeId === 'editorial' ? 'LOOKSEE' : currentStore.name || 'Toko Saya');

    const defaultMap: Record<string, StoreSectionConfig[]> = {
      homepage: initialSections,
      catalog: [
        { 
          key: 'header-0', 
          id: 'header', 
          title: 'Header & Navbar Toko', 
          isVisible: true,
          options: {
            heading: brandName,
            storeName: brandName,
          }
        },
        { key: 'search_category-0', id: 'search_category', title: 'Bilah Pencarian & Kategori', isVisible: true },
        {
          key: 'product_grid-0',
          id: 'product_grid',
          title: 'Katalog Produk Lengkap',
          isVisible: true,
          options: {
            heading: 'The Catalogue',
            subheading: 'Curated Collection',
            gridColumns: 3,
            productCount: 12,
            showPrice: true,
            showCategory: true,
            showRating: true,
            showAddToCart: true,
            showStockBadge: true,
            showCategoryTabs: true,
            showSearchBar: true,
          }
        },
        { key: 'store_benefits-0', id: 'store_benefits', title: 'Keunggulan Toko', isVisible: true },
        { 
          key: 'footer-0', 
          id: 'footer', 
          title: 'Footer Toko', 
          isVisible: true,
          options: {
            heading: brandName,
            storeName: brandName,
          }
        }
      ],
      product: [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'featured_products-0', id: 'featured_products', title: 'Produk Terkait & Rekomendasi', isVisible: true, options: { featuredTitle: 'Produk Terkait & Rekomendasi', productCount: 4 } },
        { key: 'store_benefits-0', id: 'store_benefits', title: 'Keunggulan Toko', isVisible: true },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ],
      about: [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'brand_story-0', id: 'brand_story', title: 'Kisah & Filosofi Toko', isVisible: true, options: { heading: 'Tentang Toko Kami', description: store.description || store.tagline || 'Produsen & Pengrajin lokal tepercaya dengan standar mutu tertinggi.' } },
        { key: 'store_benefits-0', id: 'store_benefits', title: 'Keunggulan Layanan', isVisible: true },
        { key: 'testimonials-0', id: 'testimonials', title: 'Ulasan Pelanggan', isVisible: true },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ],
      promo: [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'promo_banner-0', id: 'promo_banner', title: 'Banner Promo Spesial', isVisible: true, options: { heading: 'Promo Spesial Hari Ini', description: 'Nikmati potongan harga eksklusif untuk produk UMKM pilihan', discountBadge: 'DISKON HINGGA 50%' } },
        { key: 'featured_products-0', id: 'featured_products', title: 'Produk Diskon Spesial', isVisible: true, options: { featuredTitle: 'Produk Diskon Terlaris', productCount: 8 } },
        { key: 'newsletter-0', id: 'newsletter', title: 'Newsletter Voucher', isVisible: true },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ],
      contact: [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'store_info-0', id: 'store_info', title: 'Info & Kontak Toko', isVisible: true, options: { heading: 'Hubungi Kami', description: `Alamat: ${store.address || store.city || 'Indonesia'}. WhatsApp: ${store.phoneWhatsApp || ''}` } },
        { key: 'store_benefits-0', id: 'store_benefits', title: 'Layanan Pelanggan', isVisible: true },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ],
      login: [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ],
      register: [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ],
      forgot_password: [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ],
      cart: [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ],
      checkout: [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ],
      thank_you: [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ],
      orders: [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ],
      order_detail: [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ],
      profile: [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ]
    };

    if (store.layoutSettings?.pages && Array.isArray(store.layoutSettings.pages)) {
      store.layoutSettings.pages.forEach((p) => {
        if (p.slug && p.sections && p.sections.length > 0) {
          defaultMap[p.slug] = p.sections.map((s, idx) => ({ ...s, key: s.key || `${s.id}-${idx}` }));
        }
      });
    }

    return defaultMap;
  });

  // Email kontak footer: default ke email akun merchant agar ikut tersimpan saat Simpan/Publikasikan.
  useEffect(() => {
    const ownerEmail = (currentStore as any).email || user?.email;
    if (!ownerEmail) return;
    setPageSectionsMap((prev) => {
      let changed = false;
      const next: Record<string, StoreSectionConfig[]> = {};
      for (const [page, sections] of Object.entries(prev)) {
        next[page] = sections.map((section) => {
          if (section.id === 'footer' && !(section.options as any)?.email) {
            changed = true;
            return { ...section, options: { ...(section.options || {}), email: ownerEmail } as any };
          }
          return section;
        });
      }
      return changed ? next : prev;
    });
  }, [user?.email]);

  useEffect(() => {
    setCurrentStore(store);
  }, [store]);

  // Check URL for previewTheme to automatically open preview overlay (like Canva)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const themeId = params.get('previewTheme');
    if (themeId) {
      const template = TEMPLATE_GALLERY_ITEMS.find((t) => t.storeTemplate.id === themeId || t.id === themeId);
      if (template) {
        setPreviewTemplate(template);
        const mappedThemeId = normalizeThemeId(template.storeTemplate?.id || template.id);
        useCmsStore.getState().loadThemeData(mappedThemeId);
        setActiveThemeId(mappedThemeId);
        
        setPreviewDevice(getViewportDeviceMode());
        setPageMode('preview');
        // Clean up URL so it doesn't get stuck in preview mode on reload
        const newUrl = window.location.pathname + (currentStore.slug ? `?toko=${currentStore.slug}` : '');
        window.history.replaceState({}, '', newUrl);
      }
    }
  }, [currentStore.slug]);

  const handlePageChange = (newPageId: string) => {
    if (newPageId === activePage) return;
    setPageSectionsMap((prevMap) => {
      const updatedMap = { ...prevMap, [activePage]: sections };
      const aliasKey = newPageId === 'catalog' ? 'catalog' : newPageId === 'katalog' ? 'catalog' : newPageId;
      const targetSections = updatedMap[aliasKey] || updatedMap[newPageId] || [
        { key: 'header-0', id: 'header', title: 'Header & Navbar Toko', isVisible: true },
        { key: 'product_grid-0', id: 'product_grid', title: 'Katalog Produk', isVisible: true, options: { gridColumns: 3, productCount: 12, showPrice: true, showAddToCart: true } },
        { key: 'footer-0', id: 'footer', title: 'Footer Toko', isVisible: true }
      ];

      // Preserve header & footer branding options from homepage
      const hpHeader = updatedMap['homepage']?.find((s) => s.id === 'header');
      const hpFooter = updatedMap['homepage']?.find((s) => s.id === 'footer');

      const brandFallback = (currentStore.name && currentStore.name !== 'Toko Sayur' && currentStore.name !== 'Green Market Indonesia')
        ? currentStore.name
        : (activeThemeId === 'editorial' ? 'LOOKSEE' : currentStore.name || 'Toko Saya');

      // Header & footer sama di semua halaman: seluruh pengaturan beranda (menu navigasi,
      // toggle, sosial media, tautan legal, dll.) disalin ke halaman tujuan.
      const syncSharedSection = (sec: StoreSectionConfig, homeSection?: StoreSectionConfig) => {
        const merged: any = { ...sec.options, ...homeSection?.options };
        merged.heading = merged.heading || brandFallback;
        merged.storeName = merged.storeName || brandFallback;
        return { ...sec, options: merged };
      };

      const syncedSections = targetSections.map((sec) => {
        if (sec.id === 'header') return syncSharedSection(sec, hpHeader);
        if (sec.id === 'footer') return syncSharedSection(sec, hpFooter);
        return sec;
      });

      setSections(syncedSections);
      setSelectedSectionKey(syncedSections.length > 0 ? (syncedSections[0].key || `${syncedSections[0].id}-0`) : null);
      return { ...updatedMap, [aliasKey]: syncedSections };
    });
    setActivePage(newPageId);
  };

  // Auto-sync current editor draft state to sessionStorage & localStorage for preview tab
  const lastDraftJsonRef = useRef<string>('');
  useEffect(() => {
    // If merchant does not have a store yet, NEVER auto-save any draft
    if (!currentStore.id) {
      try {
        sessionStorage.removeItem('microcms_preview_draft');
        localStorage.removeItem('microcms_preview_draft');
      } catch (e) {}
      return;
    }

    const updatedMap = { ...pageSectionsMap, [activePage]: sections };
    const pagesConfig = Object.entries(updatedMap).map(([slug, secs]) => ({
      id: slug,
      title: slug === 'homepage' ? 'Halaman Utama' : slug.charAt(0).toUpperCase() + slug.slice(1),
      slug,
      sections: secs,
    }));

    const finalProducts = (products && products.length > 0)
      ? products
      : (cmsProducts || []).filter((p: any) => !p.id?.startsWith('pro_p') && !p.id?.startsWith('mock-'));

    const draftStore = {
      ...currentStore,
      layoutSettings: {
        ...currentStore.layoutSettings,
        sections: updatedMap['homepage'] || sections,
        primaryAccent,
        fontFamily: globalSettings?.typography?.headingFont || globalSettings?.typography?.bodyFont || currentStore.layoutSettings?.fontFamily || 'Inter',
        globalThemeSettings: globalSettings,
        activeThemeId,
        themeStyle: activeThemeId,
        pages: pagesConfig,
        activePage,
      },
      products: finalProducts,
    };

    const draftJson = JSON.stringify(draftStore);
    if (lastDraftJsonRef.current === draftJson) {
      return; // Skip identical updates to eliminate flickering / infinite re-render loops
    }
    lastDraftJsonRef.current = draftJson;

    try {
      sessionStorage.setItem('microcms_preview_draft', draftJson);
      localStorage.setItem('microcms_preview_draft', draftJson);
      if (finalProducts && finalProducts.length > 0) {
        sessionStorage.setItem('microcms_cms_products', JSON.stringify(finalProducts));
        localStorage.setItem('microcms_cms_products', JSON.stringify(finalProducts));
      } else {
        sessionStorage.removeItem('microcms_cms_products');
        localStorage.removeItem('microcms_cms_products');
      }
      window.dispatchEvent(new Event('cms_draft_updated'));
    } catch (e) {
      console.error('Failed to sync preview draft:', e);
    }
  }, [sections, pageSectionsMap, activePage, primaryAccent, globalSettings, activeThemeId, currentStore, products, cmsProducts]);

  const handleOpenPreviewTab = () => {
    const updatedMap = { ...pageSectionsMap, [activePage]: sections };
    const pagesConfig = Object.entries(updatedMap).map(([slug, secs]) => ({
      id: slug,
      title: slug === 'homepage' ? 'Halaman Utama' : slug.charAt(0).toUpperCase() + slug.slice(1),
      slug,
      sections: secs,
    }));

    const finalProducts = (products && products.length > 0)
      ? products
      : (cmsProducts || []).filter((p: any) => !p.id?.startsWith('pro_p') && !p.id?.startsWith('mock-'));

    const previewSlug = currentStore.slug || (user ? `toko-${user.id.replace(/[^a-z0-9]/g, '').slice(0, 10)}` : 'toko-preview');

    const draftStore = {
      ...currentStore,
      id: currentStore.id || 'preview-store-id',
      slug: previewSlug,
      isPublished: Boolean(currentStore.isPublished),
      layoutSettings: {
        ...currentStore.layoutSettings,
        sections: updatedMap['homepage'] || sections,
        primaryAccent,
        fontFamily: globalSettings?.typography?.headingFont || globalSettings?.typography?.bodyFont || currentStore.layoutSettings?.fontFamily || 'Inter',
        globalThemeSettings: globalSettings,
        activeThemeId,
        themeStyle: activeThemeId,
        pages: pagesConfig,
        activePage,
      },
      products: finalProducts,
    };

    const draftJson = JSON.stringify(draftStore);
    lastDraftJsonRef.current = draftJson;

    try {
      sessionStorage.setItem('microcms_preview_draft', draftJson);
      localStorage.setItem('microcms_preview_draft', draftJson);
      if (finalProducts && finalProducts.length > 0) {
        sessionStorage.setItem('microcms_cms_products', JSON.stringify(finalProducts));
        localStorage.setItem('microcms_cms_products', JSON.stringify(finalProducts));
      } else {
        sessionStorage.removeItem('microcms_cms_products');
        localStorage.removeItem('microcms_cms_products');
      }
      window.dispatchEvent(new Event('cms_draft_updated'));
    } catch (e) {
      console.error('Failed to sync preview draft:', e);
    }

    const pageParam = activePage && activePage !== 'homepage' ? `&page=${encodeURIComponent(activePage)}` : '';
    window.open(`/?toko=${encodeURIComponent(previewSlug)}&preview=true${pageParam}`, '_blank');
  };

  // Saved draft themes persistence in localStorage - strictly isolated per user and store
  const savedThemesStorageKey = user?.id && currentStore.id
    ? `microcms_saved_themes_${user.id}_${currentStore.id}`
    : '';
  const userSelectedThemeKey = user?.id && currentStore.id
    ? `microcms_user_chose_theme_${user.id}_${currentStore.id}`
    : '';

  // Clean up any legacy shared default keys immediately so old drafts never leak
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('microcms_saved_themes_default');
      localStorage.removeItem('microcms_user_chose_theme_default');
      localStorage.removeItem('microcms_saved_themes_none');
      localStorage.removeItem('microcms_user_chose_theme_none');
      if (!currentStore.id) {
        localStorage.removeItem('microcms_preview_draft');
        sessionStorage.removeItem('microcms_preview_draft');
      }
    }
  }, [currentStore.id]);

  const [savedThemes, setSavedThemes] = useState<SavedThemeItem[]>(() => {
    // 1. If merchant does not have a store yet, or user not logged in: MUST return empty state []
    if (!currentStore.id || !user) {
      return [];
    }

    try {
      const hasPublishedTemplate = Boolean(currentStore.layoutSettings?.activeTemplateId);
      const userExplicitlySelected =
        typeof window !== 'undefined' && savedThemesStorageKey && localStorage.getItem(userSelectedThemeKey) === 'true';

      // If user has not chosen or published a template yet:
      // Must start with 0 drafts/templates!
      if (!hasPublishedTemplate && !userExplicitlySelected) {
        return [];
      }

      const stored = typeof window !== 'undefined' && savedThemesStorageKey ? localStorage.getItem(savedThemesStorageKey) : null;
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(
            (t: any) => t && t.id && t.storeTemplate && t.storeTemplate.id
          );
          if (valid.length > 0) return valid;
        }
      }

      // If user had a published template in cloud/settings, restore that template
      if (hasPublishedTemplate) {
        const publishedTmpl = TEMPLATE_GALLERY_ITEMS.find(
          (t) =>
            t.id === currentStore.layoutSettings?.activeTemplateId ||
            t.storeTemplate.id === currentStore.layoutSettings?.activeTemplateId
        );
        if (publishedTmpl) {
          return [
            {
              ...publishedTmpl,
              updatedAt: new Date().toISOString(),
            },
          ];
        }
      }
    } catch (e) {
      console.error('Failed to load saved themes from storage:', e);
    }

    return [];
  });

  const [editingDraftId, setEditingDraftId] = useState<string>(() => {
    return savedThemes[0]?.id || '';
  });

  // Draf yang sedang tayang di website live. Hanya draf ini yang boleh menimpa layout toko
  // (Perbarui Website) atau di-unpublish; draf lain cukup disimpan ke Pustaka tema.
  const liveDraftId = useMemo(() => {
    const live = currentStore.layoutSettings || {};
    if (live.activeDraftId && savedThemes.some((t) => t.id === live.activeDraftId)) return live.activeDraftId as string;
    if (live.activeTemplateId) {
      const byTemplate = savedThemes.find(
        (t) => t.id === live.activeTemplateId || t.storeTemplate?.id === live.activeTemplateId
      );
      if (byTemplate) return byTemplate.id;
    }
    if (live.activeThemeId) {
      const liveTheme = normalizeThemeId(live.activeThemeId);
      const byTheme = savedThemes.find(
        (t) => normalizeThemeId(t.customLayoutSettings?.activeThemeId || t.storeTemplate?.id || t.id) === liveTheme
      );
      if (byTheme) return byTheme.id;
    }
    return '';
  }, [currentStore.layoutSettings, savedThemes]);
  // Tanpa penanda live (data lama) → perilaku lama: draf yang diedit dianggap live.
  const isEditingLive = !liveDraftId || editingDraftId === liveDraftId;

  // Re-sync savedThemes whenever currentStore or user changes
  useEffect(() => {
    if (!currentStore.id || !user) {
      setSavedThemes([]);
      return;
    }

    const hasPublishedTemplate = Boolean(currentStore.layoutSettings?.activeTemplateId);
    const userSelectedThemeKey = user?.id && currentStore.id
      ? `microcms_user_chose_theme_${user.id}_${currentStore.id}`
      : '';
    const userExplicitlySelected =
      typeof window !== 'undefined' && savedThemesStorageKey && localStorage.getItem(userSelectedThemeKey) === 'true';

    if (!hasPublishedTemplate && !userExplicitlySelected) {
      setSavedThemes([]);
      return;
    }

    try {
      const stored = typeof window !== 'undefined' && savedThemesStorageKey ? localStorage.getItem(savedThemesStorageKey) : null;
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter(
            (t: any) => t && t.id && t.storeTemplate && t.storeTemplate.id
          );
          setSavedThemes(valid);
        }
      }
    } catch (e) {
      console.error('Failed to reload saved themes for store:', e);
    }
  }, [currentStore.id, currentStore.layoutSettings?.activeTemplateId, savedThemesStorageKey, userSelectedThemeKey, user?.id]);

  // Save savedThemes to localStorage whenever it changes (isolated key only)
  useEffect(() => {
    if (!savedThemesStorageKey) return;
    try {
      if (savedThemes.length > 0) {
        localStorage.setItem(savedThemesStorageKey, JSON.stringify(savedThemes));
      } else {
        localStorage.removeItem(savedThemesStorageKey);
      }
    } catch (e) {
      console.error('Failed to persist saved themes:', e);
    }
  }, [savedThemes, savedThemesStorageKey]);

  // Sinkronisasi Pustaka tema dengan database (store_theme_drafts) agar daftar draf & statusnya
  // sama di semua perangkat. DB = sumber kebenaran; localStorage hanya cache per perangkat.
  // Penulisan ke DB baru diizinkan setelah DB toko ini berhasil dibaca (themeDraftsSyncedStoreId),
  // supaya cache lama di perangkat lain tidak menimpa draf terbaru.
  const [themeDraftsSyncedStoreId, setThemeDraftsSyncedStoreId] = useState('');
  const savedThemesRef = useRef(savedThemes);
  savedThemesRef.current = savedThemes;
  const activeTemplateIdRef = useRef<string | undefined>(currentStore.layoutSettings?.activeTemplateId);
  activeTemplateIdRef.current = currentStore.layoutSettings?.activeTemplateId;
  const lastDraftStoreIdRef = useRef('');
  const lastPushedDraftsRef = useRef('');

  useEffect(() => {
    setThemeDraftsSyncedStoreId('');
    const storeId = currentStore.id;
    const userId = user?.id;
    const previousStoreId = lastDraftStoreIdRef.current;
    lastDraftStoreIdRef.current = storeId || '';
    if (!storeId || !userId) return;

    const listKey = `microcms_saved_themes_${userId}_${storeId}`;
    const choseKey = `microcms_user_chose_theme_${userId}_${storeId}`;
    const isValidDraft = (t: any) => Boolean(t && t.id && t.storeTemplate && t.storeTemplate.id);
    let cancelled = false;

    loadThemeDrafts(storeId).then((res) => {
      if (cancelled) return;
      if (res.status === 'error') return; // gagal baca → jangan menimpa DB dengan cache lokal

      let drafts: SavedThemeItem[];
      if (res.status === 'ok') {
        drafts = res.drafts.filter(isValidDraft) as SavedThemeItem[];
        lastPushedDraftsRef.current = JSON.stringify(drafts);
      } else {
        // Belum ada di DB: unggah draf perangkat ini (cache lokal toko ini, draf yang baru dibuat
        // saat toko dibuat, atau template yang sedang terbit).
        let local: SavedThemeItem[] = [];
        try {
          const parsed = JSON.parse(localStorage.getItem(listKey) || '[]');
          if (Array.isArray(parsed)) local = parsed.filter(isValidDraft);
        } catch {}
        if (local.length === 0 && !previousStoreId) local = savedThemesRef.current.filter(isValidDraft);
        if (local.length === 0 && activeTemplateIdRef.current) {
          const tmpl = TEMPLATE_GALLERY_ITEMS.find(
            (t) => t.id === activeTemplateIdRef.current || t.storeTemplate.id === activeTemplateIdRef.current
          );
          if (tmpl) local = [{ ...tmpl, updatedAt: new Date().toISOString() }];
        }
        drafts = local;
        lastPushedDraftsRef.current = '';
      }

      try {
        if (drafts.length > 0) {
          localStorage.setItem(choseKey, 'true');
          localStorage.setItem(listKey, JSON.stringify(drafts));
        } else {
          localStorage.removeItem(listKey);
        }
      } catch {}
      setSavedThemes(drafts);
      setEditingDraftId((prev) => (drafts.some((t) => t.id === prev) ? prev : drafts[0]?.id || ''));
      setThemeDraftsSyncedStoreId(storeId);
    });

    return () => {
      cancelled = true;
    };
  }, [currentStore.id, user?.id]);

  // Simpan perubahan Pustaka tema ke DB (debounce agar ketikan/geser slider tidak membanjiri request).
  useEffect(() => {
    const storeId = currentStore.id;
    if (!storeId || themeDraftsSyncedStoreId !== storeId) return;
    const serialized = JSON.stringify(savedThemes);
    if (serialized === lastPushedDraftsRef.current) return;
    const timer = window.setTimeout(() => {
      saveThemeDrafts(storeId, savedThemes).then((ok) => {
        if (ok) lastPushedDraftsRef.current = serialized;
      });
    }, 800);
    return () => window.clearTimeout(timer);
  }, [savedThemes, currentStore.id, themeDraftsSyncedStoreId]);

  // Helper: Trigger store creation ONLY when merchant explicitly picks or creates a template
  const ensureStoreExistsForTemplate = async (template: TemplateGalleryItem): Promise<Store> => {
    if (!user) throw new Error(isEn ? 'User is not authenticated.' : 'User tidak terautentikasi.');

    const mappedThemeId = normalizeThemeId(template.storeTemplate?.id || template.id);
    const newSections = (template.storeTemplate?.sections || []).map((s, idx) => ({
      ...s,
      key: s.key || `${s.id}-${idx}`,
      order: s.order !== undefined ? s.order : idx,
    }));

    if (currentStore.id) {
      const updatedLayoutSettings = {
        ...currentStore.layoutSettings,
        activeTemplateId: template.id,
        activeThemeId: mappedThemeId,
        themeStyle: mappedThemeId,
        primaryAccent: template.primaryAccent,
        sections: newSections,
      };
      const updatedStore = await storeService.updateStore(currentStore.id, {
        layoutSettings: updatedLayoutSettings,
      }, user.id);
      setCurrentStore(updatedStore);
      return updatedStore;
    }

    const cleanUserSlug = user.id.replace(/[^a-z0-9]/g, '').slice(0, 10);
    const newStore = await storeService.createStore({
      merchantId: user.id,
      name: '',
      slug: '',
      tagline: '',
      description: 'Pusat belanja produk berkualitas dengan pemesanan praktis dan cepat.',
      logoUrl: user.avatarUrl || '',
      bannerUrl: template.storeTemplate?.bannerUrl || 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&auto=format&fit=crop&q=80',
      category: 'UMKM & Retail',
      currency: 'IDR',
      isPublished: false,
      layoutSettings: {
        activeTemplateId: template.id,
        activeThemeId: mappedThemeId,
        themeStyle: mappedThemeId,
        primaryAccent: template.primaryAccent,
        sections: newSections,
      },
    });

    setCurrentStore(newStore);
    localStorage.setItem('microcms_auth_store', JSON.stringify(newStore));
    localStorage.setItem('microcms_active_store_id', newStore.id);
    window.dispatchEvent(new CustomEvent('microcms_store_created', { detail: newStore }));
    return newStore;
  };

  const handleAddSavedTheme = async (template: TemplateGalleryItem) => {
    let targetStore = currentStore;
    if (!targetStore.id && user) {
      targetStore = await ensureStoreExistsForTemplate(template);
    }

    const key = user && targetStore.id ? `microcms_user_chose_theme_${user.id}_${targetStore.id}` : '';
    if (key) {
      try {
        localStorage.setItem(key, 'true');
      } catch {}
    }

    setSavedThemes((prev) => {
      const existingIdx = prev.findIndex((t) => t.id === template.id);
      const nowIso = new Date().toISOString();
      const newDraftItem: SavedThemeItem = {
        ...template,
        updatedAt: nowIso,
      };
      if (existingIdx !== -1) {
        const copy = [...prev];
        copy[existingIdx] = { ...copy[existingIdx], updatedAt: nowIso };
        return copy;
      }
      return [newDraftItem, ...prev];
    });
  };

  const handlePublishTheme = (theme: SavedThemeItem) => {
    const storeTemplateId = theme.storeTemplate?.id || theme.id;
    const mappedThemeId = normalizeThemeId(theme.customLayoutSettings?.activeThemeId || storeTemplateId);
    const nowIso = new Date().toISOString();
    
    setActiveThemeId(mappedThemeId);
    useCmsStore.getState().loadThemeData(mappedThemeId);

    // Set as active theme layout
    const custom = theme.customLayoutSettings || {};
    onSaveLayout({
      ...store.layoutSettings,
      ...(custom.pages ? { pages: custom.pages } : {}),
      ...(custom.globalThemeSettings ? { globalThemeSettings: custom.globalThemeSettings } : {}),
      ...(custom.fontFamily ? { fontFamily: custom.fontFamily } : {}),
      activeTemplateId: storeTemplateId,
      activeDraftId: theme.id,
      activeThemeId: mappedThemeId,
      themeStyle: mappedThemeId,
      primaryAccent: custom.primaryAccent || theme.primaryAccent,
      sections: custom.sections || theme.storeTemplate.sections,
    });
    
    setSavedThemes((prev) =>
      prev.map((t) => (t.id === theme.id ? { 
        ...t, 
        updatedAt: nowIso,
        customLayoutSettings: {
          ...(t.customLayoutSettings || {}),
          activeThemeId: mappedThemeId,
          themeStyle: mappedThemeId,
        }
      } : t))
    );
    setEditingDraftId(theme.id);
    onShowNotification(isEn ? `🎉 Theme "${theme.name}" published as the store's main theme!` : `🎉 Tema "${theme.name}" berhasil dipublikasikan sebagai Tema Utama toko!`);
  };

  const handleDuplicateTheme = (theme: SavedThemeItem) => {
    const duplicated: SavedThemeItem = {
      ...theme,
      id: `${theme.id}_copy_${Date.now()}`,
      name: isEn ? `${theme.name} (Copy)` : `${theme.name} (Salinan)`,
      updatedAt: new Date().toISOString(),
    };
    setSavedThemes((prev) => [duplicated, ...prev]);
    onShowNotification(isEn ? `Theme draft "${theme.name}" duplicated.` : `Draf tema "${theme.name}" berhasil diduplikasi.`);
  };

  const handleRenameTheme = (theme: SavedThemeItem, newName: string) => {
    setSavedThemes((prev) =>
      prev.map((t) => (t.id === theme.id ? { ...t, name: newName, updatedAt: new Date().toISOString() } : t))
    );
    onShowNotification(isEn ? `Draft renamed to "${newName}".` : `Nama draf diubah menjadi "${newName}".`);
  };

  const handleDeleteTheme = (themeId: string) => {
    setSavedThemes((prev) => prev.filter((t) => t.id !== themeId));
    onShowNotification(isEn ? 'Theme draft removed from the Theme Library.' : 'Draf tema berhasil dihapus dari Pustaka Tema.');
  };

  // Handle clicking a template card → open template in editor directly without redirecting to a new tab
  const handlePreviewTemplate = (template: TemplateGalleryItem) => {
    const existingDraft = savedThemes.find(
      (t) => t.id === template.id || t.storeTemplate?.id === template.storeTemplate?.id
    );
    if (existingDraft) {
      handleApplyAndEdit(existingDraft);
      return;
    }
    handleApplyAndEdit(template as SavedThemeItem);
  };

  const toggleFullscreen = () => {
    setIsFullscreen((prev) => !prev);
    if (!isFullscreen) {
      onShowNotification(isEn ? 'Fullscreen mode on. Press Esc or the Fullscreen button to exit.' : 'Mode Layar Penuh aktif. Tekan Esc atau tombol Layar Penuh untuk keluar.');
    }
  };

  const handleUpdateStore = (updates: Partial<Store>) => {
    setCurrentStore((prev) => ({ ...prev, ...updates }));
    setHasChanges(true);
  };

  // Handle "Sesuaikan Draf" / "Pilih Template" → restore customized sections or template defaults directly
  const handleApplyAndEdit = (template: SavedThemeItem) => {
    setEditingDraftId(template.id);
    handleAddSavedTheme(template);

    const rawId = template.customLayoutSettings?.activeThemeId || 
                  template.storeTemplate?.id || 
                  template.id;
    const mappedThemeId = normalizeThemeId(rawId);
    setActiveThemeId(mappedThemeId);

    // If template has customized layout settings saved, restore them!
    if (template.customLayoutSettings && template.customLayoutSettings.sections) {
      const restoredSections = template.customLayoutSettings.sections;
      setSections(restoredSections);
      setSelectedSectionKey(restoredSections[0]?.key || null);
      if (template.customLayoutSettings.primaryAccent) {
        setPrimaryAccent(template.customLayoutSettings.primaryAccent);
      }
      if (template.customLayoutSettings.globalThemeSettings) {
        setGlobalSettings(template.customLayoutSettings.globalThemeSettings);
      }
      if (template.customLayoutSettings.activeThemeId) {
        setActiveThemeId(normalizeThemeId(template.customLayoutSettings.activeThemeId));
      }
      if (template.customPageSectionsMap) {
        setPageSectionsMap(template.customPageSectionsMap);
      }
      setHistory([restoredSections]);
      setHistoryIndex(0);
      setHasChanges(false);
    } else {
      // Apply template default sections and styling
      const storeTemplate = template.storeTemplate;
      const newSections = storeTemplate.sections.map((s, idx) => ({
        ...s,
        key: s.key || `${s.id}-${idx}`,
        order: s.order !== undefined ? s.order : idx,
      }));
      setSections(newSections);
      setSelectedSectionKey(newSections[0]?.key || null);
      setPrimaryAccent(template.primaryAccent);

      handleUpdateStore({
        bannerUrl: storeTemplate.bannerUrl,
        tagline: storeTemplate.tagline,
        layoutSettings: {
          ...store.layoutSettings,
          activeThemeId: mappedThemeId,
          themeStyle: mappedThemeId,
          primaryAccent: template.primaryAccent,
          sections: newSections,
        }
      });

      onSaveLayout({
        ...store.layoutSettings,
        activeThemeId: mappedThemeId,
        themeStyle: mappedThemeId,
        primaryAccent: template.primaryAccent,
        sections: newSections,
      });
      setHistory([newSections]);
      setHistoryIndex(0);
      setHasChanges(false);
    }

    useCmsStore.getState().loadThemeData(mappedThemeId);
    setPageMode('editor');
    setPreviewTemplate(null);
  };

  // Keyboard shortcut listener for Esc to exit fullscreen
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullscreen]);

  const handleWizardComplete = (data: {
    storeUpdates: Partial<Store>;
    layoutSettings: StoreLayoutSettings;
  }) => {
    const updated = { ...currentStore, ...data.storeUpdates };
    setCurrentStore(updated);
    const newSections = getStoreSections(data.layoutSettings);
    setSections(newSections);
    setSelectedSectionKey(newSections.length > 0 ? (newSections[0].key || `${newSections[0].id}-0`) : null);
    if (data.layoutSettings.primaryAccent) {
      setPrimaryAccent(data.layoutSettings.primaryAccent);
    }
    setHistory([newSections]);
    setHistoryIndex(0);
    setHasChanges(false);
    setIsWizardOpen(false);

    // Persist layout
    onSaveLayout(data.layoutSettings);
    onShowNotification(isEn ? `🎉 Store website "${updated.name}" generated!` : `🎉 Website toko "${updated.name}" berhasil di-generate!`);
  };

  // Undo / Redo History Stack
  const [history, setHistory] = useState<StoreSectionConfig[][]>([initialSections]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  // Push to history helper
  const pushToHistory = useCallback((newSections: StoreSectionConfig[]) => {
    setHistory((prevHistory) => {
      const nextHistory = prevHistory.slice(0, historyIndex + 1);
      nextHistory.push(newSections);
      // Cap history length to 30
      if (nextHistory.length > 30) {
        nextHistory.shift();
      }
      return nextHistory;
    });
    setHistoryIndex((prevIdx) => prevIdx + 1);
    setHasChanges(true);
  }, [historyIndex]);

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const handleUndo = () => {
    if (!canUndo) return;
    const newIdx = historyIndex - 1;
    setHistoryIndex(newIdx);
    const targetSections = history[newIdx];
    setSections(targetSections);
    onShowNotification(isEn ? 'Change undone.' : 'Perubahan diurungkan (Undo).');
  };

  const handleRedo = () => {
    if (!canRedo) return;
    const newIdx = historyIndex + 1;
    setHistoryIndex(newIdx);
    const targetSections = history[newIdx];
    setSections(targetSections);
    onShowNotification(isEn ? 'Change redone.' : 'Perubahan diulangi (Redo).');
  };

  // Selected section object
  const selectedSection = useMemo(() => {
    if (!selectedSectionKey) return null;
    return (
      sections.find(
        (s, idx) =>
          s.key === selectedSectionKey ||
          s.id === selectedSectionKey ||
          (s.key || `${s.id}-${idx}`) === selectedSectionKey
      ) || null
    );
  }, [sections, selectedSectionKey]);

  // Select section handler
  const handleSelectSection = (key: string) => {
    setSelectedSectionKey(key);
    setShowGlobalSettings(false);
    setActiveLeftPane('settings');
    setEditorMobileTab('settings');
  };

  // Move section (reorder)
  const handleMoveSection = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= sections.length || fromIndex === toIndex) return;

    const updated = [...sections];
    const [movedItem] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, movedItem);

    // Re-index orders
    const reordered = updated.map((s, idx) => ({ ...s, order: idx }));
    setSections(reordered);
    pushToHistory(reordered);
    setActivePreset('custom');
  };

  // Toggle visibility of a section
  const handleToggleVisibility = (key: string) => {
    const updated = sections.map((sec, idx) => {
      const currentKey = sec.key || `${sec.id}-${idx}`;
      if (currentKey === key) {
        return { ...sec, isVisible: !sec.isVisible };
      }
      return sec;
    });
    setSections(updated);
    pushToHistory(updated);
    setActivePreset('custom');
  };

  // Duplicate a section
  const handleDuplicateSection = (key: string) => {
    const targetIdx = sections.findIndex(
      (s, idx) => (s.key || `${s.id}-${idx}`) === key
    );
    if (targetIdx === -1) return;

    const target = sections[targetIdx];
    const newKey = `${target.id}-copy-${Date.now()}`;
    const duplicated: StoreSectionConfig = {
      ...target,
      key: newKey,
      title: isEn ? `${target.title} (Copy)` : `${target.title} (Salinan)`,
      order: targetIdx + 1,
      options: target.options ? JSON.parse(JSON.stringify(target.options)) : {},
    };

    const updated = [...sections];
    updated.splice(targetIdx + 1, 0, duplicated);

    const reordered = updated.map((s, idx) => ({ ...s, order: idx }));
    setSections(reordered);
    setSelectedSectionKey(newKey);
    pushToHistory(reordered);
    setActivePreset('custom');
    onShowNotification(isEn ? `Section "${target.title}" duplicated.` : `Bagian "${target.title}" berhasil diduplikasi.`);
  };

  // Rename a section
  const handleRenameSection = (key: string, newTitle: string) => {
    const updated = sections.map((sec, idx) => {
      const currentKey = sec.key || `${sec.id}-${idx}`;
      if (currentKey === key) {
        return { ...sec, title: newTitle };
      }
      return sec;
    });
    setSections(updated);
    pushToHistory(updated);
    onShowNotification(isEn ? 'Section renamed.' : 'Nama bagian berhasil diubah.');
  };

  // Delete a section
  const handleDeleteSection = (key: string) => {
    if (sections.length <= 1) {
      onShowNotification(isEn ? 'The store must have at least 1 section.' : 'Minimal harus ada 1 bagian pada toko.');
      return;
    }

    const updated = sections.filter(
      (s, idx) => (s.key || `${s.id}-${idx}`) !== key
    );
    const reordered = updated.map((s, idx) => ({ ...s, order: idx }));
    setSections(reordered);

    if (selectedSectionKey === key) {
      setSelectedSectionKey(
        reordered.length > 0 ? (reordered[0].key || `${reordered[0].id}-0`) : null
      );
    }

    pushToHistory(reordered);
    setActivePreset('custom');
    onShowNotification(isEn ? 'Section removed from the storefront.' : 'Bagian berhasil dihapus dari etalase toko.');
  };

  // Add section from template
  const handleAddSection = (template: SectionTemplateDef) => {
    const newKey = `${template.id}-${Date.now()}`;
    const newSection: StoreSectionConfig = {
      key: newKey,
      id: template.id,
      title: template.title,
      subtitle: template.subtitle,
      isVisible: true,
      order: sections.length,
      options: JSON.parse(JSON.stringify(template.defaultOptions)),
    };

    const updated = [...sections, newSection];
    setSections(updated);
    setSelectedSectionKey(newKey);
    pushToHistory(updated);
    setActivePreset('custom');
    onShowNotification(isEn ? `Section "${template.title}" added to the layout.` : `Bagian "${template.title}" berhasil ditambahkan ke tata letak.`);
  };

  // Update specific section options
  const handleUpdateSectionOptions = (
    key: string,
    newOptions: Partial<StoreSectionOptions>
  ) => {
    const targetSection = sections.find((sec, idx) => (sec.key || `${sec.id}-${idx}`) === key);
    const updated = sections.map((sec, idx) => {
      const currentKey = sec.key || `${sec.id}-${idx}`;
      if (currentKey === key) {
        return {
          ...sec,
          options: {
            ...sec.options,
            ...newOptions,
          },
        };
      }
      return sec;
    });
    setSections(updated);

    // Header & footer dipakai bersama oleh semua halaman toko: terapkan perubahan yang sama
    // ke header/footer halaman lain agar menu, logo, dan tautan konsisten di seluruh toko.
    if (targetSection && SHARED_CHROME_SECTION_IDS.includes(targetSection.id)) {
      setPageSectionsMap((prev) => {
        const next: Record<string, StoreSectionConfig[]> = {};
        for (const [page, pageSections] of Object.entries(prev)) {
          next[page] = pageSections.map((sec) =>
            sec.id === targetSection.id ? { ...sec, options: { ...sec.options, ...newOptions } } : sec
          );
        }
        return next;
      });
    }

    // Hanya NAMA toko di header yang disinkronkan ke identitas toko. Subjudul header TIDAK
    // disinkronkan: Hero & Footer memakai deskripsi toko sebagai teks bawaan, sehingga
    // menyinkronkannya membuat subjudul ketiga komponen ikut berubah.
    if (targetSection?.id === 'header' && (newOptions.heading || (newOptions as any).storeName)) {
      const newName = newOptions.heading || (newOptions as any).storeName;
      useCmsStore.getState().updateStoreInfo({ name: newName });
      setCurrentStore((prev) => ({ ...prev, name: newName }));
    }

    pushToHistory(updated);
    setActivePreset('custom');
  };

  // Update section title
  const handleUpdateSectionTitle = (key: string, newTitle: string) => {
    handleRenameSection(key, newTitle);
  };

  // Apply layout preset
  const handleApplyPreset = (presetId: string) => {
    const preset = LAYOUT_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      const cloned = preset.sections.map((s, idx) => ({
        ...s,
        key: s.key || `${s.id}-${idx}`,
        order: idx,
      }));
      setSections(cloned);
      setSelectedSectionKey(cloned[0].key || `${cloned[0].id}-0`);
      setActivePreset(presetId);
      pushToHistory(cloned);
      onShowNotification(isEn ? `Preset "${preset.name}" applied!` : `Preset "${preset.name}" berhasil diterapkan!`);
    }
  };

  // Reset to default
  const handleReset = () => {
    const defaults = DEFAULT_STORE_LAYOUT.sections.map((s, idx) => ({
      ...s,
      key: s.key || `${s.id}-${idx}`,
      order: idx,
    }));
    setSections(defaults);
    setSelectedSectionKey(defaults[0].key || `${defaults[0].id}-0`);
    setActivePreset('standard');
    setPrimaryAccent('#66000E');
    pushToHistory(defaults);
    onShowNotification(isEn ? 'Layout settings reset to default.' : 'Pengaturan tata letak dikembalikan ke bawaan.');
  };

  // Save layout
  // forceLive: jadikan draf yang sedang diedit sebagai tampilan website live.
  const handleSave = (forceLive = false) => {
    setIsSaving(true);
    const editingDraft = savedThemes.find((t) => t.id === editingDraftId);
    // Toko belum terbit: simpan tetap memperbarui layout toko seperti sebelumnya.
    const writesLive = !currentStore.isPublished || isEditingLive || forceLive;
    const nowIso = new Date().toISOString();
    const updatedMap = {
      ...pageSectionsMap,
      [activePage]: sections,
    };

    const pagesConfig = Object.entries(updatedMap).map(([slug, secs]) => ({
      id: slug,
      title: slug === 'homepage' ? 'Halaman Utama' : slug.charAt(0).toUpperCase() + slug.slice(1),
      slug,
      sections: secs,
    }));

    const layoutSettings: StoreLayoutSettings = {
      sections: updatedMap['homepage'] || sections,
      themeStyle: activeThemeId,
      primaryAccent,
      activeThemeId,
      fontFamily: globalSettings?.typography?.headingFont || globalSettings?.typography?.bodyFont || currentStore.layoutSettings?.fontFamily || 'Inter',
      globalThemeSettings: globalSettings,
      pages: pagesConfig,
      activePage,
    };

    // UPDATE CURRENT EDITING DRAFT THEME IN savedThemes WITH LATEST TIMESTAMP & CUSTOM DATA!
    setSavedThemes((prev) => {
      const targetIdx = prev.findIndex((t) => t.id === editingDraftId);
      if (targetIdx !== -1) {
        const copy = [...prev];
        copy[targetIdx] = {
          ...copy[targetIdx],
          updatedAt: nowIso,
          customLayoutSettings: layoutSettings,
          customPageSectionsMap: updatedMap,
        };
        const [editedItem] = copy.splice(targetIdx, 1);
        return [editedItem, ...copy];
      } else if (prev.length > 0) {
        const copy = [...prev];
        copy[0] = {
          ...copy[0],
          updatedAt: nowIso,
          customLayoutSettings: layoutSettings,
          customPageSectionsMap: updatedMap,
        };
        return copy;
      }
      return prev;
    });

    if (writesLive) {
      onSaveLayout({
        ...layoutSettings,
        ...(editingDraft
          ? { activeTemplateId: editingDraft.storeTemplate?.id || editingDraft.id, activeDraftId: editingDraft.id }
          : {}),
      });
    }
    setHasChanges(false);
    setTimeout(() => {
      setIsSaving(false);
      const timeStr = isEn
        ? new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
        : new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace(':', '.');
      onShowNotification(
        !writesLive
          ? (isEn ? `Draft saved at ${timeStr}. The live website is unchanged.` : `Draf disimpan pada pukul ${timeStr}. Website live tidak berubah.`)
          : forceLive
          ? (isEn ? `🎉 "${editingDraft?.name || 'Theme'}" is now live on your website.` : `🎉 "${editingDraft?.name || 'Tema'}" kini tayang di website live.`)
          : store.isPublished
          ? (isEn ? `Live website updated at ${timeStr}.` : `Website live diperbarui pada pukul ${timeStr}.`)
          : (isEn ? `Theme draft & layout saved at ${timeStr}! Draft update time refreshed.` : `Draf tema & tata letak berhasil disimpan pada pukul ${timeStr}! Jam pembaruan draf diperbarui.`)
      );
    }, 200);
  };

  const handlePublish = () => {
    setIsSaving(true);
    const updatedMap = {
      ...pageSectionsMap,
      [activePage]: sections,
    };
    const pagesConfig = Object.entries(updatedMap).map(([slug, secs]) => ({
      id: slug,
      title: slug === 'homepage' ? 'Halaman Utama' : slug.charAt(0).toUpperCase() + slug.slice(1),
      slug,
      sections: secs,
    }));

    const layoutSettings: StoreLayoutSettings = {
      sections: updatedMap['homepage'] || sections,
      themeStyle: activeThemeId || store.layoutSettings?.themeStyle || 'minimal',
      primaryAccent,
      activeThemeId,
      fontFamily: globalSettings?.typography?.headingFont || globalSettings?.typography?.bodyFont || currentStore.layoutSettings?.fontFamily || 'Inter',
      globalThemeSettings: globalSettings,
      pages: pagesConfig,
      activePage,
    };

    const editingDraft = savedThemes.find((t) => t.id === editingDraftId);
    onSaveLayout({
      ...layoutSettings,
      ...(editingDraft
        ? { activeTemplateId: editingDraft.storeTemplate?.id || editingDraft.id, activeDraftId: editingDraft.id }
        : {}),
    });
    setHasChanges(false);
    setTimeout(() => {
      setIsSaving(false);
      setIsPublishModalOpen(true);
    }, 150);
  };

  const [isUnpublishModalOpen, setIsUnpublishModalOpen] = useState(false);
  const [isUnpublishing, setIsUnpublishing] = useState(false);

  const handleUnpublish = () => {
    setIsUnpublishModalOpen(true);
  };

  const confirmUnpublish = async () => {
    setIsUnpublishing(true);
    try {
      if (onUnpublishStore) {
        await onUnpublishStore();
      } else {
        await storeService.setPublishedStatus(currentStore.id, false, user?.id);
      }

      // WHY: the server only releases a store's hosts once the store is saved as a draft.
      try {
        const { domain: baseDomain } = await fetchStoreBaseDomain(currentStore);
        const releaseRes = await fetch('/api/deploy/unpublish', {
          method: 'POST',
          headers: sessionHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ storeId: currentStore.id, baseDomain }),
        });
        if (!releaseRes.ok) console.warn('Release store hosts notice:', releaseRes.status);
      } catch (e) {
        console.warn('Release store hosts notice:', e);
      }

      setCurrentStore((prev) => ({ ...prev, isPublished: false }));
      onShowNotification(isEn ? 'Online store unpublished (back to draft).' : 'Toko online berhasil di-unpublish (kembali menjadi draf).');
    } catch (err: any) {
      console.error('Error unpublishing store:', err);
      onShowNotification(isEn ? 'Failed to unpublish the store.' : 'Gagal membatalkan publikasi toko.');
    } finally {
      setIsUnpublishing(false);
      setIsUnpublishModalOpen(false);
    }
  };

  return (
    <>
      {/* ═══ MODE 1: LIBRARY (inside dashboard, with sidebar visible) ═══ */}
      {pageMode === 'library' && (
        <div className="h-full w-full bg-[#FAF7F7] font-sans animate-in fade-in duration-200 overflow-hidden">
          <ThemeLibraryView
            store={currentStore}
            products={products}
            onCustomize={() => setPageMode('editor')}
            onSelectTheme={async (themeId) => {
              const storeTemplate = STORE_TEMPLATES.find(t => t.id === themeId);
              if (storeTemplate) {
                const galleryItem = TEMPLATE_GALLERY_ITEMS.find(t => t.storeTemplate.id === themeId || t.id === themeId);
                let targetStore = currentStore;
                if (!targetStore.id && user && galleryItem) {
                  targetStore = await ensureStoreExistsForTemplate(galleryItem);
                }
                const newSections = storeTemplate.sections.map((s, idx) => ({
                  ...s,
                  key: s.key || `${s.id}-${idx}`,
                  order: s.order !== undefined ? s.order : idx,
                }));
                const mappedThemeId = normalizeThemeId(themeId);
                setActiveThemeId(mappedThemeId);
                setSections(newSections);
                setSelectedSectionKey(newSections[0]?.key || null);
                setPrimaryAccent(storeTemplate.primaryAccent);
                handleUpdateStore({
                  bannerUrl: storeTemplate.bannerUrl,
                  tagline: storeTemplate.tagline,
                  layoutSettings: {
                    ...targetStore.layoutSettings,
                    activeThemeId: mappedThemeId,
                    themeStyle: mappedThemeId,
                    primaryAccent: storeTemplate.primaryAccent,
                    sections: newSections,
                  }
                });
                onSaveLayout({
                  ...targetStore.layoutSettings,
                  activeThemeId: mappedThemeId,
                  themeStyle: mappedThemeId,
                  primaryAccent: storeTemplate.primaryAccent,
                  sections: newSections,
                });
                setHistory([newSections]);
                setHistoryIndex(0);
                useCmsStore.getState().loadThemeData(mappedThemeId);
                onShowNotification(isEn ? `Template "${storeTemplate.name}" applied!` : `Template "${storeTemplate.name}" berhasil diterapkan!`);
              }
            }}
            onPreviewTheme={(themeId) => {
              console.log('Previewing theme:', themeId);
            }}
            onPreviewTemplate={handlePreviewTemplate}
            onApplyTemplate={(template: SavedThemeItem) => {
              handleApplyAndEdit(template);
            }}
            savedThemes={savedThemes}
            editingDraftId={editingDraftId}
            liveDraftId={liveDraftId}
            onAddSavedTheme={handleAddSavedTheme}
            onPublishTheme={handlePublishTheme}
            onDuplicateTheme={handleDuplicateTheme}
            onRenameTheme={handleRenameTheme}
            onDeleteTheme={handleDeleteTheme}
          />
        </div>
      )}

      {/* ═══ MODE 2: PREVIEW (fullscreen overlay, separate page) ═══ */}
      {pageMode === 'preview' && previewTemplate && (
        <div className="fixed inset-0 z-[60] bg-white flex flex-col font-sans animate-in fade-in duration-200">
          {/* Shopify Theme Store Top Bar */}
          {/* Preview Modal Header Bar */}
          <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-white border-b border-gray-200 shrink-0 z-50">
            <div className="flex items-center gap-3 min-w-0">
              <button
                onClick={() => { setPageMode('library'); setPreviewTemplate(null); }}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer text-gray-500 hover:text-gray-900"
                title={isEn ? 'Back' : 'Kembali'}
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="w-px h-6 bg-gray-200"></div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-gray-900 leading-none truncate">{previewTemplate.name}</h2>
                <span className="text-xs text-gray-500 font-medium">{isEn ? 'Free • Multi-Page' : 'Gratis • Multi-Page'}</span>
              </div>
            </div>

            {/* Device Switcher: di HP hanya "Ponsel" yang muat, jadi pengalihnya disembunyikan. */}
            <div className="hidden sm:flex items-center gap-1 bg-gray-100 p-1 rounded-lg shrink-0">
              {([
                { mode: 'desktop' as const, icon: Monitor, visibility: 'hidden lg:block' },
                { mode: 'tablet' as const, icon: Tablet, visibility: 'block' },
                { mode: 'mobile' as const, icon: Smartphone, visibility: 'block' },
              ]).map(({ mode, icon: Icon, visibility }) => (
                <button
                  key={mode}
                  onClick={() => setPreviewDevice(mode)}
                  className={`${visibility} p-2 rounded-md transition cursor-pointer ${
                    previewDevice === mode
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-400 hover:text-gray-600'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>

            {/* Empty right placeholder for balance */}
            <div className="hidden sm:block w-16"></div>
          </div>

          {/* Preview Canvas */}
          <div className="flex-1 overflow-y-auto bg-gray-100 flex justify-center py-4 sm:py-8 px-4 relative">
            <div className={`w-full pb-20 ${previewDevice === 'desktop' ? 'max-w-6xl' : ''}`}>
              <ScaledDeviceFrame
                designWidth={DEVICE_DESIGN_WIDTH[previewDevice]}
                fillWhenWider={previewDevice === 'desktop'}
                className={`bg-white overflow-hidden shadow-2xl ${
                  previewDevice === 'mobile'
                    ? 'rounded-[40px] border-[6px] border-gray-800'
                    : previewDevice === 'tablet'
                    ? 'rounded-[28px] border-[8px] border-gray-800'
                    : 'rounded-t-xl border border-gray-300'
                }`}
              >
                {/* Mobile Status Bar */}
                {previewDevice === 'mobile' && (
                  <div className="bg-gray-900 pt-2.5 pb-1.5 px-6 flex items-center justify-between text-white text-[10px]">
                    <span className="font-semibold">09:41</span>
                    <div className="w-16 h-4 bg-black rounded-full"></div>
                    <span>5G 100%</span>
                  </div>
                )}

                {/* Template Preview Content */}
                <div 
                  className="w-full h-full relative" 
                  style={{ 
                    minHeight: previewDevice === 'mobile' ? '500px' : '600px',
                    fontFamily: previewTemplate.fontFamily 
                  }}
                >
                  <CenterPreviewCanvas
                    store={{
                      ...currentStore,
                      bannerUrl: previewTemplate.storeTemplate.bannerUrl,
                      tagline: previewTemplate.storeTemplate.tagline,
                    }}
                    products={displayProducts}
                    sections={previewTemplate.storeTemplate.sections.map((s, idx) => ({
                      ...s,
                      key: s.key || `${s.id}-${idx}`,
                      isVisible: s.isVisible !== false,
                    }))}
                    selectedSectionKey={null}
                    onSelectSection={() => {}}
                    deviceMode={previewDevice}
                    onDeviceModeChange={() => {}}
                    primaryAccent={previewTemplate.primaryAccent}
                    readonly={true}
                    activeThemeId={previewTemplate.storeTemplate.id as any}
                  />
                </div>

                {/* Mobile bottom bar */}
                {previewDevice === 'mobile' && (
                  <div className="bg-gray-900 py-2 flex items-center justify-center">
                    <div className="w-28 h-1 bg-white/40 rounded-full"></div>
                  </div>
                )}
              </ScaledDeviceFrame>
            </div>

            {/* Floating Compact Action Bar at Bottom */}
            <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] flex items-center gap-3 sm:gap-4 bg-white/95 backdrop-blur-xl px-5 py-2 rounded-full shadow-[0_10px_30px_rgba(0,0,0,0.15)] border border-gray-200/80 animate-in fade-in slide-in-from-bottom-4 w-max max-w-[calc(100vw-2rem)]">
              {/* Template Title & Badge */}
              <div className="flex items-center gap-2 px-1 min-w-0">
                <span className="font-extrabold text-gray-900 text-sm tracking-tight truncate">{previewTemplate.name}</span>
                <span className="text-xs text-gray-500 font-medium">{isEn ? 'Free' : 'Gratis'}</span>
              </div>

              <div className="w-px h-5 bg-gray-200 shrink-0 mx-1"></div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => { setPageMode('library'); setPreviewTemplate(null); }}
                  className="px-4 py-1.5 rounded-full border border-gray-300 text-xs font-bold text-gray-800 bg-white hover:bg-gray-50 transition cursor-pointer"
                >
                  {isEn ? 'Cancel' : 'Batal'}
                </button>
                <button
                  onClick={() => handleApplyAndEdit(previewTemplate)}
                  className="px-5 py-2 rounded-full text-xs font-extrabold text-white bg-[#E60023] hover:bg-red-700 transition-all shadow-sm active:scale-95 cursor-pointer"
                >
                  {isEn ? 'Try theme' : 'Coba tema'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ MODE 3: LOADING (fullscreen overlay with progress bar) ═══ */}
      {pageMode === 'loading' && (
        <div className="fixed inset-0 z-[60] bg-white flex flex-col font-sans">
          {/* Top bar */}
          <div className="flex items-center justify-between px-6 py-3 bg-white border-b border-gray-200 shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-red-600 to-red-700 flex items-center justify-center shadow-sm">
                <Palette className="w-4 h-4 text-white" />
              </div>
              <span className="text-base font-bold text-gray-900">MicroCMS</span>
            </div>
          </div>

          {/* Loading Content */}
          <div className="flex-1 flex flex-col items-center justify-center px-6">
            <div className="max-w-xl w-full text-center space-y-6">
              <Loader2 className="w-8 h-8 text-red-600 animate-spin mx-auto" />
              <p className="text-lg font-semibold text-gray-700">
                {isEn ? `Adding "${loadingTemplateName}" to your online store themes...` : `Menambahkan "${loadingTemplateName}" ke tema toko online Anda...`}
              </p>

              {/* Progress Bar */}
              <div className="w-full max-w-md mx-auto bg-gray-200 rounded-full h-2.5 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300 ease-out"
                  style={{
                    width: `${loadingProgress}%`,
                    background: 'linear-gradient(90deg, #DC2626 0%, #B91C1C 100%)',
                  }}
                ></div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-8 bg-[#66000E] text-white/70 text-sm">
            <div className="max-w-4xl mx-auto grid grid-cols-2 sm:grid-cols-4 gap-6">
              <div>
                <h4 className="font-bold text-white mb-2">MicroCMS</h4>
                <p className="text-xs">{isEn ? "Indonesia's #1 online store platform" : 'Platform toko online #1 Indonesia'}</p>
              </div>
              <div>
                <h4 className="font-semibold text-white/90 mb-2">{isEn ? 'Help' : 'Bantuan'}</h4>
                <p className="text-xs hover:text-white transition-colors cursor-pointer">{isEn ? 'Help Center' : 'Pusat Bantuan'}</p>
                <p className="text-xs hover:text-white transition-colors cursor-pointer mt-1">{isEn ? 'API Documentation' : 'Dokumentasi API'}</p>
              </div>
              <div>
                <h4 className="font-semibold text-white/90 mb-2">{isEn ? 'Categories' : 'Kategori'}</h4>
                <p className="text-xs hover:text-white transition-colors cursor-pointer">{isEn ? 'All Themes' : 'Semua Tema'}</p>
                <p className="text-xs hover:text-white transition-colors cursor-pointer mt-1">{isEn ? 'Free Themes' : 'Tema Gratis'}</p>
              </div>
              <div>
                <h4 className="font-semibold text-white/90 mb-2">{isEn ? 'About' : 'Tentang'}</h4>
                <p className="text-xs hover:text-white transition-colors cursor-pointer">{isEn ? 'Our Team' : 'Tim Kami'}</p>
                <p className="text-xs hover:text-white transition-colors cursor-pointer mt-1">{isEn ? 'Terms of Service' : 'Syarat Layanan'}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ═══ MODE 4: EDITOR (fullscreen overlay) ═══ */}
      {pageMode === 'editor' && (
        <div
          id="merchant-visual-layout-editor"
          className="fixed inset-0 z-[60] flex flex-col h-screen w-screen bg-[#FAF7F7] font-sans animate-in fade-in duration-200 overflow-hidden"
        >
          {/* 1. TOP BAR */}
          {/* 1. TOP BAR */}
          <EditorTopBar
            store={currentStore}
            hasChanges={hasChanges}
            deviceMode={deviceMode}
            onDeviceModeChange={setDeviceMode}
            onSave={() => handleSave()}
            isLiveDraft={isEditingLive}
            onPublishDraft={() => handleSave(true)}
            onReset={handleReset}
            onOpenStorefront={handleOpenPreviewTab}
            onBack={() => {
              if (window.opener) {
                window.close();
              } else {
                setPageMode('library');
              }
            }}
            isSaving={isSaving}
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={handleUndo}
            onRedo={handleRedo}
            isFullscreen={isFullscreen}
            onToggleFullscreen={toggleFullscreen}
            activePage={activePage}
            onPageChange={handlePageChange}
            onPublish={handlePublish}
            onUnpublish={handleUnpublish}
            isUnpublishing={isUnpublishing}
          />

          {/* 2. THREE-PANEL WORKSPACE */}
          <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0 relative bg-[#F6F6F7]">
            {/* Left Panel: Sections List */}
            <div className={`${editorMobileTab === 'sections' ? 'flex' : 'hidden'} lg:flex w-full lg:w-[280px] h-full shrink-0 z-10 overflow-hidden`}>
              <LeftPanelSections
                sections={sections}
                selectedSectionKey={selectedSectionKey}
                onSelectSection={handleSelectSection}
                onToggleVisibility={handleToggleVisibility}
                onDuplicateSection={handleDuplicateSection}
                onDeleteSection={handleDeleteSection}
                onMoveSection={handleMoveSection}
                onRenameSection={handleRenameSection}
                onOpenAddModal={(cat) => {
                  setAddModalCategoryFilter(cat);
                  setIsAddModalOpen(true);
                }}
                activePage={activePage}
                onOpenThemeSettings={() => {
                  setShowGlobalSettings(true);
                  setSelectedSectionKey(null);
                  setEditorMobileTab('settings');
                }}
              />
            </div>

            {/* Center Panel: Live Responsive Storefront Preview Canvas */}
            <div className={`${editorMobileTab === 'canvas' ? 'flex' : 'hidden'} lg:flex flex-1 min-w-0 h-full flex-col relative z-0 overflow-hidden`}>
              <CenterPreviewCanvas
                store={currentStore}
                products={displayProducts}
                sections={sections}
                selectedSectionKey={selectedSectionKey}
                onSelectSection={handleSelectSection}
                deviceMode={deviceMode}
                onDeviceModeChange={setDeviceMode}
                primaryAccent={primaryAccent}
                onMoveSection={handleMoveSection}
                onToggleVisibility={handleToggleVisibility}
                onDeleteSection={handleDeleteSection}
                onUpdateSectionOptions={handleUpdateSectionOptions}
                onUpdateStore={handleUpdateStore}
                isFullscreen={isFullscreen}
                onToggleFullscreen={toggleFullscreen}
                activeThemeId={activeThemeId}
                activePage={activePage}
                onPageChange={handlePageChange}
              />
            </div>

            {/* Right Panel: Section Settings */}
            <div className={`${editorMobileTab === 'settings' ? 'flex' : 'hidden'} lg:${(selectedSectionKey || showGlobalSettings) && !isFullscreen ? 'flex' : 'hidden'} w-full lg:w-[320px] h-full shrink-0 z-20 bg-white border-l border-[#E1E3E5] overflow-hidden`}>
              <RightPanelSettings
                store={currentStore}
                products={displayProducts}
                activeThemeId={activeThemeId}
                selectedSection={selectedSection}
                onUpdateSectionOptions={handleUpdateSectionOptions}
                onUpdateStore={handleUpdateStore}
                onUpdateSectionTitle={handleRenameSection}
                onToggleVisibility={handleToggleVisibility}
                onDuplicateSection={handleDuplicateSection}
                onDeleteSection={handleDeleteSection}
                primaryAccent={primaryAccent}
                onChangePrimaryAccent={(color) => {
                  setPrimaryAccent(color);
                  setHasChanges(true);
                  setGlobalSettings({
                    ...globalSettings,
                    colors: { ...globalSettings.colors, primary: color }
                  });
                }}
                onBack={() => {
                  if (showGlobalSettings) {
                    setShowGlobalSettings(false);
                  } else {
                    setSelectedSectionKey(null);
                  }
                  setEditorMobileTab('canvas');
                }}
                showGlobalSettings={showGlobalSettings}
                globalSettings={globalSettings}
                onUpdateGlobalSettings={(newSettings) => {
                  setGlobalSettings(newSettings);
                  setHasChanges(true);
                }}
              />
            </div>
          </div>

          {/* 3. MOBILE & TABLET BOTTOM DOCK (< 1024px) */}
          <div className="lg:hidden shrink-0 bg-white border-t border-[#E1E3E5] px-3 py-1.5 flex items-center justify-around z-30 shadow-md">
            <button
              type="button"
              onClick={() => setEditorMobileTab('canvas')}
              className={`flex-1 py-1.5 px-2 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-all cursor-pointer ${
                editorMobileTab === 'canvas'
                  ? 'bg-[#F1F8FF] text-[#2C6ECB]'
                  : 'text-[#6D7175] hover:text-[#202223] hover:bg-[#F6F6F7]'
              }`}
            >
              <Eye className="w-4 h-4" />
              <span className="text-[10px]">{isEn ? 'Preview' : 'Pratinjau'}</span>
            </button>
            <button
              type="button"
              onClick={() => setEditorMobileTab('sections')}
              className={`flex-1 py-1.5 px-2 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-all cursor-pointer ${
                editorMobileTab === 'sections'
                  ? 'bg-[#F1F8FF] text-[#2C6ECB]'
                  : 'text-[#6D7175] hover:text-[#202223] hover:bg-[#F6F6F7]'
              }`}
            >
              <ArrowRight className="w-4 h-4 rotate-90" />
              <span className="text-[10px]">{isEn ? 'Structure' : 'Struktur'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!selectedSectionKey && !showGlobalSettings) {
                  setShowGlobalSettings(true);
                }
                setEditorMobileTab('settings');
              }}
              className={`flex-1 py-1.5 px-2 rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-all cursor-pointer ${
                editorMobileTab === 'settings'
                  ? 'bg-[#F1F8FF] text-[#2C6ECB]'
                  : 'text-[#6D7175] hover:text-[#202223] hover:bg-[#F6F6F7]'
              }`}
            >
              <Palette className="w-4 h-4" />
              <span className="text-[10px]">{isEn ? 'Settings' : 'Pengaturan'}</span>
            </button>
          </div>

          {/* Modal: Add Section from catalog */}
          <AddSectionModal
            isOpen={isAddModalOpen}
            onClose={() => setIsAddModalOpen(false)}
            onAddSection={handleAddSection}
          />

          {/* Wizard Modal */}
          {isWizardOpen && (
            <StoreLayoutSetupWizard
              currentStore={currentStore}
              onComplete={handleWizardComplete}
              onCancel={() => setIsWizardOpen(false)}
            />
          )}

          {/* Publish Store Modal */}
          <PublishStoreModal
            isOpen={isPublishModalOpen}
            onClose={() => setIsPublishModalOpen(false)}
            store={currentStore}
            products={filterRealProducts(products)}
            onNavigateDomain={onNavigateDomain}
            onPublish={() => {
              if (onPublishStore) onPublishStore();
              setCurrentStore((prev) => ({ ...prev, isPublished: true }));
            }}
            onUnpublish={confirmUnpublish}
          />

          {/* Unpublish Confirmation Modal */}
          {isUnpublishModalOpen && (
            <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
              <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#EBE5E2] space-y-4 animate-in zoom-in-95 duration-150">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                    <EyeOff className="w-5 h-5 text-rose-600" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#241A1A]">{isEn ? 'Unpublish Store?' : 'Tarik Publikasi Toko?'}</h3>
                    <p className="text-xs text-[#706866]">{isEn ? 'Return the store website to Draft status' : 'Kembalikan website toko ke status Draf'}</p>
                  </div>
                </div>

                <p className="text-xs text-[#555] leading-relaxed">
                  {isEn ? (
                    <>Once unpublished, the <strong>{currentStore.name}</strong> store website can no longer be accessed publicly by buyers and its status returns to draft. You can publish it again at any time.</>
                  ) : (
                    <>Setelah di-unpublish, website toko <strong>{currentStore.name}</strong> tidak dapat diakses secara publik oleh pembeli dan statusnya kembali menjadi draf. Anda dapat mempublikasikannya kembali kapan saja.</>
                  )}
                </p>

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setIsUnpublishModalOpen(false)}
                    disabled={isUnpublishing}
                    className="px-4 py-2 text-xs font-semibold text-[#706866] hover:bg-gray-100 rounded-xl transition cursor-pointer"
                  >
                    {isEn ? 'Cancel' : 'Batal'}
                  </button>
                  <button
                    type="button"
                    onClick={confirmUnpublish}
                    disabled={isUnpublishing}
                    className="px-4 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-50"
                  >
                    {isUnpublishing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>{isEn ? 'Processing...' : 'Memproses...'}</span>
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" />
                        <span>{isEn ? 'Yes, Unpublish Store' : 'Ya, Unpublish Toko'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </>
  );
};
