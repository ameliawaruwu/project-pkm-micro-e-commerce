import { formatRupiah } from '../../utils/formatters';
import type { Anomaly, AuditEntry, QueueItem, QueueType } from '../../services/governanceService';

/** Teks dua bahasa Modul Pengelola, disusun dari kode mentah backend (bilingual-ui §3). */

type Pair = [string, string];
const pick = (p: Pair, isEn: boolean) => (isEn ? p[1] : p[0]);

export const ROLE_LABELS: Record<string, Pair> = {
  admin: ['Super Admin', 'Super Admin'],
  sub_admin: ['Sub-Admin', 'Sub-Admin'],
  sub_admin_umum: ['Admin Umum Komunitas', 'Community General Admin'],
  community_admin: ['Admin Produk Komunitas', 'Community Product Admin'],
  sub_admin_produk: ['Admin Produk Komunitas', 'Community Product Admin'],
  merchant: ['Merchant', 'Merchant'],
  system: ['Sistem', 'System'],
  unknown: ['Tidak dikenal', 'Unknown'],
};
export const roleLabel = (role: string, isEn: boolean) => pick(ROLE_LABELS[role] || [role, role], isEn);

export const SOURCE_LABELS: Record<string, Pair> = {
  panel: ['Panel', 'Panel'],
  queue: ['Antrean', 'Queue'],
  agent: ['Agen AI', 'AI agent'],
  system: ['Sistem', 'System'],
};
export const sourceLabel = (s: string, isEn: boolean) => pick(SOURCE_LABELS[s] || [s, s], isEn);

const ACTION_LABELS: Record<string, Pair> = {
  'domain.pending': ['Permintaan domain dibuka ulang', 'Domain request reopened'],
  'domain.approved': ['Permintaan domain disetujui', 'Domain request approved'],
  'domain.rejected': ['Permintaan domain ditolak', 'Domain request rejected'],
  'domain.active': ['Pembayaran domain dikonfirmasi, domain aktif', 'Domain payment confirmed, domain active'],
  'domain.proof_rejected': ['Bukti bayar domain ditolak', 'Domain payment proof rejected'],
  'withdrawal.approved': ['Pencairan dana disetujui', 'Payout approved'],
  'withdrawal.rejected': ['Pencairan dana ditolak', 'Payout rejected'],
  'ticket.pending': ['Tiket dibuka kembali', 'Ticket reopened'],
  'ticket.in_progress': ['Tiket diproses', 'Ticket in progress'],
  'ticket.resolved': ['Tiket diselesaikan', 'Ticket resolved'],
  'ticket.priority_changed': ['Prioritas tiket diubah', 'Ticket priority changed'],
  'join_request.approved': ['Permintaan gabung disetujui', 'Join request approved'],
  'join_request.rejected': ['Permintaan gabung ditolak', 'Join request rejected'],
  'store.suspended': ['Toko ditangguhkan', 'Store suspended'],
  'store.reactivated': ['Toko diaktifkan kembali', 'Store reactivated'],
  'store.plan_changed': ['Paket toko diubah', 'Store plan changed'],
  'store.community_joined': ['Toko masuk komunitas', 'Store joined community'],
  'store.community_left': ['Toko keluar dari komunitas', 'Store left community'],
  'store.domain_changed': ['Domain kustom toko diubah', 'Store custom domain changed'],
  'community.member_added': ['Toko binaan ditambahkan', 'Member store added'],
  'community.member_removed': ['Toko binaan dikeluarkan', 'Member store removed'],
  'community.updated': ['Data komunitas diubah', 'Community updated'],
  'subscription.paid': ['Paket langganan lunas', 'Subscription paid'],
  'subscription.verified': ['Pembayaran paket diverifikasi ke gateway', 'Subscription payment verified with gateway'],
  'subscription.failed': ['Tagihan paket ditolak', 'Subscription invoice rejected'],
  'subscription.expired': ['Paket langganan kedaluwarsa', 'Subscription expired'],
  'subscription.pending': ['Tagihan paket menunggu', 'Subscription pending'],
  'order.payment_confirmed': ['Pembayaran pesanan dikonfirmasi', 'Order payment confirmed'],
  'order.payment_reversed': ['Status lunas pesanan dibatalkan (refund/koreksi)', 'Order payment reversed (refund/correction)'],
  'user.access_changed': ['Peran / komunitas pengguna diubah', 'User role / community changed'],
  'agent.proposed': ['Agen AI mengusulkan tindakan', 'AI agent proposed an action'],
  'agent.proposal_executed': ['Usulan agen disetujui & dijalankan', 'Agent proposal approved & executed'],
  'agent.proposal_rejected': ['Usulan agen ditolak', 'Agent proposal rejected'],
  'agent.proposal_failed': ['Usulan agen gagal dijalankan', 'Agent proposal failed'],
  'agent.product_fix': ['Perbaikan produk dari Asisten Belanja diterapkan', 'Shopping Assistant product fix applied'],
};
export const actionLabel = (action: string, isEn: boolean) => pick(ACTION_LABELS[action] || [action, action], isEn);

/** Kelompok filter aksi di halaman log audit. */
export const ACTION_GROUPS: { value: string; label: Pair }[] = [
  { value: 'domain', label: ['Domain', 'Domain'] },
  { value: 'withdrawal', label: ['Pencairan dana', 'Payouts'] },
  { value: 'ticket', label: ['Tiket', 'Tickets'] },
  { value: 'store', label: ['Toko', 'Stores'] },
  { value: 'community', label: ['Komunitas', 'Community'] },
  { value: 'subscription', label: ['Langganan', 'Subscriptions'] },
  { value: 'order', label: ['Pembayaran pesanan', 'Order payments'] },
  { value: 'join_request', label: ['Permintaan gabung', 'Join requests'] },
  { value: 'user', label: ['Hak akses pengguna', 'User access'] },
  { value: 'agent', label: ['Agen AI', 'AI agent'] },
];

const STATUS_WORDS: Record<string, Pair> = {
  pending: ['menunggu', 'pending'],
  approved: ['disetujui', 'approved'],
  rejected: ['ditolak', 'rejected'],
  active: ['aktif', 'active'],
  paid: ['lunas', 'paid'],
  unpaid: ['belum bayar', 'unpaid'],
  expired: ['kedaluwarsa', 'expired'],
  failed: ['gagal', 'failed'],
  in_progress: ['diproses', 'in progress'],
  resolved: ['selesai', 'resolved'],
  executed: ['dijalankan', 'executed'],
};
const fmtVal = (key: string, v: unknown, isEn: boolean): string => {
  if (v === null || v === undefined) return '—';
  if (typeof v === 'boolean') return isEn ? (v ? 'yes' : 'no') : v ? 'ya' : 'tidak';
  if (typeof v === 'number' && /amount|price|total|expected/.test(key)) return formatRupiah(v);
  if (typeof v === 'string' && STATUS_WORDS[v]) return pick(STATUS_WORDS[v], isEn);
  if (key === 'action_type' && typeof v === 'string' && PROPOSAL_LABELS[v]) return pick(PROPOSAL_LABELS[v], isEn);
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

const FIELD_LABELS: Record<string, Pair> = {
  status: ['Status', 'Status'],
  payment_status: ['Status bayar', 'Payment status'],
  price: ['Harga', 'Price'],
  domain: ['Domain', 'Domain'],
  amount: ['Nominal', 'Amount'],
  net_amount: ['Diterima', 'Net amount'],
  has_proof: ['Ada bukti', 'Has proof'],
  priority: ['Prioritas', 'Priority'],
  ticket_number: ['No. tiket', 'Ticket no.'],
  is_suspended: ['Ditangguhkan', 'Suspended'],
  plan: ['Paket', 'Plan'],
  community_id: ['Komunitas', 'Community'],
  custom_domain: ['Domain kustom', 'Custom domain'],
  source: ['Asal', 'Source'],
  cycle: ['Siklus', 'Cycle'],
  order_number: ['No. pesanan', 'Order no.'],
  role: ['Peran', 'Role'],
  fee_percent: ['Biaya (%)', 'Fee (%)'],
  action_type: ['Tindakan', 'Action'],
  name: ['Nama', 'Name'],
  store: ['Toko', 'Store'],
  result: ['Hasil', 'Result'],
};

/** Ringkasan perubahan "field: sebelum → sesudah". */
export function auditChanges(e: AuditEntry, isEn: boolean): string[] {
  const before = e.before || {};
  const after = e.after || {};
  const keys = Array.from(new Set([...Object.keys(before), ...Object.keys(after)])).filter((k) => k !== 'store');
  return keys.map((k) => {
    const label = pick(FIELD_LABELS[k] || [k, k], isEn);
    const b = k in before ? fmtVal(k, (before as any)[k], isEn) : null;
    const a = k in after ? fmtVal(k, (after as any)[k], isEn) : null;
    if (b !== null && a !== null && b !== a) return `${label}: ${b} → ${a}`;
    return `${label}: ${a ?? b}`;
  });
}

// ---- Antrean ---------------------------------------------------------------
export const QUEUE_TYPE_LABELS: Record<QueueType, Pair> = {
  domain_request: ['Permintaan domain', 'Domain request'],
  domain_payment: ['Konfirmasi pembayaran domain', 'Domain payment confirmation'],
  subscription: ['Tagihan paket langganan', 'Subscription invoice'],
  ticket: ['Tiket bantuan', 'Support ticket'],
  withdrawal: ['Pencairan dana', 'Payout'],
  join_request: ['Permintaan gabung komunitas', 'Community join request'],
  agent_proposal: ['Usulan agen AI', 'AI agent proposal'],
};

export const PROPOSAL_LABELS: Record<string, Pair> = {
  suspend_store: ['Tangguhkan toko', 'Suspend store'],
  reactivate_store: ['Aktifkan kembali toko', 'Reactivate store'],
  escalate_ticket: ['Eskalasi tiket (prioritas tinggi)', 'Escalate ticket (high priority)'],
  notify_merchant: ['Kirim pesan ke merchant', 'Message the merchant'],
  queue_decision: ['Keputusan antrean', 'Queue decision'],
};

const DECISION_LABELS: Record<string, Pair> = {
  'domain_request:approve': ['Setujui permintaan domain', 'Approve domain request'],
  'domain_request:reject': ['Tolak permintaan domain', 'Reject domain request'],
  'join_request:approve': ['Setujui permintaan gabung komunitas', 'Approve community join request'],
  'join_request:reject': ['Tolak permintaan gabung komunitas', 'Reject community join request'],
  'withdrawal:reject': ['Tolak pencairan dana', 'Reject payout'],
  'ticket:approve': ['Selesaikan tiket', 'Resolve ticket'],
};

/** Label usulan agen; untuk queue_decision memakai jenis antrean + keputusannya. */
export function proposalLabel(actionType: string, payload: Record<string, any> | undefined, isEn: boolean): string {
  if (actionType === 'queue_decision' && payload) {
    const hit = DECISION_LABELS[`${payload.queue_type}:${payload.decision}`];
    if (hit) return pick(hit, isEn);
  }
  return pick(PROPOSAL_LABELS[actionType] || [actionType, actionType], isEn);
}

export function queueTitle(i: QueueItem, isEn: boolean): string {
  const d = i.data || {};
  switch (i.type) {
    case 'domain_request':
    case 'domain_payment':
      return `${d.domain} · ${formatRupiah(d.price)}`;
    case 'subscription':
      return `${d.plan} (${d.cycle === 'yearly' ? (isEn ? 'yearly' : 'tahunan') : isEn ? 'monthly' : 'bulanan'}) · ${formatRupiah(d.amount)}`;
    case 'ticket':
      return `${d.ticketNumber} · ${d.subject}`;
    case 'withdrawal':
      return formatRupiah(d.amount);
    case 'join_request':
      return d.communityName || '';
    case 'agent_proposal':
      return proposalLabel(d.actionType, d.payload, isEn) + (d.ticketNumber ? ` · ${d.ticketNumber}` : '');
  }
}

/** Label tombol aksi per jenis item. */
export function queueActionLabel(type: QueueType, action: string, isEn: boolean): string {
  if (type === 'ticket') {
    if (action === 'approve') return isEn ? 'Resolve' : 'Selesaikan';
    if (action === 'progress') return isEn ? 'Mark in progress' : 'Tandai diproses';
  }
  if (type === 'subscription' && action === 'approve') return isEn ? 'Verify with gateway' : 'Verifikasi ke gateway';
  if (type === 'domain_payment' && action === 'approve') return isEn ? 'Confirm payment' : 'Konfirmasi lunas';
  if (type === 'agent_proposal' && action === 'approve') return isEn ? 'Approve & run' : 'Setujui & jalankan';
  if (action === 'approve') return isEn ? 'Approve' : 'Setujui';
  if (action === 'reject') return isEn ? 'Reject' : 'Tolak';
  return action;
}

export function formatAge(hours: number, isEn: boolean): string {
  if (hours < 1) return isEn ? '< 1 hour' : '< 1 jam';
  if (hours < 48) return isEn ? `${Math.round(hours)} h` : `${Math.round(hours)} jam`;
  const d = Math.round(hours / 24);
  return isEn ? `${d} days` : `${d} hari`;
}

// ---- Anomali ---------------------------------------------------------------
export const ANOMALY_TITLES: Record<string, Pair> = {
  idle_store: ['Toko tidak ada pesanan', 'Store without orders'],
  cancellation_spike: ['Lonjakan pembatalan', 'Cancellation spike'],
  stale_pending_payment: ['Pembayaran tertunda lama', 'Long-pending payment'],
  payment_expiry_spike: ['Banyak pembayaran kedaluwarsa', 'Many expired payments'],
  mass_out_of_stock: ['Stok habis massal', 'Mass out of stock'],
  ticket_overdue: ['Tiket terlalu lama terbuka', 'Ticket open too long'],
  withdrawal_overdue: ['Pencairan menunggu terlalu lama', 'Payout waiting too long'],
  domain_unpaid_long: ['Tagihan domain belum dibayar', 'Domain invoice unpaid'],
  amount_mismatch: ['Nominal pesanan tidak cocok', 'Order amount mismatch'],
};
export const anomalyTitle = (code: string, isEn: boolean) => pick(ANOMALY_TITLES[code] || [code, code], isEn);

const pct = (v: number) => `${Math.round(v * 100)}%`;

export function anomalyDetail(a: Anomaly, isEn: boolean): string {
  const d = a.detail || {};
  switch (a.code) {
    case 'idle_store':
      return isEn
        ? `No orders for ${a.metric} days (threshold ${a.threshold} days).`
        : `Tidak ada pesanan selama ${a.metric} hari (batas ${a.threshold} hari).`;
    case 'cancellation_spike':
      return isEn
        ? `${d.cancelled} of ${d.total} orders cancelled in the last ${d.days} days (${pct(a.metric)}, threshold ${pct(a.threshold)}).`
        : `${d.cancelled} dari ${d.total} pesanan dibatalkan dalam ${d.days} hari terakhir (${pct(a.metric)}, batas ${pct(a.threshold)}).`;
    case 'stale_pending_payment':
      return isEn
        ? `${d.orders} non-COD order(s) unpaid for more than ${a.threshold} hours (${formatRupiah(d.amount)}).`
        : `${d.orders} pesanan non-COD belum dibayar lebih dari ${a.threshold} jam (${formatRupiah(d.amount)}).`;
    case 'payment_expiry_spike':
      return isEn
        ? `${d.expired} of ${d.total} payments expired in ${d.days} days (${pct(a.metric)}, threshold ${pct(a.threshold)}).`
        : `${d.expired} dari ${d.total} pembayaran kedaluwarsa dalam ${d.days} hari (${pct(a.metric)}, batas ${pct(a.threshold)}).`;
    case 'mass_out_of_stock':
      return isEn
        ? `${d.out_of_stock} of ${d.total} products are out of stock (${pct(a.metric)}).`
        : `${d.out_of_stock} dari ${d.total} produk stoknya habis (${pct(a.metric)}).`;
    case 'ticket_overdue':
      return isEn
        ? `Ticket ${d.ticket_number} has been open for ${a.metric} hours (threshold ${a.threshold} hours).`
        : `Tiket ${d.ticket_number} terbuka selama ${a.metric} jam (batas ${a.threshold} jam).`;
    case 'withdrawal_overdue':
      return isEn
        ? `Payout of ${formatRupiah(d.amount)} has waited ${a.metric} days (threshold ${a.threshold} days).`
        : `Pencairan ${formatRupiah(d.amount)} menunggu ${a.metric} hari (batas ${a.threshold} hari).`;
    case 'domain_unpaid_long':
      return isEn
        ? `Domain ${d.domain} approved ${a.metric} days ago but still unpaid${d.has_proof ? ' (proof uploaded)' : ''}.`
        : `Domain ${d.domain} disetujui ${a.metric} hari lalu tetapi belum lunas${d.has_proof ? ' (bukti sudah diunggah)' : ''}.`;
    case 'amount_mismatch':
      return isEn
        ? `Order ${d.order_number}: total ${formatRupiah(d.total)} ≠ items + shipping − discount ${formatRupiah(d.expected)}.`
        : `Pesanan ${d.order_number}: total ${formatRupiah(d.total)} ≠ item + ongkir − diskon ${formatRupiah(d.expected)}.`;
    default:
      return '';
  }
}

export const SEVERITY_LABELS: Record<string, Pair> = {
  high: ['Tinggi', 'High'],
  medium: ['Sedang', 'Medium'],
  low: ['Rendah', 'Low'],
};
export const SEVERITY_STYLES: Record<string, string> = {
  high: 'bg-rose-50 text-rose-700 border-rose-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  low: 'bg-slate-50 text-slate-600 border-slate-200',
};

export const TOOL_LABELS: Record<string, Pair> = {
  get_ecosystem_summary: ['Ringkasan ekosistem', 'Ecosystem summary'],
  get_order_trend: ['Tren pesanan', 'Order trend'],
  compare_communities: ['Perbandingan komunitas', 'Community comparison'],
  find_stores: ['Cari toko', 'Find stores'],
  get_store_metrics: ['Metrik toko', 'Store metrics'],
  get_top_performers: ['Toko & produk teratas', 'Top stores & products'],
  list_anomalies: ['Deteksi anomali', 'Anomaly detection'],
  list_pending_approvals: ['Antrean persetujuan', 'Approval queue'],
  get_payment_summary: ['Rekonsiliasi pembayaran', 'Payment reconciliation'],
  get_ticket_stats: ['Statistik tiket', 'Ticket stats'],
  propose_action: ['Usulan tindakan', 'Action proposal'],
  get_ticket_detail: ['Isi tiket', 'Ticket detail'],
  draft_merchant_message: ['Draf pesan merchant', 'Merchant message draft'],
  draft_ticket_reply: ['Draf balasan tiket', 'Ticket reply draft'],
  generate_report: ['Laporan ringkasan', 'Summary report'],
};
export const toolLabel = (name: string, isEn: boolean) => pick(TOOL_LABELS[name] || [name, name], isEn);
