import React, { useState } from 'react';
import {
  Monitor,
  Tablet,
  Smartphone,
  Search,
  ShoppingBag,
  Star,
  ShieldCheck,
  Truck,
  HeartHandshake,
  MessageCircle,
  Sparkles,
  ArrowRight,
  MapPin,
  Clock,
  ArrowUp,
  ArrowDown,
  EyeOff,
  Trash2,
  Edit3,
  Menu,
  X,
  ChevronRight,
  Globe,
  Lock,
  Home,
  Grid,
  Maximize2,
  Minimize2,
  ShoppingCart,
  Check,
  House,
  LayoutGrid,
  Tag,
  Phone,
  Info,
  Link2,
  type LucideIcon,
} from 'lucide-react';
import { Store, StoreSectionConfig, Product, StoreSectionOptions, NavMenuItem } from '../../types';
import { formatRupiah } from '../../utils/formatters';
import { DEFAULT_LANDING_NAV_ITEMS, getStoreSectionsForPage } from '../../utils/layoutConstants';
import { resolveNavPage, getNavMenuItems, getHeaderDisplay } from '../../themes/navMenu';
import { InlineEditableText } from './InlineEditableText';
import { InlineEditableImage } from './InlineEditableImage';
import { InlineEditableButton } from './InlineEditableButton';
import { ThemeId, ThemeRegistry, normalizeThemeId } from '../../themes/ThemeRegistry';
import { ThemeSectionRenderer } from './ThemeSectionRenderer';
import { getThemeSectionComponent, resolveThemeForSections, HIDDEN_SECTION_IDS } from '../../themes/sectionResolver';
import { ResponsivePreviewScope } from './ResponsivePreviewScope';
import { getThemeContainer } from '../../themes/themeContainer';
import { ScaledDeviceFrame, DEVICE_DESIGN_WIDTH } from './ScaledDeviceFrame';
import { getStorefrontThemeVars } from '../../themes/pages/storefrontTheme';
import { StorefrontContext, StorefrontToast } from '../../themes/storefrontCart';
import { StoreChromeContext, buildStoreChromeOptions } from '../../themes/pages/storeChrome';
import { ShopPage, ProductDetailPage, CartPage, AboutPage, CheckoutPage, OrdersPage, ProfilePage, LoginPage, ContactPage, TrackOrderPage } from '../../themes/pages';
import { loadGoogleFont } from '../../utils/fontLoader';
import { stripDemoContactOptions } from '../../cms/useCmsStore';
import { useLanguage } from '../../contexts/LanguageContext';

const hasThemeComponent = (themeId: any, sectionId: string) => !!getThemeSectionComponent(themeId, sectionId);

/** Ikon navigasi bawah ponsel untuk satu menu navbar, ditebak dari halaman tujuan / labelnya. */
const NAV_PAGE_ICONS: Record<string, LucideIcon> = {
  homepage: House,
  katalog: LayoutGrid,
  promo: Tag,
  about: Info,
  contact: Phone,
  cart: ShoppingBag,
  track_order: Truck,
  orders: ShoppingBag,
};
function getBottomNavIcon(page: string | null, label: string): LucideIcon {
  if (page && NAV_PAGE_ICONS[page]) return NAV_PAGE_ICONS[page];
  const text = label.toLowerCase();
  if (/promo|diskon|sale|deal/.test(text)) return Tag;
  if (/kontak|contact|hubungi/.test(text)) return Phone;
  return Link2;
}

/** Jumlah tombol maksimum di kapsul navigasi bawah ponsel (sama dengan landing page). */
const BOTTOM_NAV_MAX_ITEMS = 5;

/**
 * Gaya kapsul navigasi bawah preview ponsel per template. Warna diambil dari variabel tema
 * (--sf-*, lihat getStorefrontThemeVars) sehingga mengikuti palet & aksen toko; di sini hanya
 * bentuknya: tema bersudut tajam (radius 0/2px) memakai bar persegi, tema lain kapsul bulat.
 */
type BottomNavVariant = { sharp: boolean; uppercase: boolean; brutal: boolean; glow: boolean };
const BOTTOM_NAV_VARIANTS: Record<string, BottomNavVariant> = {
  minimalist: { sharp: true, uppercase: true, brutal: false, glow: false },
  fashion: { sharp: true, uppercase: true, brutal: false, glow: false },
  editorial: { sharp: true, uppercase: true, brutal: false, glow: false },
  bold: { sharp: true, uppercase: true, brutal: true, glow: false },
  futuristic: { sharp: false, uppercase: true, brutal: false, glow: true },
};
const DEFAULT_BOTTOM_NAV_VARIANT: BottomNavVariant = { sharp: false, uppercase: false, brutal: false, glow: false };
const getBottomNavVariant = (themeId: string): BottomNavVariant =>
  BOTTOM_NAV_VARIANTS[normalizeThemeId(themeId)] || DEFAULT_BOTTOM_NAV_VARIANT;

interface CenterPreviewCanvasProps {
  store: Store;
  products: any[];
  sections: StoreSectionConfig[];
  selectedSectionKey: string | null;
  onSelectSection: (key: string) => void;
  deviceMode: 'desktop' | 'tablet' | 'mobile';
  onDeviceModeChange: (mode: 'desktop' | 'tablet' | 'mobile') => void;
  primaryAccent: string;
  onMoveSection?: (fromIndex: number, toIndex: number) => void;
  onToggleVisibility?: (key: string) => void;
  onDeleteSection?: (key: string) => void;
  onUpdateSectionOptions?: (key: string, newOptions: Partial<StoreSectionOptions>) => void;
  onUpdateStore?: (updates: Partial<Store>) => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  readonly?: boolean;
  /** True saat dirender sebagai storefront publik: komponen tema memakai breakpoint asli browser. */
  isLiveStorefront?: boolean;
  activeThemeId?: ThemeId;
  activePage?: string;
  /** productId diisi saat membuka detail produk (dipakai storefront live untuk URL /produk/<slug>). */
  onPageChange?: (page: string, productId?: string) => void;
  /** Produk dari URL (/produk/<slug>) saat storefront live dibuka/di-navigasi lewat Back/Forward. */
  routeProductId?: string;
}

const CenterPreviewCanvasInner: React.FC<CenterPreviewCanvasProps> = ({
  store,
  products,
  sections,
  selectedSectionKey,
  onSelectSection,
  deviceMode,
  onDeviceModeChange,
  primaryAccent,
  onMoveSection,
  onToggleVisibility,
  onDeleteSection,
  onUpdateSectionOptions,
  onUpdateStore,
  isFullscreen = false,
  onToggleFullscreen,
  readonly = false,
  isLiveStorefront = false,
  activeThemeId,
  activePage = 'homepage',
  onPageChange,
  routeProductId,
}) => {
  /** Device untuk komponen tema/halaman: undefined di storefront publik agar breakpoint asli berlaku. */
  const childDeviceMode = isLiveStorefront ? undefined : deviceMode;
  const { isEn } = useLanguage();
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>('Semua');
  const [searchPreviewQuery, setSearchPreviewQuery] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(routeProductId || null);

  React.useEffect(() => {
    if (routeProductId) setSelectedProductId(routeProductId);
  }, [routeProductId]);

  const openProductDetail = (productId: string) => {
    setSelectedProductId(productId);
    if (onPageChange) onPageChange('product', productId);
  };

  const typography = store.layoutSettings?.globalThemeSettings?.typography;
  const headingFont = typography?.headingFont || store.layoutSettings?.fontFamily || 'Inter';
  const bodyFont = typography?.bodyFont || store.layoutSettings?.fontFamily || 'Inter';

  React.useEffect(() => {
    loadGoogleFont(headingFont);
    loadGoogleFont(bodyFont);
  }, [headingFont, bodyFont]);

  const fontStyles = `
    .storefront-font-scope {
      font-family: '${bodyFont}', sans-serif;
    }
    .storefront-font-scope h1,
    .storefront-font-scope h2,
    .storefront-font-scope h3,
    .storefront-font-scope h4,
    .storefront-font-scope h5,
    .storefront-font-scope h6,
    .storefront-font-scope .font-heading {
      font-family: '${headingFont}', sans-serif;
    }
  `;

  const isMobile = deviceMode === 'mobile';
  const isTablet = deviceMode === 'tablet';
  const isDesktop = deviceMode === 'desktop';
  // Bilah pencarian mengikuti lebar & jarak tepi konten template (sejajar navbar/grid produk).
  const searchContainer = getThemeContainer(activeThemeId);

  const visibleSections = sections.filter((s) => s.isVisible);

  // Derive unique categories from product list
  const categories = ['Semua', ...Array.from(new Set(products.map((p: any) => p.category || p.categoryName).filter(Boolean)))];

  const filteredProducts = products.filter((p: any) => {
    const pCategory = p.category || p.categoryName;
    const matchCat = activeCategoryFilter === 'Semua' || pCategory === activeCategoryFilter;
    const matchSearch =
      p.name.toLowerCase().includes(searchPreviewQuery.toLowerCase()) ||
      (p.description || '').toLowerCase().includes(searchPreviewQuery.toLowerCase());
    return matchCat && matchSearch;
  });

  const handleNavClick = (href: string, anchorText?: string) => {
    const cleanHref = (href || '').toLowerCase().trim();
    const text = (anchorText || '').toLowerCase().trim();

    // 0. External Links (WhatsApp, Instagram, Phone, Mailto, External URLs)
    if (
      cleanHref.startsWith('http://') || 
      cleanHref.startsWith('https://') || 
      cleanHref.startsWith('tel:') || 
      cleanHref.startsWith('mailto:') ||
      cleanHref.startsWith('//')
    ) {
      window.open(href, '_blank', 'noopener,noreferrer');
      return;
    }

    // 1. Detail produk (dicek sebelum katalog agar /produk/:slug tidak dianggap katalog)
    if (cleanHref.includes('/product/') || cleanHref.includes('/produk/')) {
      // Ambil slug asli (bukan versi huruf kecil) agar cocok dengan p.slug/p.id.
      const rawParts = (href || '').trim().split(/[?#]/)[0].split('/');
      let slugOrId = rawParts[rawParts.length - 1] || '';
      try { slugOrId = decodeURIComponent(slugOrId); } catch { /* biarkan apa adanya */ }
      const matched = products?.find(p => p.slug === slugOrId || p.id === slugOrId)
        || products?.find(p => String(p.slug || '').toLowerCase() === slugOrId.toLowerCase());
      const productId = matched ? matched.id : slugOrId || undefined;
      if (productId) setSelectedProductId(productId);
      if (onPageChange) onPageChange('product', productId);
      return;
    }

    // 2. Journal / Lookbook: gulir ke section-nya di beranda (atau halaman About bila tidak ada).
    const openJournal = () => {
      const lookbookSec = sections.find(s => s.id === 'lookbook' || s.id === 'journal');
      if (!lookbookSec) {
        if (onPageChange) onPageChange('about');
        return;
      }
      if (onPageChange && activePage !== 'homepage') onPageChange('homepage');
      const idx = sections.indexOf(lookbookSec);
      const secKey = lookbookSec.key || `${lookbookSec.id}-${idx}`;
      setTimeout(() => {
        const el = document.getElementById(`preview-${secKey}`);
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    };
    const goToPage = (page: string) => {
      if (onPageChange) onPageChange(page);
      if (page === 'homepage') {
        const el = document.getElementById('preview-hero_banner');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }
    };

    // 3. Alamat (href) yang diisi merchant selalu diutamakan; label hanya cadangan.
    const isJournalHref = ['/berita', '/lookbook', '/journal'].some((p) => cleanHref.includes(p));
    if (isJournalHref) return openJournal();
    const pageByHref = resolveNavPage(href);
    if (pageByHref) return goToPage(pageByHref);
    const isJournalText = ['journal', 'berita', 'lookbook', 'resep'].some((w) => text.includes(w));
    if (!cleanHref.startsWith('#') && isJournalText) return openJournal();
    const pageByText = resolveNavPage(href, anchorText);
    if (pageByText) return goToPage(pageByText);

    // Hash section scroll fallback
    if (cleanHref.startsWith('#')) {
      const targetId = cleanHref.replace('#', '');
      const targetSec = sections.find(s => s.id === targetId || (s.id && s.id.includes(targetId)));
      if (targetSec) {
        const idx = sections.indexOf(targetSec);
        const secKey = targetSec.key || `${targetSec.id}-${idx}`;
        const el = document.getElementById(`preview-${secKey}`);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth' });
          return;
        }
      }
    }

    // Default fallback: navigate to katalog
    if (onPageChange) onPageChange('katalog');
  };

  // Intercept anchor and button clicks to fake routing without reloading browser
  const handleCanvasClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;
    // Tombol "tambah ke keranjang" di kartu produk menangani kliknya sendiri (jangan ikut membuka produk).
    if (target.closest('[data-cart-action]')) return;
    const anchor = target.closest('a');
    const button = target.closest('button');

    if (anchor) {
      const href = anchor.getAttribute('href') || '';
      const isExternal =
        href.startsWith('http://') ||
        href.startsWith('https://') ||
        href.startsWith('tel:') ||
        href.startsWith('mailto:') ||
        href.startsWith('//') ||
        anchor.getAttribute('target') === '_blank';

      if (isExternal) {
        return;
      }

      e.preventDefault();
      const text = anchor.textContent || '';
      handleNavClick(href, text);
      return;
    }

    if (button && !button.closest('.section-floating-toolbar')) {
      const href = button.getAttribute('data-href') || button.getAttribute('href') || '';
      if (href) {
        e.preventDefault();
        const text = button.textContent || '';
        handleNavClick(href, text);
        return;
      }
    }
  };

  const handleUpdateOption = (sectionKey: string, partial: Partial<StoreSectionOptions>) => {
    if (onUpdateSectionOptions) {
      onUpdateSectionOptions(sectionKey, partial);
    }
  };

  // Header & footer dari section halaman ini; bila halaman tidak memilikinya, pakai milik beranda.
  const storeChromeOptions = React.useMemo(() => {
    const hasChrome = sections.some((s) => s.id === 'header' || s.id === 'footer');
    return buildStoreChromeOptions(hasChrome ? sections : getStoreSectionsForPage(store?.layoutSettings, 'homepage'));
  }, [sections, store?.layoutSettings]);

  // Halaman non-beranda dibungkus ResponsivePreviewScope agar breakpoint mengikuti device preview.
  const renderPageCustomContent = (pageId: string) => {
    const content = renderPageCustomContentRaw(pageId);
    if (!content) return null;
    // Variabel warna tema (--sf-*) agar Keranjang, Checkout, Detail Produk, dll. mengikuti tema toko.
    // Navbar & footer halaman ini memakai pengaturan header/footer merchant (lihat storeChrome).
    return (
      <StoreChromeContext.Provider value={storeChromeOptions}>
        <div className="contents" style={getStorefrontThemeVars(activeThemeId, primaryAccent)}>
          <ResponsivePreviewScope deviceMode={childDeviceMode}>{content}</ResponsivePreviewScope>
        </div>
      </StoreChromeContext.Provider>
    );
  };

  const renderPageCustomContentRaw = (pageId: string) => {
    if (pageId === 'homepage') return null;

    if (pageId === 'catalog' || pageId === 'katalog') {
          return (
            <ShopPage 
              accentColor={primaryAccent}
              themeId={activeThemeId}
              store={store}
              products={products}
              onNavigate={(p) => onPageChange && onPageChange(p)}
              onOpenProduct={openProductDetail}
              deviceMode={childDeviceMode}
            />
          );
        }

    if (pageId === 'product') {
      return (
        <ProductDetailPage 
          themeId={activeThemeId}
          store={store}
          products={products}
          productId={selectedProductId || undefined}
          onNavigate={(p) => onPageChange && onPageChange(p)}
          deviceMode={childDeviceMode}
        />
      );
    }

    if (pageId === 'cart') {
      return (
        <CartPage 
          themeId={activeThemeId}
          store={store}
          products={products}
          onNavigate={(p) => onPageChange && onPageChange(p)}
        />
      );
    }

    if (pageId === 'about') {
      return (
        <AboutPage 
          themeId={activeThemeId}
          store={store}
          onNavigate={(p) => onPageChange && onPageChange(p)}
          deviceMode={childDeviceMode}
        />
      );
    }

    if (pageId === 'checkout' || pageId === 'thank_you') {
      return (
        <CheckoutPage 
          themeId={activeThemeId}
          store={store}
          products={products}
          onNavigate={(p) => onPageChange && onPageChange(p)}
          deviceMode={childDeviceMode}
        />
      );
    }

    if (pageId === 'orders' || pageId === 'order_status') {
      return (
        <OrdersPage 
          themeId={activeThemeId}
          store={store}
          onNavigate={(p) => onPageChange && onPageChange(p)}
          deviceMode={childDeviceMode}
        />
      );
    }

    if (pageId === 'track_order') {
      return (
        <TrackOrderPage
          themeId={activeThemeId}
          store={store}
          onNavigate={(p) => onPageChange && onPageChange(p)}
          deviceMode={childDeviceMode}
        />
      );
    }

    if (pageId === 'profile') {
      return (
        <ProfilePage
          themeId={activeThemeId}
          store={store}
          onNavigate={(p) => onPageChange && onPageChange(p)}
        />
      );
    }

    if (pageId === 'login') {
      return (
        <LoginPage 
          themeId={activeThemeId}
          store={store}
          onNavigate={(p) => onPageChange && onPageChange(p)}
        />
      );
    }

    if (pageId === 'register') {
      return (
        <LoginPage 
          themeId={activeThemeId}
          store={store}
          isRegister={true}
          onNavigate={(p) => onPageChange && onPageChange(p)}
        />
      );
    }

    if (pageId === 'promo') {
          return (
            <ShopPage 
              key="promo"
              promoOnly
              accentColor={primaryAccent}
              themeId={activeThemeId}
              store={store}
              products={products}
              onNavigate={(p) => onPageChange && onPageChange(p)}
              onOpenProduct={openProductDetail}
              deviceMode={childDeviceMode}
            />
          );
        }

    if (pageId === 'contact') {
      return (
        <ContactPage 
          themeId={activeThemeId}
          store={store}
          onNavigate={(p) => onPageChange && onPageChange(p)}
          deviceMode={childDeviceMode}
        />
      );
    }

    if (pageId === 'forgot_password') {
      return (
        <LoginPage 
          themeId={activeThemeId}
          store={store}
          mode="forgot_password"
          onNavigate={(p) => onPageChange && onPageChange(p)}
        />
      );
    }

    if (pageId === 'order_detail') {
      return (
        <OrdersPage 
          themeId={activeThemeId}
          store={store}
          isDetailView={true}
          onNavigate={(p) => onPageChange && onPageChange(p)}
          deviceMode={childDeviceMode}
        />
      );
    }

    if (pageId === 'category') {
          return (
            <ShopPage 
              accentColor={primaryAccent}
              themeId={activeThemeId}
              store={store}
              products={products}
              onNavigate={(p) => onPageChange && onPageChange(p)}
              onOpenProduct={openProductDetail}
              deviceMode={childDeviceMode}
            />
          );
        }

    if (pageId === 'address') {
      return (
        <ProfilePage 
          themeId={activeThemeId}
          store={store}
          tab="address"
          onNavigate={(p) => onPageChange && onPageChange(p)}
        />
      );
    }

    if (pageId === 'wishlist') {
          return (
            <ShopPage 
              accentColor={primaryAccent}
              themeId={activeThemeId}
              store={store}
              products={products}
              isWishlist={true}
              onNavigate={(p) => onPageChange && onPageChange(p)}
              onOpenProduct={openProductDetail}
              deviceMode={childDeviceMode}
            />
          );
        }

    return null;
  };

  // Ruang kosong di bawah halaman agar footer tidak tertutup navigasi bawah. Warnanya diambil
  // dari elemen paling bawah (biasanya footer template) supaya tidak muncul pita putih.
  const showBottomNav = isMobile || isLiveStorefront;
  // Menu header versi HP (baris menu / hamburger, ditandai data-sf-mobile-nav di tiap tema)
  // disembunyikan bila menunya sudah pindah ke navigasi bawah.
  const bottomNavHasMenu = getNavMenuItems(sections.find((s) => s.id === 'header')?.options || {}).length > 0;
  const bottomNavCss = !bottomNavHasMenu
    ? ''
    : isLiveStorefront
      ? '@media (max-width: 767.98px) { .storefront-font-scope [data-sf-mobile-nav] { display: none !important; } }'
      : isMobile
        ? '.storefront-font-scope [data-sf-mobile-nav] { display: none !important; }'
        : '';
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [bottomFill, setBottomFill] = useState('');
  React.useLayoutEffect(() => {
    const root = contentRef.current;
    if (!showBottomNav || !root) return;
    const isTransparent = (c: string) => !c || c === 'transparent' || /rgba\([^)]*,\s*0\)$/.test(c);
    const measure = () => {
      const rootWidth = root.clientWidth;
      // Telusuri anak paling bawah yang terlihat; warna latar terakhir yang tidak transparan
      // pada blok selebar halaman = warna tepi bawah halaman.
      const pick = (parent: Element, inherited: string): string | null => {
        for (let el = parent.lastElementChild; el; el = el.previousElementSibling) {
          const node = el as HTMLElement;
          if (node.tagName === 'STYLE' || node.tagName === 'SCRIPT' || node.hasAttribute('data-sf-bottom-ignore')) continue;
          const cs = getComputedStyle(node);
          if (cs.display === 'contents') {
            const inner = pick(node, inherited);
            if (inner !== null) return inner;
            continue;
          }
          if (cs.display === 'none' || cs.position === 'fixed' || cs.position === 'absolute' || node.offsetHeight === 0) continue;
          // Hanya blok selebar halaman (bukan tombol/kartu kecil di dalam footer).
          if (node.offsetWidth < rootWidth * 0.9) return inherited;
          const own = isTransparent(cs.backgroundColor) ? inherited : cs.backgroundColor;
          return pick(node, own) ?? own;
        }
        return null;
      };
      const color = pick(root, '') ?? '';
      setBottomFill((prev) => (prev === color ? prev : color));
    };
    measure();
    let frame = 0;
    const observer = new MutationObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(root, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [showBottomNav, activePage, activeThemeId, primaryAccent, sections, deviceMode]);

  const renderBottomNavSpacer = (className = '') => (
    <div
      aria-hidden="true"
      data-sf-bottom-ignore=""
      className={`shrink-0 ${className}`}
      style={{ backgroundColor: bottomFill || 'var(--sf-page, #ffffff)', ...getStorefrontThemeVars(activeThemeId, primaryAccent) }}
    />
  );

  /**
   * Navigasi bawah (kapsul melayang) untuk tampilan HP. Isinya = Menu Navigasi header template
   * + Keranjang bila ikon keranjang header aktif; warna & bentuk mengikuti template aktif.
   * - 'frame': di dalam bingkai HP editor (mode pratinjau mobile).
   * - 'fixed': storefront publik, menempel di bawah layar dan hanya tampil di bawah breakpoint md.
   */
  const renderBottomNav = (placement: 'frame' | 'fixed') => {
    const isFixed = placement === 'fixed';
    const headerOpts = sections.find((s) => s.id === 'header')?.options || {};
    const navItems = getNavMenuItems(headerOpts).map((item) => {
      const page = resolveNavPage(item.route, item.label);
      return { id: item.id, label: item.label, route: item.route, page, Icon: getBottomNavIcon(page, item.label) };
    });
    const hasCartMenu = navItems.some((item) => item.page === 'cart');
    const showCart = getHeaderDisplay(headerOpts).showCart && !hasCartMenu;
    const menuItems = navItems.slice(0, showCart ? BOTTOM_NAV_MAX_ITEMS - 1 : BOTTOM_NAV_MAX_ITEMS);
    const items = showCart
      ? [...menuItems, { id: 'bottom-nav-cart', label: isEn ? 'Cart' : 'Keranjang', route: '/keranjang', page: 'cart', Icon: ShoppingBag }]
      : menuItems;
    // Menu aktif = yang menuju halaman yang sedang dipratinjau; beranda bila tidak ada.
    const activeId =
      items.find((item) => item.page === activePage)?.id ??
      (activePage === 'homepage' ? items[0]?.id : undefined);

    if (items.length === 0) return null;

    // Warna, font & aksen mengikuti template aktif (variabel --sf-*); bentuk per varian.
    const variant = getBottomNavVariant(activeThemeId);
    const shapeClass = variant.sharp ? 'rounded-none' : 'rounded-full';
    const barShadow = variant.brutal
      ? '4px 4px 0 0 var(--sf-text)'
      : variant.glow
        ? '0 0 0 1px var(--sf-border), 0 12px 32px -8px color-mix(in srgb, var(--sf-primary) 45%, transparent)'
        : '0 12px 32px -8px color-mix(in srgb, var(--sf-primary) 28%, transparent), 0 2px 6px rgba(0,0,0,0.06)';
    return (
      <nav
        aria-label={isEn ? 'Navigation menu' : 'Navigasi menu'}
        data-sf-bottom-ignore=""
        className={
          isFixed
            ? 'fixed inset-x-0 bottom-0 z-40 px-3 pt-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:hidden pointer-events-none'
            : 'relative h-0 shrink-0 z-30'
        }
        style={getStorefrontThemeVars(activeThemeId, primaryAccent)}
      >
        <ul
          className={`${isFixed ? 'relative pointer-events-auto' : 'absolute inset-x-3 bottom-3'} flex items-center gap-1 p-1.5 backdrop-blur-xl select-none ${shapeClass} ${variant.brutal ? 'border-2' : 'border'}`}
          style={{
            backgroundColor: 'color-mix(in srgb, var(--sf-card) 88%, transparent)',
            borderColor: variant.brutal ? 'var(--sf-text)' : 'var(--sf-border)',
            boxShadow: barShadow,
          }}
        >
          {items.map(({ id, label, route, Icon }) => {
            const isActive = id === activeId;
            return (
              <li key={id} className="flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => handleNavClick(route, label)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex w-full min-h-[52px] flex-col items-center justify-center gap-1 px-1 cursor-pointer transition-[color,background-color,opacity] duration-200 active:scale-95 ${shapeClass} ${
                    isActive ? '' : 'opacity-80 hover:opacity-100'
                  }`}
                  style={
                    isActive
                      ? {
                          backgroundColor: 'var(--sf-primary)',
                          color: 'var(--sf-primary-contrast)',
                          boxShadow: variant.brutal
                            ? 'none'
                            : '0 6px 14px -4px color-mix(in srgb, var(--sf-primary) 55%, transparent)',
                        }
                      : { color: 'var(--sf-text-soft)' }
                  }
                >
                  <Icon className="w-5 h-5" strokeWidth={isActive ? 2.2 : 1.8} aria-hidden="true" />
                  <span
                    className={`leading-none truncate max-w-full ${
                      variant.uppercase ? 'text-[9px] uppercase tracking-[0.08em]' : 'text-[10px] tracking-tight'
                    } ${variant.brutal ? 'font-black' : isActive ? 'font-semibold' : 'font-medium'}`}
                  >
                    {label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    );
  };

  // If readonly, we skip the device chrome and just render the content container
  if (readonly) {
    const customContent = renderPageCustomContent(activePage);

    return (
      <>
      <div
        ref={contentRef}
        className="storefront-font-scope sf-desktop-density flex-1 w-full max-w-full overflow-x-clip bg-white relative pb-0 box-border flex flex-col min-h-screen"
        style={{ fontFamily: `'${bodyFont}', sans-serif` }}
        onClickCapture={handleCanvasClick}
        onClick={handleCanvasClick}
      >
        <style dangerouslySetInnerHTML={{ __html: fontStyles + bottomNavCss }} />
        {customContent ? (
          customContent
        ) : visibleSections.length === 0 ? (
          <div className="py-24 text-center text-xs text-[#706866] p-6 space-y-2">
            <p className="font-bold text-[#241A1A]">{isEn ? 'Store is under maintenance' : 'Toko sedang dalam perbaikan'}</p>
          </div>
        ) : (
          visibleSections.map((section, idx) => {
            const sectionKey = section.key || `${section.id}-${idx}`;
            const opts = section.options || {};
            const isFooter = section.id === 'footer';
            // Navbar tema menempel di atas saat halaman digulir (opsi stickyHeader, default aktif).
            // Sticky dipasang di pembungkus section karena pembungkus setinggi navbar.
            const isStickyHeader = section.id === 'header' && opts.stickyHeader !== false;
            
            const customPaddingStyle: React.CSSProperties = {
              paddingTop: opts.paddingTop !== undefined ? `${opts.paddingTop}px` : undefined,
              paddingBottom: isFooter ? 0 : (opts.paddingBottom !== undefined ? `${opts.paddingBottom}px` : undefined),
            };

            const isSelected = selectedSectionKey === sectionKey || selectedSectionKey === section.id;

            return (
              <div
                key={sectionKey}
                id={`preview-${sectionKey}`}
                onClickCapture={(e) => {
                  const target = e.target as HTMLElement;
                  // Tombol tambah keranjang menangani kliknya sendiri (jangan ikut membuka produk).
                  if (target.closest('[data-cart-action]')) return;
                  const anchor = target.closest('a');
                  if (anchor) {
                    const href = anchor.getAttribute('href') || '';
                    const isExternal =
                      href.startsWith('http://') ||
                      href.startsWith('https://') ||
                      href.startsWith('tel:') ||
                      href.startsWith('mailto:') ||
                      href.startsWith('//') ||
                      anchor.getAttribute('target') === '_blank';
                    if (!isExternal) {
                      e.preventDefault();
                      handleNavClick(href, anchor.textContent || '');
                    }
                  }
                }}
                onClick={(e) => {
                  if (readonly) return;
                  e.stopPropagation();
                  onSelectSection(sectionKey);
                }}
                className={`${isStickyHeader ? 'sticky top-0 z-50' : 'relative'} w-full ${isFooter ? 'mt-auto' : ''} ${
                  readonly
                    ? 'cursor-default'
                    : `cursor-pointer transition-all duration-150 ${
                        isSelected
                          ? 'ring-2 ring-[#2C6ECB] ring-offset-2 z-10 shadow-sm'
                          : 'hover:ring-1 hover:ring-[#2C6ECB]/50'
                      }`
                }`}
                style={customPaddingStyle}
              >
                {activeThemeId && hasThemeComponent(activeThemeId, section.id) ? (
                  <div className={isFooter ? 'w-full' : undefined}>
                    <ThemeSectionRenderer 
                      themeId={activeThemeId} 
                      section={{ ...section, key: sectionKey }} 
                      onUpdateSectionOptions={onUpdateSectionOptions}
                      deviceMode={childDeviceMode}
                      readonly={readonly}
                      accentColor={primaryAccent}
                    />
                  </div>
                ) : (
                  <>
                    {/* 1. ANNOUNCEMENT BAR */}
                {section.id === 'announcement' && (
                  <div
                    className={`text-center py-2 px-3 sm:px-4 font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      isMobile ? 'text-[11px]' : 'text-xs'
                    } ${
                      opts.backgroundColor === 'amber'
                        ? 'bg-amber-600 text-white'
                        : opts.backgroundColor === 'dark'
                        ? 'bg-slate-900 text-white'
                        : opts.backgroundColor === 'neutral'
                        ? 'bg-stone-800 text-white'
                        : 'bg-[#66000E] text-white'
                    }`}
                    style={{
                      backgroundColor:
                        opts.backgroundColor === 'brand' || !opts.backgroundColor
                          ? primaryAccent
                          : undefined,
                    }}
                  >
                    {opts.showIcon !== false && (
                      <Sparkles className="w-3 h-3 text-amber-300 animate-pulse shrink-0" />
                    )}
                    <InlineEditableText
                      value={opts.announcementText || (isEn ? '✨ Official MSME Online Store • Safe Shipping Across Indonesia' : '✨ Toko Online Resmi UMKM • Pengiriman Aman ke Seluruh Indonesia')}
                      onSave={() => {}}
                      className={`font-semibold text-center truncate ${isMobile ? 'text-[11px] max-w-[280px]' : 'text-xs max-w-xl'}`}
                      readonly={true}
                    />
                  </div>
                )}

                {/* 2. HEADER & NAVBAR SECTION (RESPONSIVE) */}
                {section.id === 'header' && (
                  <div
                    className={`transition-all duration-200 ${
                      opts.headerStyle === 'brand'
                        ? 'text-white shadow-xs'
                        : opts.headerStyle === 'minimal'
                        ? 'bg-white border-b border-[#F0ECE9]'
                        : 'bg-white border-b border-[#EAEAEA] shadow-2xs'
                    }`}
                    style={opts.headerStyle === 'brand' ? { backgroundColor: primaryAccent } : undefined}
                  >
                    <div className={`flex items-center justify-between gap-2.5 ${isMobile ? 'px-3.5 py-2.5' : isTablet ? 'px-5 py-3' : 'px-6 py-3'}`}>
                      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 min-w-0 mr-4 lg:mr-8">
                        {opts.showLogo !== false && (
                          <div
                            className={`rounded-xl overflow-hidden shadow-2xs shrink-0 border ${
                              isMobile ? 'w-8 h-8' : 'w-9 h-9 sm:w-10 sm:h-10'
                            } ${
                              opts.headerStyle === 'brand'
                                ? 'border-white/30 bg-white/10'
                                : 'border-[#EAEAEA] bg-[#F7F7F7]'
                            }`}
                          >
                            <InlineEditableImage
                              src={store.logoUrl}
                              alt={store.name}
                              className="w-full h-full object-cover"
                              containerClassName="w-full h-full"
                              onUpdateImage={() => {}}
                              readonly={true}
                            />
                          </div>
                        )}
                        <div className="min-w-0">
                          <InlineEditableText
                            value={opts.heading || opts.storeName || store.name}
                            onSave={() => {}}
                            className={`font-bold tracking-tight leading-tight block truncate ${
                              isMobile ? 'text-xs max-w-[150px]' : isTablet ? 'text-sm max-w-[180px]' : 'text-sm sm:text-base'
                            } ${
                              opts.headerStyle === 'brand' ? 'text-white' : 'text-[#1F1F1F]'
                            }`}
                            readonly={true}
                          />
                          {opts.showTagline !== false && (
                            <div
                              className={`flex items-center gap-1 font-normal truncate ${
                                isMobile ? 'text-[10px] max-w-[130px]' : 'text-[11px] max-w-[160px]'
                              } ${
                                opts.headerStyle === 'brand' ? 'text-white/80' : 'text-[#777777]'
                              }`}
                            >
                              <MapPin
                                className={`w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 ${
                                  opts.headerStyle === 'brand' ? 'text-white' : 'text-[#66000E]'
                                }`}
                              />
                              <span className="truncate">{store.city || store.tagline || 'Indonesia'}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      {isDesktop && opts.showNavMenu !== false && (opts.navMenuType === 'landing_style' || opts.navMenuType === 'custom' || !opts.navMenuType) && (
                        <nav className="hidden md:flex items-center justify-center flex-1 gap-1 xl:gap-2 px-2">
                          {(opts.navMenuItems || DEFAULT_LANDING_NAV_ITEMS).map((item, mIdx) => (
                            <span
                              key={item.id || mIdx}
                              onClick={() => handleNavClick(item.href)}
                              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                                opts.headerStyle === 'brand'
                                  ? 'text-white/90 hover:bg-white/15 hover:text-white'
                                  : 'text-[#4A4240] hover:text-[#66000E] hover:bg-[#FAF7F7]'
                              }`}
                            >
                              {item.label}
                            </span>
                          ))}
                        </nav>
                      )}

                      {!isMobile && opts.showSearchBar !== false && (
                        <div className={`relative transition-all ${isTablet ? 'w-44' : 'flex-1 max-w-xs'}`}>
                          <Search
                            className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${
                              opts.headerStyle === 'brand' ? 'text-white/60' : 'text-[#777777]'
                            }`}
                          />
                          <input
                            type="text"
                            placeholder={isEn ? 'Search products...' : 'Cari produk...'}
                            value={searchPreviewQuery}
                            onChange={(e) => setSearchPreviewQuery(e.target.value)}
                            className={`w-full pl-8 pr-3 py-1.5 text-xs rounded-xl transition ${
                              opts.headerStyle === 'brand'
                                ? 'bg-white/15 text-white placeholder-white/60 border border-white/20'
                                : 'bg-[#FAF7F7] text-[#1F1F1F] placeholder-[#888] border border-[#EAEAEA]'
                            }`}
                          />
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">

                        {opts.showCartBadge !== false && (
                          <div
                            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-semibold text-xs shadow-2xs ${
                              opts.headerStyle === 'brand'
                                ? 'bg-white text-[#241A1A]'
                                : 'bg-[#66000E] text-white'
                            }`}
                            style={opts.headerStyle !== 'brand' ? { backgroundColor: primaryAccent } : undefined}
                          >
                            <ShoppingBag className="w-3.5 h-3.5 stroke-[2.5]" />
                            {isDesktop && <span>{isEn ? 'Cart' : 'Keranjang'}</span>}
                            <span
                              className={`w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center ${
                                opts.headerStyle === 'brand'
                                  ? 'bg-[#66000E] text-white'
                                  : 'bg-white text-[#66000E]'
                              }`}
                            >
                              0
                            </span>
                          </div>
                        )}

                        {(isMobile || isTablet) && opts.showNavMenu !== false && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setMobileMenuOpen(!mobileMenuOpen);
                            }}
                            className={`p-1.5 rounded-xl border transition cursor-pointer ${
                              opts.headerStyle === 'brand'
                                ? 'text-white border-white/30 hover:bg-white/15'
                                : 'text-[#4A4240] border-[#E5E0DD] hover:bg-[#FAF7F7]'
                            }`}
                          >
                            {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                          </button>
                        )}
                      </div>
                    </div>

                    {isMobile && opts.showSearchBar !== false && (
                      <div className="px-3.5 pb-2.5">
                        <div className="relative">
                          <Search
                            className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${
                              opts.headerStyle === 'brand' ? 'text-white/60' : 'text-[#777777]'
                            }`}
                          />
                          <input
                            type="text"
                            placeholder={isEn ? 'Search products in store...' : 'Cari produk di toko...'}
                            value={searchPreviewQuery}
                            onChange={(e) => setSearchPreviewQuery(e.target.value)}
                            className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs ${
                              opts.headerStyle === 'brand'
                                ? 'bg-white/15 text-white placeholder-white/60 border border-white/20'
                                : 'bg-[#FAF7F7] text-[#1F1F1F] placeholder-[#888] border border-[#EAEAEA]'
                            }`}
                          />
                        </div>
                      </div>
                    )}

                    {(isMobile || isTablet) && mobileMenuOpen && (
                      <div
                        className={`border-t px-4 py-3 space-y-1 ${
                          opts.headerStyle === 'brand'
                            ? 'bg-black/35 border-white/15 text-white'
                            : 'bg-[#FAF7F7] border-[#EAEAEA] text-[#241A1A]'
                        }`}
                      >
                        <div className="text-[10px] font-bold uppercase tracking-wider opacity-70 mb-1">
                          {isEn ? 'Mobile Navigation Menu' : 'Menu Navigasi Mobile'}
                        </div>
                        {(opts.navMenuItems || DEFAULT_LANDING_NAV_ITEMS).map((item, mIdx) => (
                          <div
                            key={item.id || mIdx}
                            onClick={() => {
                              handleNavClick(item.href);
                              setMobileMenuOpen(false);
                            }}
                            className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                              opts.headerStyle === 'brand'
                                ? 'hover:bg-white/15 text-white'
                                : 'hover:bg-white text-[#241A1A] border border-transparent hover:border-[#E5E0DD]'
                            }`}
                          >
                            <span>{item.label}</span>
                            <ChevronRight className="w-3.5 h-3.5 opacity-50" />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* 3. HERO BANNER */}
                {section.id === 'hero_banner' && (
                  <div
                    className={`relative text-white overflow-hidden flex items-center ${
                      isMobile
                        ? 'min-h-[200px] py-6 px-4'
                        : isTablet
                        ? 'min-h-[260px] py-8 px-6'
                        : opts.sectionHeight === 'compact'
                        ? 'min-h-[200px] py-8 px-8'
                        : opts.sectionHeight === 'tall'
                        ? 'min-h-[380px] py-14 px-10'
                        : 'min-h-[280px] py-10 px-8'
                    } ${
                      opts.contentPosition === 'top-left' || opts.contentPosition === 'top-center' || opts.contentPosition === 'top-right'
                        ? 'items-start'
                        : opts.contentPosition === 'bottom-left' || opts.contentPosition === 'bottom-center' || opts.contentPosition === 'bottom-right'
                        ? 'items-end'
                        : 'items-center'
                    }`}
                    style={{ backgroundColor: '#1E1E24' }}
                  >
                    <div className="absolute inset-0 w-full h-full">
                      <InlineEditableImage
                        src={opts.imageUrl || store.bannerUrl || 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=1600&q=80'}
                        alt={store.name}
                        className="w-full h-full object-cover"
                        containerClassName="w-full h-full absolute inset-0"
                        onUpdateImage={() => {}}
                        readonly={true}
                      />
                    </div>
                    <div
                      className="absolute inset-0 bg-black pointer-events-none"
                      style={{ opacity: (opts.overlayOpacity !== undefined ? opts.overlayOpacity : 35) / 100 }}
                    ></div>
                    <div
                      className={`relative z-10 w-full space-y-2 ${
                        isMobile ? 'max-w-xs' : 'max-w-2xl'
                      } ${
                        opts.enableContainer
                          ? 'bg-slate-900/60 backdrop-blur-md p-4 sm:p-6 rounded-2xl border border-white/20'
                          : ''
                      } ${
                        opts.textAlignment === 'center'
                          ? 'mx-auto text-center'
                          : opts.textAlignment === 'right'
                          ? 'ml-auto text-right'
                          : 'text-left'
                      }`}
                    >
                      {opts.badgeText !== undefined && (
                        <div>
                          <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-xs border border-white/30 text-amber-300">
                            <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                            <InlineEditableText
                              value={opts.badgeText || (isEn ? 'SPECIAL PROMO' : 'PROMO SPESIAL')}
                              onSave={() => {}}
                              className="text-amber-300"
                              readonly={true}
                            />
                          </span>
                        </div>
                      )}
                      <InlineEditableText
                        tagName="h1"
                        value={opts.heading || store.name}
                        onSave={() => {}}
                        className={`font-extrabold tracking-tight text-white leading-tight drop-shadow-sm block ${
                          isMobile ? 'text-lg leading-snug' : isTablet ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
                        }`}
                        readonly={true}
                      />
                      <InlineEditableText
                        tagName="p"
                        value={
                          opts.subheading ||
                          opts.description ||
                          store.tagline ||
                          (isEn ? 'Quality products straight from local Indonesian MSMEs.' : 'Koleksi produk berkualitas langsung dari UMKM lokal Indonesia.')
                        }
                        onSave={() => {}}
                        className={`text-slate-100 leading-relaxed drop-shadow-xs block ${
                          isMobile ? 'text-[11px] line-clamp-2' : 'text-xs sm:text-sm max-w-xl'
                        }`}
                        readonly={true}
                      />
                      <div
                        className={`pt-1 flex items-center gap-2 ${
                          isMobile ? 'flex-col sm:flex-row w-full' : 'flex-row flex-wrap'
                        } ${
                          opts.textAlignment === 'center'
                            ? 'justify-center'
                            : opts.textAlignment === 'right'
                            ? 'justify-end'
                            : 'justify-start'
                        }`}
                      >
                        <InlineEditableButton
                          label={opts.buttonLabel || (isEn ? 'Explore Products' : 'Jelajahi Produk')}
                          onSaveLabel={() => {}}
                          icon={<ArrowRight className="w-3.5 h-3.5 ml-1" />}
                          className={`rounded-xl font-bold text-xs text-white shadow-md flex items-center justify-center transition ${
                            isMobile ? 'w-full py-2' : 'px-4 py-2'
                          }`}
                          style={{ backgroundColor: primaryAccent }}
                          readonly={true}
                        />
                        {opts.secondaryButtonLabel && (
                          <InlineEditableButton
                            label={opts.secondaryButtonLabel || (isEn ? 'Contact Us' : 'Hubungi Kami')}
                            onSaveLabel={() => {}}
                            icon={<MessageCircle className="w-3.5 h-3.5 mr-1 text-emerald-400" />}
                            iconPosition="left"
                            className={`rounded-xl font-semibold text-xs text-white bg-white/15 hover:bg-white/25 backdrop-blur-xs border border-white/30 transition flex items-center justify-center ${
                              isMobile ? 'w-full py-1.5 text-[11px]' : 'px-3.5 py-2'
                            }`}
                            readonly={true}
                          />
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 4. SEARCH & CATEGORIES */}
                {section.id === 'search_category' && (
                  <ResponsivePreviewScope deviceMode={childDeviceMode}>
                    <div className={`bg-[#FAF7F7] border-b border-[#E5E0DD] ${isMobile ? 'py-3' : 'py-4 sm:py-5'} ${searchContainer.outer}`}>
                      <div className={`${searchContainer.inner} space-y-2.5`}>
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <Search className="w-4 h-4 text-[#706866] absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="text"
                              value={searchPreviewQuery}
                              onChange={(e) => setSearchPreviewQuery(e.target.value)}
                              placeholder={isEn ? 'Search for your favorite products...' : 'Cari produk pilihan Anda...'}
                              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#E5E0DD] text-xs text-[#241A1A] placeholder-[#A8A09E] focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E]"
                            />
                          </div>
                      </div>
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
                        {categories.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveCategoryFilter(cat);
                            }}
                            className={`rounded-xl font-semibold whitespace-nowrap transition cursor-pointer ${
                              isMobile ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1 text-xs'
                            } ${
                              activeCategoryFilter === cat
                                ? 'bg-[#66000E] text-white shadow-2xs'
                                : 'bg-white border border-[#E5E0DD] text-[#5A5250] hover:bg-[#FAF7F7]'
                            }`}
                            style={{
                              backgroundColor:
                                activeCategoryFilter === cat ? primaryAccent : undefined,
                            }}
                          >
                            {cat === 'Semua' ? (isEn ? 'All' : 'Semua') : cat}
                          </button>
                        ))}
                      </div>
                      </div>
                    </div>
                  </ResponsivePreviewScope>
                )}

                {/* 5. FEATURED PRODUCTS */}
                {section.id === 'featured_products' && (
                  <div className={`bg-amber-50/40 border-b border-amber-200/60 space-y-3 ${isMobile ? 'p-3.5' : 'p-4 sm:p-6'}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-1.5">
                          <InlineEditableText
                            tagName="h3"
                            value={opts.featuredTitle || (isEn ? '⭐ Featured & Store Picks' : '⭐ Produk Unggulan & Pilihan Toko')}
                            onSave={(val) => onUpdateSectionOptions(section.key || section.id, { featuredTitle: val })}
                            className={`font-bold text-[#241A1A] block ${isMobile ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'}`}
                          />
                        </div>
                        <InlineEditableText
                          tagName="p"
                          value={opts.featuredSubtitle || (isEn ? 'Top picks with guaranteed quality' : 'Produk pilihan terbaik dengan kualitas terjamin')}
                          onSave={(val) => onUpdateSectionOptions(section.key || section.id, { featuredSubtitle: val })}
                          className="text-[10px] sm:text-[11px] text-[#706866] mt-0.5 font-normal block"
                        />
                      </div>
                      <span className="text-[11px] sm:text-xs font-bold text-[#66000E] hover:underline flex items-center gap-0.5 shrink-0">
                        <span>{isEn ? 'View All' : 'Lihat Semua'}</span>
                        <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>

                    <div
                      className={`grid ${
                        isMobile
                          ? 'grid-cols-2 gap-2.5'
                          : isTablet
                          ? 'grid-cols-3 gap-3'
                          : opts.gridColumns === 2
                          ? 'grid-cols-2 gap-4'
                          : opts.gridColumns === 3
                          ? 'grid-cols-3 gap-4'
                          : 'grid-cols-4 gap-4'
                      }`}
                    >
                      {products.slice(0, isMobile ? 4 : opts.productCount || 4).map((p) => (
                        <div
                          key={p.id}
                          className="bg-white rounded-2xl border border-amber-200/80 p-2 sm:p-2.5 flex flex-col justify-between shadow-2xs hover:shadow-xs transition"
                        >
                          <div className="space-y-1 sm:space-y-1.5">
                            <div className="relative rounded-xl overflow-hidden aspect-square bg-[#FAF7F7]">
                                <img
                                  src={p.imageUrl || (p as any).image}
                                  alt={p.name}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                              <span className="absolute top-1.5 left-1.5 bg-amber-500 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full shadow-xs">
                                {isEn ? 'Featured' : 'Unggulan'}
                              </span>
                            </div>
                            <h4 className="text-[11px] sm:text-xs font-bold text-[#241A1A] line-clamp-1">
                              {p.name}
                            </h4>
                            <div className="text-[11px] sm:text-xs font-extrabold text-[#66000E]">
                              {formatRupiah(p.price)}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="w-full mt-1.5 sm:mt-2 py-1 sm:py-1.5 rounded-xl text-[9px] sm:text-[10px] font-bold bg-[#FAF7F7] hover:bg-[#66000E] text-[#66000E] hover:text-white border border-[#E6DDDA] transition cursor-pointer"
                          >
                            {isEn ? '+ Cart' : '+ Keranjang'}
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 6. STORE BENEFITS */}
                {section.id === 'store_benefits' && (
                  <div className={`bg-white border-b border-[#E5E0DD] ${isMobile ? 'p-3.5' : 'p-4 sm:p-6'}`}>
                    <div
                      className={`grid ${
                        isMobile
                          ? 'grid-cols-1 gap-2'
                          : isTablet
                          ? 'grid-cols-3 gap-2.5'
                          : 'grid-cols-3 gap-3.5'
                      }`}
                    >
                      <div className="p-2.5 sm:p-3 rounded-2xl bg-[#FAF7F7] border border-[#E5E0DD] flex items-center gap-2.5 sm:gap-3">
                        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#F5E8EA] text-[#66000E] flex items-center justify-center shrink-0">
                          <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-[11px] sm:text-xs font-bold text-[#241A1A] truncate">{isEn ? '100% Authentic Products' : '100% Produk Asli'}</h4>
                          <p className="text-[9px] sm:text-[10px] text-[#706866] truncate">{isEn ? 'MSME quality guarantee' : 'Jaminan kualitas UMKM'}</p>
                        </div>
                      </div>

                      <div className="p-2.5 sm:p-3 rounded-2xl bg-[#FAF7F7] border border-[#E5E0DD] flex items-center gap-2.5 sm:gap-3">
                        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#F5E8EA] text-[#66000E] flex items-center justify-center shrink-0">
                          <Truck className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-[11px] sm:text-xs font-bold text-[#241A1A] truncate">{isEn ? 'Fast Shipping' : 'Pengiriman Cepat'}</h4>
                          <p className="text-[9px] sm:text-[10px] text-[#706866] truncate">{isEn ? 'Safe delivery across Indonesia' : 'Ekspedisi aman se-Indonesia'}</p>
                        </div>
                      </div>

                      <div className="p-2.5 sm:p-3 rounded-2xl bg-[#FAF7F7] border border-[#E5E0DD] flex items-center gap-2.5 sm:gap-3">
                        <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#F5E8EA] text-[#66000E] flex items-center justify-center shrink-0">
                          <HeartHandshake className="w-4 h-4 sm:w-5 sm:h-5" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-[11px] sm:text-xs font-bold text-[#241A1A] truncate">{isEn ? 'Trusted Service' : 'Layanan Amanah'}</h4>
                          <p className="text-[9px] sm:text-[10px] text-[#706866] truncate">{isEn ? 'Responsive support via WhatsApp' : 'CS responsif via WA'}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* 7. PRODUCT GRID */}
                {section.id === 'product_grid' && (
                  <div className={`bg-white border-b border-[#E5E0DD] space-y-3 sm:space-y-4 ${isMobile ? 'p-3.5' : 'p-4 sm:p-6'}`}>
                    <div className="flex items-center justify-between">
                      <div>
                        <InlineEditableText
                          tagName="h3"
                          value={opts.heading || (isEn ? 'All Products Catalog' : 'Katalog Semua Produk')}
                          onSave={(val) => onUpdateSectionOptions(section.key || section.id, { heading: val })}
                          className={`font-bold text-[#241A1A] block ${isMobile ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'}`}
                        />
                        {opts.subheading && (
                          <InlineEditableText
                            tagName="p"
                            value={opts.subheading}
                            onSave={(val) => onUpdateSectionOptions(section.key || section.id, { subheading: val })}
                            className="text-[10px] sm:text-[11px] text-[#706866] mt-0.5"
                          />
                        )}
                        <p className="text-[10px] sm:text-[11px] text-[#706866]">
                          {(() => {
                            let displayList = [...products];
                            if (opts.selectedCategoryId && opts.selectedCategoryId !== 'all') {
                              displayList = displayList.filter(p => (p.category || p.categoryName) === opts.selectedCategoryId);
                            }
                            if (opts.selectedProductIds && opts.selectedProductIds.length > 0) {
                              const hasMatching = displayList.some(p => opts.selectedProductIds.includes(p.id));
                              if (hasMatching) {
                                displayList = displayList.filter(p => opts.selectedProductIds.includes(p.id));
                              }
                            }
                            return displayList.length;
                          })()}{isEn ? ' products ready to order' : ' produk siap dipesan'}
                        </p>
                      </div>
                    </div>

                    {(() => {
                      let displayList = [...products];
                      if (opts.selectedCategoryId && opts.selectedCategoryId !== 'all') {
                        displayList = displayList.filter(p => (p.category || p.categoryName) === opts.selectedCategoryId);
                      }
                      if (opts.selectedProductIds && opts.selectedProductIds.length > 0) {
                        const hasMatching = displayList.some(p => opts.selectedProductIds.includes(p.id));
                        if (hasMatching) {
                          displayList = displayList.filter(p => opts.selectedProductIds.includes(p.id));
                        }
                      }
                      if (opts.sortOrder === 'price-asc') {
                        displayList.sort((a, b) => a.price - b.price);
                      } else if (opts.sortOrder === 'price-desc') {
                        displayList.sort((a, b) => b.price - a.price);
                      } else if (opts.sortOrder === 'name-asc') {
                        displayList.sort((a, b) => a.name.localeCompare(b.name));
                      }
                      const limit = opts.productCount || 8;
                      displayList = displayList.slice(0, limit);

                      if (displayList.length === 0) {
                        return (
                          <div className="py-8 text-center text-xs text-[#706866] bg-[#FAF7F7] rounded-2xl border border-[#E5E0DD] p-4">
                            {isEn ? 'No products in this category.' : 'Tidak ada produk pada kategori ini.'}
                          </div>
                        );
                      }

                      const colsClass = 
                        isMobile ? (opts.mobileColumns === 2 ? 'grid-cols-2 gap-2.5' : 'grid-cols-1 gap-3') :
                        isTablet ? 'grid-cols-3 gap-3' :
                        opts.gridColumns === 2 ? 'grid-cols-2 gap-4' :
                        opts.gridColumns === 3 ? 'grid-cols-3 gap-4' :
                        opts.gridColumns === 5 ? 'grid-cols-5 gap-3' :
                        opts.gridColumns === 6 ? 'grid-cols-6 gap-2.5' :
                        'grid-cols-4 gap-4';

                      const aspectClass =
                        opts.imageRatio === '4:3' ? 'aspect-[4/3]' :
                        opts.imageRatio === '16:9' ? 'aspect-[16/9]' :
                        opts.imageRatio === 'auto' ? 'aspect-auto' :
                        'aspect-square';

                      const cardStyleClass =
                        opts.cardStyle === 'border' ? 'bg-white rounded-xl border-2 border-[#241A1A] p-2.5 shadow-none' :
                        opts.cardStyle === 'shadow' ? 'bg-white rounded-2xl border-0 p-3 shadow-lg' :
                        opts.cardStyle === 'minimal' ? 'bg-transparent border-0 p-0 shadow-none' :
                        opts.cardStyle === 'flat' ? 'bg-[#FAF7F7] rounded-xl border border-[#E5E0DD] p-2.5 shadow-none' :
                        'bg-white rounded-2xl border border-[#E5E0DD] p-2 sm:p-2.5 shadow-2xs hover:shadow-xs';

                      return (
                        <div className={`grid ${colsClass}`}>
                          {displayList.map((p) => (
                            <div key={p.id} className={`${cardStyleClass} flex flex-col justify-between transition`}>
                              <div className="space-y-1 sm:space-y-1.5">
                                <div className={`relative rounded-xl overflow-hidden ${aspectClass} bg-[#FAF7F7]`}>
                                  <img
                                    src={p.imageUrl || (p as any).image}
                                    alt={p.name}
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                  {opts.showBadge !== false && p.isFeatured && (
                                    <span className="absolute top-1.5 left-1.5 bg-amber-500 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full shadow-xs">
                                      {isEn ? 'Featured' : 'Unggulan'}
                                    </span>
                                  )}
                                  {opts.showStockBadge !== false && p.stock !== undefined && (
                                    <span className="absolute bottom-1.5 right-1.5 bg-black/60 backdrop-blur-xs text-white text-[8px] font-semibold px-1.5 py-0.5 rounded">
                                      {isEn ? `Stock ${p.stock}` : `Stok ${p.stock}`}
                                    </span>
                                  )}
                                </div>

                                {opts.showCategory !== false && (p.category || (p as any).categoryName) && (
                                  <span className="text-[9px] font-bold text-[#706866] uppercase tracking-wider block">
                                    {p.category || (p as any).categoryName}
                                  </span>
                                )}

                                <h4 className="text-[11px] sm:text-xs font-bold text-[#241A1A] line-clamp-1">
                                  {p.name}
                                </h4>

                                {opts.showRating !== false && (
                                  <div className="flex items-center gap-0.5 text-amber-400 text-[10px]">
                                    ★ ★ ★ ★ ★ <span className="text-gray-400 text-[9px] ml-1">(5.0)</span>
                                  </div>
                                )}

                                {opts.showPrice !== false && (
                                  <div className="text-[11px] sm:text-xs font-extrabold text-[#66000E]">
                                    {formatRupiah(p.price)}
                                  </div>
                                )}
                              </div>

                              {opts.showAddToCart !== false && (
                                <button
                                  type="button"
                                  className="w-full mt-1.5 sm:mt-2 py-1.5 rounded-xl text-[10px] font-bold bg-[#66000E] text-white hover:bg-[#801010] transition cursor-pointer"
                                  style={{ backgroundColor: primaryAccent }}
                                >
                                  {isEn ? '+ Buy Now' : '+ Beli Sekarang'}
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* 8. PROMOTIONAL BANNER */}
                {section.id === 'promo_banner' && (
                  <div
                    className={`text-white relative overflow-hidden flex flex-col items-center justify-center text-center border-b border-[#E5E0DD] ${
                      isMobile ? 'p-4 py-6 space-y-1.5' : isTablet ? 'p-6 py-8 space-y-2' : 'p-6 sm:p-8 space-y-2.5'
                    }`}
                    style={{
                      backgroundColor:
                        opts.backgroundColor === 'amber'
                          ? '#B54708'
                          : opts.backgroundColor === 'dark'
                          ? '#18181B'
                          : primaryAccent,
                    }}
                  >
                    {opts.discountBadge !== undefined && (
                      <span className="text-[9px] sm:text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-white text-[#241A1A] shadow-xs">
                        <InlineEditableText
                          value={opts.discountBadge || (isEn ? 'UP TO 50% OFF' : 'DISKON HINGGA 50%')}
                          onSave={() => {}}
                          className="text-[#241A1A]"
                          readonly={true}
                        />
                      </span>
                    )}

                    <InlineEditableText
                      tagName="h3"
                      value={opts.heading || (isEn ? 'Today\'s Special Promo Offer' : 'Penawaran Spesial Promo Hari Ini')}
                      onSave={() => {}}
                      className={`font-extrabold tracking-tight block ${
                        isMobile ? 'text-sm sm:text-base leading-tight' : 'text-base sm:text-xl'
                      }`}
                      readonly={true}
                    />

                    <InlineEditableText
                      tagName="p"
                      value={opts.description || (isEn ? 'Get exclusive discounts on your order today.' : 'Dapatkan potongan harga eksklusif untuk pesanan Anda hari ini.')}
                      onSave={() => {}}
                      className={`text-white/90 block ${isMobile ? 'text-[11px] max-w-xs' : 'text-xs max-w-md'}`}
                      readonly={true}
                    />

                    <InlineEditableButton
                      label={opts.buttonLabel || (isEn ? 'Claim Promo Now' : 'Klaim Promo Sekarang')}
                      onSaveLabel={() => {}}
                      className={`mt-1.5 rounded-xl bg-white text-[#241A1A] font-bold text-xs hover:bg-[#FAF7F7] transition shadow-md ${
                        isMobile ? 'w-full py-2' : 'px-5 py-2'
                      }`}
                      readonly={true}
                    />
                  </div>
                )}

                {/* 9. TESTIMONIALS */}
                {section.id === 'testimonials' && (
                  <div className={`bg-[#FAF7F7] border-b border-[#E5E0DD] space-y-3 ${isMobile ? 'p-3.5' : 'p-4 sm:p-6'}`}>
                    <div className="text-center space-y-1">
                      <div className="inline-flex items-center gap-1 text-amber-500 font-bold text-xs">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span className="text-[#241A1A] ml-1 text-[11px]">4.9 / 5.0</span>
                      </div>
                      <InlineEditableText
                        tagName="h3"
                        value={opts.testimonialsTitle || (isEn ? 'Customer Reviews & Satisfaction' : 'Ulasan & Kepuasan Pelanggan')}
                        onSave={() => {}}
                        className={`font-bold text-[#241A1A] block ${isMobile ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'}`}
                        readonly={true}
                      />
                    </div>

                    <div
                      className={`grid ${
                        isMobile
                          ? 'grid-cols-1 gap-2.5'
                          : isTablet
                          ? 'grid-cols-2 gap-3'
                          : 'grid-cols-3 gap-3.5'
                      }`}
                    >
                      {(opts.testimonialsList || []).slice(0, isMobile ? 2 : 3).map((t: any, tIdx: number) => (
                        <div
                          key={t.id || tIdx}
                          className="bg-white p-3 sm:p-3.5 rounded-2xl border border-[#E5E0DD] shadow-2xs space-y-2 flex flex-col justify-between"
                        >
                          <InlineEditableText
                            tagName="p"
                            value={t.comment}
                            onSave={() => {}}
                            className="text-[10px] sm:text-[11px] text-[#5A5250] italic leading-relaxed block"
                            readonly={true}
                          />
                          <div className="pt-2 border-t border-[#FAF7F7] flex items-center justify-between">
                            <div>
                              <InlineEditableText
                                tagName="div"
                                value={t.name}
                                onSave={() => {}}
                                className="font-bold text-[11px] sm:text-xs text-[#241A1A] block"
                                readonly={true}
                              />
                              <InlineEditableText
                                tagName="div"
                                value={t.location}
                                onSave={() => {}}
                                className="text-[9px] text-[#A8A09E] block"
                                readonly={true}
                              />
                            </div>
                            <span className="text-[9px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-semibold">
                              {isEn ? 'Verified' : 'Terverifikasi'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 10. NEWSLETTER */}
                {section.id === 'newsletter' && (
                  <div className={`bg-[#F5E8EA]/40 border-b border-[#E5E0DD] text-center space-y-2 ${isMobile ? 'p-4 py-6' : 'p-5 sm:p-8'}`}>
                    {opts.incentiveBadge !== undefined && (
                      <span className="inline-block text-[9px] sm:text-[10px] font-bold text-[#66000E] bg-white px-2.5 py-0.5 rounded-full border border-[#E6DDDA]">
                        <InlineEditableText
                          value={opts.incentiveBadge || (isEn ? '10% DISCOUNT VOUCHER' : 'VOUCHER DISKON 10%')}
                          onSave={() => {}}
                          className="text-[#66000E]"
                          readonly={true}
                        />
                      </span>
                    )}
                    <InlineEditableText
                      tagName="h3"
                      value={opts.newsletterTitle || (isEn ? 'Get Vouchers & Promo Updates' : 'Dapatkan Voucher & Info Promo')}
                      onSave={() => {}}
                      className={`font-bold text-[#241A1A] block ${isMobile ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'}`}
                      readonly={true}
                    />
                    <InlineEditableText
                      tagName="p"
                      value={
                        opts.newsletterSubtitle ||
                        (isEn ? 'Sign up with your email to receive discount news and new products.' : 'Daftarkan email Anda untuk menerima info diskon dan produk terbaru.')
                      }
                      onSave={() => {}}
                      className="text-[11px] sm:text-xs text-[#706866] max-w-md mx-auto block"
                      readonly={true}
                    />
                    <div className={`pt-1 ${isMobile ? 'flex flex-col gap-2 w-full max-w-xs mx-auto' : 'flex items-center gap-2 max-w-sm mx-auto'}`}>
                      <input
                        type="email"
                        placeholder={opts.newsletterPlaceholder || (isEn ? 'Enter your email...' : 'Masukkan email Anda...')}
                        className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#E5E0DD] text-xs text-[#241A1A] focus:outline-none"
                      />
                      <InlineEditableButton
                        label={opts.buttonText || (isEn ? 'Sign Up' : 'Daftar')}
                        onSaveLabel={() => {}}
                        className={`rounded-xl text-xs font-bold text-white shadow-2xs cursor-pointer shrink-0 ${
                          isMobile ? 'w-full py-2' : 'px-4 py-2'
                        }`}
                        style={{ backgroundColor: primaryAccent }}
                        readonly={true}
                      />
                    </div>
                  </div>
                )}

                {/* 11. STORE INFO / LOCATION */}
                {section.id === 'store_info' && (
                  <div className={`bg-white border-b border-[#E5E0DD] ${isMobile ? 'p-3.5' : 'p-4 sm:p-6'}`}>
                    <div
                      className={`bg-[#FAF7F7] rounded-2xl border border-[#E5E0DD] ${
                        isMobile
                          ? 'p-3.5 flex flex-col gap-3'
                          : 'p-3.5 sm:p-4 flex flex-row items-center justify-between gap-3'
                      }`}
                    >
                      <div className="space-y-1">
                        <h4 className="text-xs font-bold text-[#241A1A] flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#66000E]" />
                          <span>{opts.heading || (isEn ? 'Store Location & Contact' : 'Lokasi & Kontak Toko')}</span>
                        </h4>
                        <p className="text-[11px] text-[#5A5250]">
                          {opts.address || (store.address ? `${store.address}, ${store.city}` : store.city)}
                        </p>
                        <p className="text-[10px] text-[#706866] flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{opts.openingHours || (isEn ? 'Open Daily: 08:00 - 20:00 WIB' : 'Buka Setiap Hari: 08:00 - 20:00 WIB')}</span>
                        </p>
                      </div>

                    </div>
                  </div>
                )}

                {/* 12. FOOTER */}
                {section.id === 'footer' && (
                  <footer className={`bg-[#1F1918] text-white text-center space-y-1.5 ${isMobile ? 'p-3.5 py-4' : 'p-4 sm:p-6'}`}>
                    <div className="font-bold text-xs tracking-tight">{store.name}</div>
                    <InlineEditableText
                      tagName="p"
                      value={opts.copyrightText || (isEn ? 'All Rights Reserved • Official Indonesian MSME Catalog' : 'Hak Cipta Dilindungi Undang-Undang • Katalog Resmi UMKM Indonesia')}
                      onSave={() => {}}
                      className={`text-[#A8A09E] block max-w-xl mx-auto ${isMobile ? 'text-[9px]' : 'text-[10px]'}`}
                      readonly={true}
                    />
                  </footer>
                )}
                      </>
                    )}
                  </div>
                );
              })
            )}
        {isLiveStorefront && renderBottomNavSpacer('h-[calc(5.5rem+env(safe-area-inset-bottom))] md:hidden')}
      </div>
      {isLiveStorefront && renderBottomNav('fixed')}
      </>
    );
  }

  return (
    <main className={`flex-1 bg-[#EBE5E1] ${isDesktop ? 'p-1.5 sm:p-2.5 md:p-3' : 'p-2 sm:p-4 md:p-5'} overflow-y-auto overflow-x-hidden custom-scrollbar flex flex-col items-center justify-start min-h-0 font-sans select-none`}>
      {/* Realistic Device Canvas Frame */}
      <ScaledDeviceFrame
        designWidth={DEVICE_DESIGN_WIDTH[deviceMode]}
        fillWhenWider={isDesktop}
        className={`device-${deviceMode} ${isDesktop ? 'sf-desktop-density' : ''}`}
        data-device-mode={deviceMode}
      >
        {/* Device Outer Frame. data-theme dipasang di sini (bukan di pembungkus) karena CSS tema
            memberi latar `!important`; di dalam bingkai bulat latar itu ikut terpotong rapi. */}
        <div
          data-theme={store.layoutSettings?.themeStyle || 'minimalist-01'}
          className={`bg-white transition-all overflow-hidden flex flex-col ${
            isMobile
              ? 'rounded-[44px] border-[10px] border-slate-900 ring-1 ring-slate-800 shadow-slate-900/30'
              : isTablet
              ? 'rounded-[32px] border-[10px] border-slate-800 ring-1 ring-slate-700 shadow-slate-900/25 shadow-xl'
              : 'rounded-none border-none shadow-none'
          }`}
          data-device-mode={deviceMode}
        >

          {/* Tablet Status Bar */}
          {isTablet && (
            <div className="bg-slate-800 pt-2 pb-1.5 px-6 flex items-center justify-between text-white text-[10px]">
              <span className="font-semibold text-[10px]">09:41</span>
              {/* Front Camera Dot */}
              <div className="w-2.5 h-2.5 rounded-full bg-slate-950 ring-1 ring-slate-700"></div>
              <div className="flex items-center gap-1.5 text-[9px] text-slate-300">
                <span>Wi-Fi</span>
                <span>100%</span>
              </div>
            </div>
          )}

          {/* Phone Dynamic Island Status Bar (Mobile only) */}
          {isMobile && (
            <div className="bg-slate-900 pt-2.5 pb-2 px-6 flex items-center justify-between text-white text-[10px]">
              <span className="font-semibold text-[10px]">09:41</span>
              {/* Dynamic Island Pill */}
              <div className="w-24 h-4.5 bg-black rounded-full flex items-center justify-center relative">
                <div className="w-2 h-2 rounded-full bg-slate-800 absolute right-2.5"></div>
              </div>
              <div className="flex items-center gap-1 text-[9px] text-slate-300">
                <span>5G</span>
                <span>100%</span>
              </div>
            </div>
          )}

          {/* STOREFRONT PREVIEW SCROLLABLE CONTENT */}
          <div
            className={`storefront-font-scope bg-white w-full max-w-full min-h-[620px] max-h-[calc((100vh-130px)/var(--preview-scale,1))] overflow-y-auto overflow-x-hidden custom-scrollbar relative selection:bg-[#F5E8EA] box-border`}
            ref={contentRef}
            style={{ fontFamily: `'${bodyFont}', sans-serif` }}
            onClickCapture={handleCanvasClick}
            onClick={handleCanvasClick}
          >
            <style dangerouslySetInnerHTML={{ __html: fontStyles + bottomNavCss }} />
            {renderPageCustomContent(activePage) ? (
              renderPageCustomContent(activePage)
            ) : activePage === 'katalog' ? (
               <div className="flex flex-col min-h-full pb-0">
                 <div>
                   {ThemeRegistry[activeThemeId!]?.Navbar && React.createElement(ThemeRegistry[activeThemeId!].Navbar, { isMobile, isTablet })}
                 </div>
                 
                 <div className="flex-1 py-16 px-6">
                   <div className="max-w-7xl mx-auto">
                     <h1 className="text-3xl font-bold mb-8 text-center text-gray-900">{isEn ? 'Product Catalog' : 'Katalog Produk'}</h1>
                     
                     {/* Search & Categories */}
                     <div className="mb-12 space-y-6">
                       <div className="max-w-md mx-auto relative">
                         <Search className="w-5 h-5 text-gray-400 absolute left-4 top-1/2 -translate-y-1/2" />
                         <input
                           type="text"
                           value={searchPreviewQuery}
                           onChange={(e) => setSearchPreviewQuery(e.target.value)}
                           placeholder={isEn ? 'Search products...' : 'Cari produk...'}
                           className="w-full pl-12 pr-4 py-3 rounded-full bg-gray-50 border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black"
                         />
                       </div>
                       
                       <div className="flex flex-wrap justify-center gap-2">
                         {categories.map((cat) => (
                           <button
                             key={cat}
                             onClick={() => setActiveCategoryFilter(cat)}
                             className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                               activeCategoryFilter === cat 
                                 ? 'bg-black text-white' 
                                 : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                             }`}
                           >
                             {cat === 'Semua' ? (isEn ? 'All' : 'Semua') : cat}
                           </button>
                         ))}
                       </div>
                     </div>
    
                     <div className={`grid ${
                       isMobile ? 'grid-cols-1' : isTablet ? 'grid-cols-2' : 'grid-cols-4'
                     } gap-4 sm:gap-6 md:gap-8`}>
                       {filteredProducts.map(p => {
                         // Normalize product to handle both Product and CmsProduct structures
                         const normalizedProduct = {
                           ...p,
                           image: p.imageUrl || (p as any).image,
                           categoryName: p.category || (p as any).categoryName,
                         };
                         
                         const CustomCard = ThemeRegistry[activeThemeId!]?.ProductCard;
                         
                         return (
                           <div key={p.id}>
                             {CustomCard ? (
                               <CustomCard product={normalizedProduct} />
                             ) : (
                               /* Generic Fallback Product Card */
                               <div className="group cursor-pointer">
                                 <div className="relative aspect-[4/5] min-h-[180px] sm:min-h-[220px] bg-gray-100 rounded-lg overflow-hidden mb-3">
                                   <img src={normalizedProduct.image} alt={normalizedProduct.name} className="w-full h-full object-cover group-hover:scale-105 transition duration-500" />
                                 </div>
                                 <h3 className="font-semibold text-gray-900 text-xs sm:text-sm md:text-base truncate storefront-card-title">{normalizedProduct.name}</h3>
                                 <p className="text-gray-500 text-xs sm:text-sm storefront-card-price">Rp {normalizedProduct.price.toLocaleString('id-ID')}</p>
                               </div>
                             )}
                           </div>
                         );
                       })}
                     </div>
                   </div>
                 </div>

                 <div className="mt-auto">
                   {ThemeRegistry[activeThemeId!]?.Footer && React.createElement(ThemeRegistry[activeThemeId!].Footer, { isMobile, isTablet })}
                 </div>
               </div>
            ) : visibleSections.length === 0 ? (
              <div className="py-24 text-center text-xs text-[#706866] p-6 space-y-2">
                <p className="font-bold text-[#241A1A]">{isEn ? 'All Sections Are Hidden' : 'Semua Bagian Sedang Disembunyikan'}</p>
                <p>{isEn ? 'Re-enable store sections in the left panel to show the preview.' : 'Aktifkan kembali bagian toko pada panel kiri untuk menampilkan pratinjau.'}</p>
              </div>
            ) : (
              visibleSections.map((section, idx) => {
                const sectionKey = section.key || `${section.id}-${idx}`;
                const isSelected = selectedSectionKey === sectionKey;
                const opts = section.options || {};
                const isFooter = section.id === 'footer';
                const globalIndex = sections.findIndex(
                  (s, sIdx) => (s.key || `${s.id}-${sIdx}`) === sectionKey
                );

                // Custom inline styles for padding
                const customPaddingStyle: React.CSSProperties = {
                  paddingTop: opts.paddingTop !== undefined ? `${opts.paddingTop}px` : undefined,
                  paddingBottom: isFooter ? 0 : (opts.paddingBottom !== undefined ? `${opts.paddingBottom}px` : undefined),
                };

                return (
                  <div
                    key={sectionKey}
                    id={`preview-${sectionKey}`}
                    onClickCapture={(e) => {
                      const target = e.target as HTMLElement;
                      // Don't intercept floating action toolbar buttons
                      if (target.closest('.section-floating-toolbar')) return;

                      // Prevent default browser navigation on any internal anchor or link
                      // Tombol tambah keranjang menangani kliknya sendiri (jangan ikut membuka produk).
                      if (target.closest('[data-cart-action]')) return;
                      const anchor = target.closest('a');
                      if (anchor) {
                        const href = anchor.getAttribute('href') || '';
                        const isExternal =
                          href.startsWith('http://') ||
                          href.startsWith('https://') ||
                          href.startsWith('tel:') ||
                          href.startsWith('mailto:') ||
                          href.startsWith('//') ||
                          anchor.getAttribute('target') === '_blank';
                        if (!isExternal) {
                          e.preventDefault();
                          const text = anchor.textContent || '';
                          handleNavClick(href, text);
                        }
                      }

                      // Intercept buttons with href
                      const button = target.closest('button');
                      if (button && !button.closest('.section-floating-toolbar')) {
                        const href = button.getAttribute('data-href') || button.getAttribute('href');
                        if (href) {
                          e.preventDefault();
                          handleNavClick(href, button.textContent || '');
                        }
                      }

                      // Always select the section so its settings open in the right panel
                      onSelectSection(sectionKey);
                    }}
                    onClick={(e) => {
                      if (readonly) return;
                      e.stopPropagation();
                      onSelectSection(sectionKey);
                    }}
                    className={`relative w-full ${isFooter ? 'mt-auto' : ''} ${readonly ? 'cursor-default' : 'group transition-all duration-150 cursor-pointer'}`}
                    style={customPaddingStyle}
                  >
                    {/* Universal Selection Overlay to prevent child backgrounds from covering the ring */}
                    {!readonly && (
                      <div className={`absolute inset-0 z-[100] pointer-events-none transition-all duration-200 ${
                        isSelected
                          ? 'ring-2 ring-[#2271B1] ring-inset bg-[#2271B1]/5 shadow-xs'
                          : 'group-hover:ring-2 group-hover:ring-[#2271B1]/50 group-hover:ring-inset'
                      }`} />
                    )}

                    {/* Shopify-style Floating Label Badge on Top Left */}
                    {!readonly && isSelected && (
                      <div className="absolute top-0 left-0 z-[110] bg-[#2271B1] text-white px-2.5 py-0.5 rounded-br-md text-[10px] font-bold shadow-xs flex items-center gap-1">
                        <Edit3 className="w-2.5 h-2.5" />
                        <span>{section.title}</span>
                      </div>
                    )}

                    {/* Shopify-style Floating Action Toolbar at Bottom Center */}
                    {!readonly && isSelected && (
                      <div
                        className="section-floating-toolbar absolute bottom-2 left-1/2 -translate-x-1/2 z-30 bg-slate-900/90 text-white backdrop-blur-xs px-2 py-1 rounded-xl shadow-xl flex items-center gap-1 border border-white/20 animate-in fade-in zoom-in-95 duration-100"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* Move Up */}
                        {globalIndex > 0 && onMoveSection && (
                          <button
                            type="button"
                            onClick={() => onMoveSection(globalIndex, globalIndex - 1)}
                            className="p-1 rounded-lg hover:bg-white/20 text-white transition cursor-pointer"
                            title={isEn ? 'Move Up' : 'Pindah ke Atas'}
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Move Down */}
                        {globalIndex < sections.length - 1 && onMoveSection && (
                          <button
                            type="button"
                            onClick={() => onMoveSection(globalIndex, globalIndex + 1)}
                            className="p-1 rounded-lg hover:bg-white/20 text-white transition cursor-pointer"
                            title={isEn ? 'Move Down' : 'Pindah ke Bawah'}
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Hide */}
                        {onToggleVisibility && (
                          <button
                            type="button"
                            onClick={() => onToggleVisibility(sectionKey)}
                            className="p-1 rounded-lg hover:bg-white/20 text-white transition cursor-pointer"
                            title={isEn ? 'Hide Section' : 'Sembunyikan Bagian'}
                          >
                            <EyeOff className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {/* Delete */}
                        {onDeleteSection && (
                          <button
                            type="button"
                            onClick={() => onDeleteSection(sectionKey)}
                            className="p-1 rounded-lg hover:bg-red-500/40 text-red-300 transition cursor-pointer"
                            title={isEn ? 'Delete Section' : 'Hapus Bagian'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}

                    {activeThemeId && hasThemeComponent(activeThemeId, section.id) ? (
                      <div>
                        <ThemeSectionRenderer 
                          themeId={activeThemeId} 
                          section={section} 
                          onUpdateSectionOptions={onUpdateSectionOptions}
                          deviceMode={childDeviceMode}
                          readonly={readonly}
                          accentColor={primaryAccent}
                        />
                      </div>
                    ) : (
                      <>
                        {/* 1. ANNOUNCEMENT BAR */}
                    {section.id === 'announcement' && (
                      <div
                        className={`text-center py-2 px-3 sm:px-4 font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                          isMobile ? 'text-[11px]' : 'text-xs'
                        } ${
                          opts.backgroundColor === 'amber'
                            ? 'bg-amber-600 text-white'
                            : opts.backgroundColor === 'dark'
                            ? 'bg-slate-900 text-white'
                            : opts.backgroundColor === 'neutral'
                            ? 'bg-stone-800 text-white'
                            : 'bg-[#66000E] text-white'
                        }`}
                        style={{
                          backgroundColor:
                            opts.backgroundColor === 'brand' || !opts.backgroundColor
                              ? primaryAccent
                              : undefined,
                        }}
                      >
                        {opts.showIcon !== false && (
                          <Sparkles className="w-3 h-3 text-amber-300 animate-pulse shrink-0" />
                        )}
                        <InlineEditableText
                          value={opts.announcementText || (isEn ? '✨ Official MSME Online Store • Safe Shipping Across Indonesia' : '✨ Toko Online Resmi UMKM • Pengiriman Aman ke Seluruh Indonesia')}
                          placeholder={isEn ? 'Announcement text here...' : 'Teks pengumuman di sini...'}
                          onSave={(newText) => handleUpdateOption(sectionKey, { announcementText: newText })}
                          className={`font-semibold text-center truncate ${isMobile ? 'text-[11px] max-w-[280px]' : 'text-xs max-w-xl'}`}
                          isSelected={isSelected}
                        />
                      </div>
                    )}

                    {/* 2. HEADER & NAVBAR SECTION (RESPONSIVE) */}
                    {section.id === 'header' && (
                      <div
                        className={`transition-all duration-200 ${
                          opts.headerStyle === 'brand'
                            ? 'text-white shadow-xs'
                            : opts.headerStyle === 'minimal'
                            ? 'bg-white border-b border-[#F0ECE9]'
                            : 'bg-white border-b border-[#EAEAEA] shadow-2xs'
                        }`}
                        style={opts.headerStyle === 'brand' ? { backgroundColor: primaryAccent } : undefined}
                      >
                        {/* Main Navbar Bar */}
                        <div className={`flex items-center justify-between gap-2.5 ${isMobile ? 'px-3.5 py-2.5' : isTablet ? 'px-5 py-3' : 'px-6 py-3'}`}>
                          {/* Brand Logo & Name */}
                          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 min-w-0 mr-4 lg:mr-8">
                            {opts.showLogo !== false && (
                              <div
                                className={`rounded-xl overflow-hidden shadow-2xs shrink-0 border ${
                                  isMobile ? 'w-8 h-8' : 'w-9 h-9 sm:w-10 sm:h-10'
                                } ${
                                  opts.headerStyle === 'brand'
                                    ? 'border-white/30 bg-white/10'
                                    : 'border-[#EAEAEA] bg-[#F7F7F7]'
                                }`}
                              >
                                <InlineEditableImage
                                  src={store.logoUrl}
                                  alt={store.name}
                                  className="w-full h-full object-cover"
                                  containerClassName="w-full h-full"
                                  title={isEn ? 'Change Store Logo' : 'Ganti Logo Toko'}
                                  onUpdateImage={(newLogo) => {
                                    if (onUpdateStore) onUpdateStore({ logoUrl: newLogo });
                                  }}
                                  isSelected={isSelected}
                                  readonly={readonly}
                                />
                              </div>
                            )}
                            <div className="min-w-0">
                              <InlineEditableText
                                value={store.name}
                                placeholder={isEn ? 'Store Name...' : 'Nama Toko...'}
                                onSave={(newName) => {
                                  if (onUpdateStore) onUpdateStore({ name: newName });
                                }}
                                className={`font-bold tracking-tight leading-tight block truncate ${
                                  isMobile ? 'text-xs max-w-[150px]' : isTablet ? 'text-sm max-w-[180px]' : 'text-sm sm:text-base'
                                } ${
                                  opts.headerStyle === 'brand' ? 'text-white' : 'text-[#1F1F1F]'
                                }`}
                                isSelected={isSelected}
                              />
                              {opts.showTagline !== false && (
                                <div
                                  className={`flex items-center gap-1 font-normal truncate ${
                                    isMobile ? 'text-[10px] max-w-[130px]' : 'text-[11px] max-w-[160px]'
                                  } ${
                                    opts.headerStyle === 'brand' ? 'text-white/80' : 'text-[#777777]'
                                  }`}
                                >
                                  <MapPin
                                    className={`w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 ${
                                      opts.headerStyle === 'brand' ? 'text-white' : 'text-[#66000E]'
                                    }`}
                                  />
                                  <span className="truncate">{store.city || store.tagline || 'Indonesia'}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Desktop Navbar Menu (Shown ONLY on Desktop mode) */}
                          {isDesktop && opts.showNavMenu !== false && (opts.navMenuType === 'landing_style' || opts.navMenuType === 'custom' || !opts.navMenuType) && (
                            <nav className="hidden md:flex items-center justify-center flex-1 gap-1 xl:gap-2 px-2">
                              {(opts.navMenuItems || DEFAULT_LANDING_NAV_ITEMS).map((item, mIdx) => (
                                <span
                                  key={item.id || mIdx}
                                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                                    opts.headerStyle === 'brand'
                                      ? 'text-white/90 hover:bg-white/15 hover:text-white'
                                      : 'text-[#4A4240] hover:text-[#66000E] hover:bg-[#FAF7F7]'
                                  }`}
                                >
                                  <InlineEditableText
                                    value={item.label}
                                    placeholder="Menu..."
                                    onSave={(newLabel) => {
                                      const currentItems = opts.navMenuItems || DEFAULT_LANDING_NAV_ITEMS;
                                      const updated = currentItems.map((it, idx) =>
                                        idx === mIdx ? { ...it, label: newLabel } : it
                                      );
                                      handleUpdateOption(sectionKey, { navMenuItems: updated });
                                    }}
                                    isSelected={isSelected}
                                  />
                                </span>
                              ))}
                            </nav>
                          )}

                          {/* Search Bar on Desktop & Tablet */}
                          {!isMobile && opts.showSearchBar !== false && (
                            <div className={`relative transition-all ${isTablet ? 'w-44' : 'flex-1 max-w-xs'}`}>
                              <Search
                                className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${
                                  opts.headerStyle === 'brand' ? 'text-white/60' : 'text-[#777777]'
                                }`}
                              />
                              <input
                                type="text"
                                placeholder={isEn ? 'Search products...' : 'Cari produk...'}
                                value={searchPreviewQuery}
                                onChange={(e) => setSearchPreviewQuery(e.target.value)}
                                className={`w-full pl-8 pr-3 py-1.5 text-xs rounded-xl transition ${
                                  opts.headerStyle === 'brand'
                                    ? 'bg-white/15 text-white placeholder-white/60 border border-white/20'
                                    : 'bg-[#FAF7F7] text-[#1F1F1F] placeholder-[#888] border border-[#EAEAEA]'
                                }`}
                              />
                            </div>
                          )}

                          {/* Action Buttons: WhatsApp, Cart, and Mobile/Tablet Hamburger */}
                          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                            {/* WhatsApp Button (Shown on Desktop & Tablet) */}

                            {/* Cart Button */}
                            {opts.showCartBadge !== false && (
                              <div
                                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl font-semibold text-xs shadow-2xs ${
                                  opts.headerStyle === 'brand'
                                    ? 'bg-white text-[#241A1A]'
                                    : 'bg-[#66000E] text-white'
                                }`}
                                style={opts.headerStyle !== 'brand' ? { backgroundColor: primaryAccent } : undefined}
                              >
                                <ShoppingBag className="w-3.5 h-3.5 stroke-[2.5]" />
                                {isDesktop && <span>{isEn ? 'Cart' : 'Keranjang'}</span>}
                                <span
                                  className={`w-4 h-4 rounded-full text-[10px] font-bold flex items-center justify-center ${
                                    opts.headerStyle === 'brand'
                                      ? 'bg-[#66000E] text-white'
                                      : 'bg-white text-[#66000E]'
                                  }`}
                                >
                                  0
                                </span>
                              </div>
                            )}

                            {/* Hamburger Toggle Button (Shown on Mobile & Tablet) */}
                            {(isMobile || isTablet) && opts.showNavMenu !== false && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setMobileMenuOpen(!mobileMenuOpen);
                                }}
                                className={`p-1.5 rounded-xl border transition cursor-pointer ${
                                  opts.headerStyle === 'brand'
                                    ? 'text-white border-white/30 hover:bg-white/15'
                                    : 'text-[#4A4240] border-[#E5E0DD] hover:bg-[#FAF7F7]'
                                }`}
                                title={isEn ? 'Mobile Navigation Menu' : 'Menu Navigasi Mobile'}
                              >
                                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Search on mobile screen */}
                        {isMobile && opts.showSearchBar !== false && (
                          <div className="px-3.5 pb-2.5">
                            <div className="relative">
                              <Search
                                className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${
                                  opts.headerStyle === 'brand' ? 'text-white/60' : 'text-[#777777]'
                                }`}
                              />
                              <input
                                type="text"
                                placeholder={isEn ? 'Search products in store...' : 'Cari produk di toko...'}
                                value={searchPreviewQuery}
                                onChange={(e) => setSearchPreviewQuery(e.target.value)}
                                className={`w-full pl-8 pr-3 py-1.5 rounded-xl text-xs ${
                                  opts.headerStyle === 'brand'
                                    ? 'bg-white/15 text-white placeholder-white/60 border border-white/20'
                                    : 'bg-[#FAF7F7] text-[#1F1F1F] placeholder-[#888] border border-[#EAEAEA]'
                                }`}
                              />
                            </div>
                          </div>
                        )}

                        {/* Mobile & Tablet Dropdown Navigation Drawer */}
                        {(isMobile || isTablet) && mobileMenuOpen && (
                          <div
                            className={`border-t px-4 py-3 space-y-1 animate-in slide-in-from-top-2 duration-150 ${
                              opts.headerStyle === 'brand'
                                ? 'bg-black/35 border-white/15 text-white'
                                : 'bg-[#FAF7F7] border-[#EAEAEA] text-[#241A1A]'
                            }`}
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="text-[10px] font-bold uppercase tracking-wider opacity-70 mb-1">
                              {isEn ? 'Mobile Navigation Menu' : 'Menu Navigasi Mobile'}
                            </div>
                            {(opts.navMenuItems || DEFAULT_LANDING_NAV_ITEMS).map((item, mIdx) => (
                              <div
                                key={item.id || mIdx}
                                className={`flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                                  opts.headerStyle === 'brand'
                                    ? 'hover:bg-white/15 text-white'
                                    : 'hover:bg-white text-[#241A1A] border border-transparent hover:border-[#E5E0DD]'
                                }`}
                              >
                                <span>{item.label}</span>
                                <ChevronRight className="w-3.5 h-3.5 opacity-50" />
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* 3. HERO BANNER (RESPONSIVE) */}
                    {section.id === 'hero_banner' && (
                      <div
                        className={`relative text-white overflow-hidden flex items-center ${
                          isMobile
                            ? 'min-h-[200px] py-6 px-4'
                            : isTablet
                            ? 'min-h-[260px] py-8 px-6'
                            : opts.sectionHeight === 'compact'
                            ? 'min-h-[200px] py-8 px-8'
                            : opts.sectionHeight === 'tall'
                            ? 'min-h-[380px] py-14 px-10'
                            : 'min-h-[280px] py-10 px-8'
                        } ${
                          opts.contentPosition === 'top-left' || opts.contentPosition === 'top-center' || opts.contentPosition === 'top-right'
                            ? 'items-start'
                            : opts.contentPosition === 'bottom-left' || opts.contentPosition === 'bottom-center' || opts.contentPosition === 'bottom-right'
                            ? 'items-end'
                            : 'items-center'
                        }`}
                        style={{
                          backgroundColor: '#1E1E24',
                        }}
                      >
                        {/* Background Image with Inline Editing */}
                        <div className="absolute inset-0 w-full h-full">
                          <InlineEditableImage
                            src={opts.imageUrl || store.bannerUrl || 'https://images.unsplash.com/photo-1607604276583-eef5d076aa5f?auto=format&fit=crop&w=1600&q=80'}
                            alt={store.name}
                            className="w-full h-full object-cover"
                            containerClassName="w-full h-full absolute inset-0"
                            title={isEn ? 'Change Banner Background' : 'Ganti Background Banner'}
                            onUpdateImage={(newImg) => handleUpdateOption(sectionKey, { imageUrl: newImg })}
                            isSelected={isSelected}
                            readonly={readonly}
                          />
                        </div>

                        {/* Dark Overlay with customizable opacity */}
                        <div
                          className="absolute inset-0 bg-black pointer-events-none"
                          style={{
                            opacity: (opts.overlayOpacity !== undefined ? opts.overlayOpacity : 35) / 100,
                          }}
                        ></div>

                        {/* Banner Content Container */}
                        <div
                          className={`relative z-10 w-full space-y-2 ${
                            isMobile ? 'max-w-xs' : 'max-w-2xl'
                          } ${
                            opts.enableContainer
                              ? 'bg-slate-900/60 backdrop-blur-md p-4 sm:p-6 rounded-2xl border border-white/20'
                              : ''
                          } ${
                            opts.textAlignment === 'center'
                              ? 'mx-auto text-center'
                              : opts.textAlignment === 'right'
                              ? 'ml-auto text-right'
                              : 'text-left'
                          }`}
                        >
                          {opts.badgeText !== undefined && (
                            <div>
                              <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full bg-white/20 backdrop-blur-xs border border-white/30 text-amber-300">
                                <Sparkles className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0" />
                                <InlineEditableText
                                  value={opts.badgeText || (isEn ? 'SPECIAL PROMO' : 'PROMO SPESIAL')}
                                  placeholder={isEn ? 'Badge Text' : 'Teks Badge'}
                                  onSave={(newBadge) => handleUpdateOption(sectionKey, { badgeText: newBadge })}
                                  className="text-amber-300"
                                  isSelected={isSelected}
                                />
                              </span>
                            </div>
                          )}

                          <InlineEditableText
                            tagName="h1"
                            value={opts.heading || store.name}
                            placeholder={isEn ? 'Main Banner Title...' : 'Judul Utama Banner...'}
                            onSave={(newHeading) => handleUpdateOption(sectionKey, { heading: newHeading })}
                            className={`font-extrabold tracking-tight text-white leading-tight drop-shadow-sm block ${
                              isMobile ? 'text-lg leading-snug' : isTablet ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'
                            }`}
                            isSelected={isSelected}
                          />

                          <InlineEditableText
                            tagName="p"
                            value={
                              opts.subheading ||
                              opts.description ||
                              store.tagline ||
                              (isEn ? 'Quality products straight from local Indonesian MSMEs.' : 'Koleksi produk berkualitas langsung dari UMKM lokal Indonesia.')
                            }
                            placeholder={isEn ? 'Banner description or subtitle...' : 'Deskripsi atau subjudul banner...'}
                            multiline
                            onSave={(newSub) => handleUpdateOption(sectionKey, { subheading: newSub, description: newSub })}
                            className={`text-slate-100 leading-relaxed drop-shadow-xs block ${
                              isMobile ? 'text-[11px] line-clamp-2' : 'text-xs sm:text-sm max-w-xl'
                            }`}
                            isSelected={isSelected}
                          />

                          {/* CTA Buttons (Stack on mobile, row on tablet/desktop) */}
                          <div
                            className={`pt-1 flex items-center gap-2 ${
                              isMobile ? 'flex-col sm:flex-row w-full' : 'flex-row flex-wrap'
                            } ${
                              opts.textAlignment === 'center'
                                ? 'justify-center'
                                : opts.textAlignment === 'right'
                                ? 'justify-end'
                                : 'justify-start'
                            }`}
                          >
                            <InlineEditableButton
                              label={opts.buttonLabel || (isEn ? 'Explore Products' : 'Jelajahi Produk')}
                              onSaveLabel={(newLabel) => handleUpdateOption(sectionKey, { buttonLabel: newLabel })}
                              icon={<ArrowRight className="w-3.5 h-3.5 ml-1" />}
                              className={`rounded-xl font-bold text-xs text-white shadow-md flex items-center justify-center transition ${
                                isMobile ? 'w-full py-2' : 'px-4 py-2'
                              }`}
                              style={{ backgroundColor: primaryAccent }}
                              isSelected={isSelected}
                            />

                            {opts.secondaryButtonLabel && (
                              <InlineEditableButton
                                label={opts.secondaryButtonLabel || (isEn ? 'Contact Us' : 'Hubungi Kami')}
                                onSaveLabel={(newSec) => handleUpdateOption(sectionKey, { secondaryButtonLabel: newSec })}
                                icon={<MessageCircle className="w-3.5 h-3.5 mr-1 text-emerald-400" />}
                                iconPosition="left"
                                className={`rounded-xl font-semibold text-xs text-white bg-white/15 hover:bg-white/25 backdrop-blur-xs border border-white/30 transition flex items-center justify-center ${
                                  isMobile ? 'w-full py-1.5 text-[11px]' : 'px-3.5 py-2'
                                }`}
                                isSelected={isSelected}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 4. SEARCH & CATEGORIES (RESPONSIVE) */}
                    {section.id === 'search_category' && (
                      <ResponsivePreviewScope deviceMode={childDeviceMode}>
                        <div className={`bg-[#FAF7F7] border-b border-[#E5E0DD] ${isMobile ? 'py-3' : 'py-4 sm:py-5'} ${searchContainer.outer}`}>
                          <div className={`${searchContainer.inner} space-y-2.5`}>
                            <div className="flex items-center gap-2">
                              <div className="relative flex-1">
                                <Search className="w-4 h-4 text-[#706866] absolute left-3 top-1/2 -translate-y-1/2" />
                                <input
                                  type="text"
                                  value={searchPreviewQuery}
                                  onChange={(e) => setSearchPreviewQuery(e.target.value)}
                                  placeholder={isEn ? 'Search for your favorite products...' : 'Cari produk pilihan Anda...'}
                                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-[#E5E0DD] text-xs text-[#241A1A] placeholder-[#A8A09E] focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E]"
                                />
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 custom-scrollbar">
                              {categories.map((cat) => (
                                <button
                                  key={cat}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveCategoryFilter(cat);
                                  }}
                                  className={`rounded-xl font-semibold whitespace-nowrap transition cursor-pointer ${
                                    isMobile ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1 text-xs'
                                  } ${
                                    activeCategoryFilter === cat
                                      ? 'bg-[#66000E] text-white shadow-2xs'
                                      : 'bg-white border border-[#E5E0DD] text-[#5A5250] hover:bg-[#FAF7F7]'
                                  }`}
                                  style={{
                                    backgroundColor:
                                      activeCategoryFilter === cat ? primaryAccent : undefined,
                                  }}
                                >
                                  {cat === 'Semua' ? (isEn ? 'All' : 'Semua') : cat}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </ResponsivePreviewScope>
                    )}

                    {/* 5. FEATURED PRODUCTS (RESPONSIVE GRID) */}
                    {section.id === 'featured_products' && (
                      <div className={`bg-amber-50/40 border-b border-amber-200/60 space-y-3 ${isMobile ? 'p-3.5' : 'p-4 sm:p-6'}`}>
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="flex items-center gap-1.5">
                              <InlineEditableText
                                tagName="h3"
                                value={opts.featuredTitle || (isEn ? '⭐ Featured & Store Picks' : '⭐ Produk Unggulan & Pilihan Toko')}
                                placeholder={isEn ? 'Featured Section Title' : 'Judul Bagian Unggulan'}
                                onSave={(newTitle) => handleUpdateOption(sectionKey, { featuredTitle: newTitle })}
                                className={`font-bold text-[#241A1A] block ${isMobile ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'}`}
                                isSelected={isSelected}
                              />
                            </div>
                            <InlineEditableText
                              tagName="p"
                              value={opts.featuredSubtitle || (isEn ? 'Top picks with guaranteed quality' : 'Produk pilihan terbaik dengan kualitas terjamin')}
                              placeholder={isEn ? 'Featured Section Subtitle' : 'Subjudul Bagian Unggulan'}
                              onSave={(newSub) => handleUpdateOption(sectionKey, { featuredSubtitle: newSub })}
                              className="text-[10px] sm:text-[11px] text-[#706866] mt-0.5 font-normal block"
                              isSelected={isSelected}
                            />
                          </div>
                          <span className="text-[11px] sm:text-xs font-bold text-[#66000E] hover:underline flex items-center gap-0.5 shrink-0">
                            <span>{isEn ? 'View All' : 'Lihat Semua'}</span>
                            <ArrowRight className="w-3 h-3" />
                          </span>
                        </div>

                        {/* Responsive Grid: Mobile = 2 cols, Tablet = 3 cols, Desktop = 4 cols */}
                        <div
                          className={`grid ${
                            isMobile
                              ? 'grid-cols-2 gap-2.5'
                              : isTablet
                              ? 'grid-cols-3 gap-3'
                              : opts.gridColumns === 2
                              ? 'grid-cols-2 gap-4'
                              : opts.gridColumns === 3
                              ? 'grid-cols-3 gap-4'
                              : 'grid-cols-4 gap-4'
                          }`}
                        >
                          {products.slice(0, isMobile ? 4 : opts.productCount || 4).map((p) => (
                            <div
                              key={p.id}
                              className="bg-white rounded-2xl border border-amber-200/80 p-2 sm:p-2.5 flex flex-col justify-between shadow-2xs hover:shadow-xs transition"
                            >
                              <div className="space-y-1 sm:space-y-1.5">
                                <div className="relative rounded-xl overflow-hidden aspect-square bg-[#FAF7F7]">
                                    <img
                                      src={p.imageUrl || (p as any).image}
                                      alt={p.name}
                                    className="w-full h-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                  <span className="absolute top-1.5 left-1.5 bg-amber-500 text-white text-[8px] font-bold px-1.5 py-0.5 rounded-full shadow-xs">
                                    {isEn ? 'Featured' : 'Unggulan'}
                                  </span>
                                </div>
                                <h4 className="text-[11px] sm:text-xs font-bold text-[#241A1A] line-clamp-1">
                                  {p.name}
                                </h4>
                                <div className="text-[11px] sm:text-xs font-extrabold text-[#66000E]">
                                  {formatRupiah(p.price)}
                                </div>
                              </div>

                              <button
                                type="button"
                                className="w-full mt-1.5 sm:mt-2 py-1 sm:py-1.5 rounded-xl text-[9px] sm:text-[10px] font-bold bg-[#FAF7F7] hover:bg-[#66000E] text-[#66000E] hover:text-white border border-[#E6DDDA] transition cursor-pointer"
                              >
                                {isEn ? '+ Cart' : '+ Keranjang'}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 6. STORE BENEFITS (RESPONSIVE: STACK ON MOBILE, 3 COLS ON DESKTOP/TABLET) */}
                    {section.id === 'store_benefits' && (
                      <div className={`bg-white border-b border-[#E5E0DD] ${isMobile ? 'p-3.5' : 'p-4 sm:p-6'}`}>
                        <div
                          className={`grid ${
                            isMobile
                              ? 'grid-cols-1 gap-2'
                              : isTablet
                              ? 'grid-cols-3 gap-2.5'
                              : 'grid-cols-3 gap-3.5'
                          }`}
                        >
                          <div className="p-2.5 sm:p-3 rounded-2xl bg-[#FAF7F7] border border-[#E5E0DD] flex items-center gap-2.5 sm:gap-3">
                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#F5E8EA] text-[#66000E] flex items-center justify-center shrink-0">
                              <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-[11px] sm:text-xs font-bold text-[#241A1A] truncate">{isEn ? '100% Authentic Products' : '100% Produk Asli'}</h4>
                              <p className="text-[9px] sm:text-[10px] text-[#706866] truncate">{isEn ? 'MSME quality guarantee' : 'Jaminan kualitas UMKM'}</p>
                            </div>
                          </div>

                          <div className="p-2.5 sm:p-3 rounded-2xl bg-[#FAF7F7] border border-[#E5E0DD] flex items-center gap-2.5 sm:gap-3">
                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#F5E8EA] text-[#66000E] flex items-center justify-center shrink-0">
                              <Truck className="w-4 h-4 sm:w-5 sm:h-5" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-[11px] sm:text-xs font-bold text-[#241A1A] truncate">{isEn ? 'Fast Shipping' : 'Pengiriman Cepat'}</h4>
                              <p className="text-[9px] sm:text-[10px] text-[#706866] truncate">{isEn ? 'Safe delivery across Indonesia' : 'Ekspedisi aman se-Indonesia'}</p>
                            </div>
                          </div>

                          <div className="p-2.5 sm:p-3 rounded-2xl bg-[#FAF7F7] border border-[#E5E0DD] flex items-center gap-2.5 sm:gap-3">
                            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#F5E8EA] text-[#66000E] flex items-center justify-center shrink-0">
                              <HeartHandshake className="w-4 h-4 sm:w-5 sm:h-5" />
                            </div>
                            <div className="min-w-0">
                              <h4 className="text-[11px] sm:text-xs font-bold text-[#241A1A] truncate">{isEn ? 'Trusted Service' : 'Layanan Amanah'}</h4>
                              <p className="text-[9px] sm:text-[10px] text-[#706866] truncate">{isEn ? 'Responsive support via WhatsApp' : 'CS responsif via WA'}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* 7. PRODUCT GRID / COLLECTION (RESPONSIVE GRID) */}
                    {section.id === 'product_grid' && (
                      <div className={`bg-white border-b border-[#E5E0DD] space-y-3 sm:space-y-4 ${isMobile ? 'p-3.5' : 'p-4 sm:p-6'}`}>
                        <div className="flex items-center justify-between">
                          <div>
                            <InlineEditableText
                              tagName="h3"
                              value={opts.heading || (isEn ? 'All Products Catalog' : 'Katalog Semua Produk')}
                              placeholder={isEn ? 'Product Catalog Title' : 'Judul Katalog Produk'}
                              onSave={(newHeading) => handleUpdateOption(sectionKey, { heading: newHeading })}
                              className={`font-bold text-[#241A1A] block ${isMobile ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'}`}
                              isSelected={isSelected}
                            />
                            <p className="text-[10px] sm:text-[11px] text-[#706866]">
                              {isEn ? `${filteredProducts.length} products ready to order` : `${filteredProducts.length} produk siap dipesan`}
                            </p>
                          </div>
                        </div>

                        {filteredProducts.length === 0 ? (
                          <div className="py-8 text-center text-xs text-[#706866] bg-[#FAF7F7] rounded-2xl border border-[#E5E0DD] p-4">
                            {isEn ? 'No products in this category.' : 'Tidak ada produk pada kategori ini.'}
                          </div>
                        ) : (
                          <div
                            className={`grid ${
                              isMobile
                                ? 'grid-cols-2 gap-2.5'
                                : isTablet
                                ? 'grid-cols-3 gap-3'
                                : opts.gridColumns === 2
                                ? 'grid-cols-2 gap-4'
                                : opts.gridColumns === 3
                                ? 'grid-cols-3 gap-4'
                                : 'grid-cols-4 gap-4'
                            }`}
                          >
                            {filteredProducts.map((p) => (
                              <div
                                key={p.id}
                                className="bg-white rounded-2xl border border-[#E5E0DD] p-2 sm:p-2.5 flex flex-col justify-between shadow-2xs hover:shadow-xs transition"
                              >
                                <div className="space-y-1 sm:space-y-1.5">
                                  <div className="relative rounded-xl overflow-hidden aspect-square bg-[#FAF7F7]">
                                      <img
                                        src={p.imageUrl || (p as any).image}
                                        alt={p.name}
                                      className="w-full h-full object-cover"
                                      referrerPolicy="no-referrer"
                                    />
                                    {opts.showStockBadge !== false && (
                                      <span className="absolute bottom-1.5 right-1.5 bg-black/60 backdrop-blur-xs text-white text-[8px] font-semibold px-1.5 py-0.5 rounded">
                                        {isEn ? `Stock ${p.stock}` : `Stok ${p.stock}`}
                                      </span>
                                    )}
                                  </div>
                                  <h4 className="text-[11px] sm:text-xs font-bold text-[#241A1A] line-clamp-1">
                                    {p.name}
                                  </h4>
                                  <div className="text-[11px] sm:text-xs font-extrabold text-[#66000E]">
                                    {formatRupiah(p.price)}
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  className="w-full mt-1.5 sm:mt-2 py-1.5 rounded-xl text-[10px] font-bold bg-[#66000E] text-white hover:bg-[#801010] transition cursor-pointer"
                                  style={{ backgroundColor: primaryAccent }}
                                >
                                  {isEn ? 'Buy Now' : 'Beli Sekarang'}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* 8. PROMOTIONAL BANNER (RESPONSIVE) */}
                    {section.id === 'promo_banner' && (
                      <div
                        className={`text-white relative overflow-hidden flex flex-col items-center justify-center text-center border-b border-[#E5E0DD] ${
                          isMobile ? 'p-4 py-6 space-y-1.5' : isTablet ? 'p-6 py-8 space-y-2' : 'p-6 sm:p-8 space-y-2.5'
                        }`}
                        style={{
                          backgroundColor:
                            opts.backgroundColor === 'amber'
                              ? '#B54708'
                              : opts.backgroundColor === 'dark'
                              ? '#18181B'
                              : primaryAccent,
                        }}
                      >
                        {opts.discountBadge !== undefined && (
                          <span className="text-[9px] sm:text-[10px] font-extrabold px-2.5 py-0.5 rounded-full bg-white text-[#241A1A] shadow-xs">
                            <InlineEditableText
                              value={opts.discountBadge || (isEn ? 'UP TO 50% OFF' : 'DISKON HINGGA 50%')}
                              placeholder={isEn ? 'Discount Badge' : 'Badge Diskon'}
                              onSave={(newBadge) => handleUpdateOption(sectionKey, { discountBadge: newBadge })}
                              className="text-[#241A1A]"
                              isSelected={isSelected}
                            />
                          </span>
                        )}

                        <InlineEditableText
                          tagName="h3"
                          value={opts.heading || (isEn ? 'Today\'s Special Promo Offer' : 'Penawaran Spesial Promo Hari Ini')}
                          placeholder={isEn ? 'Promo Banner Title' : 'Judul Banner Promo'}
                          onSave={(newHeading) => handleUpdateOption(sectionKey, { heading: newHeading })}
                          className={`font-extrabold tracking-tight block ${
                            isMobile ? 'text-sm sm:text-base leading-tight' : 'text-base sm:text-xl'
                          }`}
                          isSelected={isSelected}
                        />

                        <InlineEditableText
                          tagName="p"
                          value={opts.description || (isEn ? 'Get exclusive discounts on your order today.' : 'Dapatkan potongan harga eksklusif untuk pesanan Anda hari ini.')}
                          placeholder={isEn ? 'Promo description...' : 'Deskripsi promo...'}
                          multiline
                          onSave={(newDesc) => handleUpdateOption(sectionKey, { description: newDesc })}
                          className={`text-white/90 block ${isMobile ? 'text-[11px] max-w-xs' : 'text-xs max-w-md'}`}
                          isSelected={isSelected}
                        />

                        <InlineEditableButton
                          label={opts.buttonLabel || (isEn ? 'Claim Promo Now' : 'Klaim Promo Sekarang')}
                          onSaveLabel={(newBtn) => handleUpdateOption(sectionKey, { buttonLabel: newBtn })}
                          className={`mt-1.5 rounded-xl bg-white text-[#241A1A] font-bold text-xs hover:bg-[#FAF7F7] transition shadow-md ${
                            isMobile ? 'w-full py-2' : 'px-5 py-2'
                          }`}
                          isSelected={isSelected}
                        />
                      </div>
                    )}

                    {/* 9. TESTIMONIALS (RESPONSIVE: 1 COL MOBILE, 2 COLS TABLET, 3 COLS DESKTOP) */}
                    {section.id === 'testimonials' && (
                      <div className={`bg-[#FAF7F7] border-b border-[#E5E0DD] space-y-3 ${isMobile ? 'p-3.5' : 'p-4 sm:p-6'}`}>
                        <div className="text-center space-y-1">
                          <div className="inline-flex items-center gap-1 text-amber-500 font-bold text-xs">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            <span className="text-[#241A1A] ml-1 text-[11px]">4.9 / 5.0</span>
                          </div>
                          <InlineEditableText
                            tagName="h3"
                            value={opts.testimonialsTitle || (isEn ? 'Customer Reviews & Satisfaction' : 'Ulasan & Kepuasan Pelanggan')}
                            placeholder={isEn ? 'Testimonials Title' : 'Judul Testimoni'}
                            onSave={(newTitle) => handleUpdateOption(sectionKey, { testimonialsTitle: newTitle })}
                            className={`font-bold text-[#241A1A] block ${isMobile ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'}`}
                            isSelected={isSelected}
                          />
                        </div>

                        <div
                          className={`grid ${
                            isMobile
                              ? 'grid-cols-1 gap-2.5'
                              : isTablet
                              ? 'grid-cols-2 gap-3'
                              : 'grid-cols-3 gap-3.5'
                          }`}
                        >
                          {(opts.testimonialsList || []).slice(0, isMobile ? 2 : 3).map((t, tIdx) => (
                            <div
                              key={t.id || tIdx}
                              className="bg-white p-3 sm:p-3.5 rounded-2xl border border-[#E5E0DD] shadow-2xs space-y-2 flex flex-col justify-between"
                            >
                              <InlineEditableText
                                tagName="p"
                                value={t.comment}
                                placeholder={isEn ? 'Write a buyer\'s testimonial...' : 'Tuliskan testimoni pembeli...'}
                                multiline
                                onSave={(newComment) => {
                                  const updatedList = [...(opts.testimonialsList || [])];
                                  if (updatedList[tIdx]) {
                                    updatedList[tIdx] = { ...updatedList[tIdx], comment: newComment };
                                    handleUpdateOption(sectionKey, { testimonialsList: updatedList });
                                  }
                                }}
                                className="text-[10px] sm:text-[11px] text-[#5A5250] italic leading-relaxed block"
                                isSelected={isSelected}
                              />
                              <div className="pt-2 border-t border-[#FAF7F7] flex items-center justify-between">
                                <div>
                                  <InlineEditableText
                                    tagName="div"
                                    value={t.name}
                                    placeholder={isEn ? 'Buyer Name' : 'Nama Pembeli'}
                                    onSave={(newName) => {
                                      const updatedList = [...(opts.testimonialsList || [])];
                                      if (updatedList[tIdx]) {
                                        updatedList[tIdx] = { ...updatedList[tIdx], name: newName };
                                        handleUpdateOption(sectionKey, { testimonialsList: updatedList });
                                      }
                                    }}
                                    className="font-bold text-[11px] sm:text-xs text-[#241A1A] block"
                                    isSelected={isSelected}
                                  />
                                  <InlineEditableText
                                    tagName="div"
                                    value={t.location}
                                    placeholder={isEn ? 'City / Origin' : 'Kota / Asal'}
                                    onSave={(newLoc) => {
                                      const updatedList = [...(opts.testimonialsList || [])];
                                      if (updatedList[tIdx]) {
                                        updatedList[tIdx] = { ...updatedList[tIdx], location: newLoc };
                                        handleUpdateOption(sectionKey, { testimonialsList: updatedList });
                                      }
                                    }}
                                    className="text-[9px] text-[#A8A09E] block"
                                    isSelected={isSelected}
                                  />
                                </div>
                                <span className="text-[9px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-semibold">
                                  {isEn ? 'Verified' : 'Terverifikasi'}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 10. NEWSLETTER (RESPONSIVE) */}
                    {section.id === 'newsletter' && (
                      <div className={`bg-[#F5E8EA]/40 border-b border-[#E5E0DD] text-center space-y-2 ${isMobile ? 'p-4 py-6' : 'p-5 sm:p-8'}`}>
                        {opts.incentiveBadge !== undefined && (
                          <span className="inline-block text-[9px] sm:text-[10px] font-bold text-[#66000E] bg-white px-2.5 py-0.5 rounded-full border border-[#E6DDDA]">
                            <InlineEditableText
                              value={opts.incentiveBadge || (isEn ? '10% DISCOUNT VOUCHER' : 'VOUCHER DISKON 10%')}
                              placeholder={isEn ? 'Incentive Badge' : 'Badge Insentif'}
                              onSave={(newBadge) => handleUpdateOption(sectionKey, { incentiveBadge: newBadge })}
                              className="text-[#66000E]"
                              isSelected={isSelected}
                            />
                          </span>
                        )}
                        <InlineEditableText
                          tagName="h3"
                          value={opts.newsletterTitle || (isEn ? 'Get Vouchers & Promo Updates' : 'Dapatkan Voucher & Info Promo')}
                          placeholder={isEn ? 'Newsletter Title' : 'Judul Newsletter'}
                          onSave={(newTitle) => handleUpdateOption(sectionKey, { newsletterTitle: newTitle })}
                          className={`font-bold text-[#241A1A] block ${isMobile ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'}`}
                          isSelected={isSelected}
                        />
                        <InlineEditableText
                          tagName="p"
                          value={
                            opts.newsletterSubtitle ||
                            (isEn ? 'Sign up with your email to receive discount news and new products.' : 'Daftarkan email Anda untuk menerima info diskon dan produk terbaru.')
                          }
                          placeholder={isEn ? 'Newsletter subtitle...' : 'Subjudul newsletter...'}
                          multiline
                          onSave={(newSub) => handleUpdateOption(sectionKey, { newsletterSubtitle: newSub })}
                          className="text-[11px] sm:text-xs text-[#706866] max-w-md mx-auto block"
                          isSelected={isSelected}
                        />
                        <div className={`pt-1 ${isMobile ? 'flex flex-col gap-2 w-full max-w-xs mx-auto' : 'flex items-center gap-2 max-w-sm mx-auto'}`}>
                          <input
                            type="email"
                            placeholder={opts.newsletterPlaceholder || (isEn ? 'Enter your email...' : 'Masukkan email Anda...')}
                            className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#E5E0DD] text-xs text-[#241A1A] focus:outline-none"
                          />
                          <InlineEditableButton
                            label={opts.buttonText || (isEn ? 'Sign Up' : 'Daftar')}
                            onSaveLabel={(newBtn) => handleUpdateOption(sectionKey, { buttonText: newBtn })}
                            className={`rounded-xl text-xs font-bold text-white shadow-2xs cursor-pointer shrink-0 ${
                              isMobile ? 'w-full py-2' : 'px-4 py-2'
                            }`}
                            style={{ backgroundColor: primaryAccent }}
                            isSelected={isSelected}
                          />
                        </div>
                      </div>
                    )}

                    {/* 11. STORE INFO / LOCATION (RESPONSIVE) */}
                    {section.id === 'store_info' && (
                      <div className={`bg-white border-b border-[#E5E0DD] ${isMobile ? 'p-3.5' : 'p-4 sm:p-6'}`}>
                        <div
                          className={`bg-[#FAF7F7] rounded-2xl border border-[#E5E0DD] ${
                            isMobile
                              ? 'p-3.5 flex flex-col gap-3'
                              : 'p-3.5 sm:p-4 flex flex-row items-center justify-between gap-3'
                          }`}
                        >
                          <div className="space-y-1">
                            <h4 className="text-xs font-bold text-[#241A1A] flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-[#66000E]" />
                              <span>{opts.heading || (isEn ? 'Store Location & Contact' : 'Lokasi & Kontak Toko')}</span>
                            </h4>
                            <p className="text-[11px] text-[#5A5250]">
                              {opts.address || (store.address ? `${store.address}, ${store.city}` : store.city)}
                            </p>
                            <p className="text-[10px] text-[#706866] flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{opts.openingHours || (isEn ? 'Open Daily: 08:00 - 20:00 WIB' : 'Buka Setiap Hari: 08:00 - 20:00 WIB')}</span>
                            </p>
                          </div>

                        </div>
                      </div>
                    )}

                    {/* 12. FOOTER (RESPONSIVE) */}
                    {section.id === 'footer' && (
                      <footer className={`bg-[#1F1918] text-white text-center space-y-2 ${isMobile ? 'p-3.5 py-6' : 'p-6 sm:p-8'}`}>
                        <div className="font-bold text-sm tracking-tight">{opts.storeName || opts.heading || opts.title || store.name}</div>
                        {(opts.description || store.description) && (
                          <p className="text-xs text-[#A8A09E] max-w-md mx-auto">{opts.description || store.description}</p>
                        )}
                        {(opts.address || opts.email || store.address) && (
                          <div className="text-[11px] text-[#A8A09E] space-y-0.5 pt-1">
                            {(opts.address || store.address) && <p>{opts.address || store.address}</p>}
                            {opts.email && <p><a href={`mailto:${opts.email}`} className="hover:underline">{opts.email}</a></p>}
                          </div>
                        )}
                        <InlineEditableText
                          tagName="p"
                          value={opts.copyrightText || `© ${new Date().getFullYear()} ${opts.storeName || opts.heading || store.name}. All rights reserved.`}
                          placeholder={isEn ? 'Footer copyright text...' : 'Teks Hak Cipta Footer...'}
                          onSave={(newCopy) => handleUpdateOption(sectionKey, { copyrightText: newCopy })}
                          className={`text-[#A8A09E] block max-w-xl mx-auto pt-2 text-[10px]`}
                          isSelected={isSelected}
                        />
                      </footer>
                    )}
                      </>
                    )}
                  </div>
                );
              })
            )}
            {isMobile && renderBottomNavSpacer('h-24')}
          </div>

          {/* Mobile Bottom Navigation Bar (Shown on Mobile device mode) */}
          {/* Kapsul melayang bergaya navigasi bawah landing page. Isinya = Menu Navigasi
              header template (panel kanan) + Keranjang bila ikon keranjang header aktif. */}
          {isMobile && renderBottomNav('frame')}

          {/* Mobile Bottom Home Bar Indicator */}
          {isMobile && (
            <div className="bg-slate-900 py-2 flex items-center justify-center">
              <div className="w-32 h-1 bg-white/40 rounded-full"></div>
            </div>
          )}
        </div>
      </ScaledDeviceFrame>
    </main>
  );
};

/**
 * Kanvas toko (editor & toko live). Menyediakan slug toko untuk keranjang di komponen tema
 * dan notifikasi "berhasil ditambahkan ke keranjang".
 */
export const CenterPreviewCanvas: React.FC<CenterPreviewCanvasProps> = (props) => {
  // Ulasan pelanggan & newsletter belum punya fitur nyata: jangan dirender.
  const filteredSections = (props.sections || []).filter((sec) => !HIDDEN_SECTION_IDS.has(sec.id));
  // Storefront publik: kontak contoh template di opsi section diganti kontak asli toko.
  // Editor tetap menampilkan nilai apa adanya agar merchant melihat apa yang tersimpan.
  const visibleSections = props.isLiveStorefront
    ? filteredSections.map((sec) => {
        if (!sec.options) return sec;
        const options = stripDemoContactOptions(sec.options);
        return options === sec.options ? sec : { ...sec, options };
      })
    : filteredSections;
  // Tema yang sesuai dengan bagian-bagian beranda (koreksi tema aktif yang tidak sinkron). Halaman
  // lain memakai tema dari pemanggil, yang sudah dicocokkan dengan beranda.
  const isHomepage = !props.activePage || props.activePage === 'homepage';
  const effectiveThemeId = isHomepage
    ? resolveThemeForSections(props.activeThemeId, visibleSections.map((sec) => sec.id))
    : props.activeThemeId;
  return (
    <StorefrontContext.Provider value={{ storeSlug: props.store?.slug || '', storeId: props.store?.id || '' }}>
      <CenterPreviewCanvasInner {...props} sections={visibleSections} activeThemeId={effectiveThemeId} />
      <StorefrontToast />
    </StorefrontContext.Provider>
  );
};
