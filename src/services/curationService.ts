import { supabase } from './supabaseClient';
import { CURATION_DRAFT_PREFIX, userScopedKey } from '../utils/communityModuleStorage';

/**
 * Kurasi Produk Komunitas (Modul Komunitas).
 *
 * Sub-Admin Produk menilai produk toko binaan komunitasnya; Sub-Admin Utama hanya membaca.
 * Penilaian bersifat rekomendasi tingkat komunitas, tidak mengubah tabel `products`.
 * Tulis HANYA lewat RPC `curate_community_product` / `reset_community_product_curation`
 * (validasi peran, komunitas & input ada di database, lihat
 * supabase/migrations/20261214_community_product_curation.sql). Baca dibatasi RLS ke
 * komunitas milik user sesi.
 */

export type CurationStatus = 'recommended' | 'needs_improvement' | 'not_recommended';

/** Status tampilan: produk tanpa baris penilaian = `pending` (belum dinilai). */
export type CurationViewStatus = CurationStatus | 'pending';

export interface ProductCuration {
  communityId: string;
  productId: string;
  status: CurationStatus;
  note?: string;
  isFeatured: boolean;
  curatedBy?: string;
  /** Nama penilai (dari RPC baca; tidak ada di hasil simpan). */
  curatedByName?: string;
  curatedAt: string;
}

export interface CurationHistoryEntry {
  id: number;
  productId: string;
  status: CurationStatus | 'reset';
  note?: string;
  isFeatured: boolean;
  curatedBy?: string;
  curatedByName?: string;
  createdAt: string;
}

/** Filter tab Kurasi. */
export type CurationListFilter = 'all' | CurationViewStatus | 'featured';

/** Produk toko binaan beserta hasil kurasinya (bentuk ringkas untuk tab Kurasi). */
export interface CurationProduct {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  status?: string;
  description: string;
  imageUrl?: string;
  images: string[];
  storeId: string;
  storeName: string;
  createdAt?: string;
  curation?: ProductCuration;
}

export interface CurationMetrics {
  total: number;
  pending: number;
  recommended: number;
  needs_improvement: number;
  not_recommended: number;
  featured: number;
}

export interface CurationListPage {
  metrics: CurationMetrics;
  stores: { id: string; name: string }[];
  /** Jumlah produk yang cocok dengan filter (untuk paginasi). */
  total: number;
  products: CurationProduct[];
}

export type CurationErrorCode =
  | 'not_logged_in'
  | 'forbidden'
  | 'no_community'
  | 'product_not_found'
  | 'not_in_community'
  | 'invalid_status'
  | 'note_required'
  | 'note_too_long'
  | 'featured_requires_recommended'
  | 'not_curated'
  | 'invalid_store'
  | 'unknown';

export const CURATION_NOTE_MAX = 500;
export const CURATION_NOTE_MIN = 5;

export class CurationError extends Error {
  code: CurationErrorCode;
  constructor(code: CurationErrorCode) {
    super(code);
    this.code = code;
  }
}

const KNOWN_CODES: CurationErrorCode[] = [
  'not_logged_in',
  'forbidden',
  'no_community',
  'product_not_found',
  'not_in_community',
  'invalid_status',
  'note_required',
  'note_too_long',
  'featured_requires_recommended',
  'not_curated',
  'invalid_store',
];

const toCode = (raw: unknown): CurationErrorCode =>
  KNOWN_CODES.includes(raw as CurationErrorCode) ? (raw as CurationErrorCode) : 'unknown';

/** Pesan dua bahasa untuk kode penolakan dari database. */
export const curationErrorText = (code: CurationErrorCode, isEn: boolean): string => {
  switch (code) {
    case 'not_logged_in':
      return isEn ? 'Your session has ended. Please sign in again.' : 'Sesi Anda berakhir. Silakan masuk kembali.';
    case 'forbidden':
      return isEn ? 'Only the Product Admin can curate products.' : 'Hanya Admin Produk yang dapat mengurasi produk.';
    case 'no_community':
      return isEn ? 'Your account is not linked to a community.' : 'Akun Anda belum terhubung ke komunitas.';
    case 'product_not_found':
      return isEn ? 'Product not found. It may have been deleted.' : 'Produk tidak ditemukan. Mungkin sudah dihapus.';
    case 'not_in_community':
      return isEn ? 'This product does not belong to a store in your community.' : 'Produk ini bukan milik toko binaan komunitas Anda.';
    case 'invalid_status':
      return isEn ? 'Choose a curation result.' : 'Pilih hasil kurasi.';
    case 'note_required':
      return isEn
        ? `Add a note of at least ${CURATION_NOTE_MIN} characters explaining your assessment.`
        : `Tambahkan catatan minimal ${CURATION_NOTE_MIN} karakter yang menjelaskan penilaian Anda.`;
    case 'note_too_long':
      return isEn ? `Note is too long (max ${CURATION_NOTE_MAX} characters).` : `Catatan terlalu panjang (maks. ${CURATION_NOTE_MAX} karakter).`;
    case 'featured_requires_recommended':
      return isEn ? 'Only recommended products can be featured.' : 'Hanya produk yang direkomendasikan yang bisa dijadikan unggulan.';
    case 'not_curated':
      return isEn ? 'This product has not been assessed yet.' : 'Produk ini belum dinilai.';
    default:
      return isEn ? 'Failed to save curation. Please try again.' : 'Gagal menyimpan kurasi. Silakan coba lagi.';
  }
};

/** Label dua bahasa untuk status kurasi. */
export const curationStatusLabel = (status: CurationViewStatus | 'reset', isEn: boolean): string => {
  switch (status) {
    case 'recommended':
      return isEn ? 'Recommended' : 'Direkomendasikan';
    case 'needs_improvement':
      return isEn ? 'Needs improvement' : 'Perlu perbaikan';
    case 'not_recommended':
      return isEn ? 'Not recommended' : 'Tidak direkomendasikan';
    case 'reset':
      return isEn ? 'Assessment cleared' : 'Penilaian dibatalkan';
    default:
      return isEn ? 'Not assessed' : 'Belum dinilai';
  }
};

const mapCuration = (r: any): ProductCuration => ({
  communityId: String(r.community_id),
  productId: String(r.product_id),
  status: r.status as CurationStatus,
  note: r.note || undefined,
  isFeatured: !!r.is_featured,
  curatedBy: r.curated_by || undefined,
  curatedAt: r.curated_at,
});

const mapHistory = (r: any): CurationHistoryEntry => ({
  id: Number(r.id),
  productId: String(r.product_id),
  status: r.status,
  note: r.note || undefined,
  isFeatured: !!r.is_featured,
  curatedBy: r.curated_by || undefined,
  curatedByName: r.curated_by_name || undefined,
  createdAt: r.created_at,
});

const mapCurationProduct = (r: any): CurationProduct => {
  const images = Array.isArray(r.images) ? r.images.filter((x: unknown) => typeof x === 'string' && x) : [];
  return {
    id: String(r.id),
    name: String(r.name || ''),
    category: r.category || '',
    price: Number(r.price) || 0,
    stock: Number(r.stock) || 0,
    status: r.status || undefined,
    description: r.description || '',
    imageUrl: r.image_url || undefined,
    images,
    storeId: String(r.store_id),
    storeName: String(r.store_name || r.store_id),
    createdAt: r.created_at || undefined,
    curation: r.curation_status
      ? {
          communityId: '',
          productId: String(r.id),
          status: r.curation_status,
          note: r.note || undefined,
          isFeatured: !!r.is_featured,
          curatedByName: r.curated_by_name || undefined,
          curatedAt: r.curated_at,
        }
      : undefined,
  };
};

class CurationService {
  /** Semua penilaian di komunitas user sesi (RLS membatasi ke komunitasnya). */
  async listCurations(): Promise<ProductCuration[]> {
    const { data, error } = await supabase
      .from('community_product_curations')
      .select('*')
      .order('curated_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(mapCuration);
  }

  /** Riwayat keputusan kurasi satu produk (terbaru dulu), dengan nama penilai. */
  async getHistory(productId: string, limit = 20): Promise<CurationHistoryEntry[]> {
    const { data, error } = await supabase.rpc('curation_get_history', { p_product_id: productId, p_limit: limit });
    if (error) throw new CurationError('unknown');
    if (!data?.success) throw new CurationError(toCode(data?.code));
    return (data.history || []).map(mapHistory);
  }

  /**
   * Satu halaman produk toko binaan untuk tab Kurasi. Filter, urutan (belum dinilai dulu),
   * dan pembagian halaman dikerjakan database (RPC curation_list_products).
   */
  async listProducts(opts: {
    search?: string;
    storeId?: string;
    status?: CurationListFilter;
    limit?: number;
    offset?: number;
    /** Hanya satu produk (mis. membuka usulan Asisten Belanja). */
    productId?: string;
  }): Promise<CurationListPage> {
    const { data, error } = await supabase.rpc('curation_list_products', {
      p_search: opts.search?.trim() || null,
      p_store_id: opts.storeId || null,
      p_status: opts.status || 'all',
      p_limit: opts.limit ?? 25,
      p_offset: opts.offset ?? 0,
      p_product_id: opts.productId || null,
    });
    if (error) throw new CurationError('unknown');
    if (!data?.success) throw new CurationError(toCode(data?.code));
    const m = data.metrics || {};
    const num = (v: unknown) => Number(v) || 0;
    return {
      metrics: {
        total: num(m.total),
        pending: num(m.pending),
        recommended: num(m.recommended),
        needs_improvement: num(m.needs_improvement),
        not_recommended: num(m.not_recommended),
        featured: num(m.featured),
      },
      stores: (data.stores || []).map((s: any) => ({ id: String(s.id), name: String(s.name || s.id) })),
      total: num(data.total),
      products: (data.products || []).map(mapCurationProduct),
    };
  }

  /** Simpan penilaian. Melempar CurationError dengan kode dari database bila ditolak. */
  async curate(input: {
    productId: string;
    status: CurationStatus;
    note?: string;
    isFeatured?: boolean;
  }): Promise<ProductCuration> {
    const { data, error } = await supabase.rpc('curate_community_product', {
      p_product_id: input.productId,
      p_status: input.status,
      p_note: input.note?.trim() || null,
      p_featured: !!input.isFeatured && input.status === 'recommended',
    });
    if (error) throw new CurationError('unknown');
    if (!data?.success) throw new CurationError(toCode(data?.code));
    return mapCuration(data.curation);
  }

  /** Batalkan penilaian; produk kembali "belum dinilai". */
  async reset(productId: string): Promise<void> {
    const { data, error } = await supabase.rpc('reset_community_product_curation', {
      p_product_id: productId,
    });
    if (error) throw new CurationError('unknown');
    if (!data?.success) throw new CurationError(toCode(data?.code));
  }
}

export const curationService = new CurationService();

/**
 * Draf penilaian dari Asisten Belanja ("Pakai usulan"). Disimpan sementara di sessionStorage
 * lalu dibaca tab Kurasi untuk MENGISI form; penyimpanan tetap lewat tombol "Simpan penilaian".
 * Tanpa `status` (mis. "Nilai ulang" setelah produk diperbaiki): tab Kurasi hanya membuka produknya
 * dengan penilaian yang tersimpan, tanpa usulan.
 */
export interface CurationDraft {
  productId: string;
  status?: CurationStatus;
  note?: string;
  isFeatured?: boolean;
}

/** Event saat draf baru dibuat; tab Kurasi yang sedang terbuka langsung mengisinya. */
export const CURATION_DRAFT_EVENT = 'lapakq:curation-draft';

/** Draf disimpan per user (lihat utils/communityModuleStorage); tanpa user tidak disimpan. */
export function setCurationDraft(userId: string | undefined, draft: CurationDraft): void {
  const key = userScopedKey(CURATION_DRAFT_PREFIX, userId);
  if (!key) return;
  try {
    sessionStorage.setItem(key, JSON.stringify(draft));
  } catch {
    // sessionStorage tidak tersedia: draf diabaikan.
  }
  window.dispatchEvent(new Event(CURATION_DRAFT_EVENT));
}

export function takeCurationDraft(userId: string | undefined): CurationDraft | null {
  const key = userScopedKey(CURATION_DRAFT_PREFIX, userId);
  if (!key) return null;
  try {
    const raw = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || typeof d.productId !== 'string') return null;
    if (d.status === undefined || d.status === null) return { productId: d.productId };
    if (!['recommended', 'needs_improvement', 'not_recommended'].includes(d.status)) return null;
    return {
      productId: d.productId,
      status: d.status,
      note: typeof d.note === 'string' ? d.note.slice(0, CURATION_NOTE_MAX) : undefined,
      isFeatured: !!d.isFeatured && d.status === 'recommended',
    };
  } catch {
    return null;
  }
}
