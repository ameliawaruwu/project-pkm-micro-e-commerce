import SearchableSelect from '../../components/common/SearchableSelect';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ThemeSchema } from '../schema';
import { Product, OrderItem, Order, BiteshipRateOption } from '../../types';
import { HeaderSection } from '../sections/HeaderSection';
import { FooterSection } from '../sections/FooterSection';
import { ThemeRegistry } from '../ThemeRegistry';
import { useStoreChromeOptions } from './storeChrome';
import {
  Check,
  CreditCard,
  Truck,
  ShieldCheck,
  Loader2,
  Lock,
  ChevronDown,
  ArrowLeft,
  Package,
  Info,
  AlertCircle,
  Clock,
  Sparkles,
  MapPin,
  Banknote,
  QrCode,
  Copy,
  MessageCircle,
  ExternalLink,
} from 'lucide-react';
import { orderService } from '../../services/orderService';
import { getPaymentDeadline, PAYMENT_WINDOW_HOURS } from '../../utils/orderPaymentDeadline';
import { cartService } from '../../services/cartService';
import { openPaymentTab } from '../../services/kroomoneyService';
import { KroomoneyMethodPicker, KroomoneyPayPanel, useKroomoneyMethods } from '../../components/payment/KroomoneyPayment';
import { getDeviceClass } from '../../utils/responsivePreview';
import { shippingService, INDONESIAN_CITIES } from '../../services/shippingService';
import { wilayahService, WilayahItem, PostalCodeItem } from '../../services/wilayahService';
import { useLanguage } from '../../contexts/LanguageContext';
import { customerService } from '../../services/customerService';
import { useCheckoutVoucher, CheckoutVoucherBox } from '../../components/storefront/CheckoutVoucherBox';

interface CheckoutPageProps {
  themeData?: ThemeSchema;
  themeId?: string;
  store?: any;
  products?: Product[];
  onNavigate?: (pageId: string) => void;
  deviceMode?: 'desktop' | 'tablet' | 'mobile';
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  themeData,
  themeId: propThemeId,
  store,
  products = [],
  onNavigate,
  deviceMode,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const activeThemeId = propThemeId || themeData?.themeId || store?.layoutSettings?.activeThemeId || 'minimalist';
  const isMobile = deviceMode ? deviceMode === 'mobile' : undefined;
  const isTablet = deviceMode ? deviceMode === 'tablet' : undefined;
  const formGridColsClass = getDeviceClass(isMobile, isTablet, {
    mobile: 'grid-cols-1',
    tablet: 'grid-cols-2',
    desktop: 'grid-cols-2',
    fallback: 'grid-cols-1 sm:grid-cols-2',
  });
  const settings = themeData?.settings || {
    backgroundColor: '#FFFFFF',
    textColor: '#1A1A1A',
    primaryColor: '#1A1A1A',
    fontFamily: 'sans-serif',
  };

  // 1. Customer contact state - Starts empty so buyer fills in their own details
  // Isi awal dari Profil Saya (jika pelanggan pernah menyimpannya di perangkat ini).
  const savedCustomer = useMemo(() => customerService.getSavedInfo(), []);
  const [customerName, setCustomerName] = useState(() => String(savedCustomer?.name ?? ''));
  const [customerEmail, setCustomerEmail] = useState(() => String(savedCustomer?.email ?? ''));
  const [customerPhone, setCustomerPhone] = useState(() => String(savedCustomer?.phoneWhatsApp ?? ''));

  // 2. Hierarchical Address state: Province -> Regency/City -> District -> Village -> Postal Code
  const [provinces, setProvinces] = useState<WilayahItem[]>([]);
  const [selectedProvinceId, setSelectedProvinceId] = useState('');
  const [selectedProvinceName, setSelectedProvinceName] = useState('');
  const [isLoadingProvinces, setIsLoadingProvinces] = useState(false);

  const [regencies, setRegencies] = useState<WilayahItem[]>([]);
  const [selectedRegencyId, setSelectedRegencyId] = useState('');
  const [selectedRegencyName, setSelectedRegencyName] = useState('');
  const [isLoadingRegencies, setIsLoadingRegencies] = useState(false);

  const [districts, setDistricts] = useState<WilayahItem[]>([]);
  const [selectedDistrictId, setSelectedDistrictId] = useState('');
  const [selectedDistrictName, setSelectedDistrictName] = useState('');
  const [isLoadingDistricts, setIsLoadingDistricts] = useState(false);

  const [villages, setVillages] = useState<WilayahItem[]>([]);
  const [selectedVillageId, setSelectedVillageId] = useState('');
  const [selectedVillageName, setSelectedVillageName] = useState('');
  const [isLoadingVillages, setIsLoadingVillages] = useState(false);

  const [postalCodes, setPostalCodes] = useState<PostalCodeItem[]>([]);
  const [selectedPostalCode, setSelectedPostalCode] = useState('');
  const [isLoadingPostalCodes, setIsLoadingPostalCodes] = useState(false);

  // Detailed address & notes
  const [detailedAddress, setDetailedAddress] = useState(() => String(savedCustomer?.address ?? ''));
  const [addressNotes, setAddressNotes] = useState('');

  // 3. Couriers & Rates state
  const [availableRates, setAvailableRates] = useState<BiteshipRateOption[]>([]);
  const [selectedRate, setSelectedRate] = useState<BiteshipRateOption | null>(null);
  const [isLoadingRates, setIsLoadingRates] = useState(false);
  const [ratesError, setRatesError] = useState('');

  // 4. Payment state — semua pembayaran pembeli lewat Kroomoney (kode metode dari Kroomoney).
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>('');
  const [paymentTab, setPaymentTab] = useState<Window | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<Order | null>(null);

  // Cart / sample items
  const cartItemsFromStorage = store?.slug ? cartService.getCart(store.slug) : [];
  const sampleItems = cartItemsFromStorage.length > 0
    ? cartItemsFromStorage.map((ci) => ({
        id: ci.product.id,
        name: ci.product.name,
        price: ci.product.price,
        quantity: ci.quantity,
        // Produk dari kartu tema (CmsProduct) menyimpan gambar di `image`, bukan `imageUrl`.
        imageUrl: ci.product.imageUrl || (ci.product as any).image || ci.product.images?.[0],
        weightGrams: ci.product.weightGrams || 350,
      }))
    : deviceMode === undefined
    ? [] // Toko publik: keranjang kosong tetap kosong, jangan isi produk contoh.
    : products.length > 0
    ? products.slice(0, 2).map((p) => ({
        id: p.id,
        name: p.name,
        price: p.price,
        quantity: 1,
        imageUrl: p.imageUrl,
        weightGrams: p.weightGrams || 350,
      }))
    : [
        {
          id: '1',
          name: 'Produk Unggulan 1',
          price: 150000,
          quantity: 1,
          imageUrl: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop',
          weightGrams: 350,
        },
        {
          id: '2',
          name: 'Produk Unggulan 2',
          price: 95000,
          quantity: 1,
          imageUrl: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=800&auto=format&fit=crop',
          weightGrams: 350,
        },
      ];

  const subtotal: number = sampleItems.reduce((acc, item) => acc + Number(item.price || 0) * (item.quantity || 1), 0);
  const totalWeightGrams: number = Math.max(250, sampleItems.reduce((acc, item) => acc + (item.quantity || 1) * (item.weightGrams || 350), 0));

  // Load provinces on initial render
  useEffect(() => {
    let isMounted = true;
    const fetchProvinces = async () => {
      setIsLoadingProvinces(true);
      try {
        const data = await wilayahService.getProvinces();
        if (isMounted) {
          setProvinces(data);
        }
      } catch (err) {
        console.warn('Failed to load provinces:', err);
      } finally {
        if (isMounted) setIsLoadingProvinces(false);
      }
    };
    fetchProvinces();
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch courier rates when postal code changes
  const fetchBiteshipRates = async (postalCodeToUse: string) => {
    const destCode = (postalCodeToUse || '').trim();
    if (!destCode) {
      setAvailableRates([]);
      setSelectedRate(null);
      return;
    }
    setIsLoadingRates(true);
    setRatesError('');

    try {
      // Tarif dihitung & ditandatangani server (berat dari data produk), agar ongkir pesanan
      // tidak bisa diubah dari browser.
      const result = await shippingService.getCheckoutRates({
        storeId: store?.id || '',
        items: sampleItems.map((s) => ({ productId: s.id, quantity: s.quantity || 1 })),
        destinationPostalCode: destCode,
        fallbackWeightGrams: totalWeightGrams,
      });

      if (result.error) {
        setRatesError(result.error);
        setAvailableRates([]);
        setSelectedRate(null);
      } else if (result.rates && result.rates.length > 0) {
        setAvailableRates(result.rates);
      } else {
        setRatesError(isEn ? 'No courier services are available for this area.' : 'Tidak ada layanan kurir yang tersedia untuk area ini.');
        setAvailableRates([]);
        setSelectedRate(null);
      }
    } catch (err: any) {
      console.warn('[Checkout] Failed to fetch rates:', err);
      setRatesError(isEn ? 'Failed to load automatic courier rates.' : 'Gagal memuat tarif kurir otomatis.');
      setAvailableRates([]);
      setSelectedRate(null);
    } finally {
      setIsLoadingRates(false);
    }
  };

  // Kurir yang tampil sudah disaring server sesuai kurir aktif toko (stores.shipping_couriers).
  const displayedRates = availableRates;

  // Keep selectedRate valid whenever displayedRates change
  useEffect(() => {
    if (displayedRates.length > 0) {
      const matched = displayedRates.find(
        (r) =>
          selectedRate &&
          r.courier_code === selectedRate.courier_code &&
          r.courier_service_code === selectedRate.courier_service_code
      );
      if (!matched) {
        setSelectedRate(displayedRates[0]);
      }
    } else {
      setSelectedRate(null);
    }
  }, [displayedRates]);

  // Voucher promo: perkiraan potongan dari database (preview_store_voucher); potongan final
  // dihitung ulang oleh place_order saat pesanan dibuat.
  const voucher = useCheckoutVoucher(
    store?.id,
    sampleItems.map((s) => ({ productId: s.id, quantity: s.quantity || 1 })),
    subtotal
  );
  const discountAmount = voucher.discount;
  const shippingFee = selectedRate ? selectedRate.price : 0;
  const total = subtotal - discountAmount + shippingFee;
  const cartTotal = total;

  // Metode pembayaran online dari Kroomoney (biaya dihitung untuk total saat ini).
  const kmMethods = useKroomoneyMethods({
    amount: total,
    enabled: sampleItems.length > 0 && total > 0,
    exclude: store?.paymentConfig?.disabledGatewayMethods,
  });
  const selectedMethod = kmMethods.methods.find((m) => m.code === selectedPaymentId) || null;

  // Jaga agar metode terpilih selalu ada di daftar.
  useEffect(() => {
    if (kmMethods.methods.length > 0 && !kmMethods.methods.some((m) => m.code === selectedPaymentId)) {
      setSelectedPaymentId(kmMethods.methods[0].code);
    }
  }, [kmMethods.methods, selectedPaymentId]);

  // Cascading Address Selection Handlers
  const handleProvinceChange = async (provId: string) => {
    setSelectedProvinceId(provId);
    const matched = provinces.find((p) => p.id === provId);
    setSelectedProvinceName(matched?.name || '');

    // Reset dependent levels
    setSelectedRegencyId('');
    setSelectedRegencyName('');
    setRegencies([]);

    setSelectedDistrictId('');
    setSelectedDistrictName('');
    setDistricts([]);

    setSelectedVillageId('');
    setSelectedVillageName('');
    setVillages([]);

    setSelectedPostalCode('');
    setPostalCodes([]);
    setAvailableRates([]);
    setSelectedRate(null);

    if (!provId) return;

    setIsLoadingRegencies(true);
    try {
      const data = await wilayahService.getRegencies(provId);
      setRegencies(data);
    } catch (err) {
      console.warn('Failed to load regencies:', err);
    } finally {
      setIsLoadingRegencies(false);
    }
  };

  const handleRegencyChange = async (regId: string) => {
    setSelectedRegencyId(regId);
    const matched = regencies.find((r) => r.id === regId);
    setSelectedRegencyName(matched?.name || '');

    // Reset dependent levels
    setSelectedDistrictId('');
    setSelectedDistrictName('');
    setDistricts([]);

    setSelectedVillageId('');
    setSelectedVillageName('');
    setVillages([]);

    setSelectedPostalCode('');
    setPostalCodes([]);
    setAvailableRates([]);
    setSelectedRate(null);

    if (!regId) return;

    setIsLoadingDistricts(true);
    try {
      const data = await wilayahService.getDistricts(regId);
      setDistricts(data);
    } catch (err) {
      console.warn('Failed to load districts:', err);
    } finally {
      setIsLoadingDistricts(false);
    }
  };

  const handleDistrictChange = async (distId: string) => {
    setSelectedDistrictId(distId);
    const matched = districts.find((d) => d.id === distId);
    setSelectedDistrictName(matched?.name || '');

    // Reset dependent levels
    setSelectedVillageId('');
    setSelectedVillageName('');
    setVillages([]);

    setSelectedPostalCode('');
    setPostalCodes([]);
    setAvailableRates([]);
    setSelectedRate(null);

    if (!distId) return;

    setIsLoadingVillages(true);
    try {
      const data = await wilayahService.getVillages(distId);
      setVillages(data);
    } catch (err) {
      console.warn('Failed to load villages:', err);
    } finally {
      setIsLoadingVillages(false);
    }
  };

  const handleVillageChange = async (vilId: string) => {
    setSelectedVillageId(vilId);
    const matched = villages.find((v) => v.id === vilId);
    const vName = matched?.name || '';
    setSelectedVillageName(vName);

    // Reset postal code & shipping rates
    setSelectedPostalCode('');
    setPostalCodes([]);
    setAvailableRates([]);
    setSelectedRate(null);

    if (!vilId || !vName) return;

    setIsLoadingPostalCodes(true);
    try {
      let list = await wilayahService.getPostalCodes(vName, selectedDistrictName, selectedRegencyName);
      if (!list || list.length === 0) {
        list = await wilayahService.getPostalCodes('', selectedDistrictName, selectedRegencyName);
      }
      if (!list || list.length === 0) {
        const single = await wilayahService.findPostalCode(vName, selectedDistrictName, selectedRegencyName);
        if (single?.code) {
          list = [{ code: single.code, village: vName, district: selectedDistrictName, isExact: true }];
        }
      }
      if (!list || list.length === 0) {
        const cleanRegency = (selectedRegencyName || '').toLowerCase().replace(/^(kabupaten|kota)\s+/i, '');
        const cityMatch = INDONESIAN_CITIES.find(
          (c) =>
            c.name.toLowerCase().includes(cleanRegency) ||
            cleanRegency.includes(c.name.toLowerCase())
        );
        if (cityMatch?.postalCode) {
          list = [{ code: cityMatch.postalCode, village: vName, district: selectedDistrictName, isExact: true }];
        }
      }

      setPostalCodes(list || []);
      if (list && list.length > 0) {
        setSelectedPostalCode(list[0].code);
        fetchBiteshipRates(list[0].code);
      }
    } catch (err) {
      console.warn('Failed to load postal codes:', err);
    } finally {
      setIsLoadingPostalCodes(false);
    }
  };

  const handlePostalCodeChange = (code: string) => {
    setSelectedPostalCode(code);
    if (code) {
      fetchBiteshipRates(code);
    } else {
      setAvailableRates([]);
      setSelectedRate(null);
    }
  };

  // Pesanan gateway yang sudah dibuat (belum lunas) dipakai ulang bila pembeli mencoba bayar lagi
  // tanpa mengubah keranjang/ongkir, agar tidak tercipta pesanan ganda.
  const pendingGatewayOrderRef = useRef<{ key: string; order: Order } | null>(null);

  const createOrderRecord = async (methodDesc: string): Promise<Order> => {
    const orderItems: OrderItem[] = sampleItems.map((s) => ({
      productId: s.id,
      productName: s.name,
      productImage: s.imageUrl,
      price: s.price,
      quantity: s.quantity || 1,
      subtotal: s.price * (s.quantity || 1),
    }));

    const courierDisplayName = selectedRate
      ? `${selectedRate.courier_name} (${selectedRate.courier_service_name})`
      : 'Pengiriman Standar';

    const fullAddressParts = [
      detailedAddress.trim(),
      addressNotes.trim() ? `(Patokan / Catatan: ${addressNotes.trim()})` : '',
      `Kel. ${selectedVillageName}`,
      `Kec. ${selectedDistrictName}`,
      selectedRegencyName,
      selectedProvinceName,
      selectedPostalCode ? `Kode Pos ${selectedPostalCode}` : '',
    ].filter(Boolean);

    const formattedFullAddress = fullAddressParts.join(', ');

    return orderService.createOrder({
      storeId: store?.id || '',
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim() || undefined,
      customerAddress: formattedFullAddress,
      customerCity: selectedRegencyName || 'Indonesia',
      customerPostalCode: selectedPostalCode || undefined,
      items: orderItems,
      subtotal,
      shippingCost: shippingFee,
      discount: discountAmount,
      voucherCode: voucher.code,
      grandTotal: total,
      paymentMethod: methodDesc as any,
      paymentStatus: 'Belum Dibayar',
      courier: (selectedRate?.courier_code?.toUpperCase() || 'KURIR') as any,
      courierCode: selectedRate?.courier_code || 'kurir',
      courierService: selectedRate ? `${selectedRate.courier_service_name} • ${selectedRate.etd}` : 'Reguler',
      shippingQuote: selectedRate?.quote,
      shippingStatus: 'Baru',
      notes: `Alamat: ${formattedFullAddress}. Kurir: ${courierDisplayName}. Ongkir: Rp ${shippingFee.toLocaleString('id-ID')}`,
    });
  };

  /** Tampilkan halaman selesai. Saldo toko tidak lagi ditambah dari browser (server yang mengurus). */
  const completeOrder = (newOrder: Order) => {
    pendingGatewayOrderRef.current = null;
    setCreatedOrder(newOrder);
    setIsCompleted(true);
    if (store?.slug) {
      cartService.clearCart(store.slug);
    }
    window.dispatchEvent(new CustomEvent('microcms_order_created', { detail: newOrder }));
  };

  const handleProcessCheckout = async () => {
    if (!customerName.trim() || !customerPhone.trim()) {
      alert(isEn ? "Please fill in the recipient's Full Name and WhatsApp Number." : 'Silakan lengkapi Nama Lengkap dan Nomor WhatsApp penerima.');
      return;
    }

    if (!/^\d{9,15}$/.test(customerPhone.trim())) {
      alert(isEn ? 'The WhatsApp number must be 9–15 digits, e.g. 081234567890.' : 'Nomor WhatsApp harus berupa angka 9–15 digit, contoh: 081234567890.');
      return;
    }

    if (!selectedProvinceId || !selectedRegencyId || !selectedDistrictId || !selectedVillageId || !selectedPostalCode) {
      alert(isEn ? 'Please complete the address selection (Province → City → District → Village → Postal Code).' : 'Silakan lengkapi pemilihan alamat bertingkat (Provinsi → Kota → Kecamatan → Kelurahan → Kode Pos).');
      return;
    }

    if (!detailedAddress.trim()) {
      alert(isEn ? 'Please fill in the Address Details (street name, house/building number, RT/RW).' : 'Silakan isi Detail Alamat (nama jalan, nomor rumah/gedung, RT/RW).');
      return;
    }

    if (!selectedRate && displayedRates.length > 0) {
      alert(isEn ? 'Please choose one of the courier shipping options.' : 'Silakan pilih salah satu opsi pengiriman kurir.');
      return;
    }

    if (kmMethods.methodRequired && !selectedMethod) {
      alert(isEn ? 'Please choose a payment method.' : 'Silakan pilih metode pembayaran.');
      return;
    }

    // Semua pesanan dibayar online lewat Kroomoney. Tab pembayaran dibuka sinkron di sini agar
    // tidak diblokir browser, lalu diarahkan ke halaman bayar setelah pesanan & tagihan dibuat.
    setIsSubmitting(true);
    const tab = openPaymentTab();
    try {
      const methodLabel = selectedMethod?.name || 'Online';
      const orderKey = JSON.stringify([
        sampleItems.map((s) => [s.id, s.quantity || 1]),
        shippingFee,
        voucher.code || '',
        customerName.trim(),
        customerPhone.trim(),
        selectedPostalCode,
      ]);
      // Pesanan dibuat dulu (belum dibayar); nominal tagihan diambil server dari total database.
      const order =
        pendingGatewayOrderRef.current?.key === orderKey
          ? pendingGatewayOrderRef.current.order
          : await createOrderRecord(`Kroomoney (${methodLabel})`.slice(0, 120));
      pendingGatewayOrderRef.current = { key: orderKey, order };
      setPaymentTab(tab);
      completeOrder(order);
    } catch (err: any) {
      if (tab && !tab.closed) tab.close();
      console.error('Checkout error:', err);
      alert((isEn ? 'A problem occurred while processing the order: ' : 'Terjadi kendala saat memproses pesanan: ') + (err?.message || (isEn ? 'Please try again.' : 'Silakan coba kembali.')));
    } finally {
      setIsSubmitting(false);
    }
  };

  const sections = themeData?.sections || {};
  const headerSection = Object.values(sections).find((s) => s.type === 'Header');
  const footerSection = Object.values(sections).find((s) => s.type === 'Footer');
  const { navbarOptions, footerOptions, isStickyHeader } = useStoreChromeOptions({}, {});

  const CustomNavbar = ThemeRegistry[activeThemeId as keyof typeof ThemeRegistry]?.Navbar;
  const CustomFooter = ThemeRegistry[activeThemeId as keyof typeof ThemeRegistry]?.Footer;

  const renderContent = () => {
    // 1. ORDER COMPLETED VIEW
    if (isCompleted) {
      // Keranjang sudah dikosongkan setelah pesanan dibuat; pakai total dari pesanan.
      const total = createdOrder?.grandTotal ?? cartTotal;
      const orderNum = createdOrder?.orderNumber || '#ORD-88231';
      const courierInfo = selectedRate
        ? `${selectedRate.courier_name} (${selectedRate.courier_service_name})`
        : (isEn ? 'Standard Shipping' : 'Pengiriman Standar');
      const selectedPaymentName = selectedMethod?.name || (isEn ? 'Online payment (Kroomoney)' : 'Pembayaran online (Kroomoney)');
      const isPaid = createdOrder?.paymentStatus === 'Sudah Dibayar';

      return (
        <div className="py-12 sm:py-20 px-4 sm:px-6 max-w-2xl mx-auto text-center font-sans">
          <div className="p-6 sm:p-10 rounded-[var(--sf-radius)] bg-[var(--sf-card)] border border-[var(--sf-border)] shadow-xl space-y-6">
            <div className={`w-16 h-16 rounded-full flex items-center justify-center mx-auto border ${
              isPaid ? 'bg-emerald-50 text-emerald-600 border-emerald-200' : 'bg-[var(--sf-primary-soft)] text-[var(--sf-primary)] border-[var(--sf-primary-border)]'
            }`}>
              {isPaid ? <Check className="w-8 h-8 stroke-[2.5]" /> : <CreditCard className="w-8 h-8 stroke-[2.5]" />}
            </div>

            <div className="space-y-1">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[var(--sf-text)] tracking-tight">
                {isPaid
                  ? (isEn ? 'Payment Received!' : 'Pembayaran Diterima!')
                  : (isEn ? 'Order Received! Complete Your Payment' : 'Pesanan Diterima! Selesaikan Pembayaran')}
              </h1>
              <p className="text-sm font-medium text-[var(--sf-muted)]">
                {isEn ? 'Order Number:' : 'Nomor Pesanan:'} <span className="font-bold font-mono text-[var(--sf-text)]">{orderNum}</span>
              </p>
            </div>

            {/* Pembayaran online Kroomoney */}
            {createdOrder?.orderNumber && (
              <KroomoneyPayPanel
                baseId={createdOrder.orderNumber}
                amount={total}
                paymentMethod={selectedMethod?.code || undefined}
                methodName={selectedMethod?.name}
                autoStart={!isPaid}
                preopenedTab={paymentTab}
                alreadyPaid={isPaid}
                onPaid={() =>
                  setCreatedOrder((current) =>
                    current ? { ...current, paymentStatus: 'Sudah Dibayar', shippingStatus: 'Diproses' } : current,
                  )
                }
              />
            )}

            {/* General Manifest Details */}
            <div className="p-5 bg-[var(--sf-subtle)] rounded-[var(--sf-radius)] text-left text-xs text-[var(--sf-text-soft)] space-y-2.5 border border-[var(--sf-border)]">
              <div className="flex justify-between items-center pb-2 border-b border-[var(--sf-border)]">
                <span className="font-semibold text-[var(--sf-text-soft)]">{isEn ? 'Transaction Status:' : 'Status Transaksi:'}</span>
                <span className={`px-2.5 py-0.5 rounded-full font-bold text-[11px] ${
                  isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-[var(--sf-primary-soft)] text-[var(--sf-primary-strong)]'
                }`}>
                  {isPaid ? (isEn ? 'Paid' : 'Lunas') : (isEn ? 'Awaiting Payment' : 'Menunggu Pembayaran')}
                </span>
              </div>
              {!isPaid && createdOrder && getPaymentDeadline(createdOrder) && (
                <p className="p-2.5 rounded-[var(--sf-radius)] bg-amber-50 border border-amber-200 text-amber-900 font-medium leading-relaxed">
                  {isEn
                    ? `Please pay before ${new Intl.DateTimeFormat('en-US', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(getPaymentDeadline(createdOrder)!)}. Unpaid orders are cancelled automatically after ${PAYMENT_WINDOW_HOURS} hours.`
                    : `Selesaikan pembayaran sebelum ${new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(getPaymentDeadline(createdOrder)!)}. Pesanan yang tidak dibayar dalam ${PAYMENT_WINDOW_HOURS} jam dibatalkan otomatis.`}
                </p>
              )}
              <p><span className="text-[var(--sf-muted)]">{isEn ? 'Payment Method:' : 'Metode Pembayaran:'}</span> <span className="font-semibold text-[var(--sf-text)]">{selectedPaymentName}</span></p>
              <p><span className="text-[var(--sf-muted)]">{isEn ? 'Recipient:' : 'Penerima:'}</span> <span className="font-semibold text-[var(--sf-text)]">{customerName} ({customerPhone})</span></p>
              <p><span className="text-[var(--sf-muted)]">{isEn ? 'Shipping Address:' : 'Alamat Pengiriman:'}</span> <span className="font-semibold text-[var(--sf-text)]">{createdOrder?.customerAddress || detailedAddress}</span></p>
              <p><span className="text-[var(--sf-muted)]">{isEn ? 'Courier:' : 'Kurir:'}</span> <span className="font-semibold text-[var(--sf-text)]">{courierInfo} • Rp {shippingFee.toLocaleString('id-ID')}</span></p>
              <div className="pt-2.5 border-t border-[var(--sf-border)] flex justify-between items-center text-sm font-extrabold text-[var(--sf-text)]">
                <span>{isEn ? 'Total Bill' : 'Total Tagihan'}</span>
                <span className="text-[var(--sf-primary)] text-base">Rp {total.toLocaleString('id-ID')}</span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="space-y-2.5 pt-1">
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <button
                  onClick={() => (onNavigate ? onNavigate('track_order') : null)}
                  className="w-full sm:w-1/2 py-3 px-4 bg-[var(--sf-primary)] hover:bg-[var(--sf-primary)] text-white font-bold rounded-[var(--sf-radius)] flex items-center justify-center gap-2 transition cursor-pointer shadow-xs text-xs"
                >
                  <MapPin className="w-4 h-4" />
                  <span>{isEn ? 'Track Order' : 'Lacak Pesanan'}</span>
                </button>

                <button
                  onClick={() => (onNavigate ? onNavigate('homepage') : null)}
                  className="w-full sm:w-1/2 py-3 px-4 bg-[var(--sf-subtle)] hover:brightness-95 text-[var(--sf-text)] font-bold rounded-[var(--sf-radius)] transition cursor-pointer text-xs"
                >
                  {isEn ? 'Continue Shopping' : 'Kembali Belanja'}
                </button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    // Toko publik dengan keranjang kosong.
    if (sampleItems.length === 0) {
      return (
        <div className="pt-24 pb-24 min-h-[60vh] flex items-center justify-center px-6 text-center font-sans">
          <div className="max-w-sm space-y-3">
            <h1 className="text-xl font-semibold text-[var(--sf-text)]">{isEn ? 'Your shopping cart is empty' : 'Keranjang belanja kosong'}</h1>
            <p className="text-sm text-[var(--sf-muted)]">{isEn ? 'Add products to your cart before checking out.' : 'Tambahkan produk ke keranjang terlebih dahulu sebelum checkout.'}</p>
            <button
              type="button"
              onClick={() => onNavigate && onNavigate('katalog')}
              className="px-5 py-2.5 rounded-[var(--sf-radius)] bg-[var(--sf-primary)] text-white text-xs font-semibold hover:bg-[var(--sf-primary)] transition cursor-pointer"
            >
              {isEn ? 'View Catalog' : 'Lihat Katalog'}
            </button>
          </div>
        </div>
      );
    }

    // 2. MAIN REDESIGNED BALANCED CHECKOUT FLOW
    return (
      <div className="pt-20 pb-28 bg-[var(--sf-subtle)] text-[var(--sf-text)] min-h-screen font-sans antialiased">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Top Bar Navigation */}
          <div className="mb-6 flex items-center justify-between">
            <button
              onClick={() => (onNavigate ? onNavigate('homepage') : null)}
              className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--sf-muted)] hover:text-[var(--sf-primary)] transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isEn ? 'Back to Shopping Catalog' : 'Kembali ke Katalog Belanja'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Left Column: Checkout Details Form (lg:col-span-7) */}
            <div className="lg:col-span-7 space-y-5">
              {/* Card 1: Data Kontak Penerima */}
              <div className="bg-[var(--sf-card)] p-5 sm:p-6 rounded-[var(--sf-radius)] border border-[var(--sf-border)] shadow-xs space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--sf-border)]">
                  <div className="w-6 h-6 rounded-full bg-[var(--sf-primary)] text-white flex items-center justify-center text-xs font-bold shrink-0">
                    1
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[var(--sf-text)]">{isEn ? 'Recipient Contact Information' : 'Informasi Kontak Penerima'}</h2>
                    <p className="text-[11px] text-[var(--sf-muted)]">{isEn ? 'Package recipient details and payment confirmation' : 'Data penerima paket pesanan dan konfirmasi pembayaran'}</p>
                  </div>
                </div>

                <div className={`grid ${formGridColsClass} gap-3.5`}>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--sf-text-soft)] mb-1.5">{isEn ? 'Full Name *' : 'Nama Lengkap *'}</label>
                    <input
                      type="text"
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder={isEn ? "Recipient's full name" : 'Nama lengkap penerima'}
                      className="w-full px-3.5 py-2.5 rounded-[var(--sf-radius)] border border-[var(--sf-border)] text-xs font-medium text-[var(--sf-text)] placeholder:text-[var(--sf-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sf-primary)] focus:border-transparent transition bg-[var(--sf-card)] shadow-2xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[var(--sf-text-soft)] mb-1.5">{isEn ? 'WhatsApp Number *' : 'Nomor WhatsApp *'}</label>
                    <input
                      type="tel"
                      inputMode="numeric"
                      autoComplete="tel"
                      pattern="[0-9]{9,15}"
                      maxLength={15}
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, ''))}
                      placeholder="08xxxxxxxxxx"
                      className="w-full px-3.5 py-2.5 rounded-[var(--sf-radius)] border border-[var(--sf-border)] text-xs font-medium text-[var(--sf-text)] placeholder:text-[var(--sf-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sf-primary)] focus:border-transparent transition bg-[var(--sf-card)] shadow-2xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--sf-text-soft)] mb-1.5">
                    {isEn ? 'Email Address' : 'Alamat Email'} <span className="text-[var(--sf-muted)] font-normal">{isEn ? '(For invoices & order receipts)' : '(Untuk invoice & tanda terima pesanan)'}</span>
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="email@example.com"
                    className="w-full px-3.5 py-2.5 rounded-[var(--sf-radius)] border border-[var(--sf-border)] text-xs font-medium text-[var(--sf-text)] placeholder:text-[var(--sf-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sf-primary)] focus:border-transparent transition bg-[var(--sf-card)] shadow-2xs"
                  />
                </div>
              </div>

              {/* Card 2: Hierarchical Address Selection */}
              <div className="bg-[var(--sf-card)] p-5 sm:p-6 rounded-[var(--sf-radius)] border border-[var(--sf-border)] shadow-xs space-y-4">
                <div className="flex items-center gap-2.5 pb-3 border-b border-[var(--sf-border)]">
                  <div className="w-6 h-6 rounded-full bg-[var(--sf-primary)] text-white flex items-center justify-center text-xs font-bold shrink-0">
                    2
                  </div>
                  <div>
                    <h2 className="text-sm font-bold text-[var(--sf-text)]">{isEn ? 'Shipping Address' : 'Alamat Pengiriman Bertingkat'}</h2>
                    <p className="text-[11px] text-[var(--sf-muted)]">{isEn ? 'Province → City/Regency → District → Village → Postal Code' : 'Provinsi → Kota/Kabupaten → Kecamatan → Kelurahan/Desa → Kode Pos'}</p>
                  </div>
                </div>

                <div className="space-y-3.5">
                  {/* Level 1 & 2: Provinsi & Kota/Kabupaten */}
                  <div className={`grid ${formGridColsClass} gap-3.5`}>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--sf-text-soft)] mb-1.5 flex items-center justify-between">
                        <span>{isEn ? '1. Province *' : '1. Provinsi *'}</span>
                        {isLoadingProvinces && <Loader2 className="w-3 h-3 animate-spin text-[var(--sf-primary)]" />}
                      </label>
                      <div className="relative">
                        <SearchableSelect
                          value={selectedProvinceId}
                          onChange={(e) => handleProvinceChange(e.target.value)}
                          className="w-full appearance-none px-3.5 py-2.5 rounded-[var(--sf-radius)] border border-[var(--sf-border)] text-xs font-medium text-[var(--sf-text)] bg-[var(--sf-card)] focus:outline-none focus:ring-2 focus:ring-[var(--sf-primary)] focus:border-transparent transition cursor-pointer pr-9 shadow-2xs"
                        >
                          <option value="">{isEn ? '-- Select Province --' : '-- Pilih Provinsi --'}</option>
                          {provinces.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                        </SearchableSelect>
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--sf-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[var(--sf-text-soft)] mb-1.5 flex items-center justify-between">
                        <span>{isEn ? '2. City / Regency *' : '2. Kota / Kabupaten *'}</span>
                        {isLoadingRegencies && <Loader2 className="w-3 h-3 animate-spin text-[var(--sf-primary)]" />}
                      </label>
                      <div className="relative">
                        <SearchableSelect
                          disabled={!selectedProvinceId || isLoadingRegencies}
                          value={selectedRegencyId}
                          onChange={(e) => handleRegencyChange(e.target.value)}
                          className={`w-full appearance-none px-3.5 py-2.5 rounded-[var(--sf-radius)] border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[var(--sf-primary)] focus:border-transparent transition pr-9 shadow-2xs ${
                            !selectedProvinceId
                              ? 'bg-[var(--sf-subtle)] border-[var(--sf-border)] text-[var(--sf-muted)] cursor-not-allowed'
                              : 'bg-[var(--sf-card)] border-[var(--sf-border)] text-[var(--sf-text)] cursor-pointer'
                          }`}
                        >
                          <option value="">
                            {isLoadingRegencies
                              ? (isEn ? 'Loading Cities / Regencies...' : 'Memuat Kota / Kabupaten...')
                              : !selectedProvinceId
                              ? (isEn ? '-- Select a Province First --' : '-- Pilih Provinsi Terlebih Dahulu --')
                              : (isEn ? '-- Select City / Regency --' : '-- Pilih Kota / Kabupaten --')}
                          </option>
                          {regencies.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.name}
                            </option>
                          ))}
                        </SearchableSelect>
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--sf-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  {/* Level 3 & 4: Kecamatan & Kelurahan/Desa */}
                  <div className={`grid ${formGridColsClass} gap-3.5`}>
                    <div>
                      <label className="block text-xs font-semibold text-[var(--sf-text-soft)] mb-1.5 flex items-center justify-between">
                        <span>{isEn ? '3. District *' : '3. Kecamatan *'}</span>
                        {isLoadingDistricts && <Loader2 className="w-3 h-3 animate-spin text-[var(--sf-primary)]" />}
                      </label>
                      <div className="relative">
                        <SearchableSelect
                          disabled={!selectedRegencyId || isLoadingDistricts}
                          value={selectedDistrictId}
                          onChange={(e) => handleDistrictChange(e.target.value)}
                          className={`w-full appearance-none px-3.5 py-2.5 rounded-[var(--sf-radius)] border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[var(--sf-primary)] focus:border-transparent transition pr-9 shadow-2xs ${
                            !selectedRegencyId
                              ? 'bg-[var(--sf-subtle)] border-[var(--sf-border)] text-[var(--sf-muted)] cursor-not-allowed'
                              : 'bg-[var(--sf-card)] border-[var(--sf-border)] text-[var(--sf-text)] cursor-pointer'
                          }`}
                        >
                          <option value="">
                            {isLoadingDistricts
                              ? (isEn ? 'Loading Districts...' : 'Memuat Kecamatan...')
                              : !selectedRegencyId
                              ? (isEn ? '-- Select a City First --' : '-- Pilih Kota Terlebih Dahulu --')
                              : (isEn ? '-- Select District --' : '-- Pilih Kecamatan --')}
                          </option>
                          {districts.map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name}
                            </option>
                          ))}
                        </SearchableSelect>
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--sf-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[var(--sf-text-soft)] mb-1.5 flex items-center justify-between">
                        <span>{isEn ? '4. Village *' : '4. Kelurahan / Desa *'}</span>
                        {isLoadingVillages && <Loader2 className="w-3 h-3 animate-spin text-[var(--sf-primary)]" />}
                      </label>
                      <div className="relative">
                        <SearchableSelect
                          disabled={!selectedDistrictId || isLoadingVillages}
                          value={selectedVillageId}
                          onChange={(e) => handleVillageChange(e.target.value)}
                          className={`w-full appearance-none px-3.5 py-2.5 rounded-[var(--sf-radius)] border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[var(--sf-primary)] focus:border-transparent transition pr-9 shadow-2xs ${
                            !selectedDistrictId
                              ? 'bg-[var(--sf-subtle)] border-[var(--sf-border)] text-[var(--sf-muted)] cursor-not-allowed'
                              : 'bg-[var(--sf-card)] border-[var(--sf-border)] text-[var(--sf-text)] cursor-pointer'
                          }`}
                        >
                          <option value="">
                            {isLoadingVillages
                              ? (isEn ? 'Loading Villages...' : 'Memuat Kelurahan...')
                              : !selectedDistrictId
                              ? (isEn ? '-- Select a District First --' : '-- Pilih Kecamatan Terlebih Dahulu --')
                              : (isEn ? '-- Select Village --' : '-- Pilih Kelurahan / Desa --')}
                          </option>
                          {villages.map((v) => (
                            <option key={v.id} value={v.id}>
                              {v.name}
                            </option>
                          ))}
                        </SearchableSelect>
                        <ChevronDown className="w-3.5 h-3.5 text-[var(--sf-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      </div>
                    </div>
                  </div>

                  {/* Level 5: Kode Pos (Dropdown selection, NOT free-text input) */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--sf-text-soft)] mb-1.5 flex items-center justify-between">
                      <span>{isEn ? '5. Postal Code * (Valid Area Options)' : '5. Kode Pos * (Pilihan Wilayah Valid)'}</span>
                      {isLoadingPostalCodes && <Loader2 className="w-3 h-3 animate-spin text-[var(--sf-primary)]" />}
                    </label>
                    <div className="relative">
                      <SearchableSelect
                        disabled={!selectedVillageId || isLoadingPostalCodes}
                        value={selectedPostalCode}
                        onChange={(e) => handlePostalCodeChange(e.target.value)}
                        className={`w-full appearance-none px-3.5 py-2.5 rounded-[var(--sf-radius)] border text-xs font-medium focus:outline-none focus:ring-2 focus:ring-[var(--sf-primary)] focus:border-transparent transition pr-9 shadow-2xs ${
                          !selectedVillageId
                            ? 'bg-[var(--sf-subtle)] border-[var(--sf-border)] text-[var(--sf-muted)] cursor-not-allowed'
                            : 'bg-[var(--sf-card)] border-[var(--sf-border)] text-[var(--sf-text)] cursor-pointer'
                        }`}
                      >
                        <option value="">
                          {isLoadingPostalCodes
                            ? (isEn ? 'Loading postal codes...' : 'Memuat daftar kode pos...')
                            : !selectedVillageId
                            ? (isEn ? '-- Select a Village First --' : '-- Pilih Kelurahan / Desa Terlebih Dahulu --')
                            : postalCodes.length === 0
                            ? (isEn ? '-- Postal Code Not Found --' : '-- Kode Pos Tidak Ditemukan --')
                            : (isEn ? '-- Select a Valid Postal Code --' : '-- Pilih Kode Pos Valid --')}
                        </option>
                        {postalCodes.map((item) => (
                          <option key={item.code} value={item.code}>
                            {item.code} {item.district ? `(${item.village}, Kec. ${item.district})` : `(${item.village})`}
                          </option>
                        ))}
                      </SearchableSelect>
                      <ChevronDown className="w-3.5 h-3.5 text-[var(--sf-muted)] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    </div>
                  </div>

                  {/* Detailed Address (Street name, building number, unit, floor) */}
                  <div className="pt-1">
                    <label className="block text-xs font-semibold text-[var(--sf-text-soft)] mb-1.5">
                      {isEn ? 'Full Address & Building Number *' : 'Alamat Lengkap & Nomor Bangunan *'}
                    </label>
                    <textarea
                      rows={2}
                      required
                      value={detailedAddress}
                      onChange={(e) => setDetailedAddress(e.target.value)}
                      placeholder={isEn ? 'Street name, house/building number, RT/RW, floor, unit, or other specific details' : 'Nama jalan, nomor rumah/gedung, RT/RW, lantai, unit, atau detail spesifik lainnya'}
                      className="w-full px-3.5 py-2.5 rounded-[var(--sf-radius)] border border-[var(--sf-border)] text-xs font-medium text-[var(--sf-text)] placeholder:text-[var(--sf-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sf-primary)] focus:border-transparent transition resize-none bg-[var(--sf-card)] shadow-2xs"
                    />
                  </div>

                  {/* Address Notes (Patokan / Catatan Pengiriman) */}
                  <div>
                    <label className="block text-xs font-semibold text-[var(--sf-text-soft)] mb-1.5">
                      {isEn ? 'Address Notes / Landmark' : 'Catatan Alamat / Patokan'} <span className="text-[var(--sf-muted)] font-normal">{isEn ? '(Optional)' : '(Opsional)'}</span>
                    </label>
                    <input
                      type="text"
                      value={addressNotes}
                      onChange={(e) => setAddressNotes(e.target.value)}
                      placeholder={isEn ? 'Example: White house with a black fence across from the prayer room, leave at the security post' : 'Contoh: Rumah cat putih pagar hitam depan musholla, titip di pos sekuriti'}
                      className="w-full px-3.5 py-2.5 rounded-[var(--sf-radius)] border border-[var(--sf-border)] text-xs font-medium text-[var(--sf-text)] placeholder:text-[var(--sf-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--sf-primary)] focus:border-transparent transition bg-[var(--sf-card)] shadow-2xs"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Unified Card (lg:col-span-5) */}
            {/* Hierarchy: Shipping/Courier -> Payment Method -> Order Manifest -> Order Total -> Checkout/Pay Button */}
            <div className="lg:col-span-5 sticky top-24 space-y-4">
              <div className="bg-[var(--sf-card)] p-5 sm:p-6 rounded-[var(--sf-radius)] border border-[var(--sf-border)] shadow-xs space-y-5">
                {/* 1. SHIPPING / COURIER SELECTION */}
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-[var(--sf-border)] mb-3.5">
                    <div className="flex items-center gap-2">
                      <Truck className="w-4 h-4 text-[var(--sf-primary)]" />
                      <h3 className="text-sm font-bold text-[var(--sf-text)]">{isEn ? '1. Courier Options' : '1. Pilihan Ekspedisi'}</h3>
                    </div>
                    {selectedRate && (
                      <span className="text-[11px] font-semibold text-[var(--sf-primary)] bg-[var(--sf-primary-soft)] px-2 py-0.5 rounded-full border border-[var(--sf-primary-border)]">
                        {selectedRate.courier_name}
                      </span>
                    )}
                  </div>

                  {!selectedPostalCode ? (
                    <div className="p-3.5 rounded-[var(--sf-radius)] bg-[var(--sf-subtle)] border border-dashed border-[var(--sf-border)] text-xs text-[var(--sf-muted)] flex items-start gap-2.5">
                      <Info className="w-4 h-4 text-[var(--sf-muted)] shrink-0 mt-0.5" />
                      <span>{isEn ? 'Select the shipping area and postal code in the form on the left to see courier options and automatic shipping rates.' : 'Pilih wilayah pengiriman bertingkat dan kode pos di formulir sebelah kiri untuk melihat pilihan kurir dan tarif ongkir otomatis.'}</span>
                    </div>
                  ) : isLoadingRates ? (
                    <div className="p-4 rounded-[var(--sf-radius)] bg-[var(--sf-subtle)] border border-[var(--sf-border)] flex items-center justify-center gap-2.5 text-xs text-[var(--sf-text-soft)] font-medium">
                      <Loader2 className="w-4 h-4 animate-spin text-[var(--sf-primary)]" />
                      <span>{isEn ? 'Calculating official shipping rates...' : 'Menghitung tarif ongkir resmi...'}</span>
                    </div>
                  ) : displayedRates.length === 0 ? (
                    <div className="p-3.5 rounded-[var(--sf-radius)] bg-amber-50 border border-amber-200/80 text-xs text-amber-800 flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>{ratesError || (isEn ? 'No couriers are available for this postal code.' : 'Tidak ada kurir yang tersedia untuk kode pos ini.')}</span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div role="radiogroup" aria-label="Pilihan kurir" className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                        {displayedRates.map((rate) => {
                          const key = `${rate.courier_code}-${rate.courier_service_code}`;
                          const isSelected =
                            !!selectedRate &&
                            selectedRate.courier_code === rate.courier_code &&
                            selectedRate.courier_service_code === rate.courier_service_code;
                          return (
                            <button
                              key={key}
                              type="button"
                              role="radio"
                              aria-checked={isSelected}
                              onClick={() => setSelectedRate(rate)}
                              className={`w-full flex items-center gap-3 px-4 py-3 rounded-[var(--sf-radius)] border text-left transition cursor-pointer ${
                                isSelected
                                  ? 'border-[var(--sf-primary)] bg-[var(--sf-primary-soft)] ring-1 ring-[var(--sf-primary)]'
                                  : 'border-[var(--sf-border)] bg-[var(--sf-card)] hover:border-[var(--sf-border)]'
                              }`}
                            >
                              <span
                                className={`w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${
                                  isSelected ? 'border-[var(--sf-primary)]' : 'border-[var(--sf-border)]'
                                }`}
                              >
                                {isSelected && <span className="w-2 h-2 rounded-full bg-[var(--sf-primary)]" />}
                              </span>
                              <span className="flex-1 min-w-0">
                                <span className="block text-xs font-bold text-[var(--sf-text)] truncate">
                                  {rate.courier_name} · {rate.courier_service_name}
                                </span>
                                <span className="block text-[11px] text-[var(--sf-muted)] mt-0.5">{isEn ? 'Estimated arrival' : 'Estimasi tiba'} {rate.etd}</span>
                              </span>
                              <span className="text-xs font-bold text-[var(--sf-text)] whitespace-nowrap">
                                Rp {rate.price.toLocaleString('id-ID')}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-[11px] text-[var(--sf-muted)] leading-relaxed">
                        {isEn
                      ? 'Shipping is calculated automatically from the store postal code to the destination postal code and the total package weight'
                      : 'Ongkir dihitung otomatis dari kode pos toko ke kode pos tujuan dan berat total paket'}{' '}
                    ({(totalWeightGrams / 1000).toLocaleString(isEn ? 'en-US' : 'id-ID')} kg).
                      </p>
                    </div>
                  )}
                </div>

                {/* 2. PAYMENT METHOD SELECTION */}
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-[var(--sf-border)] mb-3.5">
                    <div className="flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-emerald-600" />
                      <h3 className="text-sm font-bold text-[var(--sf-text)]">{isEn ? '2. Payment Method' : '2. Metode Pembayaran'}</h3>
                    </div>
                    <span className="text-[10px] font-bold text-[var(--sf-primary)] bg-[var(--sf-primary-soft)] px-2 py-0.5 rounded-full border border-[var(--sf-primary-border)] uppercase tracking-wider">
                      Kroomoney
                    </span>
                  </div>

                  <div className="space-y-2">
                    <KroomoneyMethodPicker
                      methods={kmMethods.methods}
                      methodRequired={kmMethods.methodRequired}
                      sandbox={kmMethods.sandbox}
                      loading={kmMethods.loading}
                      error={kmMethods.error}
                      selected={selectedPaymentId}
                      onSelect={setSelectedPaymentId}
                      onRetry={kmMethods.reload}
                    />
                    {selectedMethod && selectedMethod.fee > 0 && (
                      <p className="text-[11px] text-[var(--sf-muted)]">
                        {isEn
                          ? `A payment fee of Rp ${selectedMethod.fee.toLocaleString('id-ID')} may be added on the payment page.`
                          : `Biaya layanan pembayaran Rp ${selectedMethod.fee.toLocaleString('id-ID')} dapat ditambahkan di halaman pembayaran.`}
                      </p>
                    )}
                  </div>
                </div>

                {/* 3. ORDER ITEMS MANIFEST */}
                <div>
                  <div className="flex items-center justify-between pb-2.5 border-b border-[var(--sf-border)] mb-3">
                    <h4 className="text-xs font-bold text-[var(--sf-text-soft)] uppercase tracking-wider">{isEn ? 'Product List' : 'Daftar Produk'} ({sampleItems.length})</h4>
                  </div>
                  <div className="space-y-2.5 max-h-40 overflow-y-auto pr-1">
                    {sampleItems.map((p) => (
                      <div key={p.id} className="flex gap-2.5 items-center">
                        <img
                          src={p.imageUrl || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=200&auto=format&fit=crop'}
                          alt={p.name}
                          onError={(e) => {
                            (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=200&auto=format&fit=crop';
                          }}
                          className="w-11 h-11 object-cover rounded-[var(--sf-radius)] border border-[var(--sf-border)] bg-[var(--sf-subtle)] shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-xs text-[var(--sf-text)] truncate">{p.name}</p>
                          <p className="text-[11px] text-[var(--sf-muted)]">Qty: {p.quantity || 1}</p>
                        </div>
                        <p className="font-bold text-xs text-[var(--sf-text)] shrink-0">
                          Rp {(p.price * (p.quantity || 1)).toLocaleString('id-ID')}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3b. VOUCHER PROMO */}
                {store?.id && (
                  <CheckoutVoucherBox voucher={voucher} className="pt-3 border-t border-[var(--sf-border)]" />
                )}

                {/* 4. ORDER TOTAL BREAKDOWN */}
                <div className="pt-3 border-t border-[var(--sf-border)] space-y-2 text-xs text-[var(--sf-text-soft)]">
                  <div className="flex justify-between">
                    <span>{isEn ? 'Product Subtotal' : 'Subtotal Produk'}</span>
                    <span className="font-semibold text-[var(--sf-text)]">Rp {subtotal.toLocaleString('id-ID')}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Voucher {voucher.code || ''}</span>
                      <span className="font-semibold">- Rp {discountAmount.toLocaleString('id-ID')}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>{isEn ? 'Shipping Cost' : 'Biaya Pengiriman'}</span>
                    <span className="font-semibold text-[var(--sf-text)]">
                      {shippingFee > 0 ? `Rp ${shippingFee.toLocaleString('id-ID')}` : selectedRate ? (isEn ? 'Free' : 'Gratis') : (isEn ? 'Awaiting address' : 'Menunggu alamat')}
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline font-extrabold text-[var(--sf-text)] text-base pt-2.5 border-t border-[var(--sf-border)]">
                    <span>{isEn ? 'Total Bill' : 'Total Tagihan'}</span>
                    <span className="text-[var(--sf-primary)] text-lg">Rp {total.toLocaleString('id-ID')}</span>
                  </div>
                </div>

                {/* 5. CHECKOUT / PAY BUTTON */}
                <div className="pt-2 space-y-2.5">
                  <button
                    type="button"
                    disabled={isSubmitting || (kmMethods.methodRequired && !selectedMethod)}
                    onClick={handleProcessCheckout}
                    className="w-full py-3.5 px-4 bg-[var(--sf-primary)] hover:bg-[var(--sf-primary)] active:scale-[0.99] text-white rounded-[var(--sf-radius)] font-bold text-sm transition shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center gap-2"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{isEn ? 'Processing Order...' : 'Memproses Pesanan...'}</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>{isEn ? 'Pay Now (Automatic)' : 'Bayar Sekarang (Otomatis)'} • Rp {total.toLocaleString('id-ID')}</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-[var(--sf-muted)] font-medium">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                    <span>
                      {isEn ? 'Secure online payment via Kroomoney' : 'Pembayaran online aman via Kroomoney'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col w-full min-h-screen bg-[var(--sf-page)] text-[var(--sf-text)]">
      {CustomNavbar ? (
        <div className={isStickyHeader ? 'sticky top-0 z-50' : undefined}>
          <CustomNavbar sectionOptions={navbarOptions} />
        </div>
      ) : headerSection && (
        <HeaderSection settings={headerSection.settings} themeSettings={settings} themeId={activeThemeId} />
      )}

      <div className="flex-1">{renderContent()}</div>

      {CustomFooter ? <CustomFooter sectionOptions={footerOptions} /> : footerSection && (
        <FooterSection settings={footerSection.settings} themeSettings={settings} themeId={activeThemeId} />
      )}
    </div>
  );
};
