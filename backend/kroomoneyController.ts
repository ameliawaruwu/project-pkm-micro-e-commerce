/**
 * Pembayaran lewat Kroomoney (payment gateway platform LapakQ) untuk:
 *   - pesanan toko  : `<order_number>-<sufiks>`
 *   - domain        : `DOM-<id permintaan>-<sufiks>`
 * Nominal SELALU dari database (resolveBillableAmount), bukan dari browser. Lunas hanya dari
 * webhook bertanda tangan valid yang dikonfirmasi ulang ke GET /payments/gateway/status, atau
 * dari pengecekan status server-ke-server. return_url bukan bukti bayar.
 */
import crypto from 'crypto';
import express, { Router, type Request, type Response } from 'express';
import { pool } from './publicApiController';
import { resolveBillableAmount } from './orderController';
import {
  fetchKroomoneyPaymentStatus,
  isKroomoneyConfigured,
  kroomoney,
  KroomoneyNotConfiguredError,
  verifyKroomoneyCallback,
} from './kroomoneyClient';

export type SettleFn = (externalId: string, amount: number) => Promise<{ settled: boolean; kind: string | null }>;

const EXTERNAL_ID_RE = /^[A-Za-z0-9_-]{3,64}$/;
const METHOD_CODE_RE = /^[A-Za-z0-9_-]{1,20}$/;
const SOURCE_APPLICATION = 'lapakq';

const clean = (v: unknown, max: number) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, max);
const digits = (v: unknown) => String(v ?? '').replace(/[^0-9]/g, '').slice(0, 20);
const shortHash = (v: string) => crypto.createHash('sha256').update(v).digest('hex').slice(0, 16);

/** Tanggal (zona Asia/Jakarta) N hari dari sekarang dalam format YYYY-MM-DD. */
function jakartaDate(daysAhead = 1): string {
  const d = new Date(Date.now() + 7 * 60 * 60 * 1000 + daysAhead * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

type BillableInfo = {
  kind: 'order' | 'domain';
  storeId: string | null;
  customDomain: string | null;
  customer: { external_customer_id: string; name: string; email?: string; phone?: string };
  serviceName: string;
  description: string;
};

async function storeOwnerCustomer(storeId: string | null) {
  if (!storeId) return null;
  const r = await pool.query(
    `SELECT s.id, s.name, s.custom_domain, u.name AS owner_name, u.email, u.phone
       FROM stores s LEFT JOIN users u ON u.id = s.user_id WHERE s.id = $1 LIMIT 1`,
    [storeId]
  );
  return r.rows[0] || null;
}

/** Metode Kroomoney yang dinonaktifkan merchant (theme_settings.paymentConfig.disabledGatewayMethods). */
async function isMethodDisabledByStore(storeId: string | null, method: string): Promise<boolean> {
  if (!storeId) return false;
  const r = await pool.query(
    `SELECT COALESCE(theme_settings->'paymentConfig'->'disabledGatewayMethods', '[]'::jsonb) ? $2 AS disabled
       FROM stores WHERE id = $1 LIMIT 1`,
    [storeId, method]
  );
  return Boolean(r.rows[0]?.disabled);
}

/** Data pelanggan & nama layanan untuk ID tagihan (dari database). */
async function describeBillable(externalId: string): Promise<BillableInfo | null> {
  if (/^(DOM-|INV-DOM)/.test(externalId)) {
    const requestId = externalId.startsWith('DOM-') ? externalId.slice(4).replace(/-[A-Za-z0-9]+$/, '') : '';
    const r = await pool.query(
      `SELECT id, store_id, store_name, requested_domain, tld FROM domain_requests
        WHERE invoice_number = $1 OR ($2 <> '' AND id = $2) LIMIT 1`,
      [externalId, requestId]
    );
    const row = r.rows[0];
    if (!row) return null;
    const owner = await storeOwnerCustomer(row.store_id);
    return {
      kind: 'domain',
      storeId: row.store_id,
      customDomain: owner?.custom_domain || null,
      customer: {
        external_customer_id: `STORE-${row.store_id}`,
        name: clean(owner?.owner_name || owner?.name || row.store_name || 'Merchant LapakQ', 100),
        email: clean(owner?.email, 100) || undefined,
        phone: digits(owner?.phone) || undefined,
      },
      serviceName: clean(`Domain ${row.requested_domain || ''}${row.tld || ''}`, 100) || 'Domain',
      description: clean(`Permintaan domain ${row.id} - ${row.store_name || ''}`, 250),
    };
  }

  const candidates = Array.from(new Set([externalId, externalId.replace(/-[A-Za-z0-9]+$/, '')]));
  const o = await pool.query(
    `SELECT o.order_number, o.store_id, o.customer_name, o.customer_email, o.customer_phone,
            s.name AS store_name, s.custom_domain
       FROM orders o LEFT JOIN stores s ON s.id = o.store_id
      WHERE o.order_number = ANY($1::text[]) LIMIT 1`,
    [candidates]
  );
  if (o.rows[0]) {
    const row = o.rows[0];
    const email = clean(row.customer_email, 100);
    const phone = digits(row.customer_phone);
    return {
      kind: 'order',
      storeId: row.store_id,
      customDomain: row.custom_domain || null,
      customer: {
        external_customer_id: `BUYER-${shortHash(`${email.toLowerCase()}|${phone}|${row.customer_name || ''}`)}`,
        name: clean(row.customer_name || 'Pembeli', 100),
        email: email || undefined,
        phone: phone || undefined,
      },
      serviceName: clean(`Pesanan ${row.order_number}`, 100),
      description: clean(`Pesanan ${row.order_number} di toko ${row.store_name || row.store_id}`, 250),
    };
  }

  return null;
}

/** Hanya host LapakQ (lapakq.com & subdomainnya), domain kustom toko, atau localhost saat dev. */
function safeReturnUrl(raw: unknown, info: BillableInfo): string {
  const appUrl = (process.env.APP_URL || 'https://lapakq.com').replace(/\/$/, '');
  try {
    const url = new URL(String(raw || ''));
    const host = url.hostname.toLowerCase();
    const appHost = new URL(appUrl).hostname.toLowerCase();
    const allowed =
      host === appHost ||
      host.endsWith(`.${appHost}`) ||
      host === 'lapakq.com' ||
      host.endsWith('.lapakq.com') ||
      (info.customDomain && host === String(info.customDomain).toLowerCase()) ||
      ((host === 'localhost' || host === '127.0.0.1') && process.env.NODE_ENV !== 'production');
    if (allowed && (url.protocol === 'https:' || url.protocol === 'http:') && url.href.length <= 500) return url.href;
  } catch {}
  return `${appUrl}/`;
}

function gatewayError(res: Response, r: { status: number; body: any }) {
  const code = String(r.body?.code || r.body?.error?.code || '');
  const status = r.status >= 400 && r.status < 600 ? r.status : 502;
  const messages: Record<string, string> = {
    PAYMENT_METHOD_REQUIRED: 'Pilih metode pembayaran terlebih dahulu.',
    PAYMENT_METHOD_UNAVAILABLE: 'Metode pembayaran ini sedang tidak tersedia. Pilih metode lain.',
    ALREADY_PAID: 'Tagihan ini sudah lunas.',
    TRANSACTION_NOT_PAYABLE: 'Tagihan ini tidak dapat dibayar lagi. Muat ulang halaman.',
    GATEWAY_NOT_CONFIGURED: 'Pembayaran online sedang tidak tersedia.',
    GATEWAY_ERROR: 'Penyedia pembayaran sedang bermasalah. Coba lagi beberapa saat.',
    RATE_LIMIT_EXCEEDED: 'Terlalu banyak permintaan. Coba lagi sebentar lagi.',
    MAINTENANCE: 'Layanan pembayaran sedang pemeliharaan. Coba lagi nanti.',
  };
  console.warn('[kroomoney]', r.status, code);
  return res.status(status === 401 || status === 403 ? 502 : status).json({
    success: false,
    code: code || 'GATEWAY_ERROR',
    message: messages[code] || 'Gagal memproses pembayaran. Coba lagi beberapa saat.',
  });
}

function notConfigured(res: Response) {
  return res.status(503).json({
    success: false,
    code: 'GATEWAY_NOT_CONFIGURED',
    message: 'Pembayaran online belum dikonfigurasi di server.',
  });
}

export function createKroomoneyRouter(settle: SettleFn): Router {
  const router = Router();

  // Daftar metode & biaya. Dengan `id`, nominal dari tagihan di database; dengan `amount`
  // (hanya untuk menampilkan biaya sebelum pesanan dibuat) nilainya tidak dipakai untuk menagih.
  router.post('/kroomoney/methods', async (req: Request, res: Response) => {
    try {
      if (!isKroomoneyConfigured()) return notConfigured(res);
      const id = String(req.body?.id || '').trim();
      let query = '';
      if (id) {
        if (!EXTERNAL_ID_RE.test(id)) return res.status(400).json({ success: false, message: 'ID tagihan tidak valid.' });
        const billable = await resolveBillableAmount(id);
        if ('error' in billable) return res.status(billable.status).json({ success: false, message: billable.error });
        query = `amount=${billable.amount}`;
      } else {
        const amount = Math.round(Number(req.body?.amount));
        if (!Number.isFinite(amount) || amount <= 0 || amount > 500_000_000) {
          return res.status(400).json({ success: false, message: 'Nominal tidak valid.' });
        }
        query = `amount=${amount}`;
      }
      const r = await kroomoney('GET', `/payments/gateway/methods?${query}`);
      if (r.status !== 200) return gatewayError(res, r);
      const data = r.body?.data || {};
      const methods = (Array.isArray(data.methods) ? data.methods : []).map((m: any) => ({
        code: String(m.code || ''),
        name: String(m.name || m.code || ''),
        image: typeof m.image === 'string' ? m.image : null,
        group: m.group ?? null,
        fee: Math.round(Number(m.fee) || 0),
        totalAmount: Math.round(Number(m.total_amount) || 0),
      }));
      return res.json({
        success: true,
        provider: String(data.provider || ''),
        sandbox: data.sandbox === true,
        billAmount: Math.round(Number(data.bill_amount) || 0),
        methodRequired: String(data.provider || '').toLowerCase() === 'duitku',
        methods,
      });
    } catch (err: any) {
      if (err instanceof KroomoneyNotConfiguredError) return notConfigured(res);
      console.error('[kroomoney methods]', err?.message);
      return res.status(502).json({ success: false, message: 'Gagal mengambil metode pembayaran.' });
    }
  });

  // Buat tagihan gateway untuk ID pesanan/langganan/domain. Browser hanya mengirim ID & metode.
  router.post('/kroomoney/create', async (req: Request, res: Response) => {
    try {
      if (!isKroomoneyConfigured()) return notConfigured(res);
      const id = String(req.body?.id || '').trim();
      if (!EXTERNAL_ID_RE.test(id)) return res.status(400).json({ success: false, message: 'ID tagihan tidak valid.' });
      const method = String(req.body?.paymentMethod || '').trim();
      if (method && !METHOD_CODE_RE.test(method)) {
        return res.status(400).json({ success: false, message: 'Metode pembayaran tidak valid.' });
      }
      const billable = await resolveBillableAmount(id);
      if ('error' in billable) return res.status(billable.status).json({ success: false, message: billable.error });
      if (!Number.isFinite(billable.amount) || billable.amount <= 0 || billable.amount > 500_000_000) {
        return res.status(400).json({ success: false, message: 'Nominal tagihan tidak valid.' });
      }
      const info = await describeBillable(id);
      if (!info) return res.status(404).json({ success: false, message: 'Tagihan tidak ditemukan.' });
      if (method && info.kind === 'order' && (await isMethodDisabledByStore(info.storeId, method))) {
        return res.status(400).json({ success: false, message: 'Metode pembayaran ini tidak diaktifkan oleh toko.' });
      }

      const payload: Record<string, unknown> = {
        external_transaction_id: id,
        return_url: safeReturnUrl(req.body?.returnUrl, info),
        expiry_minutes: 60,
        source_application: SOURCE_APPLICATION,
        customer: info.customer,
        transaction: {
          service_name: info.serviceName,
          description: info.description,
          amount: billable.amount,
          quantity: 1,
          due_date: jakartaDate(1),
        },
      };
      if (method) payload.payment_method = method;

      const r = await kroomoney('POST', '/payments/gateway/create', payload, {
        idempotencyKey: `pay-${id}-${method || 'any'}`,
      });
      if (r.status !== 200 && r.status !== 201) return gatewayError(res, r);
      const data = r.body?.data || {};
      const payment = data.payment || {};
      // Kroomoney menagih nominal transaksi yang tercatat; tolak bila berbeda dari database.
      if (Math.round(Number(payment.bill_amount)) !== billable.amount) {
        console.error('[kroomoney create] bill_amount mismatch', id, payment.bill_amount, billable.amount);
        return res.status(409).json({
          success: false,
          code: 'AMOUNT_MISMATCH',
          message: 'Nominal tagihan berubah. Muat ulang halaman lalu coba lagi.',
        });
      }
      if (!payment.payment_url) return res.status(502).json({ success: false, message: 'URL pembayaran tidak tersedia.' });
      return res.status(200).json({
        success: true,
        id,
        provider: String(payment.provider || data.provider || ''),
        sandbox: data.sandbox === true,
        paymentUrl: String(payment.payment_url),
        reference: payment.reference ? String(payment.reference) : null,
        paymentMethod: payment.payment_method ? String(payment.payment_method) : null,
        paymentMethodName: payment.payment_method_name ? String(payment.payment_method_name) : null,
        billAmount: Math.round(Number(payment.bill_amount) || 0),
        feeAmount: Math.round(Number(payment.fee_amount) || 0),
        totalAmount: Math.round(Number(payment.total_amount) || 0),
        expiresAt: payment.expires_at || null,
        reused: payment.reused === true,
      });
    } catch (err: any) {
      if (err instanceof KroomoneyNotConfiguredError) return notConfigured(res);
      console.error('[kroomoney create]', err?.message);
      return res.status(502).json({ success: false, message: 'Gagal membuat tagihan. Coba lagi beberapa saat.' });
    }
  });

  // Cek status ke Kroomoney (server-ke-server) dan catat lunas bila sudah dibayar.
  router.post('/kroomoney/status', async (req: Request, res: Response) => {
    try {
      if (!isKroomoneyConfigured()) return notConfigured(res);
      const id = String(req.body?.id || '').trim();
      if (!EXTERNAL_ID_RE.test(id)) return res.status(400).json({ success: false, message: 'ID tagihan tidak valid.' });
      const status = await fetchKroomoneyPaymentStatus(id, true);
      if (!status.found) return res.json({ success: true, paid: false, status: 'not_found' });
      if (!status.paid) {
        return res.json({
          success: true,
          paid: false,
          status: String(status.raw?.latest_payment?.status || status.transactionStatus || 'pending'),
        });
      }
      const result = await settle(id, status.billAmount);
      return res.json({ success: true, paid: true, settled: result.settled, kind: result.kind });
    } catch (err: any) {
      if (err instanceof KroomoneyNotConfiguredError) return notConfigured(res);
      console.error('[kroomoney status]', err?.message);
      return res.status(502).json({ success: false, message: 'Gagal memeriksa status pembayaran.' });
    }
  });

  return router;
}

const recentEvents = new Map<string, number>();
function seenRecently(key: string): boolean {
  const now = Date.now();
  for (const [k, t] of recentEvents) if (now - t > 60 * 60 * 1000) recentEvents.delete(k);
  if (recentEvents.has(key)) return true;
  recentEvents.set(key, now);
  return false;
}

/**
 * Webhook Kroomoney. Dipasang dengan express.raw SEBELUM parser JSON global agar signature
 * dihitung atas body mentah. Balas 2xx cepat; pencatatan lunas dikerjakan setelah membalas
 * dan selalu dikonfirmasi ulang ke API status (bukan percaya isi body saja).
 */
export function kroomoneyWebhookHandlers(settle: SettleFn) {
  return [
    express.raw({ type: '*/*', limit: '256kb' }),
    (req: Request, res: Response) => {
      const raw: Buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from('');
      if (!verifyKroomoneyCallback(raw, req.get('X-Callback-Signature'))) {
        return res.status(401).json({ received: false, message: 'invalid signature' });
      }
      let event: any;
      try {
        event = JSON.parse(raw.toString('utf8'));
      } catch {
        return res.status(400).json({ received: false, message: 'invalid json' });
      }
      const name = String(event?.event || '');
      const externalId = String(event?.external_transaction_id || '');
      res.status(200).json({ received: true, event: name });

      const isPaidEvent =
        name === 'transaction.paid' ||
        (name === 'transaction.status_changed' && String(event?.new_status || '') === 'lunas');
      if (!isPaidEvent || !EXTERNAL_ID_RE.test(externalId)) return;
      if (seenRecently(`${name}|${externalId}|${event?.timestamp || ''}`)) return;

      void (async () => {
        try {
          const status = await fetchKroomoneyPaymentStatus(externalId, false);
          if (!status.paid) {
            console.warn('[kroomoney webhook] event lunas tetapi status belum paid', externalId);
            return;
          }
          const result = await settle(externalId, status.billAmount);
          console.log('[kroomoney webhook]', name, externalId, result.kind, result.settled ? 'settled' : 'not settled');
        } catch (err: any) {
          console.error('[kroomoney webhook]', externalId, err?.message);
        }
      })();
    },
  ];
}
