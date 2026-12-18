import { formatRupiah } from './formatters';
import type { AppNotification } from '../services/notificationService';
import { ANOMALY_TITLES, PROPOSAL_LABELS, QUEUE_TYPE_LABELS } from '../pages/admin/governanceText';

/**
 * Teks notifikasi dua bahasa. Database menyimpan `type` + `data` (parameter
 * mentah); kalimat disusun di sini sesuai bahasa aktif, sehingga notifikasi
 * ikut berganti saat switch bahasa. `title`/`body` dari database hanya dipakai
 * sebagai cadangan untuk tipe yang belum dikenal.
 */
type Text = { title: string; body: string };

const str = (v: unknown, fallback = '-') => {
  const s = typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '';
  return s || fallback;
};
const money = (v: unknown) => formatRupiah(typeof v === 'number' ? v : Number(v) || 0);

const TICKET_STATUS: Record<string, { id: string; en: string }> = {
  pending: { id: 'menunggu', en: 'pending' },
  in_progress: { id: 'sedang diproses', en: 'in progress' },
  resolved: { id: 'selesai', en: 'resolved' },
};

const DOMAIN_STATUS: Record<string, { id: string; en: string }> = {
  pending: { id: 'menunggu peninjauan', en: 'is awaiting review' },
  approved: { id: 'disetujui, silakan lakukan pembayaran', en: 'was approved, please complete the payment' },
  active: { id: 'sudah aktif', en: 'is now active' },
  rejected: { id: 'ditolak', en: 'was rejected' },
};

const WITHDRAWAL_STATUS: Record<string, { id: string; en: string }> = {
  pending: { id: 'menunggu', en: 'pending' },
  approved: { id: 'disetujui', en: 'approved' },
  completed: { id: 'selesai ditransfer', en: 'transferred' },
  paid: { id: 'selesai ditransfer', en: 'transferred' },
  rejected: { id: 'ditolak', en: 'rejected' },
};

const PORTAL_KIND: Record<string, { id: string; en: string }> = {
  announcement: { id: 'pengumuman', en: 'announcement' },
  discussion: { id: 'diskusi', en: 'discussion' },
  tip: { id: 'tips produk', en: 'product tip' },
  curation_report: { id: 'laporan kurasi', en: 'curation report' },
};

const CURATION_RESULT: Record<string, { id: string; en: string }> = {
  recommended: { id: 'direkomendasikan', en: 'recommended' },
  needs_improvement: { id: 'perlu perbaikan', en: 'needs improvement' },
  not_recommended: { id: 'tidak direkomendasikan', en: 'not recommended' },
};

const ROLE_LABEL: Record<string, { id: string; en: string }> = {
  merchant: { id: 'pemilik toko', en: 'store owner' },
  sub_admin: { id: 'Sub-Admin Utama', en: 'Main Sub-Admin' },
  sub_admin_umum: { id: 'Sub-Admin Utama', en: 'Main Sub-Admin' },
  community_admin: { id: 'Sub-Admin Produk', en: 'Product Sub-Admin' },
  sub_admin_produk: { id: 'Sub-Admin Produk', en: 'Product Sub-Admin' },
};

const pick = (map: Record<string, { id: string; en: string }>, key: unknown, isEn: boolean) => {
  const k = str(key, '');
  const hit = map[k];
  return hit ? (isEn ? hit.en : hit.id) : k || '-';
};

export const notificationText = (n: AppNotification, isEn: boolean): Text => {
  const d = n.data || {};
  switch (n.type) {
    case 'order_new':
      return isEn
        ? { title: `New order ${str(d.order_number, '')}`.trim(), body: `Total ${money(d.amount)} · awaiting payment/processing.` }
        : { title: `Pesanan baru ${str(d.order_number, '')}`.trim(), body: `Total ${money(d.amount)} · menunggu pembayaran/proses.` };
    case 'order_paid':
      return isEn
        ? { title: `Payment received ${str(d.order_number, '')}`.trim(), body: `The ${money(d.amount)} order is paid. Please process the shipment.` }
        : { title: `Pembayaran diterima ${str(d.order_number, '')}`.trim(), body: `Pesanan sebesar ${money(d.amount)} sudah lunas. Segera proses pengiriman.` };
    case 'product_added':
      return isEn
        ? { title: 'New product added to your store', body: `"${str(d.product)}" was added by ${str(d.actor, 'an admin')}.` }
        : { title: 'Produk baru ditambahkan ke toko Anda', body: `"${str(d.product)}" ditambahkan oleh ${str(d.actor, 'admin')}.` };
    case 'community_joined':
      return isEn
        ? { title: 'Your store joined a community', body: `"${str(d.store)}" is now a member store of ${str(d.community)}.` }
        : { title: 'Toko Anda bergabung dengan komunitas', body: `"${str(d.store)}" kini menjadi toko binaan komunitas ${str(d.community)}.` };
    case 'community_removed':
      return isEn
        ? { title: 'Your store was removed from a community', body: `"${str(d.store)}" is no longer a member store of ${str(d.community)}. It stays published at its own address.` }
        : { title: 'Toko Anda dikeluarkan dari komunitas', body: `"${str(d.store)}" tidak lagi menjadi toko binaan komunitas ${str(d.community)}. Toko tetap terbit di alamatnya sendiri.` };
    case 'store_suspended': {
      const by = ROLE_LABEL[str(d.actor_role, '')] ? pick(ROLE_LABEL, d.actor_role, isEn) : isEn ? 'the platform admin' : 'admin platform';
      return isEn
        ? { title: 'Your store has been suspended', body: `"${str(d.store)}" was suspended by ${by}. Buyers cannot open it or place orders. Contact your community manager or open a support ticket.` }
        : { title: 'Toko Anda ditangguhkan', body: `"${str(d.store)}" ditangguhkan oleh ${by}. Pembeli tidak bisa membuka toko atau memesan. Hubungi pengelola komunitas atau ajukan tiket bantuan.` };
    }
    case 'governance_notice':
      // Pesan pengelola (usulan agen yang sudah disetujui manusia); isi pesan ditulis apa adanya.
      return isEn
        ? { title: 'Message from your community manager', body: str(d.message) }
        : { title: 'Pesan dari pengelola', body: str(d.message) };
    case 'store_unsuspended':
      return isEn
        ? { title: 'Your store is active again', body: `"${str(d.store)}" has been reactivated and is open to buyers.` }
        : { title: 'Toko Anda aktif kembali', body: `"${str(d.store)}" sudah diaktifkan kembali dan bisa diakses pembeli.` };
    case 'community_store_added':
      return isEn
        ? { title: 'New member store', body: `"${str(d.store)}" joined ${str(d.community)}. You can now add its products.` }
        : { title: 'Toko binaan baru', body: `"${str(d.store)}" bergabung dengan komunitas ${str(d.community)}. Anda bisa menambahkan produknya.` };
    case 'join_request_new':
      return isEn
        ? { title: 'Community join request', body: `"${str(d.store)}" wants to join ${str(d.community, 'your community')}.` }
        : { title: 'Permintaan gabung komunitas', body: `"${str(d.store)}" ingin bergabung dengan ${str(d.community, 'komunitas Anda')}.` };
    case 'join_request_rejected': {
      const note = str(d.note, '');
      return isEn
        ? { title: 'Join request rejected', body: `The request from "${str(d.store)}" to ${str(d.community, 'the community')} was rejected${note ? `: ${note}` : '.'}` }
        : { title: 'Permintaan gabung ditolak', body: `Permintaan "${str(d.store)}" ke ${str(d.community, 'komunitas')} ditolak${note ? `: ${note}` : '.'}` };
    }
    case 'store_message':
      return isEn
        ? { title: `New message from ${str(d.sender, 'a visitor')}`, body: 'A visitor sent a message via your Contact page.' }
        : { title: `Pesan baru dari ${str(d.sender, 'pengunjung')}`, body: 'Pengunjung mengirim pesan lewat halaman Hubungi Kami.' };
    case 'ticket_new':
      return isEn
        ? { title: `New support ticket ${str(d.ticket_number, '')}`.trim(), body: `${str(d.requester, 'A user')}: ${str(d.subject)}` }
        : { title: `Tiket bantuan baru ${str(d.ticket_number, '')}`.trim(), body: `${str(d.requester, 'Pengguna')}: ${str(d.subject)}` };
    case 'ticket_update': {
      const status = pick(TICKET_STATUS, d.status, isEn);
      return isEn
        ? { title: `Ticket ${str(d.ticket_number, '')} updated`.replace('  ', ' '), body: `"${str(d.subject)}" is now ${status}${d.replied ? ' · new reply from admin.' : '.'}` }
        : { title: `Tiket ${str(d.ticket_number, '')} diperbarui`.replace('  ', ' '), body: `"${str(d.subject)}" kini ${status}${d.replied ? ' · ada balasan baru dari admin.' : '.'}` };
    }
    case 'domain_request_new':
      return isEn
        ? { title: 'New domain request', body: `${str(d.store, 'A store')} requested ${str(d.domain)}.` }
        : { title: 'Pengajuan domain baru', body: `${str(d.store, 'Toko')} mengajukan ${str(d.domain)}.` };
    case 'domain_payment_proof':
      return isEn
        ? { title: 'Domain payment proof received', body: `${str(d.store, 'A store')} sent a payment proof for ${str(d.domain)}.` }
        : { title: 'Bukti bayar domain masuk', body: `${str(d.store, 'Toko')} mengirim bukti bayar untuk ${str(d.domain)}.` };
    case 'domain_status': {
      const status = pick(DOMAIN_STATUS, d.status, isEn);
      return isEn
        ? { title: `Domain status ${str(d.domain, '')}`.trim(), body: `Your domain request ${str(d.domain)} ${status}.` }
        : { title: `Status domain ${str(d.domain, '')}`.trim(), body: `Pengajuan domain ${str(d.domain)} ${status}.` };
    }
    case 'withdrawal_new':
      return isEn
        ? { title: 'Withdrawal request', body: `${str(d.store, 'A store')} requested a ${money(d.amount)} withdrawal.` }
        : { title: 'Permintaan penarikan dana', body: `${str(d.store, 'Toko')} meminta penarikan ${money(d.amount)}.` };
    case 'withdrawal_status': {
      const status = pick(WITHDRAWAL_STATUS, d.status, isEn);
      return isEn
        ? { title: 'Withdrawal status', body: `Your ${money(d.amount)} withdrawal is now ${status}.` }
        : { title: 'Status penarikan dana', body: `Penarikan ${money(d.amount)} kini berstatus ${status}.` };
    }
    case 'user_new': {
      const role = pick(ROLE_LABEL, d.role, isEn);
      return isEn
        ? { title: 'New user registered', body: `${str(d.name, 'A user')} signed up as ${role}.` }
        : { title: 'Pengguna baru terdaftar', body: `${str(d.name, 'Pengguna')} mendaftar sebagai ${role}.` };
    }
    case 'community_invoice_new':
      return isEn
        ? { title: `Community invoice ${str(d.period, '')}`.trim(), body: `Invoice ${str(d.invoice_number, '')} for ${money(d.amount)} has been issued.` }
        : { title: `Tagihan komunitas ${str(d.period, '')}`.trim(), body: `Tagihan ${str(d.invoice_number, '')} sebesar ${money(d.amount)} telah terbit.` };
    case 'community_invoice_paid':
      return isEn
        ? { title: 'Community invoice paid', body: `${str(d.community, 'A community')} paid ${str(d.invoice_number, '')} (${money(d.amount)}).` }
        : { title: 'Tagihan komunitas lunas', body: `${str(d.community, 'Komunitas')} melunasi ${str(d.invoice_number, '')} (${money(d.amount)}).` };
    case 'portal_post_new': {
      const kind = pick(PORTAL_KIND, d.kind, isEn);
      return isEn
        ? { title: `New ${kind} in the Community Portal`, body: `${str(d.author, 'A staff member')}: ${str(d.title, '')}` }
        : { title: `${kind.charAt(0).toUpperCase()}${kind.slice(1)} baru di Portal Komunitas`, body: `${str(d.author, 'Staf')}: ${str(d.title, '')}` };
    }
    case 'portal_comment_new':
      return isEn
        ? { title: 'New comment in the Community Portal', body: `${str(d.author, 'A staff member')} commented on "${str(d.title, '')}".` }
        : { title: 'Komentar baru di Portal Komunitas', body: `${str(d.author, 'Staf')} mengomentari "${str(d.title, '')}".` };
    case 'curation_result': {
      // Perbaikan produk dari Asisten Belanja yang diterapkan Sub-Admin Produk (backend/productFixActions.ts).
      if (d.kind === 'product_fix') {
        const FIELD: Record<string, [string, string]> = { name: ['nama', 'name'], description: ['deskripsi', 'description'], category: ['kategori', 'category'] };
        const fields = (Array.isArray(d.fields) ? d.fields : [])
          .map((f: unknown) => FIELD[String(f)])
          .filter(Boolean)
          .map((x: [string, string]) => (isEn ? x[1] : x[0]))
          .join(', ');
        const photo = d.photo_missing === true;
        return isEn
          ? {
              title: 'Product updated by your community',
              body:
                `${str(d.community, 'Your community')} improved the ${fields || 'details'} of "${str(d.product)}".` +
                (photo ? ' Please add a product photo.' : ''),
            }
          : {
              title: 'Produk diperbarui oleh komunitas',
              body:
                `${str(d.community, 'Komunitas')} memperbaiki ${fields || 'data'} produk "${str(d.product)}".` +
                (photo ? ' Mohon tambahkan foto produk.' : ''),
            };
      }
      // Hasil kurasi Sub-Admin Produk untuk merchant (20261216_curation_merchant_notification.sql).
      const status = pick(CURATION_RESULT, d.status, isEn);
      const note = typeof d.note === 'string' && d.note.trim() ? d.note.trim() : '';
      const featured = d.featured === true && d.status === 'recommended';
      return isEn
        ? {
            title: featured ? 'Your product is a community pick' : 'Product curation result',
            body:
              `${str(d.community, 'Your community')} rated "${str(d.product)}" as ${status}` +
              (featured ? ' and made it a community pick' : '') +
              (note ? `. Note: ${note}` : '.'),
          }
        : {
            title: featured ? 'Produk Anda jadi unggulan komunitas' : 'Hasil kurasi produk',
            body:
              `${str(d.community, 'Komunitas')} menilai "${str(d.product)}" ${status}` +
              (featured ? ' dan menjadikannya unggulan komunitas' : '') +
              (note ? `. Catatan: ${note}` : '.'),
          };
    }
    case 'order_cancelled':
      return isEn
        ? { title: `Order cancelled ${str(d.order_number, '')}`.trim(), body: d.expired ? `The ${money(d.amount)} order was cancelled because it was not paid in time.` : `The ${money(d.amount)} order was cancelled.` }
        : { title: `Pesanan dibatalkan ${str(d.order_number, '')}`.trim(), body: d.expired ? `Pesanan sebesar ${money(d.amount)} dibatalkan karena tidak dibayar tepat waktu.` : `Pesanan sebesar ${money(d.amount)} dibatalkan.` };
    case 'stock_low':
      return isEn
        ? { title: 'Low stock', body: `"${str(d.product)}" has ${str(d.stock, '0')} left. Restock soon.` }
        : { title: 'Stok hampir habis', body: `"${str(d.product)}" tersisa ${str(d.stock, '0')}. Segera tambah stok.` };
    case 'stock_out':
      return isEn
        ? { title: 'Out of stock', body: `"${str(d.product)}" is out of stock. Buyers cannot order it until you restock.` }
        : { title: 'Stok habis', body: `"${str(d.product)}" kehabisan stok. Pembeli tidak bisa memesan sampai stok ditambah.` };
    case 'subscription_expiring':
      return isEn
        ? { title: 'Your plan is about to expire', body: `${str(d.plan, 'Your plan')} for "${str(d.store)}" ends in ${str(d.days, '?')} day(s). Renew it to keep its features.` }
        : { title: 'Paket langganan segera berakhir', body: `${str(d.plan, 'Paket')} untuk "${str(d.store)}" berakhir dalam ${str(d.days, '?')} hari. Perpanjang agar fiturnya tetap aktif.` };
    case 'community_order_paid':
      return isEn
        ? { title: 'Paid order at a member store', body: `${str(d.store)} · ${str(d.order_number, '')} · ${money(d.amount)}` }
        : { title: 'Pesanan lunas di toko binaan', body: `${str(d.store)} · ${str(d.order_number, '')} · ${money(d.amount)}` };
    case 'community_ticket_new':
      return isEn
        ? { title: `New ticket from a member store ${str(d.ticket_number, '')}`.trim(), body: `${str(d.store)}: ${str(d.subject)}` }
        : { title: `Tiket baru dari toko binaan ${str(d.ticket_number, '')}`.trim(), body: `${str(d.store)}: ${str(d.subject)}` };
    case 'community_anomaly':
    case 'anomaly_high': {
      const t = ANOMALY_TITLES[str(d.code, '')];
      const label = t ? (isEn ? t[1] : t[0]) : str(d.code);
      return isEn
        ? { title: d.severity === 'high' ? 'High-severity governance alert' : 'Governance alert in your community', body: `${label} · ${str(d.store, 'platform')}` }
        : { title: d.severity === 'high' ? 'Peringatan tata kelola tingkat tinggi' : 'Peringatan tata kelola di komunitas Anda', body: `${label} · ${str(d.store, 'platform')}` };
    }
    case 'approval_overdue': {
      const t = (QUEUE_TYPE_LABELS as Record<string, [string, string] | undefined>)[str(d.queue_type, '')];
      const label = t ? (isEn ? t[1] : t[0]) : str(d.queue_type);
      return isEn
        ? { title: 'Approval queue item is overdue', body: `${label} · ${str(d.subject)} has passed its ${str(d.sla_hours, '?')}-hour target.` }
        : { title: 'Antrean persetujuan melewati batas waktu', body: `${label} · ${str(d.subject)} melewati target ${str(d.sla_hours, '?')} jam.` };
    }
    case 'daily_report':
      return isEn
        ? {
            title: 'Daily governance report',
            body: `Last 24 h: ${str(d.orders, '0')} orders, ${money(d.gmv)} paid GMV, ${str(d.anomalies_high, '0')} high-severity warnings, ${str(d.approvals, '0')} queue items (${str(d.overdue, '0')} overdue). Full report sent by email.`,
          }
        : {
            title: 'Laporan harian tata kelola',
            body: `24 jam terakhir: ${str(d.orders, '0')} pesanan, GMV lunas ${money(d.gmv)}, ${str(d.anomalies_high, '0')} peringatan tinggi, ${str(d.approvals, '0')} antrean (${str(d.overdue, '0')} terlambat). Laporan lengkap dikirim lewat email.`,
          };
    case 'agent_proposal_new': {
      const t = PROPOSAL_LABELS[str(d.action_type, '')];
      const label = t ? (isEn ? t[1] : t[0]) : str(d.action_type);
      return isEn
        ? { title: 'New action proposal from the AI Assistant', body: `${label}${d.store ? ` · ${str(d.store)}` : ''}. Awaiting your decision in the Approval Queue.` }
        : { title: 'Usulan tindakan baru dari Asisten AI', body: `${label}${d.store ? ` · ${str(d.store)}` : ''}. Menunggu keputusan di Antrean Persetujuan.` };
    }
    case 'push_test':
      return isEn
        ? { title: 'Browser notifications are on', body: 'You will receive LapakQ updates on this device even when the tab is closed.' }
        : { title: 'Notifikasi browser aktif', body: 'Anda akan menerima pembaruan LapakQ di perangkat ini walau tab ditutup.' };
    default:
      return { title: n.title, body: n.body || '' };
  }
};
