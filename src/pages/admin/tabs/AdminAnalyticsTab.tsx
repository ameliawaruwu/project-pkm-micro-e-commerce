import React, { useCallback, useEffect, useState } from 'react';
import { LayoutDashboard, RefreshCw, Loader2, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { governanceService, governanceErrorText, AnalyticsData, TrendPoint } from '../../../services/governanceService';
import { formatRupiah } from '../../../utils/formatters';
import { GovernanceAnomalyPanel } from '../components/GovernanceAnomalyPanel';

interface Props {
  isEn: boolean;
  isSubAdmin: boolean;
  communityName?: string;
  /** Judul & sub-judul halaman Dashboard; filter periode tampil di sebelahnya. */
  title?: string;
  subtitle?: string;
  /** Konten tepat di bawah judul (mis. banner permintaan domain). */
  banner?: React.ReactNode;
  /** Kartu KPI keempat (mis. antrean payout); bila kosong tampil rasio pembatalan. */
  extraKpi?: React.ReactNode;
  /** Panel di samping peringatan dini (mis. pencairan terbaru). */
  aside?: React.ReactNode;
}

const compactRp = (v: number, isEn: boolean) => {
  if (v >= 1_000_000_000) return `Rp${(v / 1_000_000_000).toFixed(1)}${isEn ? 'B' : 'M'}`;
  if (v >= 1_000_000) return `Rp${(v / 1_000_000).toFixed(1)}${isEn ? 'M' : 'jt'}`;
  if (v >= 1_000) return `Rp${Math.round(v / 1_000)}${isEn ? 'K' : 'rb'}`;
  return `Rp${v}`;
};

/** Grafik batang satu seri dengan tooltip saat hover (tanpa sumbu ganda). */
const BarChart: React.FC<{
  points: TrendPoint[];
  value: (p: TrendPoint) => number;
  format: (v: number) => string;
  tooltip: (p: TrendPoint) => string[];
  periodLabel: (p: TrendPoint) => string;
  color: string;
  ariaLabel: string;
}> = ({ points, value, format, tooltip, periodLabel, color, ariaLabel }) => {
  const [hover, setHover] = useState<number | null>(null);
  const W = 560;
  const H = 180;
  const padL = 44;
  const padB = 22;
  const max = Math.max(1, ...points.map(value));
  const slot = (W - padL) / Math.max(1, points.length);
  const barW = Math.max(6, Math.min(28, slot - 8));
  const y = (v: number) => (H - padB) - (v / max) * (H - padB - 10);
  const ticks = [0, max / 2, max];
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={ariaLabel}>
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} stroke="#EEE" strokeWidth={1} />
            <text x={padL - 6} y={y(t) + 3} textAnchor="end" fontSize={9} fill="#6B7280">
              {format(t)}
            </text>
          </g>
        ))}
        {points.map((p, i) => {
          const v = value(p);
          const x = padL + i * slot + (slot - barW) / 2;
          const top = y(v);
          const h = Math.max(0, H - padB - top);
          return (
            <g key={p.periodStart} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={padL + i * slot} y={0} width={slot} height={H - padB} fill="transparent" />
              {h > 0 &&
                (h < 5 ? (
                  <rect x={x} y={top} width={barW} height={h} fill={color} opacity={hover === null || hover === i ? 1 : 0.45} />
                ) : (
                  <path d={`M${x},${H - padB} V${top + 4} a4,4 0 0 1 4,-4 h${barW - 8} a4,4 0 0 1 4,4 V${H - padB} Z`} fill={color} opacity={hover === null || hover === i ? 1 : 0.45} />
                ))}
              {(points.length <= 12 || i % 2 === 0) && (
                <text x={padL + i * slot + slot / 2} y={H - 6} textAnchor="middle" fontSize={9} fill="#6B7280">
                  {periodLabel(p)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && points[hover] && (
        <div
          className="absolute top-0 pointer-events-none bg-gray-900 text-white text-[11px] rounded-md px-2 py-1.5 shadow-lg"
          style={{ left: `${Math.min(80, ((padL + hover * slot + slot / 2) / W) * 100)}%` }}
        >
          {tooltip(points[hover]).map((l, i) => (
            <p key={i} className={i === 0 ? 'font-semibold' : ''}>
              {l}
            </p>
          ))}
        </div>
      )}
    </div>
  );
};

const Delta: React.FC<{ cur: number; prev: number; isEn: boolean }> = ({ cur, prev, isEn }) => {
  if (!prev) return <span className="text-[10px] text-gray-400">{isEn ? 'no prior data' : 'belum ada pembanding'}</span>;
  const pct = Math.round(((cur - prev) / prev) * 100);
  const Icon = pct > 0 ? TrendingUp : pct < 0 ? TrendingDown : Minus;
  const cls = pct > 0 ? 'text-emerald-700' : pct < 0 ? 'text-rose-700' : 'text-gray-500';
  return (
    <span className={`text-[10px] font-semibold flex items-center gap-0.5 ${cls}`}>
      <Icon className="w-3 h-3" />
      {pct > 0 ? '+' : ''}
      {pct}% {isEn ? 'vs prior period' : 'vs periode lalu'}
    </span>
  );
};

export const AdminAnalyticsTab: React.FC<Props> = ({ isEn, isSubAdmin, communityName, title, subtitle, banner, extraKpi, aside }) => {
  const [days, setDays] = useState(30);
  const [bucket, setBucket] = useState<'week' | 'month'>('week');
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await governanceService.getAnalytics(days, bucket));
    } catch (err) {
      setError(governanceErrorText(err, isEn));
    } finally {
      setLoading(false);
    }
  }, [days, bucket, isEn]);

  useEffect(() => {
    load();
  }, [load]);

  const locale = isEn ? 'en-US' : 'id-ID';
  const periodLabel = (p: TrendPoint) =>
    new Date(`${p.periodStart}T00:00:00`).toLocaleDateString(locale, bucket === 'month' ? { month: 'short', year: '2-digit' } : { day: '2-digit', month: 'short' });
  const periodFull = (p: TrendPoint) =>
    bucket === 'month'
      ? new Date(`${p.periodStart}T00:00:00`).toLocaleDateString(locale, { month: 'long', year: 'numeric' })
      : (isEn ? 'Week of ' : 'Minggu ') + new Date(`${p.periodStart}T00:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

  const s = data?.summary;
  const kpi = (label: string, value: React.ReactNode, sub?: React.ReactNode) => (
    <div className="bg-white rounded-lg p-4 border border-gray-200 shadow-xs">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-lg font-bold text-gray-900 mt-1">{value}</p>
      {sub && <div className="mt-0.5">{sub}</div>}
    </div>
  );
  const th = 'text-left font-semibold px-3 py-2 whitespace-nowrap';
  const td = 'px-3 py-2 whitespace-nowrap';

  return (
    <div className="space-y-4">
      <div className="pb-3 border-b border-[#E5E0DD] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-semibold text-[#1F1F1F] tracking-tight flex items-center gap-2.5">
            <LayoutDashboard className="w-5 h-5 text-[#66000E]" />
            <span>{title || (isEn ? 'Ecosystem Analytics' : 'Analitik Ekosistem')}</span>
          </h1>
          <p className="text-xs text-gray-500 mt-0.5">
            {subtitle ||
              (isSubAdmin
                ? isEn
                  ? `Trends, payments, and early warnings for ${communityName || 'your community'}.`
                  : `Tren, pembayaran, dan peringatan dini untuk ${communityName || 'komunitas Anda'}.`
                : isEn
                ? 'Platform-wide trends, community comparison, payment reconciliation, and early warnings.'
                : 'Tren seluruh platform, perbandingan komunitas, rekonsiliasi pembayaran, dan peringatan dini.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="text-xs border border-gray-200 rounded-lg px-2 py-1.5 bg-white"
            aria-label={isEn ? 'Period' : 'Periode'}
          >
            {[7, 30, 90, 365].map((d) => (
              <option key={d} value={d}>
                {isEn ? `Last ${d} days` : `${d} hari terakhir`}
              </option>
            ))}
          </select>
          <div className="flex rounded-lg border border-gray-200 overflow-hidden text-xs">
            {(['week', 'month'] as const).map((b) => (
              <button key={b} onClick={() => setBucket(b)} className={`px-2.5 py-1.5 cursor-pointer ${bucket === b ? 'bg-[#66000E] text-white' : 'bg-white text-gray-600'}`}>
                {b === 'week' ? (isEn ? 'Weekly' : 'Mingguan') : isEn ? 'Monthly' : 'Bulanan'}
              </button>
            ))}
          </div>
          <button onClick={load} className="p-1.5 bg-white border border-gray-200 rounded-lg cursor-pointer" aria-label={isEn ? 'Refresh' : 'Muat ulang'}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {banner}

      {error && <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-lg p-3">{error}</div>}
      {!data && loading && (
        <div className="p-6 text-center text-xs text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin inline mr-2" />
          {isEn ? 'Loading…' : 'Memuat…'}
        </div>
      )}

      {data && s && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            {kpi(isEn ? `Paid GMV (${s.period_days} days)` : `GMV lunas (${s.period_days} hari)`, formatRupiah(s.gmv), <Delta cur={s.gmv} prev={s.gmv_prev} isEn={isEn} />)}
            {kpi(
              isEn ? 'Orders' : 'Pesanan',
              s.orders,
              <div className="flex flex-wrap items-center gap-x-2">
                <Delta cur={s.orders} prev={s.orders_prev} isEn={isEn} />
                {extraKpi && (
                  <span className="text-[10px] text-gray-500">
                    {isEn
                      ? `${s.orders ? Math.round((s.orders_cancelled / s.orders) * 100) : 0}% cancelled`
                      : `${s.orders ? Math.round((s.orders_cancelled / s.orders) * 100) : 0}% batal`}
                  </span>
                )}
              </div>
            )}
            {kpi(
              isEn ? 'Active vs inactive stores' : 'Toko aktif vs tidak aktif',
              `${s.stores_active} / ${Math.max(0, s.stores_published - s.stores_active)}`,
              <span className="text-[10px] text-gray-500">
                {isEn
                  ? `active = had orders; of ${s.stores_published} published, ${s.stores_suspended} suspended`
                  : `aktif = ada pesanan; dari ${s.stores_published} terbit, ${s.stores_suspended} disuspend`}
              </span>
            )}
            {extraKpi ?? kpi(
              isEn ? 'Cancellation rate' : 'Rasio pembatalan',
              `${s.orders ? Math.round((s.orders_cancelled / s.orders) * 100) : 0}%`,
              <span className="text-[10px] text-gray-500">{isEn ? `${s.orders_cancelled} cancelled` : `${s.orders_cancelled} dibatalkan`}</span>
            )}
          </div>

          {aside ? (
            <div className="grid lg:grid-cols-3 gap-3 items-start">
              <div className="lg:col-span-2 min-w-0">
                <GovernanceAnomalyPanel isEn={isEn} />
              </div>
              {aside}
            </div>
          ) : (
            <GovernanceAnomalyPanel isEn={isEn} />
          )}

          <div className="grid lg:grid-cols-2 gap-3">
            <div className="bg-white rounded-lg border border-gray-200 shadow-xs p-4">
              <h2 className="text-sm font-semibold text-gray-900">{isEn ? 'Paid GMV trend' : 'Tren GMV lunas'}</h2>
              <p className="text-[11px] text-gray-500 mb-2">{bucket === 'week' ? (isEn ? 'Last 12 weeks' : '12 minggu terakhir') : isEn ? 'Last 12 months' : '12 bulan terakhir'}</p>
              <BarChart
                points={data.trend}
                value={(p) => p.gmv}
                format={(v) => compactRp(v, isEn)}
                periodLabel={periodLabel}
                color="#66000E"
                ariaLabel={isEn ? 'Paid GMV per period' : 'GMV lunas per periode'}
                tooltip={(p) => [periodFull(p), `GMV ${formatRupiah(p.gmv)}`, isEn ? `${p.paidOrders} paid orders` : `${p.paidOrders} pesanan lunas`]}
              />
            </div>
            <div className="bg-white rounded-lg border border-gray-200 shadow-xs p-4">
              <h2 className="text-sm font-semibold text-gray-900">{isEn ? 'Order trend' : 'Tren pesanan'}</h2>
              <p className="text-[11px] text-gray-500 mb-2">{isEn ? 'All orders created, including unpaid and cancelled' : 'Semua pesanan dibuat, termasuk belum bayar & batal'}</p>
              <BarChart
                points={data.trend}
                value={(p) => p.orders}
                format={(v) => String(Math.round(v))}
                periodLabel={periodLabel}
                color="#3B6E8F"
                ariaLabel={isEn ? 'Orders per period' : 'Pesanan per periode'}
                tooltip={(p) => [
                  periodFull(p),
                  isEn ? `${p.orders} orders` : `${p.orders} pesanan`,
                  isEn ? `${p.paidOrders} paid · ${p.cancelledOrders} cancelled` : `${p.paidOrders} lunas · ${p.cancelledOrders} batal`,
                ]}
              />
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 shadow-xs overflow-x-auto">
            <div className="px-4 py-3 border-b border-gray-100">
              <h2 className="text-sm font-semibold text-gray-900">{isEn ? 'Community comparison' : 'Perbandingan antarkomunitas'}</h2>
              <p className="text-[11px] text-gray-500">{isEn ? `Last ${data.days} days` : `${data.days} hari terakhir`}</p>
            </div>
            <table className="w-full text-xs">
              <thead className="bg-gray-50 text-gray-500 text-[10px] uppercase">
                <tr>
                  <th className={th}>{isEn ? 'Community' : 'Komunitas'}</th>
                  <th className={th}>{isEn ? 'Stores' : 'Toko'}</th>
                  <th className={th}>{isEn ? 'Active' : 'Aktif'}</th>
                  <th className={th}>{isEn ? 'Orders' : 'Pesanan'}</th>
                  <th className={th}>GMV</th>
                  <th className={th}>{isEn ? 'Cancelled' : 'Batal'}</th>
                  <th className={th}>{isEn ? 'Expired payments' : 'Bayar kedaluwarsa'}</th>
                  <th className={th}>{isEn ? 'Open tickets' : 'Tiket terbuka'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.communities.map((c) => (
                  <tr key={c.communityId || 'none'}>
                    <td className={`${td} font-semibold text-gray-900`}>{c.communityName || (isEn ? 'Independent stores' : 'Toko mandiri')}</td>
                    <td className={td}>{c.stores}</td>
                    <td className={td}>{c.activeStores}</td>
                    <td className={td}>{c.orders}</td>
                    <td className={td}>{formatRupiah(c.gmv)}</td>
                    <td className={td}>{c.cancelledOrders}</td>
                    <td className={td}>{c.expiredPayments}</td>
                    <td className={td}>{c.openTickets}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid lg:grid-cols-2 gap-3">
            <div className="bg-white rounded-lg border border-gray-200 shadow-xs">
              <h2 className="text-sm font-semibold text-gray-900 px-4 py-3 border-b border-gray-100">{isEn ? 'Top stores by paid GMV' : 'Toko teratas (GMV lunas)'}</h2>
              {data.topStores.length === 0 ? (
                <p className="p-4 text-xs text-gray-500">{isEn ? 'No paid orders in this period.' : 'Belum ada pesanan lunas pada periode ini.'}</p>
              ) : (
                <ol className="divide-y divide-gray-100 text-xs">
                  {data.topStores.map((t, i) => (
                    <li key={t.storeId} className="px-4 py-2 flex justify-between gap-2">
                      <span>
                        <span className="text-gray-400 mr-2">{i + 1}.</span>
                        {t.storeName}
                      </span>
                      <span className="text-gray-700">
                        {formatRupiah(t.gmv)} · {isEn ? `${t.orders} orders` : `${t.orders} pesanan`}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <div className="bg-white rounded-lg border border-gray-200 shadow-xs">
              <h2 className="text-sm font-semibold text-gray-900 px-4 py-3 border-b border-gray-100">{isEn ? 'Top products by units sold' : 'Produk teratas (unit terjual)'}</h2>
              {data.topProducts.length === 0 ? (
                <p className="p-4 text-xs text-gray-500">{isEn ? 'No paid orders in this period.' : 'Belum ada pesanan lunas pada periode ini.'}</p>
              ) : (
                <ol className="divide-y divide-gray-100 text-xs">
                  {data.topProducts.map((p, i) => (
                    <li key={`${p.productId}-${p.storeId}`} className="px-4 py-2 flex justify-between gap-2">
                      <span className="min-w-0 truncate">
                        <span className="text-gray-400 mr-2">{i + 1}.</span>
                        {p.productName} <span className="text-gray-400">· {p.storeName}</span>
                      </span>
                      <span className="text-gray-700 shrink-0">
                        {isEn ? `${p.quantity} units` : `${p.quantity} unit`} · {formatRupiah(p.revenue)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          <div className="grid lg:grid-cols-3 gap-3">
            <div className="bg-white rounded-lg border border-gray-200 shadow-xs p-4 space-y-2">
              <h2 className="text-sm font-semibold text-gray-900">{isEn ? 'Ticket resolution time' : 'Waktu penyelesaian tiket'}</h2>
              <p className="text-[11px] text-gray-500">{isEn ? `Last ${data.tickets.period_days} days` : `${data.tickets.period_days} hari terakhir`}</p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <p className="text-gray-500">{isEn ? 'Average' : 'Rata-rata'}</p>
                  <p className="text-base font-bold">{data.tickets.avg_resolution_hours ?? '—'} {isEn ? 'h' : 'jam'}</p>
                </div>
                <div>
                  <p className="text-gray-500">Median</p>
                  <p className="text-base font-bold">{data.tickets.median_resolution_hours ?? '—'} {isEn ? 'h' : 'jam'}</p>
                </div>
                <div>
                  <p className="text-gray-500">{isEn ? 'Opened / resolved' : 'Dibuka / selesai'}</p>
                  <p className="text-base font-bold">
                    {data.tickets.opened} / {data.tickets.resolved}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">{isEn ? 'Open now (overdue)' : 'Terbuka kini (terlambat)'}</p>
                  <p className="text-base font-bold">
                    {data.tickets.open_now} <span className={data.tickets.overdue_now ? 'text-rose-600' : 'text-gray-400'}>({data.tickets.overdue_now})</span>
                  </p>
                </div>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-gray-200 shadow-xs p-4 lg:col-span-2">
              <h2 className="text-sm font-semibold text-gray-900">{isEn ? 'Payment reconciliation' : 'Rekonsiliasi pembayaran'}</h2>
              <p className="text-[11px] text-gray-500 mb-2">
                {isEn ? `Order payment status, last ${data.days} days (COD shown separately)` : `Status pembayaran pesanan, ${data.days} hari terakhir (COD dipisah)`}
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-xs mb-3">
                {[
                  [isEn ? 'Paid' : 'Lunas', data.payments.totals.paid, formatRupiah(data.payments.totals.paidAmount)],
                  [isEn ? 'Awaiting' : 'Menunggu', data.payments.totals.awaiting, formatRupiah(data.payments.totals.awaitingAmount)],
                  [isEn ? 'Expired' : 'Kedaluwarsa', data.payments.totals.expired, formatRupiah(data.payments.totals.expiredAmount)],
                  [isEn ? 'Failed' : 'Gagal', data.payments.totals.failed, ''],
                  [isEn ? 'Cancelled after paid' : 'Batal setelah lunas', data.payments.totals.cancelledAfterPaid, ''],
                  [isEn ? 'COD unpaid' : 'COD belum bayar', data.payments.totals.codUnpaid, ''],
                ].map(([label, n, amt]) => (
                  <div key={String(label)} className="bg-gray-50 rounded p-2">
                    <p className="text-[10px] text-gray-500">{label}</p>
                    <p className="font-bold text-gray-900">{n}</p>
                    {amt && <p className="text-[10px] text-gray-500">{amt}</p>}
                  </div>
                ))}
              </div>
              <div className="overflow-x-auto max-h-56">
                <table className="w-full text-xs">
                  <thead className="bg-gray-50 text-gray-500 text-[10px] uppercase sticky top-0">
                    <tr>
                      <th className={th}>{isEn ? 'Store' : 'Toko'}</th>
                      <th className={th}>{isEn ? 'Paid' : 'Lunas'}</th>
                      <th className={th}>{isEn ? 'Awaiting' : 'Menunggu'}</th>
                      <th className={th}>{isEn ? 'Expired' : 'Kedaluwarsa'}</th>
                      <th className={th}>{isEn ? 'Failed' : 'Gagal'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {data.payments.stores.map((p) => (
                      <tr key={p.storeId}>
                        <td className={`${td} font-medium`}>{p.storeName}</td>
                        <td className={td}>{p.paid}</td>
                        <td className={td}>{p.awaiting}</td>
                        <td className={`${td} ${p.expired >= 5 ? 'text-rose-700 font-semibold' : ''}`}>{p.expired}</td>
                        <td className={td}>{p.failed}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
