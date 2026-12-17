export interface User {
  id: string;
  name: string;
  email: string;
  phoneWhatsApp: string;
  avatarUrl?: string;
  role: 'merchant' | 'admin' | 'sub_admin' | 'sub_admin_umum' | 'community_admin' | 'sub_admin_produk' | 'buyer';
  communityId?: string;
  communityName?: string;
  baseDomain?: string;
  createdAt: string;
}

export interface Merchant {
  id: string;
  userId: string;
  storeId: string;
  plan: 'free' | 'starter' | 'premium';
  isVerified: boolean;
}

export type StoreSectionType =
  | 'header'
  | 'announcement'
  | 'hero_banner'
  | 'search_category'
  | 'featured_products'
  | 'product_grid'
  | 'promo_banner'
  | 'store_benefits'
  | 'testimonials'
  | 'newsletter'
  | 'store_info'
  | 'footer'
  | 'rich_text'
  | 'image_with_text'
  | 'gallery'
  | 'video'
  | 'product_carousel'
  | 'collection'
  | 'collection_grid'
  | 'product_categories'
  | 'countdown'
  | 'cta'
  | 'reviews'
  | 'brand_logos'
  | 'contact'
  | 'spacer'
  | 'divider'
  | 'columns'
  | 'brand_philosophy'
  | 'editorial_campaign'
  | 'asymmetric_showcase'
  | 'lookbook'
  | 'brand_story'
  | 'journal'
  | 'floating_showcase'
  | 'tech_features'
  | 'product_comparison'
  | 'innovation_cta'
  | 'signature_collection'
  | 'craftsmanship_story'
  | 'private_collection'
  | 'ingredient_story'
  | 'sustainability'
  | 'latest_drop'
  | 'category_tiles'
  | 'limited_release'
  | 'community_board'
  | 'collection_grid';

// ── Block System ─────────────────────────────────────────────
export type SectionBlockType =
  | 'heading'
  | 'text'
  | 'button'
  | 'image'
  | 'badge'
  | 'product_card'
  | 'testimonial_card'
  | 'spacer'
  | 'icon_text';

export interface SectionBlock {
  id: string;
  type: SectionBlockType;
  settings: Record<string, any>;
  order: number;
}

// ── Page System ──────────────────────────────────────────────
export interface ThemePage {
  id: string;
  title: string;
  slug: string;
  sections: StoreSectionConfig[];
}

// ── Global Theme Settings ────────────────────────────────────
export interface GlobalThemeColors {
  primary: string;
  secondary: string;
  background: string;
  surface: string;
  text: string;
  mutedText: string;
  border: string;
}

export interface GlobalThemeTypography {
  headingFont: string;
  bodyFont: string;
  headingSize: 'sm' | 'md' | 'lg' | 'xl';
  bodySize: 'sm' | 'md' | 'lg';
}

export interface GlobalThemeSettings {
  colors: GlobalThemeColors;
  typography: GlobalThemeTypography;
  buttons: {
    radius: 'none' | 'sm' | 'md' | 'lg' | 'full';
    style: 'solid' | 'outline' | 'ghost';
  };
  cards: {
    radius: 'none' | 'sm' | 'md' | 'lg';
    shadow: 'none' | 'sm' | 'md' | 'lg';
    border: boolean;
  };
  layout: {
    contentWidth: 'narrow' | 'normal' | 'wide' | 'full';
    sectionSpacing: 'compact' | 'normal' | 'spacious';
  };
}

// ── Complete Theme Template Definition ───────────────────────
export interface ThemeTemplate {
  id: string;
  name: string;
  category: string;
  categories: string[];
  description: string;
  thumbnailUrl: string;
  badge?: 'free' | 'premium' | 'new';
  designTraits: string[];
  globalSettings: GlobalThemeSettings;
  pages: ThemePage[];
  fontFamily: string;
  primaryAccent: string;
  bannerUrl: string;
  tagline: string;
  /** Legacy sections array for backward compat with existing StoreSectionConfig[] */
  sections: StoreSectionConfig[];
}

export interface TestimonialItem {
  id: string;
  name: string;
  location: string;
  comment: string;
  rating: number;
}

export interface NavMenuItem {
  id: string;
  label: string;
  href: string;
  isExternal?: boolean;
}

export interface StoreSectionOptions {
  // Content
  heading?: string;
  subheading?: string;
  description?: string;
  badgeText?: string;
  buttonLabel?: string;
  buttonLink?: string;
  secondaryButtonLabel?: string;
  secondaryButtonLink?: string;

  // Media & Style
  imageUrl?: string;
  overlayOpacity?: number; // 0 - 100
  textAlignment?: 'left' | 'center' | 'right';
  sectionHeight?: 'compact' | 'normal' | 'tall';
  bannerStyle?: 'compact' | 'normal' | 'minimal' | 'split' | 'full' | 'editorial' | 'typographic' | 'organic' | 'campaign' | string;
  backgroundColor?: 'default' | 'white' | 'brand' | 'dark' | 'amber' | 'neutral' | string;
  textColor?: 'light' | 'dark' | string;
  layout?: 'grid' | 'masonry' | 'asymmetric' | 'carousel' | string;

  // Appearance & Positioning (Shopify Style)
  contentPosition?: 'top-left' | 'top-center' | 'top-right' | 'middle-left' | 'middle-center' | 'middle-right' | 'bottom-left' | 'bottom-center' | 'bottom-right' | 'left' | 'center' | 'right' | string;
  animation?: 'none' | 'fade-in' | 'slide-up' | 'zoom-in';
  colorScheme?: 'scheme-1' | 'scheme-2' | 'scheme-3' | 'scheme-4' | 'scheme-5';
  enableContainer?: boolean;
  
  // Mobile Layout
  mobileStackImages?: boolean;
  mobileAlignment?: 'left' | 'center' | 'right';
  mobileContainer?: boolean;

  // Advanced & Custom Spacing
  customCss?: string;
  paddingTop?: number;
  paddingBottom?: number;

  // Announcement
  announcementText?: string;
  announcementLink?: string;
  showIcon?: boolean;

  // Products & Catalog Options
  featuredTitle?: string;
  featuredSubtitle?: string;
  productCount?: number;
  gridColumns?: number; // 2, 3, 4, 5, 6
  tabletColumns?: number; // 1, 2, 3
  mobileColumns?: number; // 1, 2
  layoutType?: 'grid' | 'horizontal' | 'featured' | string;
  imageRatio?: '1:1' | '4:3' | '16:9' | 'auto' | string;
  cardStyle?: 'standard' | 'border' | 'shadow' | 'minimal' | 'flat' | string;
  selectedCategoryId?: string;
  selectedProductIds?: string[];
  sortOrder?: 'default' | 'price-asc' | 'price-desc' | 'name-asc' | 'newest' | string;
  
  // Product Card Display Toggles
  showPrice?: boolean;
  showCategory?: boolean;
  showRating?: boolean;
  showAddToCart?: boolean;
  showQuickView?: boolean;
  showWishlist?: boolean;
  showStockBadge?: boolean;
  showBadge?: boolean;
  showCategoryTabs?: boolean;
  showSearchBar?: boolean;

  // Category Section
  categoryCount?: number;
  categoryColumns?: number;
  categoryLayout?: 'tiles' | 'cards' | 'circles' | string;
  selectedCategoryIds?: string[];

  // Promo Banner
  discountBadge?: string;
  highlightText?: string;

  // Testimonials & Reviews
  testimonialsTitle?: string;
  testimonialsList?: TestimonialItem[];
  testimonialLayout?: 'grid' | 'carousel' | string;

  // Newsletter & CTA
  newsletterTitle?: string;
  newsletterSubtitle?: string;
  newsletterPlaceholder?: string;
  incentiveBadge?: string;
  buttonText?: string;

  // Header / Navbar
  stickyHeader?: boolean;
  headerStyle?: 'standard' | 'brand' | 'minimal' | 'transparent' | string;
  headerLayout?: 'standard' | 'centered' | 'minimal' | string;
  showLogo?: boolean;
  showTagline?: boolean;
  showNavMenu?: boolean;
  navMenuType?: 'landing_style' | 'categories' | 'custom';
  navMenuItems?: NavMenuItem[];
  showCartBadge?: boolean;
  showWhatsAppButton?: boolean;
  showProfileIcon?: boolean;

  // Footer
  copyrightText?: string;
  showSocialLinks?: boolean;
  footerColumns?: number;

  // Custom Theme Properties
  [key: string]: any;
}

export interface StoreSectionConfig {
  key?: string;
  id: StoreSectionType;
  title?: string;
  subtitle?: string;
  isVisible: boolean;
  order?: number;
  options?: StoreSectionOptions;
  blocks?: SectionBlock[];
}

export interface StoreLayoutSettings {
  sections?: StoreSectionConfig[];
  primaryAccent?: string;
  themeStyle?: 'minimal' | 'modern' | 'compact' | string;
  activeThemeId?: string;
  globalThemeSettings?: GlobalThemeSettings;
  pages?: ThemePage[];
  activePage?: string;
  activeTemplateId?: string;
  planExpiresAt?: string;
  planSubscribedAt?: string;
  [key: string]: any;
}

export interface StorePaymentConfig {
  enableCod: boolean;
  codInstructions?: string;
  enableManualTransfer: boolean;
  manualQrisImageUrl?: string;
  manualBankName?: string;
  manualBankAccountNumber?: string;
  manualBankAccountHolder?: string;
  manualInstructions?: string;
  enablePaymentGateway: boolean;
  gatewayProvider?: 'midtrans' | 'duitku';
}

export interface Store {
  id: string;
  merchantId?: string;
  /** Komunitas utama (stores.community_id). */
  communityId?: string;
  communityName?: string;
  /** Komunitas tambahan (tabel store_communities), di luar komunitas utama. */
  extraCommunityIds?: string[];
  baseDomain?: string;
  paymentConfig?: StorePaymentConfig;

  name: string;
  slug: string;
  tagline: string;
  description: string;
  logoUrl: string;
  bannerUrl: string;
  phoneWhatsApp: string;
  city: string;
  province?: string;
  district?: string;
  subdistrict?: string;
  village?: string;
  addressDetail?: string;
  postalCode?: string;
  address: string;
  latitude?: number;
  longitude?: number;
  category: string;
  currency: string;
  balance: number;
  plan?: 'free' | 'personal' | 'community' | 'corporate' | 'startup' | 'starter' | 'premium' | string;
  planExpiresAt?: string;
  planSubscribedAt?: string;
  isPublished?: boolean;
  isSuspended?: boolean;
  themeColor?: string;
  layoutSettings?: StoreLayoutSettings;
  customDomain?: string;
  domainType?: 'random' | 'custom';
  domainStatus?: 'connected' | 'pending' | 'error';
  onboarding: {
    storeNameSet: boolean;
    productUploaded: boolean;
    paymentConnected: boolean;
  };
  createdAt: string;
}

export type ProductStatus = 'Tersedia' | 'Hampir Habis' | 'Habis' | 'Nonaktif';

export interface ProductVariant {
  id: string;
  name: string;
  priceModifier?: number;
  stock: number;
}

export interface Product {
  id: string;
  storeId: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  originalPrice?: number;
  stock: number;
  category: string;
  imageUrl: string;
  images?: string[];
  status: ProductStatus;
  sku?: string;
  weightGrams?: number;
  variants?: ProductVariant[];
  dimensions?: {
    length?: number;
    width?: number;
    height?: number;
  };
  seoTitle?: string;
  seoDescription?: string;
  isFeatured?: boolean;
  salesCount?: number;
  createdAt: string;
}

export type PaymentStatus = 'Sudah Dibayar' | 'Belum Dibayar' | 'Gagal';
export type ShippingStatus = 'Baru' | 'Diproses' | 'Dikirim' | 'Selesai' | 'Dibatalkan' | 'ready_to_ship';
export type CourierType = 'J&T' | 'JNE' | 'SiCepat' | 'GoSend';
export type ShippingMethod = 'pickup' | 'drop_off';
export type PaymentMethod = 'QRIS' | 'BCA_VA' | 'MANDIRI_VA' | 'STRIPE' | 'COD' | string;

export interface ShippingBranch {
  id: string;
  storeId?: string;
  store_id?: string;
  branchName?: string;
  branch_name?: string;
  picName?: string;
  pic_name?: string;
  picPhone?: string;
  pic_phone?: string;
  address: string;
  subdistrict?: string;
  city: string;
  province: string;
  postalCode?: string;
  postal_code?: string;
  isDefault?: boolean;
  is_default?: boolean;
  isActive?: boolean;
  is_active?: boolean;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  updated_at?: string;
}

export interface BiteshipRateOption {
  courier_name: string;
  courier_code: string;
  courier_service_name: string;
  courier_service_code: string;
  tier: string;
  description: string;
  service_type: string;
  shipping_type: string;
  price: number;
  etd: string;
  badge?: string;
  /** Tanda tangan server atas tarif ini (dari /api/shipping/quote); wajib saat membuat pesanan. */
  quote?: string;
}

export interface AvailableCourier {
  courier_name: string;
  courier_code: string;
  courier_service_name: string;
  courier_service_code: string;
  available_for_drop_off: boolean;
  available_for_pickup: boolean;
  tier?: string;
  description?: string;
}

export interface CreateShipmentPayload {
  order_id: string;
  delivery_type: ShippingMethod;
  pickup_time?: string;
  courier_code?: string;
  courier_service?: string;
}

export interface CreateShipmentResult {
  success: boolean;
  tracking_number: string;
  shipping_label_url: string;
  status: string;
  message?: string;
  /** false bila jadwal jemput ditolak kurir dan resi dipesan untuk dijemput secepatnya. */
  pickup_scheduled?: boolean;
}

export interface OrderItem {
  productId: string;
  productName: string;
  productImage: string;
  price: number;
  quantity: number;
  subtotal: number;
  variantName?: string;
}

export interface Order {
  id: string;
  storeId: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerAddress: string;
  customerProvince?: string;
  customerCity: string;
  customerDistrict?: string;
  customerPostalCode?: string;
  items: OrderItem[];
  subtotal: number;
  shippingCost: number;
  discount: number;
  /** Kode voucher yang dipakai pembeli; potongannya dihitung server (place_order). */
  voucherCode?: string;
  grandTotal: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  /** Waktu pembeli menekan "Saya Sudah Bayar" (QRIS / transfer langsung), menunggu dicek merchant. */
  paymentConfirmedAt?: string;
  /** URL CDN foto bukti transfer yang diunggah pembeli (QRIS / transfer langsung). */
  paymentProofUrl?: string;
  /** Waktu pembayaran dinyatakan lunas (gateway / ditandai penjual). */
  paidAt?: string;
  courier: CourierType;
  courierCode?: string;
  courierService?: string;
  originBranchId?: string;
  /** Token tarif ongkir bertanda tangan server; hanya dipakai saat membuat pesanan. */
  shippingQuote?: string;
  shippingMethod?: ShippingMethod;
  resiNumber?: string;
  trackingNumber?: string;
  shippingOrderId?: string;
  shippingLabelUrl?: string;
  cancelledAt?: string;
  cancelReason?: string;
  /** 'system' = dibatalkan otomatis karena batas bayar 24 jam habis. */
  cancelledBy?: 'buyer' | 'merchant' | 'system';
  pickupTime?: string;
  destinationAddress?: string;
  destinationPostalCode?: string;
  totalWeight?: number;
  shippingStatus: ShippingStatus;
  createdAt: string;
  shippedAt?: string;
  updatedAt?: string;
  notes?: string;
}

export interface Integration {
  id: string;
  type: 'payment' | 'shipping';
  provider: 'midtrans' | 'stripe' | 'qris' | 'jnt' | 'jne' | 'sicepat' | 'gosend' | 'anteraja' | 'biteship';
  name: string;
  logo: string;
  description: string;
  isConnected: boolean;
  isPopular?: boolean;
  statusText?: string;
  config?: {
    apiKey?: string;
    merchantId?: string;
    clientKey?: string;
    environment?: 'sandbox' | 'production';
    originCity?: string;
    // Operational shipping preferences (Biteship Aggregator)
    enabledServices?: string[];
    autoInsurance?: boolean;
    defaultHandoff?: 'pickup' | 'drop_off';
  };
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedVariant?: ProductVariant;
  variantName?: string;
}

export type ViewMode = 'landing' | 'merchant-desktop' | 'merchant-mobile' | 'storefront' | 'storefront-live' | 'storefront-phone' | 'admin';
export type MerchantTab =
  | 'beranda'
  | 'produk'
  | 'pesanan'
  | 'layout'
  | 'domain'
  | 'pembayaran'
  | 'pengiriman'
  | 'pengaturan'
  | 'profil'
  | 'integrasi'
  | 'tiket'
  | 'pesan'
  | 'voucher'
  | 'komunitas';

export type TimeFilter = 'Hari Ini' | '7 Hari' | '30 Hari' | 'Tahun Ini';

export interface SalesAnalytics {
  period: TimeFilter;
  totalSales: number;
  salesGrowth: number;
  orderCount: number;
  averageOrderValue: number;
  chartData: {
    label: string;
    sales: number;
    orders: number;
  }[];
}

export interface WithdrawalRequest {
  id: string;
  storeId: string;
  storeName: string;
  storeLogo?: string;
  amount: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  processedAt?: string;
  /** Biaya transfer yang dipotong (platform_settings.payout_bank_fee saat pengajuan). */
  feeAmount?: number;
  /** Nominal yang ditransfer ke rekening merchant (amount - feeAmount). */
  netAmount?: number;
  /** URL bukti transfer yang diunggah super admin saat menyetujui. */
  proofUrl?: string;
  /** Catatan admin (wajib saat menolak). */
  adminNote?: string;
}

export interface WalletTransaction {
  id: string;
  storeId: string;
  type: 'income' | 'withdrawal';
  title: string;
  amount: number;
  referenceId?: string;
  status: 'completed' | 'pending' | 'rejected';
  createdAt: string;
}

export interface AdminPlatformStats {
  totalStores: number;
  activeStores: number;
  totalGmv: number;
  totalRevenueFee: number;
  proSubscribers: number;
  pendingWithdrawalsCount: number;
  pendingWithdrawalsAmount: number;
}

export interface PlatformSettings {
  paymentGatewayEnabled?: boolean;
  // Midtrans Payment Gateway (Legacy)
  midtransEnvironment: 'sandbox' | 'production';
  midtransMerchantId: string;
  midtransClientKey: string;
  midtransServerKey: string;


  // Duitku Payment Gateway
  duitkuEnvironment?: 'sandbox' | 'production';
  duitkuMerchantCode?: string;
  duitkuApiKey?: string;


  // Biteship / RajaOngkir Courier API
  biteshipEnabled: boolean;
  biteshipApiKey: string;
  biteshipOriginCity: string;

  // WhatsApp Gateway API
  waGatewayEnabled: boolean;
  waGatewayApiKey: string;
  waSenderPhone: string;

  // Platform Commission & Payout Rules
  platformFeePercent: number;
  payoutMinAmount: number;
  payoutBankFee: number;
  autoApprovePayoutUnder: number;
  maintenanceMode: boolean;

  // Logo platform (URL CDN); kosong = logo bawaan
  logoUrl?: string;
  logoIconUrl?: string;
  // Gambar QRIS platform untuk pembayaran invoice domain (URL CDN); kosong = belum diatur
  domainQrisUrl?: string;
}

export interface BillingPlan {
  id: string;
  name: string;
  slug: string;
  tagline: string;
  priceMonthly: number;
  priceYearly: number;
  hostingPriceYearly?: number;
  cmsPriceYearly?: number;
  badge?: string;
  features: string[];
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Community {
  id: string;
  name: string;
  slug: string;
  description?: string;
  subAdminName?: string;
  subAdminEmail?: string;
  subAdminPhone?: string;
  coordinatorName: string;
  coordinatorEmail: string;
  coordinatorPhone: string;
  turnoverFeePercent: number; // Persentase tagihan omset (contoh: 2.5%)
  logoUrl?: string;
  baseDomain?: string;
  status: 'active' | 'pending' | 'inactive';
  merchantCount?: number;
  totalTurnover?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface CommunityTurnoverInvoice {
  id: string;
  communityId: string;
  communityName: string;
  invoiceNumber: string;
  period: string; // misal 'Oktober 2026'
  totalTurnover: number;
  feePercent: number;
  totalBilled: number;
  status: 'unpaid' | 'paid';
  dueDate: string;
  paidAt?: string;
  createdAt: string;
}

export interface BillingSubscription {
  id: string;
  storeId: string;
  storeName?: string;
  planId: string;
  planName: string;
  cycle: 'monthly' | 'yearly';
  amount: number;
  status: 'paid' | 'pending' | 'expired' | 'failed' | 'cancelled';
  orderId?: string;
  paymentMethod: string;
  invoiceNumber: string;
  paidAt: string;
  expiresAt?: string;
  createdAt: string;
}
