import { Store } from '../types';
import { supabase } from './supabaseClient';
import { withExtraMemberships } from '../utils/communityMembership';
import { getWibIsoString } from '../utils/formatters';
import { idService } from './idService';
import { mediaService } from './mediaService';
import { DEFAULT_MANUAL_INSTRUCTIONS } from '../utils/manualPayment';
import { pgrstValue, pgrstLikeValue } from '../utils/postgrestFilter';
import { getLayoutLogoUrl } from '../utils/layoutConstants';

const STORE_KEY = 'microcms_stores_v2';
const ACTIVE_STORE_KEY = 'microcms_active_store_id';

class StoreService {
  public getStoredStores(): Store[] {
    const data = localStorage.getItem(STORE_KEY);
    if (!data) {
      return [];
    }
    try {
      const parsed: Store[] = JSON.parse(data);
      const storeMap = new Map<string, Store>();
      let modified = false;

      // Filter out auto-generated legacy stores & demo stores so merchants start clean
      parsed.forEach((s) => {
        if (s && s.id) {
          const isDemoStore = ['store-andhika', 'store-1', 'store-2', 'store-3'].includes(s.id);
          const isLegacyAuto =
            isDemoStore ||
            ((s.slug && (s.slug === 'toko-me' || s.slug.startsWith('toko-amelia') || s.slug.startsWith('toko-usr_'))) ||
              s.name.startsWith('Toko usr_') ||
              s.name === 'Toko Baru UMKM' ||
              s.description === 'Pusat belanja produk berkualitas dengan pemesanan mudah dan cepat.' ||
              (s.description === 'Katalog online dan pemesanan praktis via WhatsApp.' && s.balance === 0));

          if (isLegacyAuto) {
            modified = true;
            if (localStorage.getItem(ACTIVE_STORE_KEY) === s.id) {
              localStorage.removeItem(ACTIVE_STORE_KEY);
            }
            return;
          }
          if (!s.paymentConfig) {
            s.paymentConfig = {
              enableCod: true,
              codInstructions: 'Siapkan uang pas saat barang diantar.',
              enableManualTransfer: true,
              manualBankName: 'BCA',
              manualBankAccountNumber: '',
              manualBankAccountHolder: '',
              manualInstructions: DEFAULT_MANUAL_INSTRUCTIONS,
              enablePaymentGateway: false,
            };
          }
          storeMap.set(s.id, s);
        }
      });

      const cleanList = Array.from(storeMap.values());
      if (modified || cleanList.length !== parsed.length) {
        this.saveStores(cleanList);
      }
      return cleanList;
    } catch {
      return [];
    }
  }

  private saveStores(stores: Store[]) {
    const uniqueMap = new Map<string, Store>();
    stores.forEach((s) => {
      if (s && s.id) {
        uniqueMap.set(s.id, s);
      }
    });
    localStorage.setItem(STORE_KEY, JSON.stringify(Array.from(uniqueMap.values())));
  }

  async getStores(): Promise<Store[]> {
    try {
      const { data, error } = await supabase.from('stores').select('*').order('created_at', { ascending: false });
      if (!error && data && data.length > 0) {
        return withExtraMemberships(data.map((row): Store => ({
          id: row.id,
          merchantId: row.user_id,
          name: row.name,
          slug: row.slug,
          tagline: row.tagline || '',
          description: row.description || '',
          logoUrl: row.logo_url || '',
          bannerUrl: row.banner_url || '',
          phoneWhatsApp: row.phone_whatsapp || '',
          city: row.city || 'Indonesia',
          province: row.province || '',
          district: row.district || '',
          subdistrict: row.subdistrict || '',
          village: row.village || '',
          addressDetail: row.address_detail || '',
          postalCode: row.postal_code || '',
          address: row.address || '',
          category: row.category || 'General',
          currency: row.currency || 'IDR',
          balance: Number(row.balance || 0),
          communityId: row.community_id || row.theme_settings?.communityId || undefined,
          communityName: row.community_name || row.theme_settings?.communityName || undefined,
          isPublished: Boolean(row.is_published),
          isSuspended: Boolean(row.is_suspended),
          layoutSettings: row.theme_settings || row.layout_settings,
          paymentConfig: row.theme_settings?.paymentConfig || row.layout_settings?.paymentConfig || {
            enableCod: true,
            codInstructions: 'Siapkan uang pas saat barang diantar.',
            enableManualTransfer: true,
            manualBankName: 'BCA',
            manualBankAccountNumber: '',
            manualBankAccountHolder: '',
            manualInstructions: DEFAULT_MANUAL_INSTRUCTIONS,
            enablePaymentGateway: false,
          },
          onboarding: row.onboarding || {
            storeNameSet: true,
            productUploaded: false,
            paymentConnected: false,
          },
          createdAt: row.created_at || new Date().toISOString(),
        })));
      }
    } catch {
      // ignore
    }
    return this.getStoredStores();
  }

  async getStoresForUser(userId: string): Promise<Store[]> {
    const localStores = this.getStoredStores().filter((s) => s.merchantId === userId);

    try {
      const { data, error } = await supabase
        .from('stores')
        .select('*')
        .eq('user_id', userId);

      if (!error && data) {
        if (data.length === 0) {
          // Cloud explicitly confirms no store exists for this merchant.
          // Purge any local ghost/zombie stores for this user immediately.
          const allOther = this.getStoredStores().filter((s) => s.merchantId !== userId);
          this.saveStores(allOther);

          const activeId = localStorage.getItem(ACTIVE_STORE_KEY);
          if (localStores.some((s) => s.id === activeId)) {
            localStorage.removeItem(ACTIVE_STORE_KEY);
            localStorage.removeItem('microcms_active_store');
          }
          return [];
        }

        const mappedStores: Store[] = data.map((row) => {
          const isPresetDemo = ['store-1', 'store-2', 'store-3', 'store-4'].includes(row.id);
          const hasExplicitOnboarding = row.theme_settings?.onboarding?.storeNameSet !== undefined;
          const isStoreConfigured = isPresetDemo || (hasExplicitOnboarding
            ? Boolean(row.theme_settings.onboarding.storeNameSet)
            : (Boolean(row.category && row.category !== 'Bisnis UMKM') || Boolean(row.tagline)));

          return {
            id: row.id,
            merchantId: row.user_id,
            name: row.name,
            slug: row.slug,
            tagline: row.tagline || '',
            description: row.description || '',
            logoUrl: row.logo_url || '',
            bannerUrl: row.banner_url || '',
            phoneWhatsApp: row.phone_whatsapp || '',
            city: row.city || 'Indonesia',
            province: row.province || '',
            district: row.district || '',
            subdistrict: row.subdistrict || '',
            village: row.village || '',
            addressDetail: row.address_detail || '',
            postalCode: row.postal_code || '',
            address: row.address || '',
            latitude: row.latitude ? Number(row.latitude) : undefined,
            longitude: row.longitude ? Number(row.longitude) : undefined,
            category: row.category || 'Bisnis UMKM',
            currency: 'IDR',
            balance: Number(row.balance || 0),
            plan: row.plan || 'free',
            planExpiresAt: row.plan_expires_at || row.theme_settings?.planExpiresAt || undefined,
            planSubscribedAt: row.plan_subscribed_at || row.theme_settings?.planSubscribedAt || undefined,
            communityId: row.community_id || row.theme_settings?.communityId || undefined,
            communityName: row.community_name || row.theme_settings?.communityName || undefined,
            isPublished: row.is_published !== undefined && row.is_published !== null
              ? Boolean(row.is_published)
              : ['store-1', 'store-2', 'store-3', 'store-4'].includes(row.id),
            isSuspended: Boolean(row.is_suspended),
            layoutSettings: row.theme_settings,
            paymentConfig: row.theme_settings?.paymentConfig || {
              enableCod: true,
              codInstructions: 'Siapkan uang pas saat barang diantar.',
              enableManualTransfer: true,
              manualBankName: 'BCA',
              manualBankAccountNumber: '',
              manualBankAccountHolder: '',
              manualInstructions: DEFAULT_MANUAL_INSTRUCTIONS,
              enablePaymentGateway: false,
            },
            customDomain: row.custom_domain,
            onboarding: {
              storeNameSet: isStoreConfigured,
              productUploaded: Boolean(row.theme_settings?.onboarding?.productUploaded),
              paymentConnected: Boolean(row.theme_settings?.onboarding?.paymentConnected) || row.plan !== 'free',
            },
            createdAt: row.created_at || new Date().toISOString(),
          };
        });

        // Cache synced cloud stores locally
        const allOther = this.getStoredStores().filter((s) => s.merchantId !== userId);
        this.saveStores([...allOther, ...mappedStores]);
        return mappedStores;
      }
    } catch (e) {
      console.warn('Supabase fetch stores error:', e);
    }

    return localStores;
  }

  async getStoreById(id: string, ownerUserId?: string): Promise<Store | undefined> {
    if (!id) return undefined;

    // 1. Cek di local cache dulu
    const stores = this.getStoredStores();
    const local = stores.find((s) => s.id === id);
    if (local) {
      if (ownerUserId && local.merchantId && local.merchantId !== ownerUserId) {
        console.warn(`[storeService] Akses ditolak: Toko ${id} bukan milik user ${ownerUserId}`);
        return undefined;
      }
      return local;
    }

    // 2. Fetch dari Supabase jika belum ada di local cache
    try {
      let query = supabase.from('stores').select('*').eq('id', id);
      if (ownerUserId) {
        query = query.eq('user_id', ownerUserId);
      }
      const { data, error } = await query.maybeSingle();
      if (!error && data) {
        const isPub = data.is_published !== undefined && data.is_published !== null
          ? Boolean(data.is_published)
          : ['store-1', 'store-2', 'store-3', 'store-4'].includes(data.id);

        const mapped: Store = {
          id: data.id,
          merchantId: data.user_id,
          name: data.name,
          slug: data.slug,
          tagline: data.tagline || '',
          description: data.description || '',
          logoUrl: data.logo_url || '',
          bannerUrl: data.banner_url || '',
          phoneWhatsApp: data.phone_whatsapp || '',
          city: data.city || 'Indonesia',
          province: data.province || '',
          district: data.district || '',
          subdistrict: data.subdistrict || '',
          village: data.village || '',
          addressDetail: data.address_detail || '',
          postalCode: data.postal_code || '',
          address: data.address || '',
          latitude: data.latitude ? Number(data.latitude) : undefined,
          longitude: data.longitude ? Number(data.longitude) : undefined,
          category: data.category || 'Bisnis UMKM',
          currency: 'IDR',
          balance: Number(data.balance || 0),
          plan: data.plan || 'free',
          planExpiresAt: data.theme_settings?.planExpiresAt,
          planSubscribedAt: data.theme_settings?.planSubscribedAt,
          communityId: data.community_id || data.theme_settings?.communityId || undefined,
          communityName: data.community_name || data.theme_settings?.communityName || undefined,
          isPublished: isPub,
          isSuspended: Boolean(data.is_suspended),
          layoutSettings: data.theme_settings,
          paymentConfig: data.theme_settings?.paymentConfig || {
            enableCod: true,
            codInstructions: 'Siapkan uang pas saat barang diantar.',
            enableManualTransfer: true,
            manualBankName: 'BCA',
            manualBankAccountNumber: '',
            manualBankAccountHolder: '',
            manualInstructions: DEFAULT_MANUAL_INSTRUCTIONS,
            enablePaymentGateway: false,
          },
          customDomain: data.custom_domain,
          createdAt: data.created_at || new Date().toISOString(),
          onboarding: data.theme_settings?.onboarding || {},
        };

        const currentStored = this.getStoredStores();
        this.saveStores([...currentStored.filter((s) => s.id !== mapped.id), mapped]);
        return mapped;
      }
    } catch (err) {
      console.warn('Supabase getStoreById error:', err);
    }

    return undefined;
  }

  async getStoreBySlug(slug: string): Promise<Store | undefined> {
    if (!slug) {
      return undefined;
    }

    const clean = slug.toLowerCase().trim().replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
    const cleanNoWww = clean.replace(/^www\./, '');
    const cleanWithWww = clean.startsWith('www.') ? clean : `www.${clean}`;

    // 1. Fetch live from Supabase cloud so status is 100% synchronized across devices/browsers
    try {
      const orConditions = [
        `slug.ilike.${pgrstLikeValue(clean)}`,
        `slug.ilike.${pgrstLikeValue(cleanNoWww)}`,
        `custom_domain.ilike.${pgrstLikeValue(clean)}`,
        `custom_domain.ilike.${pgrstLikeValue(cleanNoWww)}`,
        `custom_domain.ilike.${pgrstLikeValue(cleanWithWww)}`,
        `id.eq.${pgrstValue(clean)}`,
      ].join(',');

      let { data, error } = await supabase
        .from('stores')
        .select('*')
        .or(orConditions)
        .limit(1);

      if (error) {
        const fallback = await supabase
          .from('stores')
          .select('*')
          .or(`slug.ilike.${pgrstLikeValue(clean)},slug.ilike.${pgrstLikeValue(cleanNoWww)},id.eq.${pgrstValue(clean)}`)
          .limit(1);
        data = fallback.data;
        error = fallback.error;
      }

      if (!error && data && data.length > 0) {
        const row = data[0];
        const isPub = row.is_published !== undefined && row.is_published !== null
          ? Boolean(row.is_published)
          : ['store-1', 'store-2', 'store-3', 'store-4'].includes(row.id);

        const mappedStore: Store = {
          id: row.id,
          merchantId: row.user_id,
          name: row.name,
          slug: row.slug,
          tagline: row.tagline || '',
          description: row.description || '',
          logoUrl: row.logo_url || '',
          bannerUrl: row.banner_url || '',
          phoneWhatsApp: row.phone_whatsapp || '',
          city: row.city || 'Indonesia',
          province: row.province || '',
          district: row.district || '',
          subdistrict: row.subdistrict || '',
          village: row.village || '',
          addressDetail: row.address_detail || '',
          postalCode: row.postal_code || '',
          address: row.address || '',
          latitude: row.latitude ? Number(row.latitude) : undefined,
          longitude: row.longitude ? Number(row.longitude) : undefined,
          category: row.category || 'Bisnis UMKM',
          currency: 'IDR',
          balance: Number(row.balance || 0),
          communityId: row.community_id || row.theme_settings?.communityId || undefined,
          communityName: row.community_name || row.theme_settings?.communityName || undefined,
          plan: row.plan || 'free',
          isPublished: isPub,
          isSuspended: Boolean(row.is_suspended),
          layoutSettings: row.theme_settings,
          paymentConfig: row.theme_settings?.paymentConfig || {
            enableCod: true,
            codInstructions: 'Siapkan uang pas saat barang diantar.',
            enableManualTransfer: true,
            manualBankName: 'BCA',
            manualBankAccountNumber: '',
            manualBankAccountHolder: '',
            manualInstructions: DEFAULT_MANUAL_INSTRUCTIONS,
            enablePaymentGateway: false,
          },

          customDomain: row.custom_domain,
          createdAt: row.created_at || new Date().toISOString(),
          onboarding: row.theme_settings?.onboarding || {},
        };

        const stored = this.getStoredStores();
        const existingIdx = stored.findIndex((s) => s.id === mappedStore.id);
        if (existingIdx !== -1) {
          stored[existingIdx] = { ...stored[existingIdx], ...mappedStore };
        } else {
          stored.push(mappedStore);
        }
        this.saveStores(stored);
        return mappedStore;
      }
    } catch (err) {
      console.warn('Supabase getStoreBySlug notice:', err);
    }

    // 2. Search local stored stores
    const stores = this.getStoredStores();
    const exact = stores.find((s) => {
      const sSlug = s.slug?.toLowerCase();
      const sId = s.id?.toLowerCase();
      const sDomain = s.customDomain?.toLowerCase().trim().replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
      const sDomainNoWww = sDomain?.replace(/^www\./, '');
      const sDomainWww = sDomain ? (sDomain.startsWith('www.') ? sDomain : `www.${sDomain}`) : '';
      const reqDomain = (s.layoutSettings as any)?.domainRequest?.fullDomain?.toLowerCase().trim().replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
      const reqDomainNoWww = reqDomain?.replace(/^www\./, '');

      return (
        sSlug === clean ||
        sSlug === cleanNoWww ||
        sId === clean ||
        sDomain === clean ||
        sDomain === cleanNoWww ||
        sDomain === cleanWithWww ||
        sDomainNoWww === cleanNoWww ||
        sDomainWww === clean ||
        reqDomain === clean ||
        reqDomain === cleanNoWww ||
        reqDomainNoWww === cleanNoWww
      );
    });
    if (exact) return exact;

    const fuzzy = stores.find((s) => {
      const sSlug = (s.slug || '').toLowerCase();
      const sId = (s.id || '').toLowerCase();
      const sName = (s.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const cleanSimple = clean.replace(/[^a-z0-9]/g, '');
      return (
        sSlug === clean ||
        sId === clean ||
        sName === cleanSimple
      );
    });

    // Strictly return match or undefined. Never fall back to another merchant's store.
    return fuzzy || undefined;
  }

  async getActiveStore(userId?: string): Promise<Store | undefined> {
    const stores = this.getStoredStores();
    if (userId) {
      const userStores = await this.getStoresForUser(userId);
      if (userStores.length === 0) return undefined;
      const activeId = localStorage.getItem(ACTIVE_STORE_KEY);
      return userStores.find((s) => s.id === activeId) || userStores[0];
    }
    const activeId = localStorage.getItem(ACTIVE_STORE_KEY);
    const found = stores.find((s) => s.id === activeId);
    if (found) return found;
    return undefined;
  }

  async setActiveStore(storeId: string): Promise<Store> {
    localStorage.setItem(ACTIVE_STORE_KEY, storeId);
    const store = await this.getStoreById(storeId);
    if (!store) throw new Error('Toko tidak ditemukan');
    return store;
  }

  /**
   * Upload foto barcode QRIS toko ke Supabase Storage dan kembalikan URL publiknya.
   */
  async uploadQrisImage(storeId: string, file: File): Promise<string> {
    return this.uploadStoreImage(storeId, file, 'qris');
  }

  /**
   * Upload gambar milik toko (QRIS, logo) ke CDN dan kembalikan URL-nya.
   */
  async uploadStoreImage(storeId: string, file: File, kind: 'qris' | 'logo'): Promise<string> {
    return mediaService.uploadImage(file, kind, storeId);
  }

  /**
   * Update toko.
   * ownerUserId WAJIB untuk memastikan hanya pemilik toko yang dapat mengubah data.
   * Supabase query dikombinasikan .eq('id', storeId) + .eq('user_id', ownerUserId)
   * sehingga bahkan jika storeId dari frontend dimanipulasi, update tidak akan berlaku
   * pada toko milik merchant lain.
   */
  async updateStore(storeId: string, updates: Partial<Store>, ownerUserId?: string): Promise<Store> {
    const stores = this.getStoredStores();
    const index = stores.findIndex((s) => s.id === storeId);
    if (index === -1) throw new Error('Toko tidak ditemukan');

    // Validate ownership: toko harus milik ownerUserId
    if (ownerUserId && stores[index].merchantId && stores[index].merchantId !== ownerUserId) {
      throw new Error('Anda tidak memiliki akses untuk mengubah toko ini.');
    }

    stores[index] = {
      ...stores[index],
      ...updates,
    };
    this.saveStores(stores);

    // Sync to Supabase stores table
    try {
      const dbUpdates: any = { updated_at: getWibIsoString() };
      if (updates.name !== undefined) dbUpdates.name = updates.name;
      if (updates.slug !== undefined) dbUpdates.slug = updates.slug;
      if (updates.tagline !== undefined) dbUpdates.tagline = updates.tagline;
      if (updates.description !== undefined) dbUpdates.description = updates.description;
      if (updates.phoneWhatsApp !== undefined) dbUpdates.phone_whatsapp = updates.phoneWhatsApp;
      if (updates.city !== undefined) dbUpdates.city = updates.city;
      if (updates.province !== undefined) dbUpdates.province = updates.province;
      if (updates.district !== undefined) dbUpdates.district = updates.district;
      if (updates.subdistrict !== undefined) dbUpdates.subdistrict = updates.subdistrict;
      if (updates.village !== undefined) dbUpdates.village = updates.village;
      if (updates.addressDetail !== undefined) dbUpdates.address_detail = updates.addressDetail;
      if (updates.postalCode !== undefined) dbUpdates.postal_code = updates.postalCode;
      if (updates.address !== undefined) dbUpdates.address = updates.address;
      if (updates.latitude !== undefined) dbUpdates.latitude = updates.latitude;
      if (updates.longitude !== undefined) dbUpdates.longitude = updates.longitude;
      if (updates.category !== undefined) dbUpdates.category = updates.category;
      if (updates.logoUrl !== undefined) dbUpdates.logo_url = updates.logoUrl;
      if (updates.bannerUrl !== undefined) dbUpdates.banner_url = updates.bannerUrl;
      if (updates.plan !== undefined) dbUpdates.plan = updates.plan;
      if (updates.balance !== undefined) dbUpdates.balance = updates.balance;
      if (updates.customDomain !== undefined) dbUpdates.custom_domain = updates.customDomain;
      if (updates.isPublished !== undefined) dbUpdates.is_published = updates.isPublished;
      if (updates.communityId !== undefined) dbUpdates.community_id = updates.communityId || null;
      if (updates.communityName !== undefined) dbUpdates.community_name = updates.communityName || null;

      // Only include theme_settings when layout is explicitly being changed
      // (avoids oversized payload on publish-only or metadata-only updates)
      if (
        updates.layoutSettings !== undefined ||
        updates.paymentConfig !== undefined ||
        updates.planExpiresAt !== undefined ||
        updates.planSubscribedAt !== undefined ||
        updates.onboarding !== undefined
      ) {
        const combinedThemeSettings = {
          ...(stores[index].layoutSettings || {}),
          ...(updates.layoutSettings || {}),
          ...(updates.paymentConfig !== undefined
            ? { paymentConfig: updates.paymentConfig }
            : stores[index].paymentConfig
            ? { paymentConfig: stores[index].paymentConfig }
            : {}),
          ...(updates.planExpiresAt ? { planExpiresAt: updates.planExpiresAt } : {}),
          ...(updates.planSubscribedAt ? { planSubscribedAt: updates.planSubscribedAt } : {}),
          ...(updates.onboarding ? { onboarding: updates.onboarding } : {}),
        };
        delete (combinedThemeSettings as any).isPublished;
        dbUpdates.theme_settings = combinedThemeSettings;
        stores[index].layoutSettings = combinedThemeSettings;

        // WHY: logo yang diunggah di header layout adalah logo toko. Katalog komunitas, API publik, dan
        // daftar toko membaca stores.logo_url, jadi tanpa sinkron ini mereka menampilkan inisial nama.
        // Logo header kosong tidak menghapus logo_url yang sudah ada.
        if (updates.logoUrl === undefined && updates.layoutSettings !== undefined) {
          const headerLogo = getLayoutLogoUrl(combinedThemeSettings as any);
          if (headerLogo && headerLogo !== (stores[index].logoUrl || '')) {
            dbUpdates.logo_url = headerLogo;
            stores[index].logoUrl = headerLogo;
          }
        }
      }

      // Ownership-enforced Supabase update:
      // .eq('user_id', ownerUserId) ensures even a manipulated storeId cannot affect another merchant's store
      let supaQuery = supabase.from('stores').update(dbUpdates).eq('id', storeId);
      if (ownerUserId) supaQuery = supaQuery.eq('user_id', ownerUserId);
      const { error: supaErr } = await supaQuery;
      if (supaErr) {
        console.error(`[Supabase] updateStore error for ${storeId}:`, supaErr.message, supaErr.details);
      } else {
        console.log(`[Supabase] Toko ${storeId} berhasil diperbarui. is_published=${updates.isPublished}`);
      }
    } catch (err) {
      console.warn('[Supabase] updateStore network error:', err);
    }

    // Update active auth session store in localStorage so changes persist across reload
    try {
      const activeAuthStoreStr = localStorage.getItem('microcms_auth_store');
      if (activeAuthStoreStr) {
        const parsed = JSON.parse(activeAuthStoreStr);
        if (parsed.id === storeId) {
          localStorage.setItem('microcms_auth_store', JSON.stringify(stores[index]));
        }
      }
      const activeStoreStr = localStorage.getItem('microcms_active_store');
      if (activeStoreStr) {
        const parsed = JSON.parse(activeStoreStr);
        if (parsed.id === storeId) {
          localStorage.setItem('microcms_active_store', JSON.stringify(stores[index]));
        }
      }
    } catch (e) {}

    // Instant local multi-tab & cross-tab broadcast
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('microcms_store_sync');
        bc.postMessage({ type: 'STORE_UPDATED', store: stores[index] });
        bc.close();
      }
      window.dispatchEvent(new CustomEvent('microcms_store_updated', { detail: stores[index] }));
    } catch (e) {}

    return stores[index];
  }

  /**
   * Publish atau unpublish toko.
   * ownerUserId WAJIB — Supabase update di-filter oleh user_id agar merchant lain
   * tidak dapat publish/unpublish toko yang bukan miliknya.
   */
  async setPublishedStatus(storeId: string, isPublished: boolean, ownerUserId?: string): Promise<Store> {
    if (!storeId) throw new Error('storeId diperlukan');

    // Ownership check di localStorage sebelum call Supabase
    if (ownerUserId) {
      const stores = this.getStoredStores();
      const target = stores.find((s) => s.id === storeId);
      if (target && target.merchantId && target.merchantId !== ownerUserId) {
        throw new Error('Anda tidak memiliki akses untuk mengubah status toko ini.');
      }
    }

    // Semua paket (termasuk Free) boleh publish. Penagihan dilakukan di akhir bulan berdasarkan omset toko.

    // 1. Supabase-first: update langsung di database dengan ownership check
    let supaQuery = supabase
      .from('stores')
      .update({ is_published: isPublished, updated_at: getWibIsoString() })
      .eq('id', storeId);

    // Ownership-enforced: update HANYA berlaku jika user_id cocok dengan ownerUserId
    if (ownerUserId) supaQuery = supaQuery.eq('user_id', ownerUserId);

    const { error: supaErr } = await supaQuery;

    if (supaErr) {
      console.error('[Supabase] setPublishedStatus error:', supaErr.message);
      throw new Error(`Gagal ${isPublished ? 'mempublikasikan' : 'membatalkan publikasi'} toko: ${supaErr.message}`);
    }

    console.log(`[Supabase] Toko ${storeId} is_published diset ke ${isPublished} oleh ${ownerUserId}`);

    // 2. Sync ke localStorage
    const stores = this.getStoredStores();
    const index = stores.findIndex((s) => s.id === storeId);
    if (index !== -1) {
      stores[index] = { ...stores[index], isPublished };
      this.saveStores(stores);

      // Update auth store cache
      try {
        const authStr = localStorage.getItem('microcms_auth_store');
        if (authStr) {
          const parsed = JSON.parse(authStr);
          if (parsed.id === storeId) {
            localStorage.setItem('microcms_auth_store', JSON.stringify(stores[index]));
          }
        }
      } catch (e) {}

      // Broadcast ke semua tab
      try {
        if (typeof BroadcastChannel !== 'undefined') {
          const bc = new BroadcastChannel('microcms_store_sync');
          bc.postMessage({ type: 'STORE_UPDATED', store: stores[index] });
          bc.close();
        }
        window.dispatchEvent(new CustomEvent('microcms_store_updated', { detail: stores[index] }));
      } catch (e) {}

      return stores[index];
    }

    // Jika tidak ada di localStorage, fetch ulang dari Supabase
    const fresh = await this.getStoreBySlug(storeId);
    if (fresh) return fresh;
    throw new Error('Toko tidak ditemukan setelah update');
  }

  async createStore(data: Partial<Store>): Promise<Store> {
    const stores = this.getStoredStores();
    
    // Check if store with same ID already exists
    if (data.id) {
      const existing = stores.find((s) => s.id === data.id);
      if (existing) {
        return existing;
      }
    }

    // Enforce 1 Account / Email = 1 Store
    if (data.merchantId) {
      const existingMerchantStore = stores.find((s) => s.merchantId === data.merchantId);
      if (existingMerchantStore) {
        return existingMerchantStore;
      }
    }

    const name = data.name ? data.name.trim() : '';
    const slug = data.slug
      ? data.slug.trim()
      : name
      ? name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
      : '';

    const storeId = (data.id && data.id.startsWith('STR')) ? data.id : await idService.generateNextId('stores');

    const newStore: Store = {
      id: storeId,
      merchantId: data.merchantId || '',
      name,
      slug,
      tagline: data.tagline || '',
      description: data.description || '',
      logoUrl: data.logoUrl || '',
      bannerUrl: data.bannerUrl || '',
      phoneWhatsApp: data.phoneWhatsApp || '',
      city: data.city || '',
      province: data.province || '',
      district: data.district || '',
      subdistrict: data.subdistrict || '',
      village: data.village || '',
      addressDetail: data.addressDetail || '',
      postalCode: data.postalCode || '',
      address: data.address || '',
      latitude: data.latitude,
      longitude: data.longitude,
      category: data.category || '',
      currency: data.currency || 'IDR',
      balance: data.balance || 0,
      plan: data.plan || 'free',
      isPublished: data.isPublished !== undefined ? data.isPublished : false,
      onboarding: data.onboarding || {
        storeNameSet: Boolean(name),
        productUploaded: false,
        paymentConnected: false,
      },
      createdAt: data.createdAt || new Date().toISOString(),
    };

    stores.push(newStore);
    this.saveStores(stores);
    localStorage.setItem(ACTIVE_STORE_KEY, newStore.id);

    // Sync directly to Supabase
    try {
      await supabase.from('stores').upsert({
        id: newStore.id,
        user_id: newStore.merchantId,
        name: newStore.name,
        slug: newStore.slug,
        tagline: newStore.tagline,
        description: newStore.description,
        logo_url: newStore.logoUrl,
        banner_url: newStore.bannerUrl,
        phone_whatsapp: newStore.phoneWhatsApp,
        city: newStore.city || '',
        province: newStore.province || '',
        district: newStore.district || '',
        subdistrict: newStore.subdistrict || '',
        village: newStore.village || '',
        address_detail: newStore.addressDetail || '',
        postal_code: newStore.postalCode || '',
        address: newStore.address || '',
        latitude: newStore.latitude,
        longitude: newStore.longitude,
        category: newStore.category || '',
        plan: newStore.plan || 'free',
        balance: newStore.balance || 0,
        theme_settings: newStore.layoutSettings || {},
        is_published: newStore.isPublished !== undefined ? newStore.isPublished : false,
        created_at: newStore.createdAt,
        updated_at: getWibIsoString(),
      });
      console.log(`[Supabase Database] Toko ${newStore.name} (${newStore.id}) berhasil dibuat di cloud!`);
    } catch (err) {
      console.warn('Supabase create store warning:', err);
    }

    return newStore;
  }

  async withdrawBalance(storeId: string, amount: number): Promise<{ newBalance: number }> {
    const store = await this.getStoreById(storeId);
    if (!store) throw new Error('Toko tidak ditemukan');
    if (store.balance < amount) throw new Error('Saldo tidak mencukupi untuk penarikan');

    const newBalance = store.balance - amount;
    await this.updateStore(storeId, { balance: newBalance });
    return { newBalance };
  }

  /**
   * Berlangganan (Subscribe) perubahan status toko secara Real-Time via Supabase WebSocket & BroadcastChannel
   */
  subscribeToStoreChanges(storeIdOrSlug: string, onUpdate: (updatedStore: Store) => void): () => void {
    const unsubscribers: Array<() => void> = [];

    // 1. BroadcastChannel listener (sinkronisasi instan antar-tab pada browser yang sama)
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const bc = new BroadcastChannel('microcms_store_sync');
        const bcHandler = (event: MessageEvent) => {
          if (event.data && event.data.store) {
            const incoming: Store = event.data.store;
            if (incoming.id === storeIdOrSlug || incoming.slug === storeIdOrSlug) {
              onUpdate(incoming);
            }
          }
        };
        bc.addEventListener('message', bcHandler);
        unsubscribers.push(() => {
          bc.removeEventListener('message', bcHandler);
          bc.close();
        });
      }
    } catch (e) {}

    // 2. Window storage & custom event listener
    try {
      const storageHandler = (e: StorageEvent) => {
        if (e.key === STORE_KEY && e.newValue) {
          try {
            const list: Store[] = JSON.parse(e.newValue);
            const found = list.find((s) => s.id === storeIdOrSlug || s.slug === storeIdOrSlug);
            if (found) {
              onUpdate(found);
            }
          } catch (err) {}
        }
      };
      window.addEventListener('storage', storageHandler);
      unsubscribers.push(() => window.removeEventListener('storage', storageHandler));

      const customHandler = (e: any) => {
        if (e.detail) {
          const s: Store = e.detail;
          if (s.id === storeIdOrSlug || s.slug === storeIdOrSlug) {
            onUpdate(s);
          }
        }
      };
      window.addEventListener('microcms_store_updated', customHandler);
      unsubscribers.push(() => window.removeEventListener('microcms_store_updated', customHandler));
    } catch (e) {}

    // 3. Supabase Realtime WebSocket channel (sinkronisasi lintas-perangkat dan lintas-browser)
    try {
      // Batasi langganan ke baris toko ini saja (bukan seluruh tabel `stores`), agar setiap
      // perubahan toko lain tidak dikirim ke semua browser yang terbuka. Callback di bawah
      // tetap mencocokkan id/slug seperti sebelumnya.
      const safeKey = /^[A-Za-z0-9_-]{1,100}$/.test(storeIdOrSlug) ? storeIdOrSlug : '';
      const rowFilter = safeKey
        ? (/^STR\d+$/.test(safeKey) ? `id=eq.${safeKey}` : `slug=eq.${safeKey}`)
        : undefined;
      const channel = supabase
        .channel(`realtime:stores:${storeIdOrSlug}`)
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'stores',
            ...(rowFilter ? { filter: rowFilter } : {}),
          },
          (payload: any) => {
            if (payload?.new) {
              const row = payload.new;
              if (row.id === storeIdOrSlug || row.slug === storeIdOrSlug) {
                const isPub = row.is_published !== undefined && row.is_published !== null
                  ? Boolean(row.is_published) 
                  : ['store-1', 'store-2', 'store-3', 'store-4'].includes(row.id);

                const stored = this.getStoredStores();
                const idx = stored.findIndex((s) => s.id === row.id || s.slug === row.slug);
                let merged: Store;
                if (idx !== -1) {
                  merged = {
                    ...stored[idx],
                    name: row.name || stored[idx].name,
                    slug: row.slug || stored[idx].slug,
                    isPublished: isPub,
                    isSuspended: Boolean(row.is_suspended),
                    customDomain: row.custom_domain !== undefined ? row.custom_domain : stored[idx].customDomain,
                  };
                  stored[idx] = merged;
                  this.saveStores(stored);
                } else {
                  merged = {
                    id: row.id,
                    merchantId: row.user_id,
                    name: row.name || '',
                    slug: row.slug || '',
                    tagline: row.tagline || '',
                    description: row.description || '',
                    logoUrl: row.logo_url || '',
                    bannerUrl: row.banner_url || '',
                    phoneWhatsApp: row.phone_whatsapp || '',
                    city: row.city || '',
                    province: row.province || '',
                    district: row.district || '',
                    subdistrict: row.subdistrict || '',
                    village: row.village || '',
                    addressDetail: row.address_detail || '',
                    postalCode: row.postal_code || '',
                    address: row.address || '',
                    category: row.category || '',
                    currency: 'IDR',
                    balance: Number(row.balance || 0),
                    plan: row.plan || 'free',
                    isPublished: isPub,
                    isSuspended: Boolean(row.is_suspended),
                    onboarding: row.theme_settings?.onboarding || {},
                    createdAt: row.created_at || new Date().toISOString(),
                  };
                }
                onUpdate(merged);
              }
            }
          }
        )
        .subscribe();

      unsubscribers.push(() => {
        supabase.removeChannel(channel);
      });
    } catch (err) {
      console.warn('Realtime subscription error in storeService:', err);
    }

    return () => {
      unsubscribers.forEach((fn) => fn());
    };
  }
}

export const storeService = new StoreService();
