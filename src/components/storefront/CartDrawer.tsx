import SearchableSelect from '../common/SearchableSelect';
import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  ArrowRight,
  ShieldCheck,
  Truck,
  CreditCard,
  QrCode,
  CheckCircle,
  MapPin,
  User,
  Phone,
  Clock,
  Copy,
  Check,
  ArrowLeft,
  Building2,
  ExternalLink,
  Wallet,
  Store as StoreIcon,
  MessageCircle,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { CartItem, Store, CourierType, PaymentMethod, Order, ShippingBranch, BiteshipRateOption } from '../../types';
import { formatRupiah, generateWhatsAppLink } from '../../utils/formatters';
import { orderService } from '../../services/orderService';
import { cartService } from '../../services/cartService';
import { shippingService, INDONESIAN_CITIES, ShippingRate } from '../../services/shippingService';
import { openPaymentTab } from '../../services/kroomoneyService';
import { KroomoneyMethodPicker, KroomoneyPayPanel, useKroomoneyMethods } from '../payment/KroomoneyPayment';
import { useLanguage } from '../../contexts/LanguageContext';
import { CourierSelector } from '../shipping/CourierSelector';
import { useCheckoutVoucher, CheckoutVoucherBox } from './CheckoutVoucherBox';

interface CartDrawerProps {
  isOpen: boolean;
  store: Store;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (productId: string, quantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onOrderSuccess: (order: Order) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  store,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onOrderSuccess,
}) => {
  const { language, isEn } = useLanguage();
  const [step, setStep] = useState<'cart' | 'checkout' | 'payment' | 'success'>('cart');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [courier, setCourier] = useState<CourierType>('J&T');
  const [selectedBranch, setSelectedBranch] = useState<ShippingBranch | null>(null);
  const [selectedBiteshipRate, setSelectedBiteshipRate] = useState<BiteshipRateOption | null>(null);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);
  const [isCopiedVa, setIsCopiedVa] = useState(false);
  const [isCopiedOrderNumber, setIsCopiedOrderNumber] = useState(false);
  // Semua pembayaran pembeli lewat Kroomoney; kode metode berasal dari daftar Kroomoney.
  const [selectedChannelId, setSelectedChannelId] = useState<string>('');
  const [paymentTab, setPaymentTab] = useState<Window | null>(null);
  // Voucher promo toko: potongan final dihitung ulang place_order dari harga di database.
  const voucher = useCheckoutVoucher(
    store?.id,
    items.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
    cartService.getTotal(items)
  );

  // Dynamic Shipping Rates calculation based on items weight & destination
  const totalWeightGrams = items.reduce(
    (sum, item) => sum + (item.product.weightGrams || 500) * item.quantity,
    0
  );
  const totalWeightKg = Math.max(1, Math.ceil(totalWeightGrams / 1000));

  const [availableRates, setAvailableRates] = useState<ShippingRate[]>([]);
  const [selectedRate, setSelectedRate] = useState<ShippingRate | null>(null);

  // Tarif dihitung & ditandatangani server (berat dari data produk) agar ongkir pesanan
  // tidak bisa diubah dari browser. Kunci isi keranjang mencegah permintaan ulang yang tidak perlu.
  const cartQuoteKey = items.map((item) => `${item.product.id}:${item.quantity}`).join(',');
  useEffect(() => {
    if (!city || items.length === 0) {
      // Belum ada kota tujuan: tampilkan perkiraan saja (pesanan tetap butuh tarif dari server).
      const rates = shippingService.calculateRates(store.city || 'Jakarta Selatan', city, totalWeightGrams);
      setAvailableRates(rates);
      const match = rates.find((r) => r.courier === courier) || rates[0];
      setSelectedRate(match || null);
      return;
    }
    let cancelled = false;
    shippingService
      .getZoneCheckoutRates({
        storeId: store.id,
        items: items.map((item) => ({ productId: item.product.id, quantity: item.quantity })),
        destinationCity: city,
        fallbackWeightGrams: totalWeightGrams,
      })
      .then(({ rates }) => {
        if (cancelled) return;
        setAvailableRates(rates);
        // Pick first or matching courier rate
        const match = rates.find((r) => r.courier === courier) || rates[0];
        setSelectedRate(match || null);
        if (match) setCourier(match.courier);
      });
    return () => {
      cancelled = true;
    };
  }, [city, cartQuoteKey, store.id]);

  // Metode Kroomoney untuk perkiraan total (nominal tagihan final tetap dari database).
  const kmAmount =
    cartService.getTotal(items) -
    voucher.discount +
    (selectedBiteshipRate ? selectedBiteshipRate.price : selectedRate ? selectedRate.cost : items.length > 0 ? 15000 : 0);
  const kmMethods = useKroomoneyMethods({
    amount: kmAmount,
    enabled: isOpen && step === 'checkout' && items.length > 0,
    exclude: store?.paymentConfig?.disabledGatewayMethods,
  });
  const selectedMethod = kmMethods.methods.find((m) => m.code === selectedChannelId) || null;
  useEffect(() => {
    if (kmMethods.methods.length > 0 && !kmMethods.methods.some((m) => m.code === selectedChannelId)) {
      setSelectedChannelId(kmMethods.methods[0].code);
    }
  }, [kmMethods.methods, selectedChannelId]);

  // Pesanan belum lunas yang dipakai ulang saat pembeli mencoba bayar lagi.
  const pendingGatewayOrderRef = useRef<{ key: string; order: Order } | null>(null);

  const isCompletedPaid = completedOrder?.paymentStatus === 'Sudah Dibayar';

  if (!isOpen) return null;

  const subtotal = cartService.getTotal(items);
  const shippingCost = selectedBiteshipRate
    ? selectedBiteshipRate.price
    : selectedRate
    ? selectedRate.cost
    : items.length > 0
    ? 15000
    : 0;
  const discountAmount = voucher.discount;
  const grandTotal = subtotal - discountAmount + shippingCost;

  /** Buat pesanan di database (harga & total dihitung server, status selalu belum dibayar). */
  const createOrderRecord = async (verifiedMethod?: string): Promise<Order> => {
    const orderItems = items.map((item) => ({
      productId: item.product.id,
      productName: item.product.name,
      productImage: item.product.imageUrl || '',
      price: item.product.price,
      quantity: item.quantity,
      subtotal: item.product.price * item.quantity,
      variantName: item.variantName,
    }));

    const finalMethod = verifiedMethod || 'Kroomoney';

    return orderService.createOrder({
      storeId: store.id,
      customerName: name.trim(),
      customerPhone: phone.trim(),
      customerAddress: address.trim(),
      customerCity: city,
      customerPostalCode: postalCode,
      destinationAddress: address.trim(),
      destinationPostalCode: postalCode,
      originBranchId: selectedBranch?.id,
      courierCode: selectedBiteshipRate?.courier_code || courier.toLowerCase(),
      courierService: selectedBiteshipRate
        ? `${selectedBiteshipRate.courier_name} ${selectedBiteshipRate.courier_service_name} (${selectedBiteshipRate.etd})`
        : selectedRate
        ? `${selectedRate.serviceName} (${selectedRate.etd})`
        : 'Reguler (1-2 Hari)',
      shippingQuote: selectedBiteshipRate?.quote || selectedRate?.quote,
      items: orderItems,
      subtotal,
      shippingCost,
      discount: discountAmount,
      voucherCode: voucher.code,
      grandTotal,
      paymentMethod: finalMethod as PaymentMethod,
      paymentStatus: 'Belum Dibayar',
      courier,
      shippingStatus: 'Baru',
      notes: notes.trim() || undefined,
    });
  };

  /** Tampilkan halaman sukses. Saldo toko ditambah oleh server setelah gateway mengonfirmasi. */
  const showCompletedOrder = (newOrder: Order) => {
    pendingGatewayOrderRef.current = null;
    const isPaid = newOrder.paymentStatus === 'Sudah Dibayar';
    cartService.clearCart(store.slug);
    setCompletedOrder(newOrder);
    setStep('success');
    onOrderSuccess(newOrder);

    if (isPaid) {
      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // Confetti fallback
      }
    }
  };

  const handleProceedToPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim() || !address.trim()) {
      alert(isEn ? 'Please complete your name, WhatsApp number, and shipping address.' : 'Mohon lengkapi formulir nama, nomor WhatsApp, dan alamat pengiriman.');
      return;
    }
    if (kmMethods.methodRequired && !selectedMethod) {
      alert(isEn ? 'Please choose a payment method.' : 'Silakan pilih metode pembayaran.');
      return;
    }
    // Tab pembayaran dibuka sinkron agar tidak diblokir browser; diarahkan setelah tagihan dibuat.
    setIsSubmitting(true);
    const tab = openPaymentTab();
    try {
      const orderKey = JSON.stringify([
        items.map((i) => [i.product.id, i.quantity, i.variantName || '']),
        shippingCost,
        voucher.code || '',
        name.trim(),
        phone.trim(),
        postalCode,
      ]);
      const order =
        pendingGatewayOrderRef.current?.key === orderKey
          ? pendingGatewayOrderRef.current.order
          : await createOrderRecord(`Kroomoney (${selectedMethod?.name || 'Online'})`.slice(0, 120));
      pendingGatewayOrderRef.current = { key: orderKey, order };
      setPaymentTab(tab);
      showCompletedOrder(order);
    } catch (err: any) {
      if (tab && !tab.closed) tab.close();
      alert((isEn ? 'Failed to create order: ' : 'Gagal membuat pesanan: ') + (err?.message || (isEn ? 'Please try again.' : 'Silakan coba lagi.')));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyOrderNumber = () => {
    if (!completedOrder) return;
    navigator.clipboard.writeText(completedOrder.orderNumber);
    setIsCopiedOrderNumber(true);
    setTimeout(() => setIsCopiedOrderNumber(false), 2000);
  };

  return (
    <div
      id="cart-drawer-backdrop"
      className="fixed inset-0 z-50 overflow-hidden bg-gray-900/40 backdrop-blur-xs flex justify-end animate-in fade-in duration-150"
    >
      <div className="w-full max-w-md bg-white h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-200 text-left font-sans">
        {/* Top Header */}
        <div className="p-4 border-b border-[#E5E0DD] flex items-center justify-between bg-[#FAF7F7] shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#66000E] flex items-center justify-center text-white shadow-2xs">
              <ShoppingBag className="w-4 h-4 text-white" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#241A1A] leading-tight">
                {step === 'cart' && (isEn ? 'Shopping Cart' : 'Keranjang Belanja')}
                {step === 'checkout' && (isEn ? 'Shipping & Payment' : 'Pengiriman & Pembayaran')}
                {step === 'success' && (isEn ? 'Order Successful' : 'Pesanan Berhasil')}
              </h3>
              <p className="text-[11px] text-[#706866]">
                {items.length} {isEn ? 'products' : 'produk'} • {store.name}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-[#EAE4E2] text-[#706866] hover:text-[#241A1A] transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* STEP 1: CART ITEMS LIST */}
        {step === 'cart' && (
          <div className="flex-1 flex flex-col justify-between overflow-hidden">
            {items.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-gray-400 space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-[#F5E8EA] text-[#66000E] flex items-center justify-center">
                  <ShoppingBag className="w-7 h-7 text-[#66000E]" />
                </div>
                <h4 className="font-bold text-sm text-[#241A1A]">{isEn ? 'Your Cart Is Still Empty' : 'Keranjang Masih Kosong'}</h4>
                <p className="text-xs text-[#706866] max-w-xs leading-relaxed">
                  {isEn
                    ? 'Choose your favorite products from the store catalog and add them to your cart to continue ordering.'
                    : 'Pilih produk UMKM favorit Anda dari katalog toko dan tambahkan ke keranjang untuk melanjutkan pemesanan.'}
                </p>
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                {items.map((item) => (
                  <div
                    key={`${item.product.id}-${item.variantName || 'default'}`}
                    className="p-3 bg-white rounded-2xl border border-[#E5E0DD] shadow-2xs flex items-center gap-3"
                  >
                    <img
                      src={item.product.imageUrl || 'https://images.unsplash.com/photo-1544816155-12df9643f363?w=100'}
                      alt={item.product.name}
                      className="w-14 h-14 rounded-xl object-cover border border-[#EAE4E2] shrink-0"
                    />

                    <div className="flex-1 min-w-0">
                      <h4 className="font-bold text-xs text-[#241A1A] truncate">{item.product.name}</h4>
                      {item.variantName && (
                        <span className="text-[10px] text-[#706866] bg-[#FAF7F7] px-1.5 py-0.5 rounded border border-[#E5E0DD] inline-block mt-0.5">
                          {item.variantName}
                        </span>
                      )}
                      <p className="text-xs font-black text-[#66000E] mt-1">
                        {formatRupiah(item.product.price)}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-2">
                      <button
                        onClick={() => onRemoveItem(item.product.id)}
                        className="text-gray-400 hover:text-red-600 transition p-1 cursor-pointer"
                        title={isEn ? 'Remove Product' : 'Hapus Produk'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>

                      <div className="flex items-center gap-1 bg-[#FAF7F7] border border-[#E5E0DD] rounded-lg p-0.5">
                        <button
                          onClick={() => onUpdateQuantity(item.product.id, Math.max(1, item.quantity - 1))}
                          className="w-5 h-5 rounded flex items-center justify-center text-gray-700 hover:bg-white transition cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-bold text-[#241A1A] px-1 min-w-[16px] text-center">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => onUpdateQuantity(item.product.id, item.quantity + 1)}
                          className="w-5 h-5 rounded flex items-center justify-center text-gray-700 hover:bg-white transition cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {items.length > 0 && (
              <div className="p-4 border-t border-[#E5E0DD] bg-[#FAF7F7] space-y-3 shrink-0">
                <div className="flex items-center justify-between text-xs text-[#706866]">
                  <span>Subtotal ({items.length} {isEn ? 'Items' : 'Item'}):</span>
                  <span className="text-sm font-black text-[#241A1A]">{formatRupiah(subtotal)}</span>
                </div>

                <button
                  onClick={() => setStep('checkout')}
                  className="w-full py-3 rounded-xl bg-[#66000E] hover:bg-[#801010] text-white text-xs font-bold shadow-xs transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>{isEn ? 'Continue to Shipping & Payment' : 'Lanjut ke Pengiriman & Pembayaran'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* STEP 2: SHIPPING & DYNAMIC MIDTRANS PAYMENT CHANNELS */}
        {step === 'checkout' && (
          <form onSubmit={handleProceedToPayment} className="flex-1 flex flex-col justify-between overflow-hidden">
            <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
              {/* Customer Contact */}
              <div className="space-y-2.5">
                <h4 className="text-xs font-bold text-[#241A1A] uppercase tracking-wider flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-[#66000E]" />
                  <span>{isEn ? 'Buyer & Recipient Information' : 'Informasi Pembeli & Penerima'}</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#706866] mb-1">{isEn ? 'Full Name *' : 'Nama Lengkap *'}</label>
                    <input
                      type="text"
                      required
                      placeholder={isEn ? 'Your Name' : 'Nama Anda'}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E5E0DD] text-xs text-[#241A1A] bg-[#FAF7F7] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E] transition"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#706866] mb-1">{isEn ? 'WhatsApp No. *' : 'No. WhatsApp *'}</label>
                    <input
                      type="tel"
                      required
                      placeholder="081234567890"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-[#E5E0DD] text-xs text-[#241A1A] bg-[#FAF7F7] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E] transition"
                    />
                  </div>
                </div>
              </div>

              {/* Destination & Dynamic Ongkir */}
              <div className="space-y-2.5 pt-3 border-t border-[#E5E0DD]">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-[#241A1A] uppercase tracking-wider flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#66000E]" />
                    <span>{isEn ? 'Shipping Address & Courier' : 'Alamat Pengiriman & Kurir'}</span>
                  </h4>
                  <span className="text-[10px] font-semibold text-[#706866] bg-[#FAF7F7] px-2 py-0.5 rounded-full border border-[#E5E0DD]">
                    {isEn ? 'Weight' : 'Berat'}: {totalWeightGrams}g ({totalWeightKg} kg)
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#706866] mb-1">{isEn ? 'Destination City *' : 'Kota Tujuan *'}</label>
                    <SearchableSelect
                      value={city}
                      onChange={(e) => {
                        const selectedCity = e.target.value;
                        setCity(selectedCity);
                        if (!selectedCity) {
                          setPostalCode('');
                          return;
                        }
                        const matchCity = INDONESIAN_CITIES.find((c) => c.name === selectedCity);
                        if (matchCity?.postalCode) {
                          setPostalCode(matchCity.postalCode);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-[#E5E0DD] text-xs font-medium text-[#241A1A] bg-white focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E] transition cursor-pointer"
                    >
                      <option value="">{isEn ? '-- Select Destination City --' : '-- Pilih Kota Tujuan --'}</option>
                      {INDONESIAN_CITIES.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name} ({c.province})
                        </option>
                      ))}
                    </SearchableSelect>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#706866] mb-1">{isEn ? 'Destination Postal Code *' : 'Kode Pos Tujuan *'}</label>
                    <input
                      type="text"
                      maxLength={5}
                      required
                      placeholder="12730"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value.replace(/\D/g, ''))}
                      className="w-full px-3 py-2 rounded-xl border border-[#E5E0DD] text-xs font-mono font-bold text-[#241A1A] bg-white focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E] transition"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#706866] mb-1">{isEn ? 'Full Address *' : 'Alamat Lengkap *'}</label>
                  <textarea
                    rows={2}
                    required
                    placeholder={isEn ? 'Street Name No. XX, RT/RW, Village, Landmark...' : 'Jl. Nama Jalan No. XX, RT/RW, Kelurahan, Patokan...'}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#E5E0DD] text-xs text-[#241A1A] bg-[#FAF7F7] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#66000E]/20 focus:border-[#66000E] transition"
                  />
                </div>

                {/* Couriers */}
                <div className="space-y-1.5 pt-1">
                  <label className="block text-[11px] font-semibold text-[#706866]">{isEn ? 'Choose a Courier Service' : 'Pilih Layanan Ekspedisi'}</label>
                  <div className="space-y-1.5">
                    {availableRates.map((rate) => {
                      const isSelected = courier === rate.courier;
                      return (
                        <div
                          key={rate.courier}
                          onClick={() => {
                            setCourier(rate.courier);
                            setSelectedRate(rate);
                          }}
                          className={`p-2.5 rounded-xl border transition cursor-pointer flex items-center justify-between ${
                            isSelected
                              ? 'border-[#66000E] bg-[#F5E8EA]/40 shadow-2xs'
                              : 'border-[#E5E0DD] bg-white hover:bg-[#FAF7F7]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Truck className={`w-4 h-4 ${isSelected ? 'text-[#66000E]' : 'text-[#706866]'}`} />
                            <div>
                              <div className="flex items-center gap-1.5">
                                <span className="font-bold text-xs text-[#241A1A]">
                                  {rate.courier} - {rate.serviceName}
                                </span>
                                {rate.badge && (
                                  <span className="text-[9px] font-bold bg-[#F5E8EA] text-[#66000E] px-1.5 py-0.2 rounded-full border border-[#E6DDDA]">
                                    {rate.badge}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-[#706866]">{isEn ? 'Estimate' : 'Estimasi'}: {rate.etd}</span>
                            </div>
                          </div>

                          <span className="text-xs font-black text-[#241A1A]">
                            {formatRupiah(rate.cost)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* PAYMENT CHANNELS SELECTOR */}
              <div className="space-y-2.5 pt-3 border-t border-[#E5E0DD]">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-[#241A1A] uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#66000E]" />
                      <span>{isEn ? 'Payment Method (Kroomoney)' : 'Metode Pembayaran (Kroomoney)'}</span>
                    </h4>
                    <p className="text-[10px] text-[#706866]">
                      {isEn ? 'Online payment, verified automatically' : 'Pembayaran online, terverifikasi otomatis'}
                    </p>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                    <CheckCircle className="w-3 h-3" />
                    <span>{isEn ? 'Automatic 24/7 Check' : 'Cek Otomatis 24 Jam'}</span>
                  </span>
                </div>

                <KroomoneyMethodPicker
                  methods={kmMethods.methods}
                  methodRequired={kmMethods.methodRequired}
                  sandbox={kmMethods.sandbox}
                  loading={kmMethods.loading}
                  error={kmMethods.error}
                  selected={selectedChannelId}
                  onSelect={setSelectedChannelId}
                  onRetry={kmMethods.reload}
                />
              </div>
              {/* Voucher Promo */}
              {store?.id && (
                <CheckoutVoucherBox voucher={voucher} tone="classic" className="pt-3 border-t border-[#E5E0DD]" />
              )}
            </div>

            {/* Bottom Action */}
            <div className="p-4 border-t border-[#E5E0DD] bg-[#FAF7F7] space-y-3 shrink-0">
              <div className="space-y-1 text-xs">
                <div className="flex items-center justify-between text-[#706866]">
                  <span>{isEn ? 'Product Subtotal:' : 'Subtotal Produk:'}</span>
                  <span>{formatRupiah(subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex items-center justify-between text-emerald-700">
                    <span>Voucher {voucher.code || ''}:</span>
                    <span className="font-semibold">- {formatRupiah(discountAmount)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between text-[#706866]">
                  <span>{isEn ? 'Shipping Cost' : 'Ongkos Kirim'} ({courier}):</span>
                  <span>{formatRupiah(shippingCost)}</span>
                </div>
                <div className="flex items-center justify-between text-sm font-black text-[#241A1A] pt-1.5 border-t border-[#E5E0DD]">
                  <span>{isEn ? 'Total Bill:' : 'Total Tagihan:'}</span>
                  <span className="text-[#66000E] font-black">{formatRupiah(grandTotal)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStep('cart')}
                  className="px-3 py-2.5 rounded-xl border border-[#E5E0DD] bg-white text-[#706866] hover:bg-[#FAF7F7] transition cursor-pointer text-xs"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || (kmMethods.methodRequired && !selectedMethod)}
                  className="flex-1 py-3 rounded-xl bg-[#66000E] hover:bg-[#801010] text-white text-xs font-bold shadow-xs transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <span>{isEn ? 'Pay Now' : 'Bayar Sekarang'} ({formatRupiah(grandTotal)})</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </form>
        )}

        {/* STEP 4: ORDER SUCCESS */}
        {step === 'success' && completedOrder && (
          <div className="flex-1 flex flex-col justify-between overflow-hidden">
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-center">
              <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto border border-emerald-200 shadow-2xs">
                <CheckCircle className="w-7 h-7" />
              </div>

              <div>
                {isCompletedPaid ? (
                  <div className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold mb-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Automatically Paid via Kroomoney' : 'Lunas Otomatis via Kroomoney'}</span>
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold mb-1">
                    <Clock className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Awaiting Payment' : 'Menunggu Pembayaran'}</span>
                  </div>
                )}
                <h4 className="font-extrabold text-lg text-[#241A1A]">{isEn ? 'Order Created Successfully!' : 'Pesanan Berhasil Dibuat!'}</h4>
                <p className="text-xs text-[#706866] mt-1">
                  {isCompletedPaid ? (
                    isEn ? (
                      <>Thank you, your payment has been received and the order has been forwarded to <strong>{store.name}</strong>.</>
                    ) : (
                      <>Terima kasih, pembayaran telah diterima dan pesanan telah diteruskan ke toko <strong>{store.name}</strong>.</>
                    )
                  ) : isEn ? (
                    <>Your order has been forwarded to <strong>{store.name}</strong>. Complete the online payment on the Kroomoney page.</>
                  ) : (
                    <>Pesanan telah diteruskan ke toko <strong>{store.name}</strong>. Selesaikan pembayaran online di halaman Kroomoney.</>
                  )}
                </p>
              </div>

              {/* Receipt Card */}
              <div className="p-4 rounded-2xl bg-[#FAF7F7] border border-[#E5E0DD] text-left space-y-2.5 text-xs">
                <div className="flex items-center justify-between pb-2 border-b border-[#E5E0DD]">
                  <span className="text-[#706866]">{isEn ? 'Order Number:' : 'Nomor Pesanan:'}</span>
                  <span className="font-mono font-black text-[#241A1A]">{completedOrder.orderNumber}</span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-[#E5E0DD]">
                  <span className="text-[#706866]">{isEn ? 'Recipient:' : 'Penerima:'}</span>
                  <span className="font-bold text-[#241A1A]">
                    {completedOrder.customerName} ({completedOrder.customerPhone})
                  </span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-[#E5E0DD]">
                  <span className="text-[#706866]">{isEn ? 'Courier & Shipping:' : 'Kurir & Ongkir:'}</span>
                  <span className="font-medium text-[#241A1A]">
                    {completedOrder.courier} ({formatRupiah(completedOrder.shippingCost)})
                  </span>
                </div>
                <div className="flex items-center justify-between pb-2 border-b border-[#E5E0DD]">
                  <span className="text-[#706866]">{isEn ? 'Payment Method:' : 'Metode Pembayaran:'}</span>
                  {isCompletedPaid ? (
                    <span className="text-emerald-700 font-bold flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Paid' : 'Lunas'} ({completedOrder.paymentMethod})</span>
                    </span>
                  ) : (
                    <span className="text-amber-800 font-bold text-right">{completedOrder.paymentMethod}</span>
                  )}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-bold text-[#241A1A]">{isEn ? 'Payment Total:' : 'Total Pembayaran:'}</span>
                  <span className="font-black text-base text-[#66000E]">
                    {formatRupiah(completedOrder.grandTotal)}
                  </span>
                </div>
              </div>

              {/* Pembayaran online Kroomoney */}
              <KroomoneyPayPanel
                baseId={completedOrder.orderNumber}
                amount={completedOrder.grandTotal}
                paymentMethod={selectedMethod?.code || undefined}
                methodName={selectedMethod?.name}
                autoStart={!isCompletedPaid}
                preopenedTab={paymentTab}
                alreadyPaid={isCompletedPaid}
                onPaid={() => {
                  setCompletedOrder((current) =>
                    current ? { ...current, paymentStatus: 'Sudah Dibayar', shippingStatus: 'Diproses' } : current
                  );
                  try {
                    confetti({ particleCount: 80, spread: 70, origin: { y: 0.6 } });
                  } catch {}
                }}
              />

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyOrderNumber}
                  className="w-full py-2.5 rounded-xl bg-[#241A1A] hover:bg-black text-white text-xs font-bold shadow-xs transition flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {isCopiedOrderNumber ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>
                    {isCopiedOrderNumber
                      ? (isEn ? 'Order Number Copied!' : 'Nomor Pesanan Tersalin!')
                      : (isEn ? 'Copy Order Number' : 'Salin Nomor Pesanan')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setStep('cart');
                    onClose();
                  }}
                  className="w-full py-2.5 rounded-xl border border-[#E5E0DD] hover:bg-[#FAF7F7] text-xs font-semibold text-[#706866] transition cursor-pointer"
                >
                  {isEn ? 'Done & Shop Again' : 'Selesai & Belanja Lagi'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
