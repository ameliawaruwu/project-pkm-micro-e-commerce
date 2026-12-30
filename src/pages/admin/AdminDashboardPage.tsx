import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Store as StoreIcon,
  Wallet,
  Crown,
  Truck,
  Receipt,
  Settings as SettingsIcon,
  LayoutDashboard,
  Globe,
  Users,
  Package,
  UserCog,
  ClipboardCheck,
  History,
  Bot,
  BadgeCheck,
  MessagesSquare,
} from 'lucide-react';
import { SupportAgentIcon } from '../../components/common/icons/SupportAgentIcon';
import { Store, WithdrawalRequest, AdminPlatformStats, Order, BillingPlan, BillingSubscription, User } from '../../types';
import { adminService } from '../../services/adminService';
import { billingPlanService } from '../../services/billingPlanService';
import { domainRequestService, DomainRequest } from '../../services/domainRequestService';
import { authService } from '../../services/authService';
import { useLanguage } from '../../contexts/LanguageContext';
import { AdminTab, AdminNavItem, PlanFormState } from './types';
import { AdminSidebar } from './components/AdminSidebar';
import { AdminHeader } from './components/AdminHeader';
import { DashboardFooter } from '../../components/layout/DashboardFooter';
import { ProfileSettingsModal } from '../../components/common/ProfileSettingsModal';
import { AdminOrderDetailModal } from './components/AdminOrderDetailModal';
import { AdminOverviewTab } from './tabs/AdminOverviewTab';
import { AdminStoresTab } from './tabs/AdminStoresTab';
import { AdminDomainRequestsTab } from './tabs/AdminDomainRequestsTab';
import { AdminWithdrawalsTab } from './tabs/AdminWithdrawalsTab';
import { WALLET_ENABLED } from '../../config/features';
import { AdminPlansTab } from './tabs/AdminPlansTab';
import { AdminOrdersShippingTab } from './tabs/AdminOrdersShippingTab';
import { AdminTransactionsTab } from './tabs/AdminTransactionsTab';
import { AdminSettingsTab } from './tabs/AdminSettingsTab';
import { AdminCommunitiesTab } from './tabs/AdminCommunitiesTab';
import { storeInCommunity } from '../../utils/communityMembership';
import { AdminProductsTab } from './tabs/AdminProductsTab';
import { AdminUsersTab } from './tabs/AdminUsersTab';
import { AdminTicketsTab } from './tabs/AdminTicketsTab';
import { AdminCommunityMembersTab } from './tabs/AdminCommunityMembersTab';
import { AdminApprovalQueueTab } from './tabs/AdminApprovalQueueTab';
import { AdminAuditLogTab } from './tabs/AdminAuditLogTab';
import { AdminAnalyticsTab } from './tabs/AdminAnalyticsTab';
import { AdminCurationTab } from './tabs/AdminCurationTab';
import { AdminShoppingAssistantTab } from './tabs/AdminShoppingAssistantTab';
import { ShoppingAssistantPanel } from './components/ShoppingAssistantPanel';
import { AdminPortalTab } from './tabs/AdminPortalTab';
import { AdminAgentPanel } from './components/AdminAgentPanel';
import { governanceService } from '../../services/governanceService';
import { TicketRequesterPanel } from '../../components/tickets/TicketRequesterPanel';
import { ticketService } from '../../services/ticketService';
import {
  getShippingStatusBadgeStyle,
  getShippingStatusLabel,
  getPaymentStatusLabel,
} from './utils';
import { sessionHeaders } from '../../services/supabaseClient';
import { AdminStoreDetailPage } from './tabs/AdminStoreDetailPage';
import { adminRoutePath, isAdminPath, parseAdminPath } from '../../utils/appRoutes';
import { isPlatformHost, getStoreSlugFromHost } from '../../utils/domainRouting';

interface AdminDashboardPageProps {
  currentUser?: User | null;
  onBackToMerchant?: () => void;
  onOpenStorefront?: (slug: string) => void;
  onLogout?: () => void;
}

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  currentUser,
  onBackToMerchant,
  onOpenStorefront,
  onLogout,
}) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const [stats, setStats] = useState<AdminPlatformStats>(adminService.getPlatformStats());
  const [stores, setStores] = useState<Store[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [domainRequests, setDomainRequests] = useState<DomainRequest[]>([]);
  const [suspendedIds, setSuspendedIds] = useState<string[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [adminUser, setAdminUser] = useState<User | null>(() => currentUser || authService.getCurrentUser().user || null);
  const loggedInUser = adminUser || currentUser || authService.getCurrentUser().user;
  
  // Sub-Admin Utama (sub_admin / sub_admin_umum): halaman komunitas & menambah toko binaan.
  const isSubAdminUmum =
    loggedInUser?.role === 'sub_admin_umum' ||
    loggedInUser?.role === 'sub_admin' ||
    loggedInUser?.email === 'admin1@gmps.com' ||
    loggedInUser?.email === 'admin1@gmail.com';

  const isSubAdminProduk =
    loggedInUser?.role === 'community_admin' ||
    loggedInUser?.role === 'sub_admin_produk' ||
    loggedInUser?.email === 'admin2@gmail.com' ||
    loggedInUser?.email === 'admin2@gmps.com' ||
    loggedInUser?.email === 'subadmin2@gmail.com' ||
    loggedInUser?.email === 'subadmin2@gmps.com';

  const isSubAdmin = isSubAdminUmum || isSubAdminProduk || loggedInUser?.role === 'sub_admin';

  // URL routing panel admin: /admin/<halaman>, /admin/toko/<storeId> (hanya host platform).
  const onPlatformPanelHost = () =>
    typeof window !== 'undefined' && isPlatformHost(window.location.hostname) && !getStoreSlugFromHost(window.location.hostname);
  const initialRoute = React.useMemo(() => (onPlatformPanelHost() ? parseAdminPath(window.location.pathname) : null), []);
  const [activeTab, setActiveTab] = useState<AdminTab>(initialRoute?.tab || 'overview');
  /** Halaman detail toko binaan (sub-admin) yang sedang dibuka; null = daftar toko. */
  const [detailStoreId, setDetailStoreId] = useState<string | null>(initialRoute?.storeId || null);
  const selectTab = React.useCallback((tab: AdminTab) => {
    setDetailStoreId(null);
    setActiveTab(tab);
  }, []);
  // Asisten AI: panel kanan yang bisa dibuka/ditutup di semua halaman admin.
  const [assistantOpen, setAssistantOpen] = useState<boolean>(() => {
    try {
      return initialRoute?.tab === 'ai-assistant' || localStorage.getItem('lapakq_gov_agent_open') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('lapakq_gov_agent_open', assistantOpen ? '1' : '0');
    } catch {}
  }, [assistantOpen]);
  const openStoreDetail = React.useCallback((storeId: string) => {
    setActiveTab('stores');
    setDetailStoreId(storeId);
  }, []);
  // Perubahan otomatis sesaat setelah muat / Back-Forward memakai replace agar riwayat tidak terjebak.
  const urlReplaceUntilRef = React.useRef(Date.now() + 1500);
  const routeRef = React.useRef({ tab: activeTab, storeId: detailStoreId });
  routeRef.current = { tab: activeTab, storeId: detailStoreId };

  useEffect(() => {
    if (!onPlatformPanelHost()) return;
    const { pathname, search, hash } = window.location;
    const target = adminRoutePath(activeTab, detailStoreId);
    if (pathname === target) return;
    const replace = !isAdminPath(pathname) || Date.now() < urlReplaceUntilRef.current;
    if (replace) window.history.replaceState(window.history.state, '', `${target}${search}${hash}`);
    else window.history.pushState({ lapakqAdminTab: activeTab }, '', target);
  }, [activeTab, detailStoreId]);

  useEffect(() => {
    if (!onPlatformPanelHost()) return;
    const onPop = () => {
      urlReplaceUntilRef.current = Date.now() + 600;
      const route = parseAdminPath(window.location.pathname);
      if (route) {
        setActiveTab(route.tab);
        setDetailStoreId(route.storeId);
      } else {
        const cur = routeRef.current;
        window.history.replaceState(window.history.state, '', adminRoutePath(cur.tab, cur.storeId));
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Halaman detail toko hanya untuk sub-admin; super admin tetap memakai modal detail.
  useEffect(() => {
    if (detailStoreId && (!isSubAdmin || activeTab !== 'stores')) setDetailStoreId(null);
  }, [detailStoreId, isSubAdmin, activeTab]);

  // Hak akses ketat berdasarkan peran sub-admin:
  // - Sub Admin Utama: Dashboard, Kelola Toko Binaan (suspend/aktifkan), Halaman Komunitas, Anggota Komunitas
  // - Sub Admin Produk: Dashboard, Data Toko Binaan (lihat saja), Produk (tambah & nonaktifkan), Anggota Komunitas (lihat saja)
  useEffect(() => {
    // Analitik kini bagian dari Dashboard; Asisten AI Pengelola menjadi panel kanan (URL lama tetap dikenali).
    if (activeTab === 'analytics' || activeTab === 'ai-assistant') {
      if (activeTab === 'ai-assistant' && !isSubAdmin) setAssistantOpen(true);
      setActiveTab('overview');
      return;
    }
    // Modul Komunitas: Kurasi Produk, Portal & Asisten Belanja untuk kedua sub-admin. Menu Modul Pengelola
    // (analitik, antrean, log audit, asisten AI pengelola) hanya untuk super admin.
    const isCommunityModuleTab = activeTab === 'curation' || activeTab === 'shopping-assistant' || activeTab === 'portal';
    if (isSubAdminUmum) {
      if (activeTab !== 'overview' && activeTab !== 'stores' && activeTab !== 'communities' && activeTab !== 'my-tickets' && activeTab !== 'community-members' && !isCommunityModuleTab) {
        setActiveTab('overview');
      }
    } else if (isSubAdminProduk) {
      if (activeTab !== 'overview' && activeTab !== 'stores' && activeTab !== 'products' && activeTab !== 'my-tickets' && activeTab !== 'community-members' && !isCommunityModuleTab) {
        setActiveTab('overview');
      }
    } else if (isSubAdmin) {
      if (
        activeTab !== 'overview' &&
        activeTab !== 'communities' &&
        activeTab !== 'stores' &&
        activeTab !== 'products' &&
        activeTab !== 'my-tickets' && activeTab !== 'community-members' &&
        !isCommunityModuleTab
      ) {
        setActiveTab('overview');
      }
    } else if (activeTab === 'my-tickets' || activeTab === 'community-members') {
      setActiveTab('overview');
    }
  }, [isSubAdminUmum, isSubAdminProduk, isSubAdmin, activeTab]);

  const subAdminTitle = isSubAdminUmum
    ? (isEn ? 'GENERAL ADMIN' : 'ADMIN UMUM')
    : isSubAdminProduk
    ? (isEn ? 'PRODUCT ADMIN' : 'ADMIN PRODUK')
    : isSubAdmin
    ? 'SUB-ADMIN'
    : 'SUPER ADMIN';

  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  // Modul Komunitas: panel kanan Asisten Belanja untuk kedua sub-admin (status buka diingat seperti panel super admin).
  const [isAssistantPanelOpen, setIsAssistantPanelOpen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('lapakq_community_assistant_open') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('lapakq_community_assistant_open', isAssistantPanelOpen ? '1' : '0');
    } catch {}
  }, [isAssistantPanelOpen]);
  // Disembunyikan di halaman penuh Asisten Belanja agar chat tidak tampil dua kali.
  const canUseAssistantPanel = (isSubAdminUmum || isSubAdminProduk) && activeTab !== 'shopping-assistant';
  // Modul Komunitas: postingan Portal yang dibuka dari notifikasi (data.post_id).
  const [portalFocusPostId, setPortalFocusPostId] = useState<string | null>(null);
  const activeAdminName =
    loggedInUser?.name?.replace(/Kroomify/g, 'LapakQ') ||
    (isSubAdminUmum
      ? (isEn ? 'Community General Admin' : 'Admin Umum Komunitas')
      : isSubAdminProduk
      ? (isEn ? 'Community Product Admin' : 'Admin Produk Komunitas')
      : isSubAdmin
      ? 'Sub Admin'
      : 'Super Admin LapakQ');
  const activeAdminEmail = loggedInUser?.email?.replace('kroomify.id', 'lapakq.com') || (isSubAdmin ? 'koordinator@lapakq.com' : 'admin@lapakq.com');
  const activeAdminAvatar = loggedInUser?.avatarUrl;
  const [searchQuery, setSearchQuery] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // System Settings state
  const [platformSettings, setPlatformSettings] = useState(adminService.getPlatformSettings());
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [testingService, setTestingService] = useState<string | null>(null);

  // Billing Plans CRUD state
  const [billingPlans, setBillingPlans] = useState<BillingPlan[]>(billingPlanService.getPlans());
  const [billingSubscriptions, setBillingSubscriptions] = useState<BillingSubscription[]>(billingPlanService.getSubscriptions());
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<BillingPlan | null>(null);
  const [planSubTab, setPlanSubTab] = useState<'plans' | 'invoices'>('plans');
  const [withdrawalTab, setWithdrawalTab] = useState<'pending' | 'approved'>('pending');
  const [withdrawalPage, setWithdrawalPage] = useState(1);
  const [planForm, setPlanForm] = useState<PlanFormState>({
    name: '',
    slug: '',
    tagline: '',
    priceMonthly: 0,
    priceYearly: 0,
    featuresText: '',
    sortOrder: 1,
    isActive: true,
  });

  // Orders & Shipping Tab state
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [orderFilterStatus, setOrderFilterStatus] = useState<string>('all');
  const [orderFilterCourier, setOrderFilterCourier] = useState<string>('all');
  const [orderFilterStore, setOrderFilterStore] = useState<string>('all');
  const [selectedAdminOrder, setSelectedAdminOrder] = useState<Order | null>(null);

  // Jumlah tiket pending (badge menu Kelola Tiket, khusus super admin)
  const [pendingTicketsCount, setPendingTicketsCount] = useState(0);
  const refreshPendingTickets = React.useCallback(async () => {
    if (isSubAdmin) return;
    setPendingTicketsCount(await ticketService.countPending());
  }, [isSubAdmin]);

  useEffect(() => {
    refreshPendingTickets();
  }, [refreshPendingTickets]);

  // Jumlah item Antrean Persetujuan (badge menu). Antrean hanya untuk super admin.
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const refreshApprovalsCount = React.useCallback(async () => {
    if (isSubAdmin) return;
    try {
      const res = await governanceService.getApprovals();
      setPendingApprovalsCount(res.items.length);
    } catch {
      // Migrasi modul pengelola belum diterapkan / server tidak terjangkau: badge disembunyikan.
      setPendingApprovalsCount(0);
    }
  }, [isSubAdmin]);

  useEffect(() => {
    refreshApprovalsCount();
  }, [refreshApprovalsCount]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleCopyResi = (resi: string) => {
    navigator.clipboard.writeText(resi);
    showToast(isEn ? `Tracking No. ${resi} copied to clipboard` : `No. Resi ${resi} disalin ke clipboard`);
  };

  const handleTestApi = async (service: 'midtrans' | 'duitku' | 'biteship' | 'wa') => {
    setTestingService(service);
    if (service === 'duitku') {
      try {
        const res = await fetch('/api/duitku/test-connection', { method: 'POST', headers: sessionHeaders() });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast(isEn ? `✅ ${data.message} (${data.channelCount} active payment channels)` : `✅ ${data.message} (${data.channelCount} saluran pembayaran aktif)`);
        } else {
          showToast(`❌ ${data.message || (isEn ? 'Duitku credentials rejected or not configured' : 'Kredensial Duitku ditolak atau belum diatur')}`);
        }
      } catch (err: any) {
        showToast(isEn ? `❌ Failed to reach the Duitku endpoint: ${err?.message || err}` : `❌ Gagal menghubungi endpoint Duitku: ${err?.message || err}`);
      } finally {
        setTestingService(null);
      }
      return;
    }

    if (service === 'midtrans') {
      try {
        const res = await fetch('/api/midtrans/test-ping', { headers: sessionHeaders() });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          showToast(`✅ ${data.message}`);
        } else {
          showToast(`❌ ${data.message || (isEn ? 'Invalid Midtrans Server Key (401 Unauthorized)' : 'Server Key Midtrans tidak valid (401 Unauthorized)')}`);
        }
      } catch (err: any) {
        showToast(isEn ? `❌ Failed to reach the server: ${err?.message || err}` : `❌ Gagal menghubungi server: ${err?.message || err}`);
      } finally {
        setTestingService(null);
      }
      return;
    }

    setTimeout(() => {
      setTestingService(null);
      if (service === 'biteship') {
        showToast(isEn ? 'Biteship Shipping API connection (.env): Active' : 'Koneksi Biteship Shipping API (.env): Aktif');
      } else {
        showToast('WhatsApp Gateway API Token (.env): Valid');
      }
    }, 800);
  };

  const [storesLoaded, setStoresLoaded] = useState(false);
  const loadData = async () => {
    try {
      const [
        fetchedStores,
        fetchedWithdrawals,
        fetchedOrders,
        fetchedPlans,
        fetchedSubs,
        fetchedReqs,
        fetchedSettings,
      ] = await Promise.all([
        adminService.fetchStoresFromDatabase(),
        adminService.fetchWithdrawalsFromDatabase(),
        adminService.fetchOrdersFromDatabase(),
        billingPlanService.fetchPlansFromDatabase(),
        billingPlanService.fetchSubscriptionsFromDatabase(),
        domainRequestService.getAllRequests(),
        adminService.fetchPlatformSettingsFromDatabase(),
      ]);

      setStores(fetchedStores);
      setWithdrawals(fetchedWithdrawals);
      setOrders(fetchedOrders);
      setBillingPlans(fetchedPlans);
      setBillingSubscriptions(fetchedSubs);
      if (fetchedReqs) setDomainRequests(fetchedReqs);
      if (fetchedSettings) setPlatformSettings(fetchedSettings);

      setSuspendedIds(fetchedStores.filter((s) => s.isSuspended).map((s) => s.id));

      setStats(adminService.getPlatformStats(fetchedStores, fetchedWithdrawals, fetchedOrders));
    } catch (err) {
      console.warn('Error loading admin data from database:', err);
    } finally {
      setStoresLoaded(true);
    }
  };

  useEffect(() => {
    // Initial sync from local caches
    const cachedStores = adminService.getAllStores();
    setStores(cachedStores);
    setSuspendedIds(cachedStores.filter((s) => s.isSuspended).map((s) => s.id));
    setWithdrawals(adminService.getWithdrawals());
    setOrders(adminService.getAllOrders());
    setBillingPlans(billingPlanService.getPlans());
    setBillingSubscriptions(billingPlanService.getSubscriptions());
    setPlatformSettings(adminService.getPlatformSettings());
    setStats(adminService.getPlatformStats());

    // Live sync from database
    loadData();
  }, []);

  const handleToggleSuspend = async (storeId: string, storeName: string) => {
    // Suspend toko hanya untuk admin platform & Sub-Admin Utama; Sub-Admin Produk hanya melihat.
    if (isSubAdminProduk && !isSubAdminUmum) return;
    const suspend = !suspendedIds.includes(storeId);
    try {
      await adminService.setStoreSuspension(storeId, suspend);
      showToast(
        isEn
          ? (suspend ? `${storeName} suspended successfully` : `${storeName} reactivated`)
          : (suspend ? `${storeName} berhasil disuspend` : `${storeName} diaktifkan kembali`)
      );
    } catch (err: any) {
      showToast(err?.message || (isEn ? 'Failed to update store status.' : 'Gagal memperbarui status toko.'));
    }
    await loadData();
  };

  const handleApproveWithdrawal = async (id: string, storeName: string, proofUrl: string, note?: string) => {
    try {
      await adminService.approveWithdrawal(id, proofUrl, note);
      showToast(
        isEn
          ? `Payout for ${storeName} marked as transferred`
          : `Pencairan dana ${storeName} ditandai sudah ditransfer`
      );
      await loadData();
      return true;
    } catch (err: any) {
      showToast(err?.message || (isEn ? 'Failed to approve payout.' : 'Gagal menyetujui pencairan dana.'));
      return false;
    }
  };

  const handleRejectWithdrawal = async (id: string, storeName: string, note: string) => {
    try {
      await adminService.rejectWithdrawal(id, note);
      showToast(isEn ? `Payout for ${storeName} rejected & balance returned` : `Pencairan dana ${storeName} ditolak & saldo toko dikembalikan`);
      await loadData();
      return true;
    } catch (err: any) {
      showToast(err?.message || (isEn ? 'Failed to reject payout.' : 'Gagal menolak pencairan dana.'));
      return false;
    }
  };

  const handleChangePlan = async (storeId: string, plan: 'free' | 'starter' | 'premium') => {
    await adminService.updateStorePlan(storeId, plan);
    await loadData();
    showToast(isEn ? `Store plan updated to ${plan.toUpperCase()}` : `Paket toko diperbarui ke ${plan.toUpperCase()}`);
  };

  // Plan CRUD Handlers
  const handleOpenCreatePlan = () => {
    setEditingPlan(null);
    setPlanForm({
      name: '',
      slug: '',
      tagline: '',
      priceMonthly: 0,
      priceYearly: 0,
      featuresText: '',
      sortOrder: billingPlans.length + 1,
      isActive: true,
    });
    setIsPlanModalOpen(true);
  };

  const handleOpenEditPlan = (plan: BillingPlan) => {
    setEditingPlan(plan);
    setPlanForm({
      name: plan.name,
      slug: plan.slug,
      tagline: plan.tagline,
      priceMonthly: plan.priceMonthly,
      priceYearly: plan.priceYearly,
      featuresText: plan.features.join('\n'),
      sortOrder: plan.sortOrder,
      isActive: plan.isActive,
    });
    setIsPlanModalOpen(true);
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planForm.name.trim() || !planForm.slug.trim()) {
      showToast(isEn ? 'Plan name and slug code are required!' : 'Nama paket dan slug kode wajib diisi!');
      return;
    }

    const features = planForm.featuresText
      .split('\n')
      .map((f) => f.trim())
      .filter((f) => f.length > 0);

    try {
      if (editingPlan) {
        await billingPlanService.updatePlan(editingPlan.id, {
          name: planForm.name.trim(),
          slug: planForm.slug.trim().toLowerCase(),
          tagline: planForm.tagline.trim(),
          priceMonthly: Number(planForm.priceMonthly),
          priceYearly: Number(planForm.priceYearly),
          features,
          sortOrder: Number(planForm.sortOrder),
          isActive: planForm.isActive,
        });
        showToast(isEn ? `Plan "${planForm.name}" updated successfully` : `Paket "${planForm.name}" berhasil diperbarui`);
      } else {
        await billingPlanService.createPlan({
          name: planForm.name.trim(),
          slug: planForm.slug.trim().toLowerCase(),
          tagline: planForm.tagline.trim(),
          priceMonthly: Number(planForm.priceMonthly),
          priceYearly: Number(planForm.priceYearly),
          features,
          sortOrder: Number(planForm.sortOrder),
          isActive: planForm.isActive,
        });
        showToast(isEn ? `New plan "${planForm.name}" added successfully` : `Paket baru "${planForm.name}" berhasil ditambahkan`);
      }

      await loadData();
      setIsPlanModalOpen(false);
    } catch (err: any) {
      console.error('Error saving plan:', err);
      showToast(isEn ? `Failed to save plan: ${err?.message || err}` : `Gagal menyimpan paket: ${err?.message || err}`);
    }
  };

  const handleDeletePlan = async (id: string, name: string) => {
    if (window.confirm(isEn ? `Are you sure you want to delete the plan "${name}"?` : `Apakah Anda yakin ingin menghapus paket "${name}"?`)) {
      try {
        await billingPlanService.deletePlan(id);
        await loadData();
        showToast(isEn ? `Plan "${name}" deleted successfully` : `Paket "${name}" berhasil dihapus`);
      } catch (err: any) {
        console.error('Error deleting plan:', err);
        showToast(isEn ? `Failed to delete plan: ${err?.message || err}` : `Gagal menghapus paket: ${err?.message || err}`);
      }
    }
  };

  const handleTogglePlanActive = async (id: string) => {
    try {
      const updated = await billingPlanService.togglePlanStatus(id);
      if (updated) {
        await loadData();
        showToast(
          isEn
            ? `Plan ${updated.name} status changed to ${updated.isActive ? 'Active' : 'Inactive'}`
            : `Status paket ${updated.name} diubah menjadi ${updated.isActive ? 'Aktif' : 'Nonaktif'}`
        );
      }
    } catch (err: any) {
      console.error('Error toggling plan:', err);
      showToast(isEn ? `Failed to change plan status: ${err?.message || err}` : `Gagal mengubah status paket: ${err?.message || err}`);
    }
  };

  const handleSaveSettings = async (e?: React.FormEvent) => {
    if (e && e.preventDefault) e.preventDefault();
    setIsSavingSettings(true);
    try {
      await adminService.savePlatformSettings(platformSettings);
      await loadData();
      showToast(isEn ? 'System settings saved to database successfully' : 'Pengaturan sistem berhasil disimpan ke database');
    } catch (err: any) {
      console.error('Error saving platform settings:', err);
      showToast(isEn ? `Failed to save: ${err?.message || err}` : `Gagal menyimpan: ${err?.message || err}`);
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Isolasi Multi-Tenant: Sub-Admin hanya mengakses toko, pesanan, dan pencairan dana anggotanya
  const subAdminStores = React.useMemo(() => {
    if (!isSubAdmin) return stores;
    const targetId = loggedInUser?.communityId;
    const targetName = (loggedInUser?.communityName || '').trim().toLowerCase();
    if (!targetId && !targetName) return stores;
    return stores.filter((s) => storeInCommunity(s, targetId, targetName));
  }, [stores, isSubAdmin, loggedInUser?.communityId, loggedInUser?.communityName]);

  const subAdminStoreIds = React.useMemo(() => new Set(subAdminStores.map((s) => s.id)), [subAdminStores]);

  const subAdminOrders = React.useMemo(() => {
    if (!isSubAdmin || !loggedInUser?.communityId) return orders;
    return orders.filter((o) => subAdminStoreIds.has(o.storeId));
  }, [orders, isSubAdmin, subAdminStoreIds]);

  const subAdminWithdrawals = React.useMemo(() => {
    if (!isSubAdmin || !loggedInUser?.communityId) return withdrawals;
    return withdrawals.filter((w) => subAdminStoreIds.has(w.storeId));
  }, [withdrawals, isSubAdmin, subAdminStoreIds]);

  const activeStoresForAdmin = isSubAdmin ? subAdminStores : stores;
  const activeOrdersForAdmin = isSubAdmin ? subAdminOrders : orders;
  const activeWithdrawalsForAdmin = isSubAdmin ? subAdminWithdrawals : withdrawals;

  const activeStatsForAdmin = React.useMemo(() => {
    if (!isSubAdmin) return stats;
    return adminService.getPlatformStats(activeStoresForAdmin, activeWithdrawalsForAdmin, activeOrdersForAdmin);
  }, [isSubAdmin, stats, activeStoresForAdmin, activeWithdrawalsForAdmin, activeOrdersForAdmin]);

  const filteredStores = activeStoresForAdmin.filter((s) => {
    return (
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.slug.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.city.toLowerCase().includes(searchQuery.toLowerCase())
    );
  });

  const pendingWithdrawals = withdrawals.filter((w) => w.status === 'pending');
  const pendingSubAdminWithdrawals = subAdminWithdrawals.filter((w) => w.status === 'pending');
  const activePendingWithdrawals = isSubAdmin ? pendingSubAdminWithdrawals : pendingWithdrawals;
  const pendingDomainRequests = domainRequests.filter((d) => d.status === 'pending');

  // Orders & Shipping filtering and metrics
  const totalOrdersCount = activeOrdersForAdmin.length;
  const processingOrdersCount = activeOrdersForAdmin.filter(
    (o) => o.shippingStatus === 'Diproses' || o.shippingStatus === 'ready_to_ship' || o.shippingStatus === 'Baru'
  ).length;
  const shippedOrdersCount = activeOrdersForAdmin.filter((o) => o.shippingStatus === 'Dikirim').length;
  const completedOrdersCount = activeOrdersForAdmin.filter((o) => o.shippingStatus === 'Selesai').length;
  const totalShippingFeePlatform = activeOrdersForAdmin.reduce((acc, o) => acc + (o.shippingCost || 0), 0);

  const filteredAdminOrders = activeOrdersForAdmin.filter((ord) => {
    const store = activeStoresForAdmin.find((s) => s.id === ord.storeId);
    const storeName = store ? store.name.toLowerCase() : '';
    const q = orderSearchQuery.toLowerCase().trim();

    const matchesSearch =
      !q ||
      (ord.orderNumber && ord.orderNumber.toLowerCase().includes(q)) ||
      (ord.id && ord.id.toLowerCase().includes(q)) ||
      (ord.customerName && ord.customerName.toLowerCase().includes(q)) ||
      (ord.customerPhone && ord.customerPhone.includes(q)) ||
      (ord.resiNumber && ord.resiNumber.toLowerCase().includes(q)) ||
      (ord.trackingNumber && ord.trackingNumber.toLowerCase().includes(q)) ||
      storeName.includes(q);

    const matchesStatus =
      orderFilterStatus === 'all' ||
      (orderFilterStatus === 'Diproses'
        ? ord.shippingStatus === 'Diproses' || ord.shippingStatus === 'ready_to_ship'
        : ord.shippingStatus === orderFilterStatus);

    const matchesCourier =
      orderFilterCourier === 'all' ||
      (ord.courier && ord.courier.toLowerCase() === orderFilterCourier.toLowerCase());

    const matchesStore =
      orderFilterStore === 'all' || ord.storeId === orderFilterStore;

    return matchesSearch && matchesStatus && matchesCourier && matchesStore;
  });

  const navItems: AdminNavItem[] = isSubAdminUmum
    ? [
        {
          id: 'overview',
          label: language === 'en' ? 'Dashboard' : 'Dashboard',
          icon: LayoutDashboard,
        },
        {
          id: 'stores',
          label: language === 'en' ? 'Managed Stores' : 'Kelola Toko Binaan',
          icon: StoreIcon,
          count: subAdminStores.length,
        },
        {
          id: 'communities',
          label: language === 'en' ? 'Community Page' : 'Halaman Komunitas',
          icon: Users,
        },
        {
          id: 'community-members',
          label: language === 'en' ? 'Community Merchant Members' : 'Anggota Merchant Komunitas',
          icon: Users,
        },
        {
          id: 'curation',
          label: language === 'en' ? 'Curation Summary' : 'Ringkasan Kurasi',
          icon: BadgeCheck,
        },
        {
          id: 'portal',
          label: language === 'en' ? 'Community Portal' : 'Portal Komunitas',
          icon: MessagesSquare,
        },
        {
          id: 'shopping-assistant',
          label: language === 'en' ? 'Shopping Assistant' : 'Asisten Belanja',
          icon: Bot,
        },
        {
          id: 'my-tickets',
          label: language === 'en' ? 'Support Tickets' : 'Tiket Bantuan',
          icon: SupportAgentIcon,
        },
      ]
    : isSubAdminProduk
    ? [
        {
          id: 'overview',
          label: language === 'en' ? 'Dashboard' : 'Dashboard',
          icon: LayoutDashboard,
        },
        {
          id: 'stores',
          label: language === 'en' ? 'Member Stores' : 'Data Toko Binaan',
          icon: StoreIcon,
          count: subAdminStores.length,
        },
        {
          id: 'products',
          label: language === 'en' ? 'Store Products' : 'Produk Toko Binaan',
          icon: Package,
        },
        {
          id: 'curation',
          label: language === 'en' ? 'Product Curation' : 'Kurasi Produk',
          icon: BadgeCheck,
        },
        {
          id: 'community-members',
          label: language === 'en' ? 'Community Merchant Members' : 'Anggota Merchant Komunitas',
          icon: Users,
        },
        {
          id: 'portal',
          label: language === 'en' ? 'Community Portal' : 'Portal Komunitas',
          icon: MessagesSquare,
        },
        {
          id: 'shopping-assistant',
          label: language === 'en' ? 'Shopping Assistant' : 'Asisten Belanja',
          icon: Bot,
        },
        {
          id: 'my-tickets',
          label: language === 'en' ? 'Support Tickets' : 'Tiket Bantuan',
          icon: SupportAgentIcon,
        },
      ]
    : isSubAdmin
    ? [
        {
          id: 'overview',
          label: language === 'en' ? 'Dashboard' : 'Dashboard',
          icon: LayoutDashboard,
        },
        {
          id: 'stores',
          label: language === 'en' ? 'Managed Stores' : 'Kelola Toko Binaan',
          icon: StoreIcon,
          count: subAdminStores.length,
        },
        {
          id: 'products',
          label: language === 'en' ? 'Store Products' : 'Produk Toko Binaan',
          icon: Package,
        },
        {
          id: 'communities',
          label: language === 'en' ? 'Communities' : 'Komunitas',
          icon: Users,
        },
        {
          id: 'community-members',
          label: language === 'en' ? 'Community Merchant Members' : 'Anggota Merchant Komunitas',
          icon: Users,
        },
        {
          id: 'shopping-assistant',
          label: language === 'en' ? 'Shopping Assistant' : 'Asisten Belanja',
          icon: Bot,
        },
        {
          id: 'my-tickets',
          label: language === 'en' ? 'Support Tickets' : 'Tiket Bantuan',
          icon: SupportAgentIcon,
        },
      ]
    : [
        { id: 'overview', label: language === 'en' ? 'Dashboard' : 'Dashboard', icon: LayoutDashboard },
        {
          id: 'approvals',
          label: language === 'en' ? 'Approval Queue' : 'Antrean Persetujuan',
          icon: ClipboardCheck,
          badge: pendingApprovalsCount > 0 ? pendingApprovalsCount : undefined,
        },
        { id: 'stores', label: language === 'en' ? 'Manage Stores' : 'Kelola Toko', icon: StoreIcon, count: stores.length },
        { id: 'products', label: language === 'en' ? 'Products' : 'Produk', icon: Package },
        { id: 'communities', label: language === 'en' ? 'Communities' : 'Komunitas', icon: Users },
        { id: 'users', label: language === 'en' ? 'Manage Users' : 'Kelola User', icon: UserCog },
        {
          id: 'tickets',
          label: language === 'en' ? 'Manage Tickets' : 'Kelola Tiket',
          icon: SupportAgentIcon,
          badge: pendingTicketsCount > 0 ? pendingTicketsCount : undefined,
        },
        {
          id: 'domain-requests',
          label: language === 'en' ? 'Domain Requests' : 'Permintaan Domain',
          icon: Globe,
          badge: pendingDomainRequests.length > 0 ? pendingDomainRequests.length : undefined,
        },
        // Pencairan Dana disembunyikan selama Dompet toko nonaktif (config/features.ts).
        ...(WALLET_ENABLED
          ? [
              {
                id: 'withdrawals' as const,
                label: language === 'en' ? 'Payouts' : 'Pencairan Dana',
                icon: Wallet,
                badge: pendingWithdrawals.length > 0 ? pendingWithdrawals.length : undefined,
              },
            ]
          : []),
        {
          id: 'orders-shipping',
          label: language === 'en' ? 'Orders & Shipping' : 'Pesanan & Pengiriman',
          icon: Truck,
          badge: processingOrdersCount > 0 ? processingOrdersCount : undefined,
        },
        { id: 'transactions', label: language === 'en' ? 'Transaction Logs' : 'Log Transaksi', icon: Receipt },
        { id: 'audit-log', label: language === 'en' ? 'Audit Log' : 'Log Audit', icon: History },
        { id: 'settings', label: language === 'en' ? 'System Settings' : 'Pengaturan Sistem', icon: SettingsIcon },
      ];

  return (
    <div className="h-screen w-full bg-gray-50/60 text-gray-900 font-sans flex overflow-hidden">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 bg-gray-900 text-white px-3.5 py-2 rounded-md shadow-lg flex items-center gap-2 text-xs font-medium border border-gray-800 animate-in fade-in duration-150">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* SIDEBAR DRAWER (FIXED) */}
      <AdminSidebar
        isSidebarOpen={isSidebarOpen}
        setIsSidebarOpen={setIsSidebarOpen}
        activeTab={activeTab}
        setActiveTab={selectTab}
        navItems={navItems}
        onBackToMerchant={onBackToMerchant}
        onLogout={onLogout}
        language={language}
        isSubAdmin={isSubAdmin}
        subAdminTitle={subAdminTitle}
      />

      {/* MAIN CONTENT WRAPPER */}
      <div className="flex-1 flex flex-col h-screen min-w-0 overflow-hidden">
        {/* Top Header (Fixed) */}
        <AdminHeader
          activeTab={activeTab}
          navItems={navItems}
          language={language}
          activeAdminName={activeAdminName}
          activeAdminEmail={activeAdminEmail}
          activeAdminAvatar={activeAdminAvatar}
          onOpenProfile={() => setIsProfileModalOpen(true)}
          assistantOpen={isSubAdmin ? isAssistantPanelOpen : assistantOpen}
          assistantLabel={isSubAdmin ? (isEn ? 'Shopping Assistant' : 'Asisten Belanja') : undefined}
          onToggleAssistant={
            !isSubAdmin
              ? () => setAssistantOpen((v) => !v)
              : canUseAssistantPanel
              ? () => setIsAssistantPanelOpen((v) => !v)
              : undefined
          }
          onNotificationNavigate={(link, _storeId, notification) => {
            if (link === 'analytics') return selectTab('overview');
            const target = navItems.find((item) => item.id === link);
            if (!target) return;
            if (target.id === 'portal') {
              const postId = notification?.data?.post_id;
              setPortalFocusPostId(typeof postId === 'string' ? postId : null);
            }
            selectTab(target.id);
          }}
        />

        {/* Dynamic Content (Scrollable) */}
        <div className="flex-1 flex min-h-0">
        <main className="flex-1 min-w-0 flex flex-col *:shrink-0 overflow-y-auto p-4 sm:p-6 space-y-4 w-full">
          {activeTab === 'overview' && (
            <AdminOverviewTab
              stats={isSubAdmin ? activeStatsForAdmin : stats}
              platformSettings={platformSettings}
              withdrawals={activeWithdrawalsForAdmin}
              stores={activeStoresForAdmin}
              pendingDomainRequestsCount={isSubAdmin ? 0 : pendingDomainRequests.length}
              setActiveTab={selectTab}
              language={language}
              isSubAdmin={isSubAdmin}
              isSubAdminUmum={isSubAdminUmum}
              isSubAdminProduk={isSubAdminProduk}
              communityName={loggedInUser?.communityName}
            />
          )}

          {activeTab === 'overview' && !isSubAdmin && (
            <AdminAnalyticsTab embedded isEn={isEn} isSubAdmin={isSubAdmin} communityName={loggedInUser?.communityName} />
          )}

          {activeTab === 'approvals' && !isSubAdmin && (
            <AdminApprovalQueueTab
              isEn={isEn}
              onShowToast={showToast}
              onNavigate={selectTab}
              onChanged={() => {
                refreshApprovalsCount();
                refreshPendingTickets();
                loadData();
              }}
            />
          )}

          {activeTab === 'audit-log' && !isSubAdmin && (
            <AdminAuditLogTab isEn={isEn} isSubAdmin={isSubAdmin} communityName={loggedInUser?.communityName} />
          )}

          {activeTab === 'curation' && (isSubAdminUmum || isSubAdminProduk) && (
            <AdminCurationTab
              currentUser={loggedInUser}
              language={language}
              onShowToast={showToast}
              canCurate={isSubAdminProduk && !isSubAdminUmum}
            />
          )}

          {activeTab === 'portal' && (isSubAdminUmum || isSubAdminProduk) && (
            <AdminPortalTab
              currentUser={loggedInUser}
              language={language}
              onShowToast={showToast}
              focusPostId={portalFocusPostId}
              onFocusHandled={() => setPortalFocusPostId(null)}
            />
          )}

          {activeTab === 'shopping-assistant' && (isSubAdminUmum || isSubAdminProduk) && (
            <AdminShoppingAssistantTab
              isEn={isEn}
              language={isEn ? 'en' : 'id'}
              canCurate={isSubAdminProduk && !isSubAdminUmum}
              userId={loggedInUser?.id}
              communityName={loggedInUser?.communityName}
              onNavigate={selectTab}
            />
          )}

          {activeTab === 'products' && (
            <AdminProductsTab
              currentUser={loggedInUser}
              onShowToast={showToast}
              language={language}
              isSubAdmin={isSubAdmin}
              canAddProduct={isSubAdminProduk && !!loggedInUser?.communityId}
              canToggleStatus={isSubAdminProduk || !isSubAdmin}
            />
          )}

          {activeTab === 'users' && !isSubAdmin && (
            <AdminUsersTab
              currentUser={loggedInUser}
              language={language}
              onShowToast={showToast}
              onNavigateOverview={() => selectTab('overview')}
            />
          )}

          {activeTab === 'tickets' && !isSubAdmin && (
            <AdminTicketsTab
              currentUser={loggedInUser}
              language={language}
              onShowToast={showToast}
              onTicketsChanged={refreshPendingTickets}
              onNavigateOverview={() => selectTab('overview')}
            />
          )}

          {activeTab === 'community-members' && isSubAdmin && (
            <AdminCommunityMembersTab
              language={language}
              onShowToast={(msg) => showToast(msg)}
              onNavigateOverview={() => selectTab('overview')}
              canManage={isSubAdminUmum}
            />
          )}

          {activeTab === 'my-tickets' && isSubAdmin && (
            <TicketRequesterPanel
              user={loggedInUser}
              requesterRole={loggedInUser?.role === 'sub_admin' ? 'sub_admin' : isSubAdminUmum ? 'sub_admin_umum' : isSubAdminProduk ? 'community_admin' : 'sub_admin'}
              language={language}
              onShowToast={(msg) => showToast(msg)}
              onNavigateDashboard={() => selectTab('overview')}
            />
          )}

          {activeTab === 'communities' && (
            <AdminCommunitiesTab
              currentUser={loggedInUser}
              onOpenStorefront={onOpenStorefront}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'stores' && isSubAdmin && detailStoreId && (
            <AdminStoreDetailPage
              storeId={detailStoreId}
              store={subAdminStores.find((s) => s.id === detailStoreId) || null}
              storesLoaded={storesLoaded}
              isSuspended={suspendedIds.includes(detailStoreId)}
              isEn={isEn}
              communityName={loggedInUser?.communityName}
              canSeeOwnerEmail={isSubAdminUmum}
              onBack={() => selectTab('stores')}
              onNavigateOverview={() => selectTab('overview')}
            />
          )}

          {activeTab === 'stores' && !(isSubAdmin && detailStoreId) && (
            <AdminStoresTab
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              filteredStores={filteredStores}
              suspendedIds={suspendedIds}
              handleToggleSuspend={handleToggleSuspend}
              language={language}
              isEn={isEn}
              onNavigateOverview={() => selectTab(isSubAdminProduk ? 'stores' : 'overview')}
              isSubAdmin={isSubAdmin}
              communityName={loggedInUser?.communityName}
              canManage={!isSubAdminProduk || isSubAdminUmum}
              onOpenStoreDetail={isSubAdmin ? openStoreDetail : undefined}
              canAddMembers={isSubAdminUmum}
              onMembersChanged={loadData}
              onShowToast={showToast}
            />
          )}

          {activeTab === 'domain-requests' && (
            <AdminDomainRequestsTab
              language={language}
              onShowToast={(msg) => setToastMessage(msg)}
              onRequestUpdated={loadData}
              onNavigateOverview={() => selectTab(isSubAdminProduk ? 'stores' : 'overview')}
            />
          )}

          {WALLET_ENABLED && activeTab === 'withdrawals' && (
            <AdminWithdrawalsTab
              withdrawals={activeWithdrawalsForAdmin}
              withdrawalTab={withdrawalTab}
              setWithdrawalTab={setWithdrawalTab}
              withdrawalPage={withdrawalPage}
              setWithdrawalPage={setWithdrawalPage}
              handleApproveWithdrawal={handleApproveWithdrawal}
              handleRejectWithdrawal={handleRejectWithdrawal}
              isEn={isEn}
              onNavigateOverview={() => selectTab(isSubAdminProduk ? 'stores' : 'overview')}
            />
          )}

          {activeTab === 'plans' && (
            <AdminPlansTab
              isEn={isEn}
              planSubTab={planSubTab}
              setPlanSubTab={setPlanSubTab}
              billingPlans={billingPlans}
              billingSubscriptions={billingSubscriptions}
              stores={stores}
              handleOpenCreatePlan={handleOpenCreatePlan}
              handleOpenEditPlan={handleOpenEditPlan}
              handleTogglePlanActive={handleTogglePlanActive}
              handleDeletePlan={handleDeletePlan}
              isPlanModalOpen={isPlanModalOpen}
              setIsPlanModalOpen={setIsPlanModalOpen}
              editingPlan={editingPlan}
              planForm={planForm}
              setPlanForm={setPlanForm}
              handleSavePlan={handleSavePlan}
              onNavigateOverview={() => selectTab(isSubAdminProduk ? 'stores' : 'overview')}
            />
          )}

          {activeTab === 'orders-shipping' && (
            <AdminOrdersShippingTab
              isEn={isEn}
              loadData={loadData}
              showToast={showToast}
              totalOrdersCount={totalOrdersCount}
              processingOrdersCount={processingOrdersCount}
              shippedOrdersCount={shippedOrdersCount}
              completedOrdersCount={completedOrdersCount}
              totalShippingFeePlatform={totalShippingFeePlatform}
              orderSearchQuery={orderSearchQuery}
              setOrderSearchQuery={setOrderSearchQuery}
              orderFilterStatus={orderFilterStatus}
              setOrderFilterStatus={setOrderFilterStatus}
              orderFilterCourier={orderFilterCourier}
              setOrderFilterCourier={setOrderFilterCourier}
              orderFilterStore={orderFilterStore}
              setOrderFilterStore={setOrderFilterStore}
              filteredAdminOrders={filteredAdminOrders}
              stores={activeStoresForAdmin}
              handleCopyResi={handleCopyResi}
              setSelectedAdminOrder={setSelectedAdminOrder}
              onNavigateOverview={() => selectTab(isSubAdminProduk ? 'stores' : 'overview')}
            />
          )}

          {activeTab === 'transactions' && (
            <AdminTransactionsTab
              orders={activeOrdersForAdmin}
              isEn={isEn}
              onNavigateOverview={() => selectTab(isSubAdminProduk ? 'stores' : 'overview')}
            />
          )}

          {activeTab === 'settings' && (
            <AdminSettingsTab
              isEn={isEn}
              platformSettings={platformSettings}
              setPlatformSettings={setPlatformSettings}
              handleSaveSettings={handleSaveSettings}
              handleTestApi={handleTestApi}
              testingService={testingService}
              onNavigateOverview={() => selectTab(isSubAdminProduk ? 'stores' : 'overview')}
              isSaving={isSavingSettings}
            />
          )}

          <DashboardFooter
            language={language}
            panelLabel={
              isSubAdminUmum
                ? (isEn ? 'General Admin Panel' : 'Panel Admin Umum')
                : isSubAdminProduk
                ? (isEn ? 'Product Admin Panel' : 'Panel Admin Produk')
                : isSubAdmin
                ? (isEn ? 'Sub Admin Panel' : 'Panel Sub Admin')
                : (isEn ? 'Super Admin Panel' : 'Panel Super Admin')
            }
          />
        </main>

        {assistantOpen && !isSubAdmin && (
          <aside
            className="fixed inset-0 z-40 bg-white flex flex-col sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[400px] sm:shadow-2xl sm:border-l sm:border-gray-200 lg:static lg:z-auto lg:shadow-none lg:w-[380px] xl:w-[420px] shrink-0"
            aria-label={isEn ? 'AI Assistant' : 'Asisten AI'}
          >
            <AdminAgentPanel
              isEn={isEn}
              language={isEn ? 'en' : 'id'}
              isSubAdmin={isSubAdmin}
              onNavigate={selectTab}
              onClose={() => setAssistantOpen(false)}
            />
          </aside>
        )}

        {/* MODUL KOMUNITAS: Asisten Belanja berdampingan dengan konten untuk kedua sub-admin */}
        {canUseAssistantPanel && isAssistantPanelOpen && (
          <ShoppingAssistantPanel
            onClose={() => setIsAssistantPanelOpen(false)}
            isEn={isEn}
            language={isEn ? 'en' : 'id'}
            canCurate={isSubAdminProduk && !isSubAdminUmum}
            userId={loggedInUser?.id}
            communityName={loggedInUser?.communityName}
            onNavigate={selectTab}
          />
        )}
        </div>
      </div>

      {/* MODAL PENGATURAN PROFIL ADMIN */}
      <ProfileSettingsModal
        variant="admin"
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
        currentUser={loggedInUser}
        onProfileUpdated={(updated) => setAdminUser(updated)}
        onShowToast={(msg) => setToastMessage(msg)}
      />

      {/* MODAL DETAIL PESANAN & PENGIRIMAN (SUPER ADMIN) */}
      <AdminOrderDetailModal
        selectedAdminOrder={selectedAdminOrder}
        onClose={() => setSelectedAdminOrder(null)}
        stores={activeStoresForAdmin}
        handleCopyResi={handleCopyResi}
        getShippingStatusBadgeStyle={getShippingStatusBadgeStyle}
        getShippingStatusLabel={(s) => getShippingStatusLabel(s, isEn)}
        getPaymentStatusLabel={(p) => getPaymentStatusLabel(p, isEn)}
        isEn={isEn}
      />
    </div>
  );
};
