import React, { useEffect, useRef, useState } from 'react';
import {
  ClipboardCheck,
  BadgeCheck,
  Search,
  Store as StoreIcon,
  Package,
  Loader2,
  Star,
  History,
  X,
  RotateCcw,
  ThumbsUp,
  Wrench,
  ThumbsDown,
  Eye,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import SearchableSelect from '../../../components/common/SearchableSelect';
import { User } from '../../../types';
import {
  curationService,
  curationErrorText,
  curationStatusLabel,
  CurationError,
  CurationHistoryEntry,
  CurationListFilter,
  CurationMetrics,
  CurationProduct,
  CurationStatus,
  CurationViewStatus,
  CURATION_NOTE_MAX,
  CURATION_NOTE_MIN,
  CurationDraft,
  takeCurationDraft,
  CURATION_DRAFT_EVENT,
} from '../../../services/curationService';
import { PRODUCTS_CHANGED_EVENT } from '../../../services/communityAssistantService';
import { formatRupiah } from '../../../utils/formatters';

interface AdminCurationTabProps {
  currentUser?: User | null;
  language?: string;
  onShowToast?: (msg: string) => void;
  /** Sub-Admin Produk: boleh menilai. Sub-Admin Utama: hanya melihat ringkasan & riwayat. */
  canCurate?: boolean;
}

type StatusFilter = CurationListFilter;

const PAGE_SIZE = 25;

const EMPTY_METRICS: CurationMetrics = {
  total: 0,
  pending: 0,
  recommended: 0,
  needs_improvement: 0,
  not_recommended: 0,
  featured: 0,
};

const STATUS_BADGE: Record<CurationViewStatus, string> = {
  pending: 'bg-gray-100 text-gray-600 border-gray-200',
  recommended: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  needs_improvement: 'bg-amber-50 text-amber-700 border-amber-200',
  not_recommended: 'bg-red-50 text-red-700 border-red-200',
};

const OPTIONS: { value: CurationStatus; icon: typeof ThumbsUp; tone: string }[] = [
  { value: 'recommended', icon: ThumbsUp, tone: 'border-emerald-500 bg-emerald-50 text-emerald-800' },
  { value: 'needs_improvement', icon: Wrench, tone: 'border-amber-500 bg-amber-50 text-amber-800' },
  { value: 'not_recommended', icon: ThumbsDown, tone: 'border-red-500 bg-red-50 text-red-800' },
];

export const AdminCurationTab: React.FC<AdminCurationTabProps> = ({
  currentUser,
  language = 'id',
  onShowToast,
  canCurate = false,
}) => {
  const isEn = language === 'en';
  const locale = isEn ? 'en-US' : 'id-ID';
  const notify = (msg: string) => onShowToast?.(msg);

  // Satu halaman produk + ringkasan dari database (RPC curation_list_products).
  const [products, setProducts] = useState<CurationProduct[]>([]);
  const [stores, setStores] = useState<{ id: string; name: string }[]>([]);
  const [metrics, setMetrics] = useState<CurationMetrics>(EMPTY_METRICS);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [storeFilter, setStoreFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  // Modal penilaian / detail
  const [selected, setSelected] = useState<CurationProduct | null>(null);
  const [formStatus, setFormStatus] = useState<CurationStatus | null>(null);
  const [formNote, setFormNote] = useState('');
  const [formFeatured, setFormFeatured] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [history, setHistory] = useState<CurationHistoryEntry[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [fromAssistant, setFromAssistant] = useState(false);
  const requestSeq = useRef(0);
  const historySeq = useRef(0);

  const communityId = currentUser?.communityId;
  const communityName = (currentUser?.communityName || '').trim();
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Pencarian diketik: tunggu sebentar sebelum meminta ke server.
  useEffect(() => {
    const t = window.setTimeout(() => setSearchQuery(searchInput.trim()), 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  // Filter berubah: kembali ke halaman pertama.
  useEffect(() => {
    setPage(0);
  }, [searchQuery, storeFilter, statusFilter]);

  const loadPage = async () => {
    if (!communityId) return;
    const seq = ++requestSeq.current;
    setLoading(true);
    setLoadError(false);
    try {
      const res = await curationService.listProducts({
        search: searchQuery,
        storeId: storeFilter === 'all' ? undefined : storeFilter,
        status: statusFilter,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      });
      if (seq !== requestSeq.current) return; // jawaban permintaan lama
      setProducts(res.products);
      setStores(res.stores);
      setMetrics(res.metrics);
      setTotal(res.total);
      // Halaman di luar jangkauan (mis. setelah item terakhir berubah status): mundur satu.
      if (res.products.length === 0 && page > 0 && res.total > 0) setPage(Math.ceil(res.total / PAGE_SIZE) - 1);
    } catch (err) {
      if (seq !== requestSeq.current) return;
      console.error('[AdminCurationTab] load error:', err);
      setLoadError(true);
    } finally {
      if (seq === requestSeq.current) setLoading(false);
    }
  };

  useEffect(() => {
    loadPage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [communityId, searchQuery, storeFilter, statusFilter, page]);

  // Usulan dari Asisten Belanja ("Pakai usulan"): ambil produknya dari server lalu isi form;
  // manusia yang menyimpan. Dipanggil saat tab dibuka dan saat draf baru dibuat.
  const openDraftIfAny = async () => {
    if (!canCurate) return;
    const draft = takeCurationDraft(currentUser?.id);
    if (!draft) return;
    try {
      const res = await curationService.listProducts({ productId: draft.productId, limit: 1 });
      const product = res.products[0];
      if (product) openProduct(product, draft);
      else notify(curationErrorText('not_in_community', isEn));
    } catch (err) {
      notify(curationErrorText(err instanceof CurationError ? err.code : 'unknown', isEn));
    }
  };

  // Produk diperbaiki dari Asisten Belanja saat tab ini terbuka di balik panel: muat ulang daftar.
  useEffect(() => {
    const onChanged = () => loadPage();
    window.addEventListener(PRODUCTS_CHANGED_EVENT, onChanged);
    return () => window.removeEventListener(PRODUCTS_CHANGED_EVENT, onChanged);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [communityId, searchQuery, storeFilter, statusFilter, page]);

  useEffect(() => {
    if (!communityId) return;
    openDraftIfAny();
    window.addEventListener(CURATION_DRAFT_EVENT, openDraftIfAny);
    return () => window.removeEventListener(CURATION_DRAFT_EVENT, openDraftIfAny);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [communityId, canCurate]);

  const openProduct = async (p: CurationProduct, draft?: CurationDraft) => {
    const c = p.curation;
    setSelected(p);
    // Draf tanpa status = hanya membuka produk (nilai ulang); form diisi penilaian tersimpan.
    const proposal = draft?.status ? draft : undefined;
    setFormStatus(proposal?.status || c?.status || null);
    setFormNote(proposal ? proposal.note || '' : c?.note || '');
    setFormFeatured(proposal ? !!proposal.isFeatured : !!c?.isFeatured);
    setFromAssistant(!!proposal);
    setFormError('');
    setConfirmReset(false);
    setHistory([]);
    setHistoryLoading(true);
    const seq = ++historySeq.current;
    try {
      const list = await curationService.getHistory(p.id);
      if (seq === historySeq.current) setHistory(list);
    } catch (err) {
      console.error('[AdminCurationTab] history error:', err);
    } finally {
      if (seq === historySeq.current) setHistoryLoading(false);
    }
  };

  const closeModal = () => {
    if (saving) return;
    setSelected(null);
    setConfirmReset(false);
  };

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeModal();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, saving]);

  const noteTrimmed = formNote.trim();
  const noteNeeded = formStatus !== null && formStatus !== 'recommended';

  const handleSave = async () => {
    if (!selected || !formStatus) {
      setFormError(curationErrorText('invalid_status', isEn));
      return;
    }
    if (noteNeeded && noteTrimmed.length < CURATION_NOTE_MIN) {
      setFormError(curationErrorText('note_required', isEn));
      return;
    }
    if (noteTrimmed.length > CURATION_NOTE_MAX) {
      setFormError(curationErrorText('note_too_long', isEn));
      return;
    }
    setSaving(true);
    setFormError('');
    try {
      const saved = await curationService.curate({
        productId: selected.id,
        status: formStatus,
        note: noteTrimmed,
        isFeatured: formStatus === 'recommended' && formFeatured,
      });
      notify(
        isEn
          ? `"${selected.name}" marked as ${curationStatusLabel(saved.status, true).toLowerCase()}.`
          : `"${selected.name}" ditandai ${curationStatusLabel(saved.status, false).toLowerCase()}.`
      );
      setSelected(null);
      loadPage(); // ringkasan & urutan ikut diperbarui
    } catch (err) {
      const code = err instanceof CurationError ? err.code : 'unknown';
      setFormError(curationErrorText(code, isEn));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!selected) return;
    setSaving(true);
    setFormError('');
    try {
      await curationService.reset(selected.id);
      notify(isEn ? `Assessment for "${selected.name}" cleared.` : `Penilaian "${selected.name}" dibatalkan.`);
      setSelected(null);
      setConfirmReset(false);
      loadPage();
    } catch (err) {
      const code = err instanceof CurationError ? err.code : 'unknown';
      setFormError(curationErrorText(code, isEn));
    } finally {
      setSaving(false);
    }
  };

  const formatDate = (iso?: string) =>
    iso
      ? new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '—';

  const assessed = metrics.total - metrics.pending;
  const progress = metrics.total ? Math.round((assessed / metrics.total) * 100) : 0;

  const metricCards: { key: StatusFilter; label: string; value: number; tone: string }[] = [
    { key: 'pending', label: curationStatusLabel('pending', isEn), value: metrics.pending, tone: 'text-gray-900' },
    { key: 'recommended', label: curationStatusLabel('recommended', isEn), value: metrics.recommended, tone: 'text-emerald-600' },
    { key: 'needs_improvement', label: curationStatusLabel('needs_improvement', isEn), value: metrics.needs_improvement, tone: 'text-amber-600' },
    { key: 'not_recommended', label: curationStatusLabel('not_recommended', isEn), value: metrics.not_recommended, tone: 'text-red-600' },
    { key: 'featured', label: isEn ? 'Community picks' : 'Unggulan komunitas', value: metrics.featured, tone: 'text-[#66000E]' },
  ];

  const selectedCuration = selected?.curation;
  const selectedImage = selected ? selected.imageUrl || selected.images[0] : undefined;
  const selectedPhotoCount = selected ? (selected.images.length || (selected.imageUrl ? 1 : 0)) : 0;

  if (!communityId) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs py-16 text-center text-gray-500">
        <BadgeCheck className="w-10 h-10 mx-auto stroke-1 mb-2 opacity-60" />
        <p className="text-sm font-medium text-gray-700">{curationErrorText('no_community', isEn)}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-gray-200 shadow-xs">
        <div className="flex items-center gap-2">
          <div className="p-2 bg-[#66000E]/10 rounded-lg text-[#66000E]">
            <BadgeCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900">
              {canCurate
                ? (isEn ? `Product Curation — ${communityName}` : `Kurasi Produk — ${communityName}`)
                : (isEn ? `Curation Summary — ${communityName}` : `Ringkasan Kurasi — ${communityName}`)}
            </h1>
            <p className="text-xs text-gray-500">
              {canCurate
                ? (isEn
                    ? 'Assess member-store products and pick the community’s featured products. Assessments do not change what stores display.'
                    : 'Nilai produk toko binaan dan pilih produk unggulan komunitas. Penilaian tidak mengubah tampilan toko.')
                : (isEn
                    ? 'Curation results by the Product Admin for member stores in your community.'
                    : 'Hasil kurasi Admin Produk untuk toko binaan di komunitas Anda.')}
            </p>
          </div>
        </div>
        <div className="sm:text-right">
          <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">{isEn ? 'Assessed' : 'Sudah dinilai'}</p>
          <p className="text-sm font-bold text-gray-900">
            {isEn
              ? `${assessed.toLocaleString(locale)} of ${metrics.total.toLocaleString(locale)} products (${progress}%)`
              : `${assessed.toLocaleString(locale)} dari ${metrics.total.toLocaleString(locale)} produk (${progress}%)`}
          </p>
          <div className="mt-1 h-1.5 w-full sm:w-48 bg-gray-100 rounded-full overflow-hidden">
            <div className="h-full bg-[#66000E] transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      </div>

      {/* Ringkasan (klik untuk memfilter) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {metricCards.map((m) => (
          <button
            key={m.key}
            type="button"
            onClick={() => setStatusFilter(statusFilter === m.key ? 'all' : m.key)}
            className={`text-left bg-white p-3.5 rounded-xl border shadow-xs transition cursor-pointer hover:border-[#66000E]/40 ${
              statusFilter === m.key ? 'border-[#66000E] ring-1 ring-[#66000E]/20' : 'border-gray-200'
            }`}
            aria-pressed={statusFilter === m.key}
          >
            <span className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">{m.label}</span>
            <p className={`text-xl font-bold mt-1 ${m.tone}`}>{m.value.toLocaleString(locale)}</p>
          </button>
        ))}
      </div>

      {/* Filter */}
      <div className="bg-white p-3 rounded-xl border border-gray-200 shadow-xs flex flex-col md:flex-row gap-2.5 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder={isEn ? 'Search by product, category, or store...' : 'Cari nama produk, kategori, atau toko...'}
            aria-label={isEn ? 'Search products' : 'Cari produk'}
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-[#66000E] focus:bg-white transition-all"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SearchableSelect
            value={storeFilter}
            onChange={(e) => setStoreFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-[#66000E] text-gray-700 font-medium"
          >
            <option value="all">{isEn ? 'All Stores' : 'Semua Toko'}</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </SearchableSelect>
          <SearchableSelect
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            className="px-2.5 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-[#66000E] text-gray-700 font-medium"
          >
            <option value="all">{isEn ? 'All Results' : 'Semua Hasil'}</option>
            <option value="pending">{curationStatusLabel('pending', isEn)}</option>
            <option value="recommended">{curationStatusLabel('recommended', isEn)}</option>
            <option value="needs_improvement">{curationStatusLabel('needs_improvement', isEn)}</option>
            <option value="not_recommended">{curationStatusLabel('not_recommended', isEn)}</option>
            <option value="featured">{isEn ? 'Community picks' : 'Unggulan komunitas'}</option>
          </SearchableSelect>
        </div>
      </div>

      {/* Tabel */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-gray-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-[#66000E]" />
            <span className="text-xs">{isEn ? 'Loading products…' : 'Memuat produk…'}</span>
          </div>
        ) : loadError ? (
          <div className="py-16 text-center">
            <p className="text-sm font-medium text-gray-700">
              {isEn ? 'Failed to load curation data.' : 'Gagal memuat data kurasi.'}
            </p>
            <button
              type="button"
              onClick={loadPage}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {isEn ? 'Try again' : 'Coba lagi'}
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="py-16 text-center text-gray-400">
            <Package className="w-10 h-10 mx-auto stroke-1 mb-2 opacity-60" />
            <p className="text-sm font-medium text-gray-600">
              {metrics.total === 0
                ? (isEn ? 'Member stores have no products yet' : 'Toko binaan belum memiliki produk')
                : (isEn ? 'No products match these filters' : 'Tidak ada produk yang sesuai filter')}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-3">{isEn ? 'Product' : 'Produk'}</th>
                  <th className="px-4 py-3">{isEn ? 'Store' : 'Toko'}</th>
                  <th className="px-4 py-3">{isEn ? 'Price' : 'Harga'}</th>
                  <th className="px-4 py-3">{isEn ? 'Curation' : 'Hasil Kurasi'}</th>
                  <th className="px-4 py-3">{isEn ? 'Note' : 'Catatan'}</th>
                  <th className="px-4 py-3">{isEn ? 'Assessed on' : 'Dinilai pada'}</th>
                  <th className="px-4 py-3 text-right">{isEn ? 'Actions' : 'Aksi'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 font-medium">
                {products.map((p) => {
                  const c = p.curation;
                  const status: CurationViewStatus = c?.status || 'pending';
                  const img = p.imageUrl || p.images[0];
                  return (
                    <tr key={p.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-gray-100 border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
                            {img ? (
                              <img src={img} alt={p.name} className="w-full h-full object-cover" />
                            ) : (
                              <Package className="w-5 h-5 text-gray-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-gray-900 truncate max-w-[200px] sm:max-w-[260px]">{p.name}</p>
                            <span className="text-[10px] text-gray-400">{p.category}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5 text-gray-700">
                          <StoreIcon className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                          <span className="truncate max-w-[140px]">{p.storeName}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-gray-900">{formatRupiah(p.price)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${STATUS_BADGE[status]}`}>
                            {curationStatusLabel(status, isEn)}
                          </span>
                          {c?.isFeatured && (
                            <Star
                              className="w-3.5 h-3.5 text-amber-500 fill-amber-400"
                              aria-label={isEn ? 'Community pick' : 'Unggulan komunitas'}
                            />
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        <span className="block truncate max-w-[220px]" title={c?.note || undefined}>
                          {c?.note || '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                        {formatDate(c?.curatedAt)}
                        {c?.curatedByName && <span className="block text-[10px] text-gray-400">{c.curatedByName}</span>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openProduct(p)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                            canCurate && status === 'pending'
                              ? 'bg-[#66000E] hover:bg-[#4d000a] text-white'
                              : 'bg-white border border-gray-200 hover:bg-gray-100 text-gray-700'
                          }`}
                        >
                          {canCurate ? <ClipboardCheck className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          {canCurate
                            ? status === 'pending'
                              ? (isEn ? 'Assess' : 'Nilai')
                              : (isEn ? 'Change' : 'Ubah')
                            : (isEn ? 'Details' : 'Detail')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loading && !loadError && total > PAGE_SIZE && (
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-t border-gray-100 text-xs text-gray-600">
            <span>
              {isEn
                ? `${(page * PAGE_SIZE + 1).toLocaleString(locale)}–${Math.min(total, (page + 1) * PAGE_SIZE).toLocaleString(locale)} of ${total.toLocaleString(locale)} products`
                : `${(page * PAGE_SIZE + 1).toLocaleString(locale)}–${Math.min(total, (page + 1) * PAGE_SIZE).toLocaleString(locale)} dari ${total.toLocaleString(locale)} produk`}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage((n) => Math.max(0, n - 1))}
                disabled={page === 0}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-gray-200 hover:bg-gray-50 cursor-pointer disabled:opacity-40 disabled:cursor-default"
                aria-label={isEn ? 'Previous page' : 'Halaman sebelumnya'}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                {isEn ? 'Previous' : 'Sebelumnya'}
              </button>
              <span className="px-1 text-gray-500">
                {isEn ? `Page ${page + 1} of ${pageCount}` : `Halaman ${page + 1} dari ${pageCount}`}
              </span>
              <button
                type="button"
                onClick={() => setPage((n) => Math.min(pageCount - 1, n + 1))}
                disabled={page >= pageCount - 1}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-gray-200 hover:bg-gray-50 cursor-pointer disabled:opacity-40 disabled:cursor-default"
                aria-label={isEn ? 'Next page' : 'Halaman berikutnya'}
              >
                {isEn ? 'Next' : 'Berikutnya'}
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal penilaian / detail */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-gray-900/40 backdrop-blur-xs"
          onClick={closeModal}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="curation-modal-title"
            className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 p-4 border-b border-gray-100">
              <h2 id="curation-modal-title" className="text-base font-bold text-gray-900">
                {canCurate ? (isEn ? 'Assess product' : 'Nilai produk') : (isEn ? 'Curation details' : 'Detail kurasi')}
              </h2>
              <button
                type="button"
                onClick={closeModal}
                className="p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
                aria-label={isEn ? 'Close' : 'Tutup'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Ringkasan produk sebagai bahan penilaian */}
              <div className="flex gap-3">
                <div className="w-20 h-20 rounded-lg bg-gray-100 border border-gray-200 overflow-hidden shrink-0 flex items-center justify-center">
                  {selectedImage ? (
                    <img src={selectedImage} alt={selected.name} className="w-full h-full object-cover" />
                  ) : (
                    <Package className="w-6 h-6 text-gray-400" />
                  )}
                </div>
                <div className="min-w-0 text-xs space-y-0.5">
                  <p className="text-sm font-semibold text-gray-900">{selected.name}</p>
                  <p className="text-gray-500">
                    {selected.storeName} · {selected.category}
                  </p>
                  <p className="text-gray-700">
                    <span className="font-semibold">{formatRupiah(selected.price)}</span>
                    {' · '}
                    {isEn ? `Stock ${selected.stock}` : `Stok ${selected.stock}`}
                    {' · '}
                    {isEn ? `${selectedPhotoCount} photo(s)` : `${selectedPhotoCount} foto`}
                  </p>
                </div>
              </div>
              <div className="text-xs">
                <p className="font-semibold text-gray-700 mb-1">{isEn ? 'Description' : 'Deskripsi'}</p>
                <p className="text-gray-600 whitespace-pre-line max-h-28 overflow-y-auto bg-gray-50 rounded-lg p-2.5 border border-gray-100">
                  {selected.description?.trim() || (isEn ? 'No description.' : 'Tidak ada deskripsi.')}
                </p>
              </div>

              {canCurate ? (
                <div className="space-y-3">
                  {fromAssistant && (
                    <p className="text-[11px] text-[#66000E] bg-[#66000E]/5 border border-[#66000E]/15 rounded-lg px-3 py-2">
                      {isEn
                        ? 'Filled from the Shopping Assistant’s proposal. Review it before saving.'
                        : 'Diisi dari usulan Asisten Belanja. Periksa kembali sebelum menyimpan.'}
                    </p>
                  )}
                  <fieldset>
                    <legend className="text-xs font-semibold text-gray-700 mb-1.5">{isEn ? 'Curation result' : 'Hasil kurasi'}</legend>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {OPTIONS.map(({ value, icon: Icon, tone }) => {
                        const active = formStatus === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => {
                              setFormStatus(value);
                              if (value !== 'recommended') setFormFeatured(false);
                              setFormError('');
                            }}
                            aria-pressed={active}
                            className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                              active ? tone : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                            }`}
                          >
                            <Icon className="w-4 h-4 shrink-0" />
                            {curationStatusLabel(value, isEn)}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>

                  <div>
                    <label htmlFor="curation-note" className="text-xs font-semibold text-gray-700">
                      {isEn ? 'Note' : 'Catatan'}
                      <span className="font-normal text-gray-500">
                        {noteNeeded
                          ? (isEn ? ' (required: what should be improved?)' : ' (wajib: apa yang perlu diperbaiki?)')
                          : (isEn ? ' (optional)' : ' (opsional)')}
                      </span>
                    </label>
                    <textarea
                      id="curation-note"
                      value={formNote}
                      onChange={(e) => setFormNote(e.target.value.slice(0, CURATION_NOTE_MAX))}
                      rows={3}
                      placeholder={
                        isEn
                          ? 'e.g. Photos are blurry, add size details to the description.'
                          : 'Misal: Foto buram, tambahkan detail ukuran di deskripsi.'
                      }
                      className="mt-1 w-full px-3 py-2 text-xs bg-gray-50 border border-gray-200 rounded-lg focus:outline-none focus:border-[#66000E] focus:bg-white"
                    />
                    <p className="text-[10px] text-gray-400 text-right">
                      {noteTrimmed.length}/{CURATION_NOTE_MAX}
                    </p>
                  </div>

                  <label
                    className={`flex items-start gap-2 text-xs ${formStatus === 'recommended' ? 'text-gray-700 cursor-pointer' : 'text-gray-400'}`}
                  >
                    <input
                      type="checkbox"
                      checked={formFeatured}
                      disabled={formStatus !== 'recommended'}
                      onChange={(e) => setFormFeatured(e.target.checked)}
                      className="mt-0.5 accent-[#66000E]"
                    />
                    <span>
                      <span className="font-semibold">{isEn ? 'Make it a community pick' : 'Jadikan unggulan komunitas'}</span>
                      <span className="block text-[11px] text-gray-500">
                        {isEn ? 'Only available for recommended products.' : 'Hanya untuk produk yang direkomendasikan.'}
                      </span>
                    </span>
                  </label>

                  {formError && (
                    <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                      {formError}
                    </p>
                  )}
                </div>
              ) : (
                <div className="text-xs space-y-1">
                  <p className="font-semibold text-gray-700">{isEn ? 'Curation result' : 'Hasil kurasi'}</p>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                        STATUS_BADGE[selectedCuration?.status || 'pending']
                      }`}
                    >
                      {curationStatusLabel(selectedCuration?.status || 'pending', isEn)}
                    </span>
                    {selectedCuration?.isFeatured && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700">
                        <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                        {isEn ? 'Community pick' : 'Unggulan komunitas'}
                      </span>
                    )}
                  </div>
                  {selectedCuration?.note && <p className="text-gray-600">{selectedCuration.note}</p>}
                </div>
              )}

              {/* Riwayat */}
              <div className="text-xs">
                <p className="font-semibold text-gray-700 mb-1.5 flex items-center gap-1">
                  <History className="w-3.5 h-3.5" />
                  {isEn ? 'History' : 'Riwayat'}
                </p>
                {historyLoading ? (
                  <p className="text-gray-400">{isEn ? 'Loading…' : 'Memuat…'}</p>
                ) : history.length === 0 ? (
                  <p className="text-gray-400">{isEn ? 'No assessments yet.' : 'Belum ada penilaian.'}</p>
                ) : (
                  <ul className="space-y-1.5 max-h-40 overflow-y-auto">
                    {history.map((h) => (
                      <li key={h.id} className="flex flex-wrap items-baseline gap-x-2 border-l-2 border-gray-200 pl-2">
                        <span className="font-semibold text-gray-800">
                          {curationStatusLabel(h.status, isEn)}
                          {h.isFeatured ? (isEn ? ' · community pick' : ' · unggulan') : ''}
                        </span>
                        <span className="text-gray-400">
                          {formatDate(h.createdAt)}
                          {h.curatedByName ? ` · ${h.curatedByName}` : ''}
                        </span>
                        {h.note && <span className="w-full text-gray-600">{h.note}</span>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2 p-4 border-t border-gray-100">
              <div>
                {canCurate && selectedCuration && !confirmReset && (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg text-gray-600 hover:bg-gray-100 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    {isEn ? 'Clear assessment' : 'Batalkan penilaian'}
                  </button>
                )}
                {canCurate && selectedCuration && confirmReset && (
                  <div role="alert" className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-gray-700">
                      {isEn
                        ? 'Clear this assessment? The product goes back to "Not assessed".'
                        : 'Batalkan penilaian ini? Produk kembali "Belum dinilai".'}
                    </span>
                    <button
                      type="button"
                      onClick={handleReset}
                      disabled={saving}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold rounded-lg bg-red-600 hover:bg-red-700 text-white cursor-pointer disabled:opacity-50"
                    >
                      {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      {isEn ? 'Yes, clear' : 'Ya, batalkan'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      disabled={saving}
                      className="px-2.5 py-1.5 font-semibold rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
                    >
                      {isEn ? 'Keep' : 'Tidak jadi'}
                    </button>
                  </div>
                )}
              </div>
              <div className="flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={saving}
                  className="px-3 py-2 text-xs font-semibold rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
                >
                  {canCurate ? (isEn ? 'Cancel' : 'Batal') : (isEn ? 'Close' : 'Tutup')}
                </button>
                {canCurate && (
                  <button
                    type="button"
                    onClick={handleSave}
                    disabled={saving || !formStatus}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-[#66000E] hover:bg-[#4d000a] text-white cursor-pointer disabled:opacity-50"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {isEn ? 'Save assessment' : 'Simpan penilaian'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
