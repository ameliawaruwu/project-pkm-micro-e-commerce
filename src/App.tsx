import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  LayoutDashboard,
  Package,
  ShoppingBag,
  Layers,
  Settings,
  Plus,
  Share2,
  ExternalLink,
  Smartphone,
  Tablet,
  Monitor,
  Wallet,
  Save,
  Sparkles,
  ArrowRight,
  Truck,
  CheckCircle2,
  LogOut,
  User as UserIcon,
  LogIn,
  LayoutTemplate,
  Store as StoreIcon,
  Star,
  ShieldCheck,
  MessageCircle,
  MapPin,
  Phone,
  Search,
  EyeOff,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import {
  Store,
  Product,
  Order,
  Integration,
  MerchantTab,
  ViewMode,
  ShippingStatus,
  CartItem,
  StoreLayoutSettings,
} from './types';
import { useAuth } from './contexts/AuthContext';
import { authService } from './services/authService';
import { storeService } from './services/storeService';
import { productService } from './services/productService';
import { orderService } from './services/orderService';
import { integrationService } from './services/integrationService';
import { cartService } from './services/cartService';
import { formatRupiah } from './utils/formatters';
import { getStoreSections } from './utils/layoutConstants';
import { isPlatformHost, getStoreSlugFromHost } from './utils/domainRouting';
import { merchantTabPath, parseMerchantPath, isDashboardPath, isAdminPath } from './utils/appRoutes';
import { applyStoreBranding, resetDocumentBranding } from './utils/documentBranding';
import { getShippingBlockReason, isCodMethod } from './utils/orderFlow';

// Layout & Common Components
import { Sidebar } from './components/layout/Sidebar';
import { useStoreBaseDomain, buildStoreLiveUrl } from './utils/storeDomain';
import { TopBar } from './components/layout/TopBar';
import { BottomNav } from './components/layout/BottomNav';
import { DashboardFooter } from './components/layout/DashboardFooter';
import { Toast, ToastMessage } from './components/common/Toast';
import { ShareStoreModal } from './components/common/ShareStoreModal';
import { SupportChatbotModal } from './components/common/SupportChatbotModal';
import { DeviceSimulatorFrame } from './components/common/DeviceSimulatorFrame';
import { ScaledDeviceFrame, DEVICE_DESIGN_WIDTH } from './components/layout-editor/ScaledDeviceFrame';

// Merchant Pages
import { DashboardPage } from './pages/merchant/DashboardPage';
import { ProductListPage } from './pages/merchant/ProductListPage';
import { ProductFormModal } from './components/products/ProductFormModal';
import { OrderListPage } from './pages/merchant/OrderListPage';
import { PaymentListPage } from './pages/merchant/PaymentListPage';
import { ShippingListPage } from './pages/merchant/ShippingListPage';
import { IntegrationListPage } from './pages/merchant/IntegrationListPage';
import { SettingsPage } from './pages/merchant/SettingsPage';
import { LayoutPage } from './pages/merchant/LayoutPage';
import { DomainPage } from './pages/merchant/DomainPage';
import { TicketRequesterPanel } from './components/tickets/TicketRequesterPanel';
import { MessagesPage } from './pages/merchant/MessagesPage';
import { VoucherPage } from './pages/merchant/VoucherPage';
import { MerchantAgentPanel } from './components/merchant-agent/MerchantAgentPanel';
import { KomunitasPage } from './pages/merchant/KomunitasPage';
import { communityMembershipService } from './services/communityMembershipService';

// Admin Pages
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';

// Auth Pages
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { LandingPage } from './pages/LandingPage';

// Modals
import { ConfirmDeleteModal } from './components/common/ConfirmDeleteModal';
import { ProductDetailModal as MerchantProductDetailModal } from './components/products/ProductDetailModal';
import { ShippingModal } from './components/shipping/ShippingModal';
import { ReceiptModal } from './components/orders/ReceiptModal';
import { OrderDetailModal } from './components/orders/OrderDetailModal';
import { MerchantWalletModal } from './components/wallet/MerchantWalletModal';
import { WALLET_ENABLED } from './config/features';
import { KroomifyLogo } from './components/common/KroomifyLogo';

// Storefront Components
import { StoreHeader } from './components/storefront/StoreHeader';
import { StoreProductCard } from './components/storefront/StoreProductCard';
import { ProductDetailModal as StorefrontProductDetailModal } from './components/storefront/ProductDetailModal';
import { CartDrawer } from './components/storefront/CartDrawer';
import { StoreNotFoundPage } from './components/storefront/StoreNotFoundPage';
import { ThemeRenderer } from './themes/ThemeRenderer';
import { normalizeThemeId } from './themes/ThemeRegistry';
import { THEME_DATA_MAP } from './themes/themeData';
import { useCmsStore } from './cms/useCmsStore';
import { filterRealProducts } from './utils/demoProducts';
import { useLanguage, isEnglishPreferred } from './contexts/LanguageContext';

const isAnyAdminRole = (role?: string) =>
  role === 'admin' ||
  role === 'sub_admin' ||
  role === 'sub_admin_umum' ||
  role === 'community_admin' ||
  role === 'sub_admin_produk';

export default function App() {
  // Auth Context Hook
  const { user, store: authStore, isAuthenticated, isLoading: isAuthLoading, logout } = useAuth();
  const { isEn } = useLanguage();

  // State: Authentication View
  const [authView, setAuthView] = useState<'login' | 'register' | 'forgot_password' | null>(null);
  // Nama toko yang diketik di hero landing, dipakai sebagai isian awal form daftar.
  const [pendingStoreName, setPendingStoreName] = useState('');
  const [registeredEmailForLogin, setRegisteredEmailForLogin] = useState<string>('');

  useEffect(() => {
    const handleNavLogin = (e: any) => {
      setAuthView('login');
      if (e.detail?.email) {
        setRegisteredEmailForLogin(e.detail.email);
      }
    };
    const handleGoogleSuccess = (e: any) => {
      const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
      const isStorefrontOrPreview = params && (
        params.get('preview') === 'true' ||
        Boolean(params.get('previewTheme')) ||
        Boolean(params.get('toko')) ||
        Boolean(params.get('store'))
      );

      const gUser = e.detail?.user;
      const isNewUser = e.detail?.isNewUser;
      const isGoogleAdmin = isAnyAdminRole(gUser?.role);
      const targetMode = isGoogleAdmin ? 'admin' : 'merchant-desktop';

      if (!isStorefrontOrPreview) {
        setViewMode(targetMode);
        setAuthView(null);
        const en = isEnglishPreferred();
        addToast(isNewUser
          ? (en ? 'Google account created successfully!' : 'Akun Google berhasil dibuat!')
          : (en ? 'Signed in with Google successfully!' : 'Berhasil masuk dengan akun Google!'));
      }
      loadData();
    };

    const handleSessionInvalidated = () => {
      console.warn('[App] Sesi tidak valid atau user telah dihapus. Mengalihkan ke Landing Page.');
      setViewMode('landing');
      setAuthView(null);
      setActiveStore(EMPTY_STORE);
      setStores([]);
    };

    const handleGoogleUnregistered = (e: any) => {
      const msg = e.detail?.message || (isEnglishPreferred()
        ? `This Google account${e.detail?.email ? ` (${e.detail.email})` : ''} is not registered yet. Please sign up first.`
        : `Akun Google (${e.detail?.email || 'ini'}) belum terdaftar. Silakan lakukan registrasi terlebih dahulu.`);
      console.warn('[App] Akun Google belum terdaftar:', e.detail?.email);
      setViewMode('landing');
      setAuthView('login');
      setActiveStore(EMPTY_STORE);
      setStores([]);
      addToast(msg, 'error');
    };

    window.addEventListener('auth_nav_login', handleNavLogin);
    window.addEventListener('auth_google_success', handleGoogleSuccess);
    window.addEventListener('auth_session_invalidated', handleSessionInvalidated);
    window.addEventListener('auth_google_unregistered', handleGoogleUnregistered);
    return () => {
      window.removeEventListener('auth_nav_login', handleNavLogin);
      window.removeEventListener('auth_google_success', handleGoogleSuccess);
      window.removeEventListener('auth_session_invalidated', handleSessionInvalidated);
      window.removeEventListener('auth_google_unregistered', handleGoogleUnregistered);
    };
  }, []);

  // State: Navigation & Multi-tenant Store
  const [stores, setStores] = useState<Store[]>([]);
  const [activeStore, setActiveStore] = useState<Store | null>(() => {
    if (typeof window !== 'undefined') {
      // 0. Cek Injected Store dari SitePackager (Production Live Storefront)
      const injectedStore = ((window as any).__LAPAKQ_INITIAL_STORE__ || (window as any).__KROOMIFY_INITIAL_STORE__);
      if (injectedStore && (injectedStore.id || injectedStore.slug)) {
        if (injectedStore.layoutSettings?.activeThemeId) {
          const normalizedTheme = normalizeThemeId(injectedStore.layoutSettings.activeThemeId);
          useCmsStore.getState().loadThemeData(normalizedTheme);
        }
        return injectedStore;
      }

      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.get('preview') === 'true') {
        try {
          const draftStr = sessionStorage.getItem('microcms_preview_draft') || localStorage.getItem('microcms_preview_draft');
          if (draftStr) {
            const draft = JSON.parse(draftStr);
            if (!draft.id) draft.id = 'preview-store-id';
            if (draft.layoutSettings?.activeThemeId) {
              const normalizedTheme = normalizeThemeId(draft.layoutSettings.activeThemeId);
              useCmsStore.getState().loadThemeData(normalizedTheme);
            }
            return draft;
          }
        } catch (e) {
          console.error('Failed to parse preview draft store synchronously:', e);
        }
      }
    }
    return null;
  });
  const [agentOpen, setAgentOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<MerchantTab>(() => {
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      // Akses langsung /dashboard/<halaman> (refresh / tautan) di host platform
      if (isPlatformHost(window.location.hostname) && !getStoreSlugFromHost(window.location.hostname)) {
        const fromPath = parseMerchantPath(window.location.pathname);
        if (fromPath) return fromPath;
      }
    }
    return 'beranda';
  });
  
  // Inisialisasi viewMode langsung dari session tersimpan untuk mencegah flicker Landing Page saat reload
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (typeof window !== 'undefined') {
      const injectedSlug = ((window as any).__LAPAKQ_STORE_SLUG__ || (window as any).__KROOMIFY_STORE_SLUG__);
      const injectedStore = ((window as any).__LAPAKQ_INITIAL_STORE__ || (window as any).__KROOMIFY_INITIAL_STORE__);
      if (injectedSlug || injectedStore) {
        return 'storefront-live';
      }

      const hostSlug = getStoreSlugFromHost(window.location.hostname);
      if (hostSlug) {
        return 'storefront-live';
      }

      const searchParams = new URLSearchParams(window.location.search);
      const isPreview = searchParams.get('preview') === 'true';
      const toko = searchParams.get('toko') || searchParams.get('store');
      const mode = searchParams.get('mode') || searchParams.get('view');
      const pathSlug = window.location.pathname.length > 1 ? window.location.pathname.substring(1).split('/')[0] : '';
      const KNOWN_PAGE_ROUTES = [
        'homepage', 'home', 'beranda',
        'katalog', 'catalog', 'products', 'produk',
        'product', 'detail-produk',
        'about', 'tentang',
        'contact', 'kontak',
        'promo',
        'berita', 'journal', 'lookbook', 'editorial', 'blog', 'news',
        'login', 'masuk',
        'register', 'daftar',
        'cart', 'keranjang',
        'checkout',
        'orders', 'pesanan',
        'lacak', 'track',
        'profile', 'profil',
        'thank_you', 'terima-kasih'
      ];
      // Hanya anggap sebagai rute toko jika ada parameter toko spesifik atau bukan di platform utama
      const isKnownRoute = Boolean(toko) && KNOWN_PAGE_ROUTES.includes(pathSlug.toLowerCase());

      if (isPreview || mode === 'storefront' || mode === 'storefront-live' || toko || isKnownRoute) {
        return 'storefront-live';
      }
    }

    const cachedUser = authService.getCurrentUser().user;
    if (cachedUser) {
      const isAnyAdmin = isAnyAdminRole(cachedUser.role);
      return isAnyAdmin ? 'admin' : 'merchant-desktop';
    }
    return 'landing';
  });
  const [isStoreLoading, setIsStoreLoading] = useState<boolean>(true);
  const [storeNotFound, setStoreNotFound] = useState<boolean>(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // State: Core Data
  const [products, setProducts] = useState<Product[]>(() => {
    if (typeof window !== 'undefined') {
      const injectedProds = ((window as any).__LAPAKQ_INITIAL_PRODUCTS__ || (window as any).__KROOMIFY_INITIAL_PRODUCTS__);
      if (Array.isArray(injectedProds) && injectedProds.length > 0) {
        useCmsStore.getState().setProductsFromMerchant(injectedProds as any);
        return injectedProds;
      }

      const searchParams = new URLSearchParams(window.location.search);
      if (searchParams.get('preview') === 'true') {
        try {
          const savedProdsStr = sessionStorage.getItem('microcms_cms_products') || localStorage.getItem('microcms_cms_products');
          if (savedProdsStr) {
            const parsed = JSON.parse(savedProdsStr);
            useCmsStore.setState({ products: parsed });
            return parsed;
          }
          const draftStr = sessionStorage.getItem('microcms_preview_draft') || localStorage.getItem('microcms_preview_draft');
          if (draftStr) {
            const draft = JSON.parse(draftStr);
            if (draft.products && draft.products.length > 0) {
              useCmsStore.setState({ products: draft.products });
              return draft.products;
            }
          }
        } catch (e) {
          console.error('Failed to parse preview products synchronously:', e);
        }
      }
    }
    return [];
  });
  const [orders, setOrders] = useState<Order[]>([]);
  const [integrations, setIntegrations] = useState<Integration[]>([]);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  // State: Storefront Search & Filters
  const [storefrontCategory, setStorefrontCategory] = useState('all');
  const [storefrontSearchQuery, setStorefrontSearchQuery] = useState('');
  const [storefrontDeviceMode, setStorefrontDeviceMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');

  // State: Modals & Drawers
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [isChatbotOpen, setIsChatbotOpen] = useState(false);
  const [isProductFormModalOpen, setIsProductFormModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState(false);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [selectedMerchantProduct, setSelectedMerchantProduct] = useState<Product | null>(null);
  const [selectedStorefrontProduct, setSelectedStorefrontProduct] = useState<Product | null>(null);
  const [isShippingModalOpen, setIsShippingModalOpen] = useState(false);
  const [orderToShip, setOrderToShip] = useState<Order | null>(null);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [orderToPrint, setOrderToPrint] = useState<Order | null>(null);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<Order | null>(null);
  // Modal detail selalu memakai data terbaru dari daftar pesanan (ikut perubahan realtime).
  const liveSelectedOrder = selectedOrderDetail
    ? orders.find((o) => o.id === selectedOrderDetail.id) ?? selectedOrderDetail
    : null;
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('500000');
  const [bankAccount, setBankAccount] = useState('BCA - 8920192811');

  // State: Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = `toast-${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  useEffect(() => {
    const handleToastNotification = (e: any) => {
      const { message, type, duration } = e.detail;
      addToast(message, type);
    };
    window.addEventListener('toast_notification', handleToastNotification);

    const handleStoreCreated = (e: any) => {
      if (e.detail) {
        setActiveStore(e.detail);
        setStores((prev) => [e.detail, ...prev.filter((s) => s.id !== e.detail.id)]);
      }
    };
    window.addEventListener('microcms_store_created', handleStoreCreated);

    const handleOpenCart = () => setIsCartOpen(true);
    window.addEventListener('open_cart', handleOpenCart);

    return () => {
      window.removeEventListener('toast_notification', handleToastNotification);
      window.removeEventListener('microcms_store_created', handleStoreCreated);
      window.removeEventListener('open_cart', handleOpenCart);
    };
  }, []);

  const EMPTY_STORE: Store = useMemo(() => ({
    id: '',
    name: '',
    slug: '',
    tagline: '',
    description: '',
    logoUrl: '',
    bannerUrl: '',
    phoneWhatsApp: '',
    city: '',
    address: '',
    category: '',
    currency: 'IDR',
    balance: 0,
    isPublished: false,
    onboarding: { storeNameSet: false, productUploaded: false, paymentConnected: false },
    createdAt: '',
  }), []);

  const currentStore = activeStore || EMPTY_STORE;

  // Menu Komunitas hanya untuk toko yang sudah tergabung di komunitas (mis. ditambahkan sub-admin).
  // Merchant mandiri tidak melihat halaman Komunitas.
  const storeHasPrimaryCommunity = Boolean(
    currentStore.communityId || currentStore.communityName || currentStore.extraCommunityIds?.length
  );
  const [hasCommunityMembership, setHasCommunityMembership] = useState(false);
  const [communityMembershipChecked, setCommunityMembershipChecked] = useState(false);
  useEffect(() => {
    if (!user?.id || storeHasPrimaryCommunity) return;
    let cancelled = false;
    communityMembershipService
      .getMine()
      .then((data) => {
        if (!cancelled) setHasCommunityMembership(data.memberships.length > 0);
      })
      .catch(() => {
        if (!cancelled) setHasCommunityMembership(false);
      })
      .finally(() => {
        if (!cancelled) setCommunityMembershipChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, currentStore.id, storeHasPrimaryCommunity]);
  const showCommunityMenu = storeHasPrimaryCommunity || hasCommunityMembership;
  // Alamat website toko yang sudah terbit (menu "Lihat Website")
  const { domain: liveBaseDomain } = useStoreBaseDomain(activeStore || null);
  const liveStoreUrl =
    activeStore?.isPublished && activeStore.slug
      ? buildStoreLiveUrl(activeStore.slug, liveBaseDomain, activeStore.customDomain)
      : undefined;

  useEffect(() => {
    // Tunggu data toko & keanggotaan termuat agar akses langsung /dashboard/komunitas tidak terlempar.
    if (activeTab === 'komunitas' && !showCommunityMenu && !isStoreLoading && communityMembershipChecked) {
      setActiveTab('beranda');
    }
  }, [activeTab, showCommunityMenu, isStoreLoading, communityMembershipChecked]);

  // URL routing panel merchant: setiap tab punya path /dashboard/<halaman> (hanya host platform).
  const isMerchantView = viewMode === 'merchant-desktop' || viewMode === 'merchant-mobile';
  // Perubahan tab otomatis sesaat setelah muat / Back-Forward memakai replace agar riwayat tidak terjebak.
  const urlReplaceUntilRef = useRef(Date.now() + 1500);
  const onPlatformPanelHost = () =>
    typeof window !== 'undefined' && isPlatformHost(window.location.hostname) && !getStoreSlugFromHost(window.location.hostname);

  useEffect(() => {
    if (!onPlatformPanelHost()) return;
    const { pathname, search, hash } = window.location;
    if (isMerchantView) {
      const target = merchantTabPath(activeTab);
      if (pathname === target) return;
      const replace = !isDashboardPath(pathname) || Date.now() < urlReplaceUntilRef.current;
      if (replace) window.history.replaceState(window.history.state, '', `${target}${search}${hash}`);
      else window.history.pushState({ lapakqTab: activeTab }, '', target);
      return;
    }
    // Belum login / sudah keluar: jangan biarkan URL panel menempel di landing page.
    if (viewMode === 'landing' && !authView && !isAuthLoading && !user && (isDashboardPath(pathname) || isAdminPath(pathname))) {
      window.history.replaceState(window.history.state, '', '/');
    }
  }, [activeTab, isMerchantView, viewMode, authView, isAuthLoading, user]);

  const activeTabRef = useRef(activeTab);
  activeTabRef.current = activeTab;
  useEffect(() => {
    if (!isMerchantView || !onPlatformPanelHost()) return;
    const onPop = () => {
      urlReplaceUntilRef.current = Date.now() + 600;
      const tab = parseMerchantPath(window.location.pathname);
      if (tab) setActiveTab(tab);
      else window.history.replaceState(window.history.state, '', merchantTabPath(activeTabRef.current));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [isMerchantView]);

  // Initial Data Loading
  const loadData = async (targetStoreId?: string) => {
    if (isAuthLoading) return;
    if (new URLSearchParams(window.location.search).get('preview') === 'true') {
      return;
    }
    try {
      // 0. Cek jika ada preloaded store dari site packager (Hanya untuk storefront publik tanpa login)
      const injectedStore = ((window as any).__LAPAKQ_INITIAL_STORE__ || (window as any).__KROOMIFY_INITIAL_STORE__);
      const injectedProducts = ((window as any).__LAPAKQ_INITIAL_PRODUCTS__ || (window as any).__KROOMIFY_INITIAL_PRODUCTS__);
      if (!user && injectedStore && (injectedStore.id || injectedStore.slug)) {
        const hydratedStore: Store = {
          ...injectedStore,
          isPublished: injectedStore.isPublished !== undefined ? Boolean(injectedStore.isPublished) : (injectedStore.is_published !== undefined ? Boolean(injectedStore.is_published) : true),
        };
        setActiveStore(hydratedStore);
        setStores([hydratedStore]);
        // Produk live selalu diambil dari database (sinkron dengan menu Produk). Salinan produk
        // saat publish hanya cadangan bila database tidak bisa dihubungi. Produk contoh template dibuang.
        const dbProducts = hydratedStore.id ? await productService.getProductsByStore(hydratedStore.id) : [];
        const liveProducts = filterRealProducts(
          dbProducts.length > 0 ? dbProducts : Array.isArray(injectedProducts) ? injectedProducts : []
        );
        setProducts(liveProducts as any);
        useCmsStore.getState().setProductsFromMerchant(liveProducts as any);
        const initialCart = cartService.getCart(hydratedStore.slug);
        setCartItems(initialCart);
        setIsStoreLoading(false);
        return;
      }

      if (!user) {
        if (viewMode.startsWith('merchant') || viewMode === 'admin') {
          setActiveStore(EMPTY_STORE);
          setIsStoreLoading(false);
          return;
        }

        const params = new URLSearchParams(window.location.search);
        let tokoParam = params.get('toko') || params.get('store');
        if (!tokoParam && typeof window !== 'undefined') {
          tokoParam = getStoreSlugFromHost(window.location.hostname) || undefined;
        }

        // JIKA HOST ADALAH PLATFORM UTAMA (lapakq.com / kroomify.kroombox.com / localhost) DAN TANPA PARAMETER TOKO:
        // Tetap di landing page, JANGAN muat allStores[0] sebagai activeStore!
        if (!tokoParam && (viewMode === 'landing' || isPlatformHost(window.location.hostname))) {
          setActiveStore(EMPTY_STORE);
          setIsStoreLoading(false);
          return;
        }

        if (tokoParam) {
          const selectedStore = await storeService.getStoreBySlug(tokoParam);
          if (selectedStore) {
            setActiveStore(selectedStore);
            setStores([selectedStore]);

            const [storeProducts, storeOrders, storeIntegrations] = await Promise.all([
              productService.getProductsByStore(selectedStore.id),
              orderService.getOrdersByStore(selectedStore.id),
              integrationService.getIntegrations(),
            ]);
            const initialCart = cartService.getCart(selectedStore.slug);

            setProducts(storeProducts);
            setOrders(storeOrders);
            setIntegrations(storeIntegrations);
            setCartItems(initialCart);
            setIsStoreLoading(false);
          } else {
            setActiveStore(EMPTY_STORE);
            setStores([]);
            setProducts([]);
            setOrders([]);
            setIsStoreLoading(false);
            setStoreNotFound(true);
          }
          return;
        }

        // Fallback untuk development lokal tanpa domain khusus
        const allStores = await storeService.getStores();
        if (allStores && allStores.length > 0 && !isPlatformHost(window.location.hostname)) {
          const selectedStore = allStores[0];
          setActiveStore(selectedStore);
          setStores(allStores);
          const [storeProducts, storeOrders, storeIntegrations] = await Promise.all([
            productService.getProductsByStore(selectedStore.id),
            orderService.getOrdersByStore(selectedStore.id),
            integrationService.getIntegrations(),
          ]);
          const initialCart = cartService.getCart(selectedStore.slug);
          setProducts(storeProducts);
          setOrders(storeOrders);
          setIntegrations(storeIntegrations);
          setCartItems(initialCart);
        } else {
          setActiveStore(EMPTY_STORE);
          setStores([]);
          setProducts([]);
          setOrders([]);
        }
        setIsStoreLoading(false);
        return;
      }

      const isAnyAdmin = isAnyAdminRole(user.role);
      if (isAnyAdmin) {
        setActiveStore(EMPTY_STORE);
        setStores([]);
        setIsStoreLoading(false);
        return;
      }

      let userStores = await storeService.getStoresForUser(user.id);

      if (userStores.length === 0) {
        // Otomatis buat toko awal untuk merchant baru tanpa nama default
        const newStore = await storeService.createStore({
          merchantId: user.id,
          name: '',
          slug: '',
          phoneWhatsApp: user.phoneWhatsApp || '',
          plan: '', // Belum klaim paket
          onboarding: {
            storeNameSet: false,
            productUploaded: false,
            paymentConnected: false,
          },
        });
        userStores = [newStore];
        setStores([newStore]);
        setActiveStore(newStore);
      } else {
        setStores(userStores);
      }

      let current: Store | undefined;
      if (targetStoreId) {
        current = userStores.find((s) => s.id === targetStoreId);
      }
      if (!current) {
        current = await storeService.getActiveStore(user.id);
      }
      if (!current && userStores.length > 0) {
        current = userStores[0];
      }

      const finalStore = current || userStores[0];
      setActiveStore(finalStore || EMPTY_STORE);

      if (finalStore) {
        const [storeProducts, storeOrders, storeIntegrations] = await Promise.all([
          productService.getProductsByStore(finalStore.id),
          orderService.getOrdersByStore(finalStore.id),
          integrationService.getIntegrations(),
        ]);
        const initialCart = cartService.getCart(finalStore.slug);

        setProducts(storeProducts);
        useCmsStore.getState().setProductsFromMerchant(storeProducts);
        setOrders(storeOrders);
        setIntegrations(storeIntegrations);
        setCartItems(initialCart);

        // Pop up onboarding harus tetap terbuka jika merchant belum menyelesaikan setup toko & klaim paket
        const isStoreSetupDone = Boolean(
          finalStore &&
          finalStore.name &&
          finalStore.name.trim() !== '' &&
          !finalStore.name.startsWith('Toko usr_') &&
          finalStore.onboarding?.storeNameSet &&
          finalStore.plan &&
          finalStore.plan.trim() !== ''
        );

        // Onboarding modal dinonaktifkan: merchant langsung dapat mengakses dashboard
      }
    } catch (err) {
      console.error('Error loading store data:', err);
    } finally {
      setIsStoreLoading(false);
    }
  };

  // Direct URL routing for buyers/customers (e.g. localhost:3000/?toko=toko-andhikagonzales or ?mode=storefront)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const pathSlug = window.location.pathname.length > 1 ? window.location.pathname.substring(1).split('/')[0] : null;

    const KNOWN_PAGE_ROUTES = [
      'homepage', 'home', 'beranda',
      'katalog', 'catalog', 'products', 'produk',
      'product', 'detail-produk',
      'about', 'tentang',
      'contact', 'kontak',
      'promo',
      'berita', 'journal', 'lookbook', 'editorial', 'blog', 'news',
      'login', 'masuk',
      'register', 'daftar',
      'cart', 'keranjang',
      'checkout',
      'orders', 'pesanan',
      'lacak', 'track',
      'profile', 'profil',
      'thank_you', 'terima-kasih'
    ];

    const hostStoreSlug = getStoreSlugFromHost(window.location.hostname);
    let tokoParam = params.get('toko') || params.get('store') || hostStoreSlug || ((window as any).__LAPAKQ_STORE_SLUG__ || (window as any).__KROOMIFY_STORE_SLUG__);
    const storeSlugFromPath = (pathSlug && !KNOWN_PAGE_ROUTES.includes(pathSlug.toLowerCase())) ? pathSlug : null;
    if (!tokoParam && storeSlugFromPath && !isPlatformHost(window.location.hostname)) {
      tokoParam = storeSlugFromPath;
    }
    const isKnownRoute = Boolean(tokoParam) && (pathSlug ? KNOWN_PAGE_ROUTES.includes(pathSlug.toLowerCase()) : false);
    const modeParam = params.get('mode') || params.get('view');
    const previewThemeParam = params.get('previewTheme');
    const editThemeParam = params.get('editTheme');

    // If accessing root auth paths without store parameter, open platform merchant auth (red screen)
    if (!tokoParam && pathSlug && isPlatformHost(window.location.hostname)) {
      const lowerSlug = pathSlug.toLowerCase();
      if (lowerSlug === 'register' || lowerSlug === 'daftar') {
        setAuthView('register');
        return;
      }
      if (lowerSlug === 'login' || lowerSlug === 'masuk') {
        setAuthView('login');
        return;
      }
      if (lowerSlug === 'forgot-password' || lowerSlug === 'forgot_password' || lowerSlug === 'lupa-password') {
        setAuthView('forgot_password');
        return;
      }
    }

    if (editThemeParam || modeParam === 'editor') {
      const loggedUser = authService.getCurrentUser().user;
      if (loggedUser) {
        storeService.getStoresForUser(loggedUser.id).then((userStores) => {
          let match = userStores.find((s) => s.slug === tokoParam || s.id === tokoParam) || userStores[0] || null;
          setActiveStore(match);
          setActiveTab('layout');
          setViewMode('merchant-desktop');
          setIsStoreLoading(false);
        });
      } else {
        storeService.getStores().then((all) => {
          let match = all[0] || null;
          if (tokoParam) {
            match = all.find((s) => s.slug === tokoParam || s.id === tokoParam) || match;
          }
          setActiveStore(match);
          setActiveTab('layout');
          setViewMode('merchant-desktop');
          setIsStoreLoading(false);
        });
      }
      return;
    }

    if (previewThemeParam) {
      setViewMode('storefront-live');
      setIsStoreLoading(false);
      setStoreNotFound(false);
      const normalizedTheme = normalizeThemeId(previewThemeParam);
      useCmsStore.getState().loadThemeData(normalizedTheme);
      if (tokoParam) {
        storeService.getStoreBySlug(tokoParam).then((targetStore) => {
          if (targetStore) {
            setActiveStore({
              ...targetStore,
              isPublished: true,
              layoutSettings: {
                ...targetStore.layoutSettings,
                activeThemeId: normalizedTheme,
                themeStyle: normalizedTheme,
              }
            });
            Promise.all([
              productService.getProductsByStore(targetStore.id),
              orderService.getOrdersByStore(targetStore.id),
            ]).then(([storeProducts, storeOrders]) => {
              setProducts(storeProducts);
              setOrders(storeOrders);
            }).catch(() => {});
          }
        });
      }
      return;
    }

    if (params.get('preview') === 'true' || tokoParam || modeParam === 'storefront' || isKnownRoute) {
      setViewMode('storefront-live');
      
      const isPreview = params.get('preview') === 'true';
      if (isPreview) {
        try {
          const draftStr = sessionStorage.getItem('microcms_preview_draft') || localStorage.getItem('microcms_preview_draft');
          if (draftStr) {
            const draftStore = JSON.parse(draftStr);
            draftStore.id = draftStore.id || 'preview-store-id';
            setActiveStore(draftStore);
            setStoreNotFound(false);

            if (draftStore.layoutSettings?.activeThemeId) {
              const normalizedTheme = normalizeThemeId(draftStore.layoutSettings.activeThemeId);
              useCmsStore.getState().loadThemeData(normalizedTheme);
            }

            const savedProdsStr = sessionStorage.getItem('microcms_cms_products') || localStorage.getItem('microcms_cms_products');
            let initialProducts: any[] = [];
            if (savedProdsStr) {
              try {
                initialProducts = JSON.parse(savedProdsStr);
              } catch (e) {}
            } else if (draftStore.products) {
              initialProducts = draftStore.products;
            }

            initialProducts = (initialProducts || []).filter((p: any) => !p.id?.startsWith('pro_p') && !p.id?.startsWith('mock-'));
            useCmsStore.setState({ products: initialProducts });
            
            if (draftStore.id) {
              Promise.all([
                productService.getProductsByStore(draftStore.id),
                orderService.getOrdersByStore(draftStore.id),
              ]).then(([storeProducts, storeOrders]) => {
                const initialCart = cartService.getCart(draftStore.slug);
                setProducts(initialProducts.length > 0 ? initialProducts : storeProducts);
                setOrders(storeOrders);
                setCartItems(initialCart);
                setIsStoreLoading(false);
              }).catch(() => {
                setIsStoreLoading(false);
              });
            } else {
              setIsStoreLoading(false);
            }
            return;
          }
        } catch (e) {
          console.error("Failed to load preview draft", e);
        }
      }

      if (tokoParam) {
        // Cek dulu apakah data store yang diinjeksi sudah cocok untuk slug ini
        const injectedStore = ((window as any).__LAPAKQ_INITIAL_STORE__ || (window as any).__KROOMIFY_INITIAL_STORE__);
        if (injectedStore && (injectedStore.slug?.toLowerCase() === tokoParam.toLowerCase() || injectedStore.id === tokoParam)) {
          const hydratedStore: Store = {
            ...injectedStore,
            isPublished: injectedStore.isPublished !== undefined ? Boolean(injectedStore.isPublished) : (injectedStore.is_published !== undefined ? Boolean(injectedStore.is_published) : true),
          };
          setActiveStore(hydratedStore);
          setIsStoreLoading(false);
          setStoreNotFound(false);
        }

        storeService.getStoreBySlug(tokoParam).then(async (targetStore) => {
          if (targetStore) {
            setActiveStore(targetStore);
            setStoreNotFound(false);
            // Load theme data if in preview mode (no draft was found in localStorage)
            if (new URLSearchParams(window.location.search).get('preview') === 'true') {
              const rawTheme = (targetStore.layoutSettings as any)?.activeThemeId || targetStore.layoutSettings?.themeStyle;
              if (rawTheme) {
                useCmsStore.getState().loadThemeData(normalizeThemeId(rawTheme));
              }
            }
            const [storeProducts, storeOrders] = await Promise.all([
              productService.getProductsByStore(targetStore.id),
              orderService.getOrdersByStore(targetStore.id),
            ]);
            const initialCart = cartService.getCart(targetStore.slug);
            setProducts(storeProducts);
            setOrders(storeOrders);
            setCartItems(initialCart);
            setIsStoreLoading(false);
          } else {
            // Jika fetch gagal atau offline, cek apakah injectedStore tersedia sebelum menandai not found
            const inj = ((window as any).__LAPAKQ_INITIAL_STORE__ || (window as any).__KROOMIFY_INITIAL_STORE__);
            if (inj && (inj.slug?.toLowerCase() === tokoParam.toLowerCase() || inj.id === tokoParam)) {
              setActiveStore({
                ...inj,
                isPublished: inj.isPublished !== undefined ? Boolean(inj.isPublished) : (inj.is_published !== undefined ? Boolean(inj.is_published) : true),
              });
              setStoreNotFound(false);
            } else {
              setActiveStore(EMPTY_STORE);
              setStoreNotFound(true);
            }
            setIsStoreLoading(false);
          }
        });
      } else {
        // Fallback hanya jika bukan host platform
        if (!isPlatformHost(window.location.hostname)) {
          const loggedUser = authService.getCurrentUser().user;
          if (!loggedUser) {
            storeService.getStores().then(async (allStores) => {
              const targetStore = activeStore || allStores[0] || null;
              if (targetStore) {
                setActiveStore(targetStore);
                const [storeProducts, storeOrders] = await Promise.all([
                  productService.getProductsByStore(targetStore.id),
                  orderService.getOrdersByStore(targetStore.id),
                ]);
                setProducts(storeProducts);
                setOrders(storeOrders);
              }
              setIsStoreLoading(false);
            });
          } else {
            setIsStoreLoading(false);
          }
        } else {
          setIsStoreLoading(false);
        }
      }
    } else {
      setIsStoreLoading(false);
    }
  }, []);

  // Live cross-tab & in-tab sync listener for Preview mode
  const lastDraftStrRef = useRef<string>('');
  useEffect(() => {
    const isPreview = new URLSearchParams(window.location.search).get('preview') === 'true';
    if (!isPreview) return;

    const syncPreviewData = () => {
      try {
        const draftStr = sessionStorage.getItem('microcms_preview_draft') || localStorage.getItem('microcms_preview_draft');
        if (draftStr && draftStr !== lastDraftStrRef.current) {
          lastDraftStrRef.current = draftStr;
          const draftStore = JSON.parse(draftStr);
          draftStore.id = draftStore.id || 'preview-store-id';
          setActiveStore(draftStore);
          setStoreNotFound(false);

          const savedProds = sessionStorage.getItem('microcms_cms_products') || localStorage.getItem('microcms_cms_products');
          let parsedProds: any[] = [];
          if (savedProds) {
            try {
              parsedProds = JSON.parse(savedProds);
            } catch (e) {}
          } else if (draftStore.products) {
            parsedProds = draftStore.products;
          }

          parsedProds = (parsedProds || []).filter((p: any) => !p.id?.startsWith('pro_p') && !p.id?.startsWith('mock-'));

          useCmsStore.setState({ products: parsedProds });
          setProducts(parsedProds);

          if (draftStore.layoutSettings?.activeThemeId) {
            const normalizedTheme = normalizeThemeId(draftStore.layoutSettings.activeThemeId);
            useCmsStore.getState().loadThemeData(normalizedTheme);
          }
        }
      } catch (e) {
        console.error("Failed syncing preview data", e);
      }
    };

    window.addEventListener('storage', syncPreviewData);
    window.addEventListener('cms_draft_updated', syncPreviewData);
    return () => {
      window.removeEventListener('storage', syncPreviewData);
      window.removeEventListener('cms_draft_updated', syncPreviewData);
    };
  }, []);

  useEffect(() => {
    if (!isAuthLoading) {
      loadData();
    }
  }, [isAuthenticated, authStore, user?.id, isAuthLoading]);

  // Judul tab & favicon: storefront memakai nama & logo toko, selain itu LapakQ.
  useEffect(() => {
    const isStorefrontView =
      viewMode === 'storefront' || viewMode === 'storefront-live' || viewMode === 'storefront-phone';
    if (isStorefrontView && activeStore?.name) {
      applyStoreBranding(activeStore);
    } else {
      resetDocumentBranding();
    }
  }, [viewMode, activeStore?.name, activeStore?.logoUrl]);

  // Real-time synchronization for orders via Supabase WebSocket
  useEffect(() => {
    if (!activeStore?.id) return;

    const unsubscribe = orderService.subscribeToOrderChanges(activeStore.id, (updatedOrder) => {
      setOrders((prev) =>
        prev.some((o) => o.id === updatedOrder.id)
          ? prev.map((o) => (o.id === updatedOrder.id ? { ...o, ...updatedOrder, items: o.items.length ? o.items : updatedOrder.items } : o))
          : [updatedOrder, ...prev]
      );
      addToast(isEnglishPreferred()
        ? `Order #${updatedOrder.orderNumber} status updated in real time!`
        : `Status pesanan #${updatedOrder.orderNumber} terupdate secara real-time!`, 'info');
    });

    const handleOrderCreated = (e: any) => {
      if (e.detail) {
        setOrders((prev) => [e.detail, ...prev.filter((o) => o.id !== e.detail.id)]);
      }
    };
    window.addEventListener('microcms_order_created', handleOrderCreated);

    return () => {
      unsubscribe();
      window.removeEventListener('microcms_order_created', handleOrderCreated);
    };
  }, [activeStore?.id]);

  // Real-time synchronization for products (bidirectional sync between Layout Editor & Product List)
  useEffect(() => {
    if (!activeStore?.id) return;
    const storeId = activeStore.id;

    // Event yang datang beruntun digabung: paling banyak satu fetch berjalan, plus satu
    // fetch susulan bila ada perubahan baru selama fetch berlangsung.
    let disposed = false;
    let inFlight = false;
    let rerun = false;

    const handleProductsUpdated = async () => {
      if (inFlight) {
        rerun = true;
        return;
      }
      inFlight = true;
      try {
        do {
          rerun = false;
          const fresh = await productService.getProductsByStore(storeId);
          if (!disposed) setProducts(fresh);
        } while (rerun && !disposed);
      } catch (e) {
      } finally {
        inFlight = false;
      }
    };

    window.addEventListener('microcms_products_updated', handleProductsUpdated);
    return () => {
      disposed = true;
      window.removeEventListener('microcms_products_updated', handleProductsUpdated);
    };
  }, [activeStore?.id]);

  // Real-time synchronization for store publish/unpublish status across all windows & devices
  useEffect(() => {
    const storeIdentifier = currentStore?.id || currentStore?.slug;
    if (!storeIdentifier) return;

    const unsubscribe = storeService.subscribeToStoreChanges(storeIdentifier, (updatedStore) => {
      setActiveStore((prev) => {
        if (!prev) return updatedStore;
        if (prev.id === updatedStore.id || prev.slug === updatedStore.slug) {
          return { ...prev, ...updatedStore };
        }
        return prev;
      });

      setStores((prev) => prev.map((s) => (s.id === updatedStore.id ? { ...s, ...updatedStore } : s)));

      if (updatedStore.isPublished === false && viewMode === 'storefront-live') {
        addToast(isEnglishPreferred()
          ? '⚠️ This store was just unpublished by its owner.'
          : '⚠️ Toko ini baru saja ditarik dari publikasi (unpublish) oleh pemilik toko.', 'info');
      }
    });

    return () => {
      unsubscribe();
    };
  }, [currentStore?.id, currentStore?.slug, viewMode]);

  // Route Users: Jika login arahkan ke dashboard, jika tidak login / akun dihapus kembalikan ke landing page
  useEffect(() => {
    if (typeof window !== 'undefined' && (
      new URLSearchParams(window.location.search).get('preview') === 'true' ||
      Boolean(new URLSearchParams(window.location.search).get('previewTheme'))
    )) {
      return;
    }

    const isStorefront =
      viewMode === 'storefront' ||
      viewMode === 'storefront-live' ||
      viewMode === 'storefront-phone';

    if (isStorefront) return;

    if (!isAuthLoading) {
      if (user && viewMode === 'landing') {
        if (isAnyAdminRole(user.role)) {
          setViewMode('admin');
        } else {
          setViewMode('merchant-desktop');
        }
      } else if (!user && (viewMode === 'merchant-desktop' || viewMode === 'merchant-mobile' || viewMode === 'admin')) {
        console.warn('[App] User tidak terotentikasi di dashboard. Mengarahkan kembali ke Landing Page.');
        setViewMode('landing');
        setActiveStore(EMPTY_STORE);
        setStores([]);
      }
    }
  }, [user, viewMode, isAuthLoading, EMPTY_STORE]);

  // Store Switching
  const handleSelectStore = async (storeId: string) => {
    if (!user) return;
    const userStores = await storeService.getStoresForUser(user.id);
    const target = userStores.find((s) => s.id === storeId);
    if (!target) {
      addToast(isEn ? 'You do not have permission to access this store.' : 'Anda tidak memiliki izin mengakses toko ini.', 'error');
      return;
    }

    const store = await storeService.setActiveStore(storeId);
    setActiveStore(store);
    const storeProducts = await productService.getProductsByStore(store.id);
    const storeOrders = await orderService.getOrdersByStore(store.id);
    const initialCart = cartService.getCart(store.slug);

    setProducts(storeProducts);
    if (storeProducts && storeProducts.length > 0) {
      useCmsStore.getState().setProductsFromMerchant(storeProducts);
    }
    setOrders(storeOrders);
    setCartItems(initialCart);
  };

  // Handle Logout
  const handleLogout = async () => {
    await logout();
    setAuthView('login');
  };

  // Categories list
  const categories = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set);
  }, [products]);

  // Storefront Filtered Products
  const storefrontFilteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchCategory =
        storefrontCategory === 'all' || p.category.toLowerCase() === storefrontCategory.toLowerCase();
      const matchSearch =
        !storefrontSearchQuery ||
        p.name.toLowerCase().includes(storefrontSearchQuery.toLowerCase()) ||
        (p.sku && p.sku.toLowerCase().includes(storefrontSearchQuery.toLowerCase()));
      return matchCategory && matchSearch;
    });
  }, [products, storefrontCategory, storefrontSearchQuery]);

  // Order Counts
  const pendingOrdersCount = useMemo(() => {
    return orders.filter((o) => o.shippingStatus === 'Baru' || o.shippingStatus === 'Diproses').length;
  }, [orders]);

  // Handlers for Products
  const handleOpenAddProduct = () => {
    if (!activeStore || !activeStore.id) {
      addToast(isEn ? 'Please set up your store name and profile in Store Settings first.' : 'Silakan atur nama dan profil toko Anda di Pengaturan Toko terlebih dahulu.', 'info');
      setActiveTab('pengaturan');
      return;
    }
    setProductToEdit(null);
    setIsProductFormModalOpen(true);
    setActiveTab('produk');
  };

  const handleOpenEditProduct = (prod: Product) => {
    setSelectedMerchantProduct(null);
    setProductToEdit(prod);
    setIsProductFormModalOpen(true);
    setActiveTab('produk');
  };

  const handleDuplicateProduct = async (prod: Product) => {
    if (!activeStore) return;
    const duplicatedData = {
      name: `${prod.name} (Salinan)`,
      price: prod.price,
      originalPrice: prod.originalPrice,
      stock: prod.stock,
      sku: `${prod.sku || 'SKU'}-COPY`,
      category: prod.category,
      description: prod.description,
      imageUrl: prod.imageUrl,
      status: prod.status,
    };
    const res = await productService.createProduct(activeStore.id, duplicatedData);
    const created = res.product;
    setProducts((prev) => {
      const next = [created, ...prev.filter((p) => p.id !== created.id)];
      useCmsStore.getState().setProductsFromMerchant(next);
      return next;
    });
    addToast(isEn ? `Product "${created.name}" duplicated successfully.` : `Produk "${created.name}" berhasil disalin.`);
  };

  const handleSyncProducts = async () => {
    if (!activeStore) return;
    addToast(isEn ? 'Syncing products to the Supabase Cloud database...' : 'Menyinkronkan produk ke database Supabase Cloud...');
    const res = await productService.syncAllLocalToCloud(activeStore.id);
    if (res.success) {
      addToast(isEn ? `Done! ${res.count} products synced to the Supabase Cloud database.` : `Berhasil! ${res.count} produk tersinkron ke database Supabase Cloud.`);
      await loadData();
    } else {
      addToast(isEn ? `Sync failed: ${res.error}` : `Gagal sinkron: ${res.error}`, 'error');
    }
  };

  const handleSaveProduct = async (data: any) => {
    if (!activeStore || !activeStore.id) {
      addToast(isEn ? 'Store not created yet. Please complete your store profile in Store Settings first.' : 'Toko belum dibuat. Silakan lengkapi profil toko di Pengaturan Toko terlebih dahulu.', 'error');
      setIsProductFormModalOpen(false);
      setActiveTab('pengaturan');
      return;
    }
    setIsSavingProduct(true);
    try {
      if (productToEdit) {
        const updated = await productService.updateProduct(productToEdit.id, data);
        setProducts((prev) => {
          const next = prev.map((p) => (p.id === updated.id ? updated : p));
          useCmsStore.getState().setProductsFromMerchant(next);
          return next;
        });
        addToast(isEn ? `Product "${updated.name}" updated successfully.` : `Produk "${updated.name}" berhasil diperbarui.`);
      } else {
        const res = await productService.createProduct(activeStore.id, data);
        const created = res.product;
        setProducts((prev) => {
          const next = [created, ...prev.filter((p) => p.id !== created.id)];
          useCmsStore.getState().setProductsFromMerchant(next);
          return next;
        });
        if (res.syncedToCloud) {
          addToast(isEn ? `Product "${created.name}" saved & synced to the cloud!` : `Produk "${created.name}" berhasil disimpan & tersinkron ke cloud!`);
        } else {
          addToast(isEn
            ? `Product "${created.name}" saved on this device. Cloud error: ${res.cloudError || 'unknown'}`
            : `Produk "${created.name}" tersimpan di perangkat ini. Error cloud: ${res.cloudError || 'tidak diketahui'}`, 'info');
        }
      }
      setIsProductFormModalOpen(false);
      setProductToEdit(null);
    } catch (err: any) {
      addToast(isEn
        ? `Failed to save product: ${err?.message || 'Something went wrong. Please try again.'}`
        : `Gagal menyimpan produk: ${err?.message || 'Terjadi kesalahan. Coba lagi.'}`, 'error');
    } finally {
      setIsSavingProduct(false);
    }
  };


  const handleDeleteProduct = (id: string) => {
    const prod = products.find((p) => p.id === id);
    if (prod) {
      setProductToDelete(prod);
    }
  };

  const handleConfirmDeleteProduct = async () => {
    if (!productToDelete) return;
    setIsDeletingProduct(true);
    const targetId = productToDelete.id;
    const targetStoreId = productToDelete.storeId || currentStore.id;
    const targetName = productToDelete.name;

    // Update state secara optimistik dan instan di antarmuka
    setProducts((prev) => {
      const next = prev.filter((p) => p.id !== targetId);
      useCmsStore.getState().setProductsFromMerchant(next);
      return next;
    });
    if (selectedMerchantProduct?.id === targetId) {
      setSelectedMerchantProduct(null);
    }
    setProductToDelete(null);

    try {
      await productService.deleteProduct(targetId, targetStoreId);
      addToast(isEn ? `Product "${targetName}" deleted successfully.` : `Produk "${targetName}" berhasil dihapus.`);
    } catch (err: any) {
      addToast(isEn ? `Failed to delete product: ${err.message}` : `Gagal menghapus produk: ${err.message}`, 'error');
      if (targetStoreId) {
        const fresh = await productService.getProductsByStore(targetStoreId);
        setProducts(fresh);
      }
    } finally {
      setIsDeletingProduct(false);
    }
  };

  const handleQuickStockChange = async (id: string, delta: number) => {
    const prod = products.find((p) => p.id === id);
    if (!prod) return;
    const newStock = Math.max(0, prod.stock + delta);
    const updated = await productService.updateStock(id, newStock);
    setProducts((prev) => {
      const next = prev.map((p) => (p.id === id ? updated : p));
      useCmsStore.getState().setProductsFromMerchant(next);
      return next;
    });
    addToast(isEn ? `Stock for ${prod.name} updated to ${newStock}.` : `Stok ${prod.name} diperbarui menjadi ${newStock}.`);
  };

  // Handlers for Orders
  const handleOpenProcessShipping = (order: Order) => {
    const blockReason = getShippingBlockReason(order);
    if (blockReason) {
      addToast(blockReason, 'error');
      return;
    }
    setSelectedOrderDetail(null);
    setOrderToShip(order);
    setIsShippingModalOpen(true);
  };

  const handlePrintReceipt = (order: Order) => {
    setSelectedOrderDetail(null);
    setOrderToPrint(order);
    setIsReceiptModalOpen(true);
  };

  const replaceOrder = (updated: Order) => {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    setSelectedOrderDetail((prev) => (prev && prev.id === updated.id ? updated : prev));
  };

  // COD: merchant menyetujui pesanan sebelum diatur pengirimannya (Baru -> Diproses).
  const handleConfirmCodOrder = async (orderId: string) => {
    try {
      const updated = await orderService.updateOrderStatus(orderId, 'Diproses', undefined, currentStore?.id);
      replaceOrder(updated);
      addToast(isEn ? `COD order #${updated.orderNumber} confirmed. Please arrange shipping.` : `Pesanan COD #${updated.orderNumber} dikonfirmasi. Silakan atur pengiriman.`);
    } catch (err: any) {
      addToast(err?.message || (isEn ? 'Failed to confirm order.' : 'Gagal mengonfirmasi pesanan.'), 'error');
    }
  };

  const handleMarkCompleted = async (orderId: string) => {
    try {
      let updated = await orderService.updateOrderStatus(orderId, 'Selesai', undefined, currentStore?.id);
      // Uang COD diterima saat barang tiba, jadi pembayarannya otomatis lunas.
      if (isCodMethod(updated.paymentMethod) && updated.paymentStatus !== 'Sudah Dibayar') {
        updated = await orderService.updatePaymentStatus(orderId, 'Sudah Dibayar', currentStore?.id);
      }
      replaceOrder(updated);
      addToast(isEn ? `Order #${updated.orderNumber} marked as Completed.` : `Pesanan #${updated.orderNumber} telah ditandai Selesai.`);
    } catch (err: any) {
      addToast(err?.message || (isEn ? 'Failed to mark order as completed.' : 'Gagal menandai pesanan selesai.'), 'error');
    }
  };

  const handleVerifyPayment = async (orderId: string) => {
    try {
      const updated = await orderService.updatePaymentStatus(orderId, 'Sudah Dibayar', currentStore?.id);
      replaceOrder(updated);
      addToast(isEn ? `Payment for order #${updated.orderNumber} marked as paid.` : `Pembayaran pesanan #${updated.orderNumber} ditandai lunas.`);
      const emailResult = await orderService.notifyOrderPaid(orderId);
      if (emailResult === 'sent') {
        addToast(isEn
          ? 'Confirmation email with order number & tracking link sent to the customer.'
          : 'Email konfirmasi berisi nomor pesanan & tautan lacak terkirim ke pembeli.');
      } else if (emailResult === 'no_email') {
        addToast(isEn
          ? 'Customer has no email address, so no confirmation email was sent.'
          : 'Pembeli tidak mencantumkan email, jadi email konfirmasi tidak dikirim.', 'info');
      } else if (emailResult === 'mailer_not_configured' || emailResult === 'failed') {
        addToast(isEn ? 'Confirmation email could not be sent.' : 'Email konfirmasi gagal dikirim.', 'error');
      }
    } catch (err: any) {
      addToast(err?.message || (isEn ? 'Failed to mark payment as paid.' : 'Gagal menandai pembayaran lunas.'), 'error');
    }
  };

  // Pembatalan oleh penjual: diputuskan server (POST /api/orders/cancel), bukan update langsung.
  const handleCancelOrder = async (orderId: string, reason: string): Promise<boolean> => {
    const target = orders.find((o) => o.id === orderId) || selectedOrderDetail;
    const result = await orderService.cancelOrderAsMerchant(orderId, reason, currentStore?.id);
    if (!result.success) {
      const messages: Record<string, [string, string]> = {
        shipped: ['Pesanan sudah dikirim, tidak bisa dibatalkan.', 'The order has already been shipped and cannot be cancelled.'],
        insufficient_balance: [
          'Dana pesanan ini sudah ditarik dari saldo toko. Hubungi admin LapakQ untuk membatalkannya.',
          'The funds for this order were already withdrawn from your store balance. Contact LapakQ admin to cancel it.',
        ],
        already_cancelled: ['Pesanan ini sudah dibatalkan.', 'This order has already been cancelled.'],
        rate_limited: ['Terlalu banyak percobaan. Coba lagi beberapa menit lagi.', 'Too many attempts. Please try again in a few minutes.'],
        forbidden: ['Anda tidak berhak mengelola pesanan ini.', 'You are not allowed to manage this order.'],
        network: ['Tidak dapat terhubung ke server. Periksa koneksi Anda.', 'Could not reach the server. Check your connection.'],
      };
      const pair = result.code ? messages[result.code] : undefined;
      addToast(pair ? (isEn ? pair[1] : pair[0]) : (isEn ? 'Failed to cancel the order.' : 'Gagal membatalkan pesanan.'), 'error');
      if (result.code === 'already_cancelled' && target) {
        replaceOrder({ ...target, shippingStatus: 'Dibatalkan' });
      }
      return false;
    }

    if (target) {
      replaceOrder({
        ...target,
        shippingStatus: 'Dibatalkan',
        cancelledAt: new Date().toISOString(),
        cancelReason: reason || undefined,
        cancelledBy: 'merchant',
      });
    }
    const number = target?.orderNumber ? `#${target.orderNumber} ` : '';
    addToast(isEn ? `Order ${number}has been cancelled.` : `Pesanan ${number}telah dibatalkan.`);
    if (result.wasPaid) {
      addToast(
        result.balanceReversed
          ? (isEn
            ? 'The order amount was deducted from your store balance. Please refund the buyer manually.'
            : 'Nominal pesanan dikurangi dari saldo toko. Silakan kembalikan dana ke pembeli secara manual.')
          : (isEn ? 'This order was paid. Please refund the buyer manually.' : 'Pesanan ini sudah dibayar. Silakan kembalikan dana ke pembeli secara manual.'),
        'info'
      );
    }
    return true;
  };

  // Handlers for Store Settings & Wallet
  const handleUpdateStore = async (updated: Store) => {
    await storeService.updateStore(updated.id, updated, user?.id);
    setActiveStore(updated);
    setStores((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
  };

  const handleCreateStoreFromSettings = async (data: Partial<Store>) => {
    if (!user) return;
    if (stores && stores.length > 0 && stores[0].id) {
      addToast(isEn
        ? 'Your account already has a registered store. Each account may only have one store.'
        : 'Akun Anda sudah memiliki toko terdaftar. Satu akun hanya diperbolehkan memiliki satu toko.', 'error');
      return;
    }
    try {
      const newStore = await storeService.createStore({
        merchantId: user.id,
        name: data.name || `Toko ${user.name || 'UMKM'}`,
        slug: data.slug || `toko-${user.id.slice(-6)}`,
        tagline: data.tagline || 'Katalog resmi UMKM.',
        description: data.description || '',
        logoUrl: user.avatarUrl || '',
        bannerUrl: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&auto=format&fit=crop&q=80',
        phoneWhatsApp: data.phoneWhatsApp || user.phoneWhatsApp || '',
        address: data.address || '',
        addressDetail: data.addressDetail || '',
        village: data.village || '',
        subdistrict: data.subdistrict || '',
        district: data.district || '',
        city: data.city || 'Indonesia',
        province: data.province || '',
        postalCode: data.postalCode || '',
        latitude: data.latitude,
        longitude: data.longitude,
        category: data.category || 'UMKM & Retail',
        currency: 'IDR',
        isPublished: false,
      });
      setActiveStore(newStore);
      setStores([newStore]);
      localStorage.setItem('microcms_auth_store', JSON.stringify(newStore));
      localStorage.setItem('microcms_active_store_id', newStore.id);
      addToast(isEn ? `🎉 Store "${newStore.name}" created successfully!` : `🎉 Toko "${newStore.name}" berhasil dibuat!`);
    } catch (err) {
      console.error('Error creating store:', err);
      addToast(isEn ? 'Failed to create store. Please try again.' : 'Gagal membuat toko. Silakan coba lagi.', 'error');
    }
  };

  const handleSaveLayout = async (layoutSettings: StoreLayoutSettings) => {
    if (!activeStore) return;
    const updated = await storeService.updateStore(activeStore.id, { layoutSettings }, user?.id);
    setActiveStore(updated);
    setStores((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    addToast(
      updated.isPublished
        ? (isEn ? 'Store website updated! Visitors now see the latest layout.' : 'Website toko diperbarui! Pengunjung kini melihat tampilan terbaru.')
        : (isEn ? 'Store page layout saved successfully!' : 'Tata letak halaman toko berhasil disimpan!')
    );
  };

  const handlePublishStore = async (storeId?: string) => {
    const targetId = storeId || activeStore?.id || currentStore?.id;
    if (!targetId) return;
    // Validasi ownership: pastikan toko yang di-publish milik user yang sedang login
    if (storeId && activeStore?.id && storeId !== activeStore.id) {
      addToast(isEn ? "Access denied: you cannot publish another merchant's store." : 'Akses ditolak: Anda tidak dapat mempublikasikan toko milik merchant lain.', 'error');
      return;
    }

    try {
      const updated = await storeService.setPublishedStatus(targetId, true, user?.id);
      setActiveStore(updated);
      setStores((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      addToast(isEn ? '🎉 Congratulations! Your online store is now published and live!' : '🎉 Selamat! Toko online Anda resmi dipublikasikan dan live!');
    } catch (err: any) {
      console.error('Error publishing store:', err);
      addToast(err?.message || (isEn ? 'Failed to publish store.' : 'Gagal mempublikasikan toko.'), 'error');
    }
  };

  const handleUnpublishStore = async (storeId?: string) => {
    const targetId = storeId || activeStore?.id || currentStore?.id;
    if (!targetId) return;
    // Validasi ownership: pastikan toko yang di-unpublish milik user yang sedang login
    if (storeId && activeStore?.id && storeId !== activeStore.id) {
      addToast(isEn ? "Access denied: you cannot change the status of another merchant's store." : 'Akses ditolak: Anda tidak dapat mengubah status toko milik merchant lain.', 'error');
      return;
    }
    try {
      const updated = await storeService.setPublishedStatus(targetId, false, user?.id);
      setActiveStore(updated);
      setStores((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      addToast(isEn ? 'Online store unpublished (back to draft).' : 'Toko online berhasil di-unpublish (kembali menjadi draf).', 'info');
    } catch (err: any) {
      console.error('Error unpublishing store:', err);
      addToast(err?.message || (isEn ? 'Failed to unpublish store.' : 'Gagal membatalkan publikasi toko.'), 'error');
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStore) return;
    const amt = Number(withdrawAmount) || 0;
    if (amt <= 0 || amt > activeStore.balance) {
      alert(isEn ? 'Invalid withdrawal amount or it exceeds the active balance.' : 'Jumlah penarikan tidak valid atau melebihi saldo aktif.');
      return;
    }
    const { newBalance } = await storeService.withdrawBalance(activeStore.id, amt);
    setActiveStore({ ...activeStore, balance: newBalance });
    setWithdrawModalOpen(false);
    addToast(isEn ? `Withdrawal of ${formatRupiah(amt)} processed to your account!` : `Penarikan dana ${formatRupiah(amt)} berhasil diproses ke rekening!`);
  };

  // Handlers for Cart & Public Storefront
  const handleAddToCart = (product: Product, quantity = 1) => {
    if (!activeStore) return;
    const newItems = cartService.addToCart(activeStore.slug, product, quantity);
    setCartItems([...newItems]);
    addToast(isEn ? `${quantity}x ${product.name} added to cart!` : `${quantity}x ${product.name} dimasukkan ke keranjang!`);
  };

  const handleBuyNow = (product: Product, quantity = 1) => {
    if (!activeStore) return;
    const newItems = cartService.addToCart(activeStore.slug, product, quantity);
    setCartItems([...newItems]);
    setIsCartOpen(true);
  };

  const handleUpdateCartQuantity = (productId: string, quantity: number) => {
    if (!activeStore) return;
    const newItems = cartService.updateQuantity(activeStore.slug, productId, quantity);
    setCartItems([...newItems]);
  };

  const handleRemoveCartItem = (productId: string) => {
    if (!activeStore) return;
    const newItems = cartService.removeFromCart(activeStore.slug, productId);
    setCartItems([...newItems]);
    addToast(isEn ? 'Item removed from cart.' : 'Item dihapus dari keranjang.');
  };

  const handleOrderSuccess = (newOrder: Order) => {
    setOrders((prev) => [newOrder, ...prev]);
    setCartItems([]);
    addToast(isEn ? `Order #${newOrder.orderNumber} created successfully!` : `Pesanan #${newOrder.orderNumber} berhasil dibuat!`);
  };

  // Handlers for Integrations
  const handleToggleIntegration = async (id: string) => {
    const updated = await integrationService.toggleIntegration(id);
    setIntegrations((prev) => prev.map((item) => (item.id === id ? updated : item)));
  };

  const handleSaveIntegrationConfig = async (id: string, config: Record<string, string>) => {
    const updated = await integrationService.updateIntegrationConfig(id, config);
    setIntegrations((prev) => prev.map((item) => (item.id === id ? updated : item)));
  };

  // Handlers for Demo Mode & Landing Page Interactivity
  const handleLaunchDemo = async () => {
    const allStores = await storeService.getStores();
    const demoStore = allStores[0] || null;
    if (demoStore) {
      setActiveStore(demoStore);
      setStores(allStores);
      const storeProducts = await productService.getProductsByStore(demoStore.id);
      const storeOrders = await orderService.getOrdersByStore(demoStore.id);
      const storeIntegrations = await integrationService.getIntegrations();
      setProducts(storeProducts);
      setOrders(storeOrders);
      setIntegrations(storeIntegrations);
    }
    setAuthView(null);
    setViewMode('merchant-desktop');
    addToast(isEn ? 'MicroCMS Merchant Mode Active!' : 'Mode Merchant MicroCMS Aktif!', 'info');
  };

  const handleLaunchStorefrontDemo = async () => {
    const allStores = await storeService.getStores();
    const demoStore = allStores[0] || null;
    if (demoStore) {
      setActiveStore(demoStore);
      setStores(allStores);
      const storeProducts = await productService.getProductsByStore(demoStore.id);
      const storeOrders = await orderService.getOrdersByStore(demoStore.id);
      const initialCart = cartService.getCart(demoStore.slug);
      setProducts(storeProducts);
      setOrders(storeOrders);
      setCartItems(initialCart);
    }
    setAuthView(null);
    setViewMode('storefront');
    addToast(isEn ? 'Buyer Online Store (Storefront) Mode Active!' : 'Mode Toko Online Pembeli (Storefront) Aktif!', 'info');
  };

  // 0. AUTH LOADING SPLASH: Mencegah flicker LandingPage saat session sedang diverifikasi
  if (isAuthLoading && !authView && viewMode !== 'storefront-live') {
    return (
      <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#FAF7F7]">
        <div className="flex flex-col items-center gap-4 animate-in fade-in duration-300">
          <KroomifyLogo className="h-10 w-auto" />
          <div className="flex items-center gap-2.5 text-sm font-medium text-[#706866]">
            <Loader2 className="w-4 h-4 animate-spin text-[#66000E]" />
            <span>{isEn ? 'Verifying store session...' : 'Memverifikasi sesi toko...'}</span>
          </div>
        </div>
      </div>
    );
  }

  // LANDING PAGE VIEW (Hanya untuk user yang belum terotentikasi)
  if (viewMode === 'landing' && authView === null) {
    if (isAuthenticated && user) {
      const isAnyAdmin = isAnyAdminRole(user.role);
      setViewMode(isAnyAdmin ? 'admin' : 'merchant-desktop');
      return null;
    }
    return (
      <>
        <LandingPage
          onNavigateLogin={() => {
            setAuthView('login');
          }}
          onNavigateRegister={() => {
            setPendingStoreName('');
            setAuthView('register');
          }}
          onRegisterWithStoreName={(storeName) => {
            setPendingStoreName(storeName);
            setAuthView('register');
          }}
          onNavigateDashboard={() => {
            if (user) {
              const isAnyAdmin = isAnyAdminRole(user.role);
              setViewMode(isAnyAdmin ? 'admin' : 'merchant-desktop');
            } else {
              setAuthView('login');
            }
          }}
          onLaunchDemo={handleLaunchDemo}
          onViewStorefrontDemo={handleLaunchStorefrontDemo}
          isAuthenticated={Boolean(isAuthenticated && user)}
        />
        <Toast toasts={toasts} onDismiss={removeToast} />
      </>
    );
  }

  // AUTHENTICATION FLOW VIEWS
  if (authView === 'register') {
    return (
      <>
        <RegisterPage
          initialStoreName={pendingStoreName}
          onSuccess={(registeredEmail) => {
            if (registeredEmail) {
              setRegisteredEmailForLogin(registeredEmail);
            }
            setAuthView('login');
            addToast(isEn ? 'Account registered! Please log in with your password.' : 'Akun berhasil didaftarkan! Silakan masuk dengan kata sandi Anda.', 'success');
          }}
          onNavigateLogin={() => setAuthView('login')}
          onNavigateLanding={() => {
            setAuthView(null);
            setViewMode('landing');
          }}
        />
        <Toast toasts={toasts} onDismiss={removeToast} />
      </>
    );
  }

  if (authView === 'login') {
    return (
      <>
        <LoginPage
          initialEmail={registeredEmailForLogin}
          onSuccess={() => {
            const currentUser = authService.getCurrentUser().user || user;
            const isAnyAdmin = isAnyAdminRole(currentUser?.role);
            const targetMode = isAnyAdmin ? 'admin' : 'merchant-desktop';
            setViewMode(targetMode);
            setAuthView(null);
            if (targetMode === 'admin') {
              if (currentUser?.role === 'sub_admin_umum') {
                addToast(currentUser?.communityName
                  ? (isEn ? `Welcome to the ${currentUser.communityName} Community Page!` : `Selamat datang di Halaman Komunitas ${currentUser.communityName}!`)
                  : (isEn ? 'Welcome, Community General Admin!' : 'Selamat datang Admin Umum Komunitas!'));
              } else if (currentUser?.role === 'community_admin' || currentUser?.role === 'sub_admin_produk' || currentUser?.role === 'sub_admin') {
                addToast(currentUser?.communityName
                  ? (isEn ? `Welcome to the ${currentUser.communityName} Store & Product Portal!` : `Selamat datang di Portal Toko & Produk ${currentUser.communityName}!`)
                  : (isEn ? 'Welcome, Community Product Admin!' : 'Selamat datang Admin Produk Komunitas!'));
              } else {
                addToast(isEn ? 'Welcome to the Super Admin Panel!' : 'Selamat datang di Super Admin Panel!');
              }
            } else {
              loadData();
              addToast(isEn ? 'Signed in to the Store Dashboard!' : 'Berhasil masuk ke Dashboard Toko!');
              // Merchant langsung diarahkan ke Dashboard tanpa popup onboarding modal
            }
          }}
          onNavigateRegister={() => setAuthView('register')}
          onNavigateForgotPassword={() => setAuthView('forgot_password')}
          onNavigateLanding={() => {
            setAuthView(null);
            setViewMode('landing');
          }}
        />
        <Toast toasts={toasts} onDismiss={removeToast} />
      </>
    );
  }

  if (authView === 'forgot_password') {
    return (
      <>
        <ForgotPasswordPage
          onNavigateLogin={() => setAuthView('login')}
          onNavigateLanding={() => {
            setAuthView(null);
            setViewMode('landing');
          }}
        />
        <Toast toasts={toasts} onDismiss={removeToast} />
      </>
    );
  }

  // Render Public Storefront Content (Using New Dynamic Theme Engine)
  const renderStorefrontContent = () => {
    const isPreview = Boolean(
      new URLSearchParams(window.location.search).get('preview') === 'true' ||
      Boolean(new URLSearchParams(window.location.search).get('previewTheme'))
    );
    const isOwner = Boolean(user && activeStore && activeStore.id === currentStore?.id && !isAnyAdminRole(user.role));
    const isPublished = Boolean(
      isPreview || (currentStore?.isPublished !== undefined ? currentStore.isPublished : (currentStore as any)?.is_published)
    );

    // Toko yang disuspend admin tertutup untuk publik; hanya pengguna yang login boleh melihat pratinjaunya.
    const isBlockedBySuspension = Boolean(currentStore?.isSuspended) && !(isPreview && user);

    // Jika toko belum dipublikasikan, disuspend, atau belum ada (dan BUKAN di mode pratinjau)
    if (!currentStore || !currentStore.id || (!isPublished && !isPreview) || isBlockedBySuspension) {
      const isAdmin = Boolean(user && isAnyAdminRole(user.role));
      return (
        <StoreNotFoundPage
          store={currentStore}
          slug={currentStore?.slug}
          isOwner={Boolean(isOwner)}
          isAdmin={Boolean(isAdmin)}
          onGoToDashboard={() => {
            if (typeof window !== 'undefined') {
              window.history.replaceState({}, '', window.location.pathname);
            }
            setViewMode('merchant-desktop');
          }}
          onGoToAdmin={() => setViewMode('admin')}
          onPublishStore={() => currentStore?.id && handlePublishStore(currentStore.id)}
        />
      );
    }

    return <ThemeRenderer store={currentStore} products={products} />;
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-[#FAF7F7] flex flex-col items-center justify-center font-sans">
        <div className="flex flex-col items-center gap-3">
          <div className="w-9 h-9 border-3 border-[#66000E] border-t-transparent rounded-full animate-spin"></div>
          <span className="text-xs font-semibold text-[#706866] tracking-wide">{isEn ? 'Loading...' : 'Memuat...'}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F7] text-[#241A1A] font-sans antialiased flex flex-col selection:bg-[#F5E8EA] selection:text-[#66000E]">
      {/* 1. PUBLIC STOREFRONT VIEW (WITH RESPONSIVE DEVICE SWITCHER) */}
      {viewMode === 'storefront' && (
        <div className="min-h-screen bg-[#EBE5E1] flex flex-col font-sans">
          {/* Top Bar Switcher back to Admin */}
          <div className="bg-[#002A45] text-white px-3 sm:px-4 py-2 flex items-center justify-between text-xs border-b border-[#1F4072] sticky top-0 z-50 shadow-sm">
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-2 h-2 rounded-full shrink-0 ${currentStore?.isPublished ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
              <span className="truncate">
                {currentStore?.name ? (
                  <>
                    {isEn ? 'Preview: ' : 'Pratinjau: '}<strong>{currentStore.name}</strong>
                    {!currentStore.isPublished && (
                      <span className="ml-2 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30">
                        {isEn ? 'Not Published' : 'Belum Publish'}
                      </span>
                    )}
                  </>
                ) : (
                  <>{isEn ? 'Store Not Found' : 'Toko Tidak Ditemukan'}</>
                )}
              </span>
            </div>

            {/* Viewport device switcher: tidak berguna di HP (layarnya sudah selebar ponsel), jadi disembunyikan. */}
            <div className="hidden sm:flex items-center gap-1 bg-white/10 p-0.5 rounded-xl border border-white/15">
              <button
                type="button"
                onClick={() => setStorefrontDeviceMode('desktop')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${storefrontDeviceMode === 'desktop'
                    ? 'bg-[#FFD358] text-[#002A45] shadow-xs'
                    : 'text-white/80 hover:text-white'
                  }`}
                title={isEn ? 'Desktop Mode' : 'Mode Desktop'}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setStorefrontDeviceMode('tablet')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${storefrontDeviceMode === 'tablet'
                    ? 'bg-[#FFD358] text-[#002A45] shadow-xs'
                    : 'text-white/80 hover:text-white'
                  }`}
                title={isEn ? 'Tablet Mode' : 'Mode Tablet'}
              >
                <Tablet className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Tablet</span>
              </button>
              <button
                type="button"
                onClick={() => setStorefrontDeviceMode('mobile')}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${storefrontDeviceMode === 'mobile'
                    ? 'bg-[#FFD358] text-[#002A45] shadow-xs'
                    : 'text-white/80 hover:text-white'
                  }`}
                title={isEn ? 'Phone Mode' : 'Mode Ponsel'}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="hidden md:inline">{isEn ? 'Phone' : 'Ponsel'}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setViewMode('storefront-live')}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer text-xs transition"
                title={isEn ? 'Open the full store without the simulator frame' : 'Buka toko penuh tanpa frame simulator'}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{isEn ? 'Full Screen' : 'Layar Penuh'}</span>
              </button>

              <button
                onClick={() => {
                  if (isAnyAdminRole(user?.role)) {
                    setViewMode('admin');
                  } else {
                    setViewMode('merchant-desktop');
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-[#FFD358] hover:bg-[#FFB915] text-[#002A45] font-extrabold flex items-center gap-1 shadow-xs cursor-pointer text-xs"
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>{isAnyAdminRole(user?.role) ? (isEn ? 'To Admin' : 'Ke Admin') : (isEn ? 'Back' : 'Kembali')}</span>
              </button>
            </div>
          </div>

          {/* Canvas Container */}
          <div
            className={`flex-1 flex flex-col items-center justify-start overflow-y-auto ${storefrontDeviceMode === 'desktop'
                ? 'p-0 w-full bg-[#FAF7F7]'
                : 'p-3 sm:p-6 bg-[#0D1520]'
              }`}
          >
            <ScaledDeviceFrame
              designWidth={DEVICE_DESIGN_WIDTH[storefrontDeviceMode]}
              fillWhenWider={storefrontDeviceMode === 'desktop'}
            >
              <div
                className={`bg-white transition-all overflow-hidden flex flex-col ${storefrontDeviceMode === 'mobile'
                    ? 'rounded-[40px] border-[8px] border-slate-900 ring-1 ring-slate-800 shadow-slate-900/30 min-h-[680px]'
                    : storefrontDeviceMode === 'tablet'
                      ? 'rounded-[28px] border-[8px] border-slate-800 ring-1 ring-slate-700 shadow-slate-900/25 min-h-[680px]'
                      : 'w-full min-h-screen rounded-none border-0 shadow-none'
                  }`}
              >
                {/* Device Status Bar */}
                {storefrontDeviceMode === 'mobile' && (
                  <div className="bg-slate-900 pt-2 pb-1.5 px-6 flex items-center justify-between text-white text-[10px]">
                    <span className="font-semibold">09:41</span>
                    <div className="w-20 h-4 bg-black rounded-full flex items-center justify-center">
                      <div className="w-1.5 h-1.5 rounded-full bg-slate-800 absolute right-2.5"></div>
                    </div>
                    <span>5G 100%</span>
                  </div>
                )}

                {storefrontDeviceMode === 'tablet' && (
                  <div className="bg-slate-800 pt-2 pb-1.5 px-6 flex items-center justify-between text-white text-[10px]">
                    <span className="font-semibold">09:41</span>
                    <div className="w-2.5 h-2.5 rounded-full bg-slate-950 ring-1 ring-slate-700"></div>
                    <span>Wi-Fi 100%</span>
                  </div>
                )}

                {renderStorefrontContent()}

                {/* Mobile Bottom Home Bar */}
                {storefrontDeviceMode === 'mobile' && (
                  <div className="bg-slate-900 py-2 flex items-center justify-center">
                    <div className="w-28 h-1 bg-white/40 rounded-full"></div>
                  </div>
                )}
              </div>
            </ScaledDeviceFrame>
          </div>
        </div>
      )}

      {/* 2. PURE STANDALONE STOREFRONT (100% FULL SCREEN - NO PREVIEW / NO FRAMES) */}
      {viewMode === 'storefront-live' && (() => {
        const isPreview = 
          new URLSearchParams(window.location.search).get('preview') === 'true' ||
          Boolean(new URLSearchParams(window.location.search).get('previewTheme'));
        const isPublished = Boolean(isPreview || (currentStore?.isPublished !== undefined ? currentStore.isPublished : (currentStore as any)?.is_published));

        // Jika store belum terbaca dan masih dalam status loading
        if (!currentStore?.id && isStoreLoading && !storeNotFound) {
          if (isPreview) {
            try {
              const draftStr = sessionStorage.getItem('microcms_preview_draft') || localStorage.getItem('microcms_preview_draft');
              if (draftStr) {
                const draft = JSON.parse(draftStr);
                const draftHydrated = {
                  ...draft,
                  id: draft.id || 'preview-store-id',
                  isPublished: true,
                };
                return (
                  <div className="min-h-screen w-full bg-white text-[#241A1A] font-sans relative flex flex-col">
                    <ThemeRenderer store={draftHydrated} products={products.length > 0 ? products : draftHydrated.products || []} />
                  </div>
                );
              }
            } catch (e) {}
          }
          return (
            <div className="flex items-center justify-center min-h-screen bg-white">
              <div className="flex flex-col items-center gap-3 text-gray-400">
                <div className="w-8 h-8 border-4 border-amber-400 border-t-transparent rounded-full animate-spin" />
                <span className="text-sm font-medium">{isEn ? 'Loading store...' : 'Memuat toko...'}</span>
              </div>
            </div>
          );
        }

        // Jika store tidak ditemukan atau gagal dimuat (mencegah loading terus menerus)
        if (!currentStore?.id || storeNotFound) {
          if (isPreview) {
            try {
              const draftStr = sessionStorage.getItem('microcms_preview_draft') || localStorage.getItem('microcms_preview_draft');
              if (draftStr) {
                const draft = JSON.parse(draftStr);
                const draftHydrated = {
                  ...draft,
                  id: draft.id || 'preview-store-id',
                  isPublished: true,
                };
                return (
                  <div className="min-h-screen w-full bg-white text-[#241A1A] font-sans relative flex flex-col">
                    <ThemeRenderer store={draftHydrated} products={products.length > 0 ? products : draftHydrated.products || []} />
                  </div>
                );
              }
            } catch (e) {}
          }
          const hostSlug = getStoreSlugFromHost(window.location.hostname);
          const currentUrlSlug = new URLSearchParams(window.location.search).get('toko') || hostSlug || 'toko';
          return (
            <StoreNotFoundPage
              store={currentStore}
              slug={currentUrlSlug}
              isOwner={false}
              isAdmin={false}
              onGoToDashboard={() => {
                if (typeof window !== 'undefined') {
                  window.history.replaceState({}, '', window.location.pathname);
                }
                if (isPlatformHost(window.location.hostname)) {
                  const isAnyAdmin = user && isAnyAdminRole(user.role);
                  setViewMode(user ? (isAnyAdmin ? 'admin' : 'merchant-desktop') : 'landing');
                } else {
                  window.location.href = 'https://lapakq.com';
                }
              }}
              onGoToAdmin={() => setViewMode('admin')}
              onPublishStore={() => {}}
            />
          );
        }

        // Toko yang disuspend admin tertutup untuk publik; hanya pengguna yang login boleh melihat pratinjaunya.
        const isBlockedBySuspension = Boolean(currentStore.isSuspended) && !(isPreview && user);

        // Jika toko belum dipublikasikan, sedang di-unpublish, atau disuspend dan pengunjung bukan di mode preview
        if ((!isPublished && !isPreview) || isBlockedBySuspension) {
          const isOwner = user && activeStore && activeStore.id === currentStore.id;
          const isAdmin = user && isAnyAdminRole(user.role);
          return (
            <StoreNotFoundPage
              store={currentStore}
              slug={currentStore.slug}
              isOwner={Boolean(isOwner)}
              isAdmin={Boolean(isAdmin)}
              onGoToDashboard={() => {
            if (typeof window !== 'undefined') {
              window.history.replaceState({}, '', window.location.pathname);
            }
            setViewMode('merchant-desktop');
          }}
              onGoToAdmin={() => setViewMode('admin')}
              onPublishStore={() => handlePublishStore(currentStore.id)}
            />
          );
        }

        return (
          <div className="min-h-screen w-full bg-white text-[#241A1A] font-sans relative flex flex-col">
            {/* Owner Draft / Preview Banner in Preview Mode */}
            {isPreview && (
              <div className="bg-amber-500 text-white text-xs font-semibold px-4 py-2 text-center flex items-center justify-between sm:justify-center gap-3 sticky top-0 z-50 shadow-xs">
                <span>{isEn ? '⚠️ Preview Mode: showing the store design and layout being edited.' : '⚠️ Mode Pratinjau: Menampilkan tampilan toko dan tata letak yang sedang diedit.'}</span>
                <div className="flex items-center gap-2">
                  {!isPublished && user && (
                    <button
                      onClick={() => handlePublishStore(currentStore.id)}
                      className="px-2.5 py-1 bg-white text-amber-900 rounded-lg text-[11px] font-bold hover:bg-amber-50 cursor-pointer transition shadow-2xs"
                    >
                      {isEn ? 'Publish Now' : 'Publikasikan Sekarang'}
                    </button>
                  )}
                  <button
                    onClick={() => {
                      if (window.opener) {
                        window.close();
                      } else {
                        if (typeof window !== 'undefined') {
                          window.history.replaceState({}, '', window.location.pathname);
                        }
                        setViewMode('merchant-desktop');
                        setActiveTab('layout');
                      }
                    }}
                    className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-semibold cursor-pointer transition border border-amber-400/40 shadow-2xs"
                  >
                    {isEn ? 'Back to Editor' : 'Kembali ke Editor'}
                  </button>
                </div>
              </div>
            )}
            {/* Subtle Floating Switcher back to Dashboard (TIDAK DITAMPILKAN jika toko sudah di-deploy atau diakses oleh pembeli) */}
            {(!isPlatformHost(window.location.hostname) || Boolean(getStoreSlugFromHost(window.location.hostname))) ? null : (
              Boolean(user && (isAnyAdminRole(user.role) || (activeStore && activeStore.id === currentStore.id))) &&
              new URLSearchParams(window.location.search).get('preview') !== 'true' && (
                <div className="fixed bottom-4 left-4 z-50">
                  <button
                    onClick={() => {
                      if (isAnyAdminRole(user?.role)) {
                        setViewMode('admin');
                      } else {
                        setViewMode('merchant-desktop');
                      }
                    }}
                    className="px-3 py-2 rounded-xl bg-[#241A1A]/80 hover:bg-[#241A1A] backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5 shadow-xl transition cursor-pointer border border-white/10 opacity-40 hover:opacity-100"
                    title={isAnyAdminRole(user?.role)
                      ? (isEn ? 'Back to Admin Panel' : 'Kembali ke Admin Panel')
                      : (isEn ? 'Back to Merchant Dashboard' : 'Kembali ke Dashboard Merchant')}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>{isAnyAdminRole(user?.role) ? 'Admin Panel' : 'Dashboard'}</span>
                  </button>
                </div>
              )
            )}
            {renderStorefrontContent()}
          </div>
        );
      })()}

      {/* 3. PUBLIC STOREFRONT PHONE SIMULATOR */}
      {viewMode === 'storefront-phone' && (
        <DeviceSimulatorFrame
          title={isEn ? `${currentStore.name} Online Store` : `Toko Online ${currentStore.name}`}
          urlPath={`microcms.id/${currentStore.slug}`}
          onClose={() => setViewMode(isAnyAdminRole(user?.role) ? 'admin' : 'merchant-desktop')}
        >
          {renderStorefrontContent()}
        </DeviceSimulatorFrame>
      )}

      {/* 4. SUPER ADMIN DASHBOARD VIEW */}
      {viewMode === 'admin' && Boolean(user && isAnyAdminRole(user.role)) && (
        <AdminDashboardPage
          currentUser={user}
          onOpenStorefront={async (slug) => {
            const allStores = await storeService.getStores();
            const targetStore = allStores.find((s) => s.slug === slug || s.id === slug);
            if (targetStore) {
              setActiveStore(targetStore);
              const storeProducts = await productService.getProductsByStore(targetStore.id);
              setProducts(storeProducts);
            } else {
              setActiveStore({
                id: '',
                merchantId: '',
                name: slug,
                slug: slug,
                isPublished: false,
              } as any);
              setProducts([]);
            }
            setViewMode('storefront');
          }}
          onLogout={handleLogout}
        />
      )}


      {/* 5. MERCHANT DASHBOARD VIEW (Desktop & Mobile Admin) */}
      {(viewMode === 'merchant-desktop' || viewMode === 'merchant-mobile') && Boolean(user) && (
        <div className="flex h-screen w-full max-w-full overflow-hidden bg-[#FAF7F7]">
          {/* Desktop Left Sidebar & Mobile/Tablet Drawer */}
          <Sidebar
            activeTab={activeTab}
            pendingOrdersCount={pendingOrdersCount}
            activeStore={currentStore}
            showCommunityMenu={showCommunityMenu}
            liveStoreUrl={liveStoreUrl}
            userName={user?.name || (isEn ? 'Store Owner' : 'Pemilik Toko')}
            isCollapsed={isSidebarCollapsed}
            isOpenMobile={mobileSidebarOpen}
            onCloseMobile={() => setMobileSidebarOpen(false)}
            onTabChange={(tab) => {
              setActiveTab(tab);
              if (tab !== 'produk') { setIsProductFormModalOpen(false); setProductToEdit(null); }
            }}
            onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
            onOpenShareModal={() => setIsShareModalOpen(true)}
            onOpenStorefront={() => setViewMode('storefront')}
            onOpenChatbot={() => setIsChatbotOpen(true)}
            onLogout={handleLogout}
          />

          {/* Main Content Pane */}
          <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#FAF7F7]">
            {/* Top Navigation Bar */}
            <TopBar
              stores={stores}
              activeStore={currentStore}
              viewMode={viewMode}
              pendingOrdersCount={pendingOrdersCount}
              user={user}
              onSelectStore={handleSelectStore}
              onViewModeChange={setViewMode}
              onOpenShareModal={() => setIsShareModalOpen(true)}
              onToggleSidebar={() => setMobileSidebarOpen(!mobileSidebarOpen)}
              onCreateNewStore={() => setAuthView('register')}
              onLogout={handleLogout}
              onNavigateAuth={() => setAuthView('login')}
              onShowToast={addToast}
              onToggleAgent={() => {
                // Di laptop kecil, ciutkan sidebar agar konten dan panel AI muat berdampingan.
                if (!agentOpen && window.innerWidth >= 1024 && window.innerWidth < 1360) setIsSidebarCollapsed(true);
                setAgentOpen(!agentOpen);
              }}
              onNotificationNavigate={(link, storeId) => {
                const tabs: MerchantTab[] = ['beranda', 'produk', 'pesanan', 'layout', 'domain', 'pembayaran', 'pengiriman', 'pengaturan', 'profil', 'integrasi', 'pesan', 'voucher', 'tiket', 'komunitas'];
                if (!tabs.includes(link as MerchantTab)) return;
                if (storeId && storeId !== currentStore.id) handleSelectStore(storeId);
                setActiveTab(link as MerchantTab);
                if (link !== 'produk') { setIsProductFormModalOpen(false); setProductToEdit(null); }
              }}
            />

            {/* Tanda toko ditangguhkan (suspend oleh Sub-Admin Utama / admin platform) */}
            {currentStore?.isSuspended && (
              <div
                role="alert"
                className="shrink-0 flex items-start gap-2.5 px-3 sm:px-5 py-2.5 bg-red-50 border-b border-red-200 text-red-800 font-poppins"
              >
                <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
                <div className="flex-1 min-w-0 text-xs leading-relaxed">
                  <p className="font-semibold">
                    {isEn ? 'This store is suspended' : 'Toko ini sedang ditangguhkan'}
                  </p>
                  <p>
                    {isEn
                      ? 'Buyers cannot open your store or place orders until it is reactivated by your community manager or the platform admin.'
                      : 'Pembeli tidak bisa membuka toko atau memesan sampai toko diaktifkan kembali oleh pengelola komunitas atau admin platform.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('tiket')}
                  className="shrink-0 text-xs font-semibold text-red-700 underline underline-offset-2 hover:text-red-900 cursor-pointer"
                >
                  {isEn ? 'Contact support' : 'Hubungi bantuan'}
                </button>
              </div>
            )}

            {/* Main Content Area */}
            <div className="flex-1 flex min-h-0">
            <main
              className={`flex-1 min-w-0 ${activeTab === 'layout'
                  ? 'w-full h-full p-0 m-0 overflow-hidden'
                  : 'flex flex-col *:shrink-0 p-3 sm:p-5 lg:p-6 pb-16 lg:pb-6 max-w-6xl w-full mx-auto space-y-3.5 sm:space-y-4 overflow-y-auto custom-scrollbar'
                }`}
            >
              {/* TAB 1: BERANDA / DASHBOARD */}
              {activeTab === 'beranda' && (
                <DashboardPage
                  currentUser={user}
                  onShowNotification={addToast}
                  store={currentStore}
                  isStoreLoading={isStoreLoading}
                  orders={orders}
                  products={products}
                  onNavigateTab={setActiveTab}
                  onOpenAddProduct={handleOpenAddProduct}
                  onOpenStorefront={() => setViewMode('storefront')}
                  onOpenShareStore={() => setIsShareModalOpen(true)}
                  onOpenWithdraw={WALLET_ENABLED ? () => setWithdrawModalOpen(true) : undefined}
                  onSelectOrder={(ord) => setSelectedOrderDetail(ord)}
                  onCreateStore={user && !activeStore?.id ? () => setActiveTab('pengaturan') : undefined}
                  onPublishStore={() => handlePublishStore(currentStore.id)}
                />
              )}

              {/* TAB 2: PRODUK */}
              {activeTab === 'produk' && (
                <ProductListPage
                  products={products}
                  categories={categories}
                  onAddProduct={handleOpenAddProduct}
                  onViewProduct={(p) => setSelectedMerchantProduct(p)}
                  onEditProduct={handleOpenEditProduct}
                  onDuplicateProduct={handleDuplicateProduct}
                  onDeleteProduct={handleDeleteProduct}
                  onQuickStockChange={handleQuickStockChange}
                  onNavigateDashboard={() => setActiveTab('beranda')}
                  onSyncProducts={handleSyncProducts}
                />
              )}

              {/* Modal Tambah / Edit Produk */}
              <ProductFormModal
                isOpen={isProductFormModalOpen}
                productToEdit={productToEdit}
                categories={categories}
                isSaving={isSavingProduct}
                onClose={() => {
                  setIsProductFormModalOpen(false);
                  setProductToEdit(null);
                }}
                onSave={handleSaveProduct}
              />

              {/* TAB 3: PESANAN */}
              {activeTab === 'pesanan' && (
                <OrderListPage
                  orders={orders}
                  onProcessShipping={handleOpenProcessShipping}
                  onPrintReceipt={handlePrintReceipt}
                  onMarkCompleted={handleMarkCompleted}
                  onConfirmCodOrder={handleConfirmCodOrder}
                  onSelectOrder={(ord) => setSelectedOrderDetail(ord)}
                  onShowNotification={addToast}
                  onNavigateDashboard={() => setActiveTab('beranda')}
                />
              )}

              {/* TAB 4: LAYOUT STORE */}
              {activeTab === 'layout' && (
                <LayoutPage
                  store={currentStore}
                  products={products}
                  onSaveLayout={handleSaveLayout}
                  onPublishStore={() => handlePublishStore(currentStore.id)}
                  onUnpublishStore={() => handleUnpublishStore(currentStore.id)}
                  onOpenStorefront={() => setViewMode('storefront')}
                  onOpenPhoneSimulator={() => setViewMode('storefront-phone')}
                  onShowNotification={addToast}
                  onBack={() => setActiveTab('beranda')}
                  onNavigateDashboard={() => setActiveTab('beranda')}
                  onNavigateDomain={() => setActiveTab('domain')}
                />
              )}

              {/* TAB: DOMAIN */}
              {activeTab === 'domain' && (
                <DomainPage
                  store={currentStore}
                  onUpdateStore={handleUpdateStore}
                  onNavigateDashboard={() => setActiveTab('beranda')}
                />
              )}

              {/* TAB 5: PEMBAYARAN */}
              {activeTab === 'pembayaran' && (
                <PaymentListPage
                  store={currentStore}
                  onUpdateStore={handleUpdateStore}
                  onShowNotification={addToast}
                  onNavigateDashboard={() => setActiveTab('beranda')}
                />
              )}

              {/* TAB 6: PENGIRIMAN */}
              {activeTab === 'pengiriman' && (
                <ShippingListPage
                  store={currentStore}
                  integrations={integrations}
                  onToggleIntegration={handleToggleIntegration}
                  onSaveConfig={handleSaveIntegrationConfig}
                  onShowNotification={addToast}
                  onNavigateDashboard={() => setActiveTab('beranda')}
                />
              )}

              {/* TAB FALLBACK: INTEGRASI */}
              {activeTab === 'integrasi' && (
                <PaymentListPage
                  store={currentStore}
                  onUpdateStore={handleUpdateStore}
                  onShowNotification={addToast}
                  onNavigateDashboard={() => setActiveTab('beranda')}
                />
              )}

              {/* TAB: TIKET BANTUAN */}
              {activeTab === 'komunitas' && showCommunityMenu && (
                <KomunitasPage
                  onShowToast={addToast}
                  onNavigateDashboard={() => setActiveTab('beranda')}
                />
              )}

              {activeTab === 'voucher' && (
                <VoucherPage
                  storeId={currentStore?.id}
                  onShowToast={addToast}
                  onNavigateDashboard={() => setActiveTab('beranda')}
                />
              )}

              {activeTab === 'pesan' && (
                <MessagesPage
                  storeId={currentStore?.id}
                  storeName={currentStore?.name}
                  onShowToast={addToast}
                  onNavigateDashboard={() => setActiveTab('beranda')}
                />
              )}

              {activeTab === 'tiket' && (
                <TicketRequesterPanel
                  user={user}
                  store={currentStore?.id ? { id: currentStore.id, name: currentStore.name } : null}
                  requesterRole="merchant"
                  onShowToast={addToast}
                  onNavigateDashboard={() => setActiveTab('beranda')}
                />
              )}

              {/* TAB 8: PENGATURAN / PROFIL TOKO */}
              {activeTab === 'pengaturan' && (
                <SettingsPage
                  store={currentStore}
                  onUpdateStore={handleUpdateStore}
                  onCreateStore={user && !activeStore?.id ? handleCreateStoreFromSettings : undefined}
                  onPublishStore={() => handlePublishStore(currentStore.id)}
                  onOpenWithdraw={WALLET_ENABLED ? () => setWithdrawModalOpen(true) : undefined}
                  onOpenShareModal={() => setIsShareModalOpen(true)}
                  onShowNotification={addToast}
                  onNavigateDashboard={() => setActiveTab('beranda')}
                />
              )}

              {/* Footer dasbor (tidak di editor layout yang memenuhi layar) */}
              {activeTab !== 'layout' && <DashboardFooter panelLabel={isEn ? 'Merchant Panel' : 'Panel Merchant'} />}
            </main>

            {/* Asisten AI: berdampingan dengan konten (tidak menimpa); layar penuh hanya di HP */}
            {agentOpen && currentStore?.id && (
              <aside
                className="fixed inset-0 z-[60] bg-white flex flex-col shrink-0 min-[560px]:static min-[560px]:z-auto min-[560px]:w-[280px] min-[560px]:border-l min-[560px]:border-gray-200 min-[560px]:pb-16 lg:pb-0 md:w-[320px] lg:w-[340px] xl:w-[380px] 2xl:w-[420px]"
                aria-label={isEn ? 'AI Store Assistant' : 'Asisten AI Toko'}
              >
                <MerchantAgentPanel
                  onClose={() => setAgentOpen(false)}
                  storeId={currentStore.id}
                  storeName={currentStore.name}
                  onDataChanged={() => loadData(currentStore.id)}
                  onShowToast={addToast}
                />
              </aside>
            )}
            </div>

            {/* Mobile Bottom Navigation */}
            <BottomNav
              activeTab={activeTab}
              pendingOrdersCount={pendingOrdersCount}
              showCommunityMenu={showCommunityMenu}
              liveStoreUrl={liveStoreUrl}
              onTabChange={(tab) => {
                setActiveTab(tab);
                if (tab !== 'produk') { setIsProductFormModalOpen(false); setProductToEdit(null); }
              }}
            />
          </div>
        </div>
      )}

      {/* GLOBAL MODALS */}
      {/* 1. Share Store Modal */}
      <ShareStoreModal
        store={currentStore}
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        onShowNotification={addToast}
      />

      {/* 2. Custom Alert Dialog: Confirm Delete Product */}
      <ConfirmDeleteModal
        isOpen={Boolean(productToDelete)}
        title={isEn ? 'Delete Product?' : 'Hapus Produk?'}
        itemName={productToDelete?.name}
        isDeleting={isDeletingProduct}
        onConfirm={handleConfirmDeleteProduct}
        onClose={() => setProductToDelete(null)}
      />

      {/* 3. Merchant Product Detail & Management Modal */}
      <MerchantProductDetailModal
        product={selectedMerchantProduct}
        isOpen={Boolean(selectedMerchantProduct)}
        onClose={() => setSelectedMerchantProduct(null)}
        onEdit={handleOpenEditProduct}
        onDuplicate={handleDuplicateProduct}
        onDelete={handleDeleteProduct}
        onToggleStatus={async (id, newStatus) => {
          const updated = await productService.updateProduct(id, { status: newStatus });
          setProducts((prev) => prev.map((p) => (p.id === id ? updated : p)));
          setSelectedMerchantProduct(updated);
          const statusLabelEn: Record<string, string> = { Tersedia: 'Available', 'Hampir Habis': 'Low Stock', Habis: 'Out of Stock', Nonaktif: 'Inactive' };
          addToast(isEn
            ? `Product status changed to "${statusLabelEn[newStatus] || newStatus}".`
            : `Status produk diubah menjadi "${newStatus}".`);
        }}
      />

      {/* 4. Order Detail Modal with Stepper & Info (Base Modal z-50) */}
      <OrderDetailModal
        order={liveSelectedOrder}
        store={currentStore}
        isOpen={Boolean(selectedOrderDetail)}
        onClose={() => setSelectedOrderDetail(null)}
        onProcessShipping={handleOpenProcessShipping}
        onPrintReceipt={handlePrintReceipt}
        onMarkCompleted={handleMarkCompleted}
        onConfirmCodOrder={handleConfirmCodOrder}
        onVerifyPayment={handleVerifyPayment}
        onCancelOrder={handleCancelOrder}
        onShowNotification={addToast}
      />

      {/* 5. Process Shipping & Resi Modal (z-[70], opens on top) */}
      <ShippingModal
        order={orderToShip}
        isOpen={isShippingModalOpen}
        onClose={() => setIsShippingModalOpen(false)}
        onSuccess={(updatedOrder) => {
          setOrders((prev) => prev.map((o) => (o.id === updatedOrder.id ? updatedOrder : o)));
        }}
        onShowNotification={addToast}
      />

      {/* 6. Thermal Receipt & Label Modal (z-[70], opens on top) */}
      <ReceiptModal
        order={orderToPrint}
        store={currentStore}
        isOpen={isReceiptModalOpen}
        onClose={() => setIsReceiptModalOpen(false)}
      />

      {/* 7. Storefront Product Detail Modal */}
      <StorefrontProductDetailModal
        product={selectedStorefrontProduct}
        isOpen={Boolean(selectedStorefrontProduct)}
        onClose={() => setSelectedStorefrontProduct(null)}
        onAddToCart={handleAddToCart}
        onBuyNow={handleBuyNow}
      />

      {/* 8. Cart & Checkout Drawer */}
      <CartDrawer
        isOpen={isCartOpen}
        store={currentStore}
        items={cartItems}
        onClose={() => setIsCartOpen(false)}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onOrderSuccess={handleOrderSuccess}
      />

      {/* Support Chatbot In-App Modal */}
      <SupportChatbotModal
        isOpen={isChatbotOpen}
        onClose={() => setIsChatbotOpen(false)}
        activeStore={currentStore}
        onNavigateTab={(tab) => {
          setActiveTab(tab);
          setIsChatbotOpen(false);
        }}
        onOpenAddProduct={handleOpenAddProduct}
        onOpenWithdraw={WALLET_ENABLED ? () => setWithdrawModalOpen(true) : undefined}
        onOpenShareStore={() => setIsShareModalOpen(true)}
        onOpenStorefront={() => setViewMode('storefront')}
      />

      {/* 9. Merchant Wallet & Payout Modal */}
      <MerchantWalletModal
        isOpen={WALLET_ENABLED && withdrawModalOpen}
        onClose={() => setWithdrawModalOpen(false)}
        store={currentStore}
        onBalanceUpdated={() => loadData(currentStore.id)}
      />

      {/* Global Toast Notification Container */}
      <Toast toasts={toasts} onDismiss={removeToast} />
    </div>
  );
}
