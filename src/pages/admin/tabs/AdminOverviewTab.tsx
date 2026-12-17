import {
  Store as StoreIcon,
  TrendingUp,
  DollarSign,
  Clock,
  ChevronRight,
  Globe,
  LayoutDashboard,
} from 'lucide-react';
import { Store, WithdrawalRequest, AdminPlatformStats } from '../../../types';
import { formatRupiah } from '../../../utils/formatters';
import { AdminTab } from '../types';
import { AdminAnalyticsTab } from './AdminAnalyticsTab';

interface AdminOverviewTabProps {
  stats: AdminPlatformStats;
  platformSettings: { platformFeePercent: number };
  withdrawals: WithdrawalRequest[];
  stores: Store[];
  pendingDomainRequestsCount?: number;
  setActiveTab: (tab: AdminTab) => void;
  language: string;
  isSubAdmin?: boolean;
  isSubAdminUmum?: boolean;
  isSubAdminProduk?: boolean;
  communityName?: string;
}

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({
  stats,
  platformSettings,
  withdrawals,
  stores,
  pendingDomainRequestsCount = 0,
  setActiveTab,
  language,
  isSubAdmin = false,
  isSubAdminUmum = false,
  isSubAdminProduk = false,
  communityName,
}) => {
  const isEn = language === 'en';

  const domainBanner = pendingDomainRequestsCount > 0 && (
    <div className="bg-gradient-to-r from-red-50 to-amber-50 border border-red-200 rounded-xl p-3 sm:p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-lg bg-red-600 text-white flex items-center justify-center shrink-0 shadow-xs">
          <Globe className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-bold text-gray-900">
            {language === 'en'
              ? `${pendingDomainRequestsCount} Custom Domain Request(s) Pending`
              : `${pendingDomainRequestsCount} Permintaan Domain Baru Menunggu Konfirmasi`}
          </p>
          <p className="text-[11px] text-gray-600 mt-0.5">
            {language === 'en'
              ? 'Merchant requested custom domain. Please verify availability and set status.'
              : 'Merchant mengajukan domain kustom. Segera periksa ketersediaan dan setujui atau beri saran alternatif.'}
          </p>
        </div>
      </div>
      <button
        onClick={() => setActiveTab('domain-requests')}
        className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg transition shrink-0 cursor-pointer flex items-center gap-1.5 shadow-xs"
      >
        <span>{language === 'en' ? 'Review Requests' : 'Tinjau Sekarang'}</span>
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  const recentPayouts = (
    <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-xs space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
          {language === 'en' ? 'Recent Payout Requests' : 'Permintaan Pencairan Terbaru'}
        </h3>
        {!isSubAdmin && (
          <button
            onClick={() => setActiveTab('withdrawals')}
            className="text-xs font-medium text-red-600 hover:underline flex items-center gap-0.5 cursor-pointer"
          >
            {language === 'en' ? 'View All' : 'Lihat Semua'} <ChevronRight className="w-3 h-3" />
          </button>
        )}
      </div>

      <div className="space-y-2">
        {withdrawals.length === 0 ? (
          <div className="py-6 text-center text-gray-400 text-xs">
            {language === 'en' ? 'No payout requests yet.' : 'Belum ada pengajuan pencairan dana.'}
          </div>
        ) : (
          withdrawals.slice(0, 3).map((w) => (
          <div
            key={w.id}
            className="flex items-center justify-between p-2.5 rounded-md bg-gray-50/70 border border-gray-100"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded bg-white border border-gray-200 flex items-center justify-center font-bold text-[11px] text-gray-700">
                {w.bankName}
              </div>
              <div>
                <p className="font-semibold text-xs text-gray-900 leading-tight">{w.storeName}</p>
                <span className="text-[10px] text-gray-400">
                  {w.accountNumber} {isEn ? 'held by' : 'a.n'} {w.accountHolder}
                </span>
              </div>
            </div>

            <div className="text-right">
              <span className="font-bold text-xs text-gray-900 block">{formatRupiah(w.amount)}</span>
              <span className={`text-[10px] font-medium capitalize ${
                w.status === 'pending'
                  ? 'text-amber-600'
                  : w.status === 'approved'
                  ? 'text-emerald-600'
                  : 'text-gray-400'
              }`}>
                {w.status === 'pending'
                  ? (language === 'en' ? 'Pending' : 'Menunggu')
                  : w.status === 'approved'
                  ? (language === 'en' ? 'Approved' : 'Disetujui')
                  : w.status}
              </span>
            </div>
          </div>
        )))}
      </div>
    </div>
  );

  // Super admin: satu halaman Dashboard = ringkasan + Analitik Ekosistem (tanpa KPI ganda).
  if (!isSubAdmin) {
    return (
      <AdminAnalyticsTab
        isEn={isEn}
        isSubAdmin={false}
        title={isEn ? 'Platform Dashboard' : 'Dashboard Platform'}
        subtitle={
          isEn
            ? 'Platform-wide trends, early warnings, community comparison, and payment reconciliation.'
            : 'Tren seluruh platform, peringatan dini, perbandingan komunitas, dan rekonsiliasi pembayaran.'
        }
        banner={domainBanner}
        extraKpi={
          <button
            type="button"
            onClick={() => setActiveTab('withdrawals')}
            className="text-left bg-white rounded-lg p-4 border border-gray-200 shadow-xs hover:border-[#66000E]/40 transition cursor-pointer"
          >
            <p className="text-xs text-gray-500 flex items-center justify-between">
              <span>{isEn ? 'Payout queue' : 'Antrean pencairan'}</span>
              <Clock className="w-3.5 h-3.5 text-amber-600" />
            </p>
            <p className="text-lg font-bold text-gray-900 mt-1">{stats.pendingWithdrawalsCount}</p>
            <p className="text-[10px] text-amber-800 mt-0.5">{formatRupiah(stats.pendingWithdrawalsAmount)}</p>
          </button>
        }
        aside={recentPayouts}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="pb-3 border-b border-[#E5E0DD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#1F1F1F] tracking-tight flex items-center gap-2.5">
            <LayoutDashboard className="w-5 h-5 text-[#66000E]" />
            <span>
              {isSubAdmin
                ? (isSubAdminUmum
                    ? (isEn
                        ? (communityName ? `General Admin Dashboard — ${communityName}` : 'General Admin Dashboard')
                        : (communityName ? `Dashboard Admin Umum — ${communityName}` : 'Dashboard Admin Umum'))
                    : isSubAdminProduk
                    ? (isEn
                        ? (communityName ? `Stores & Products Dashboard — ${communityName}` : 'Stores & Products Dashboard')
                        : (communityName ? `Dashboard Toko & Produk — ${communityName}` : 'Dashboard Toko & Produk'))
                    : (communityName ? `Dashboard — ${communityName}` : (isEn ? 'Community Dashboard' : 'Dashboard Komunitas')))
                : (isEn ? 'Platform Dashboard' : 'Dashboard Ringkasan Platform')}
            </span>
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {isSubAdmin
              ? (isSubAdminUmum
                  ? (isEn ? 'Performance and membership summary of your community member stores.' : 'Ringkasan performa dan keanggotaan toko binaan naungan komunitas Anda.')
                  : (isEn ? 'Operational summary of member stores, GMV orders, and product catalogs.' : 'Ringkasan operasional toko binaan, pesanan GMV, dan katalog produk.'))
              : (isEn ? 'High-level platform metrics, stores, GMV, and payouts.' : 'Ringkasan metrik platform, toko, transaksi GMV, dan pencairan dana.')}
          </p>
        </div>
      </div>

      {domainBanner}

      {/* 4 Compact KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Total Stores */}
        <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-xs">
          <div className="flex items-center justify-between text-gray-500 mb-1.5">
            <span className="text-xs font-medium">{language === 'en' ? 'Registered Stores' : 'Toko Terdaftar'}</span>
            <StoreIcon className="w-3.5 h-3.5 text-gray-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-gray-900">{stats.totalStores}</span>
            <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-1 py-0.2 rounded">
              {stats.activeStores} {language === 'en' ? 'Active' : 'Aktif'}
            </span>
          </div>
        </div>

        {/* Total GMV */}
        <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-xs">
          <div className="flex items-center justify-between text-gray-500 mb-1.5">
            <span className="text-xs font-medium">Total GMV</span>
            <TrendingUp className="w-3.5 h-3.5 text-gray-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-gray-900">{formatRupiah(stats.totalGmv)}</span>
          </div>
        </div>

        {/* Platform Fee Revenue */}
        <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-xs">
          <div className="flex items-center justify-between text-gray-500 mb-1.5">
            <span className="text-xs font-medium">{language === 'en' ? 'Platform Revenue' : 'Revenue Platform'}</span>
            <DollarSign className="w-3.5 h-3.5 text-red-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-lg font-bold text-red-600">{formatRupiah(stats.totalRevenueFee)}</span>
            <span className="text-[10px] font-semibold text-red-700 bg-red-50 px-1.5 py-0.2 rounded border border-red-100">
              {platformSettings.platformFeePercent}% Fee
            </span>
          </div>
        </div>

        {/* Pending Payouts */}
        <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-xs">
          <div className="flex items-center justify-between text-gray-500 mb-1.5">
            <span className="text-xs font-medium">{language === 'en' ? 'Payout Queue' : 'Antrean Payout'}</span>
            <Clock className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-bold text-gray-900">{stats.pendingWithdrawalsCount}</span>
            <span className="text-[11px] font-medium text-amber-800 bg-amber-50 px-1 py-0.2 rounded border border-amber-200">
              {formatRupiah(stats.pendingWithdrawalsAmount)}
            </span>
          </div>
        </div>
      </div>

      {/* Grid 2 Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {recentPayouts}

        {/* Store Status Breakdown */}
        <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-gray-700 uppercase tracking-wider">
              {language === 'en' ? 'Store Status' : 'Status Operasional Toko'}
            </h3>
            <button
              onClick={() => setActiveTab(isSubAdminUmum ? 'communities' : 'stores')}
              className="text-xs font-medium text-red-600 hover:underline flex items-center gap-0.5 cursor-pointer"
            >
              {isSubAdminUmum
                ? (language === 'en' ? 'Community Page' : 'Halaman Komunitas')
                : (language === 'en' ? 'Manage Stores' : 'Kelola Toko')}{' '}
              <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-center pt-1">
            <div className="p-3 rounded-md bg-emerald-50/60 border border-emerald-100">
              <span className="text-[10px] font-semibold text-emerald-700 uppercase block">
                {language === 'en' ? 'Active' : 'Aktif Tayang'}
              </span>
              <span className="text-lg font-bold text-emerald-700">
                {stores.filter((s) => !s.isSuspended).length}
              </span>
              <span className="text-[10px] text-emerald-600/80 block">
                {language === 'en' ? 'Stores' : 'Toko'}
              </span>
            </div>

            <div className="p-3 rounded-md bg-gray-50 border border-gray-200">
              <span className="text-[10px] font-semibold text-gray-500 uppercase block">
                {language === 'en' ? 'Suspended' : 'Disuspend'}
              </span>
              <span className="text-lg font-bold text-gray-900">
                {stores.filter((s) => s.isSuspended).length}
              </span>
              <span className="text-[10px] text-gray-400 block">
                {language === 'en' ? 'Stores' : 'Toko'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
