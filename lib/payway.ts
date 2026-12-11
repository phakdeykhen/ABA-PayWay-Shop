/**
 * ABA PayWay for a website (Ecommerce Checkout / Purchase API). SERVER ONLY: it uses the API key.
 * No imports from this project, so this one file can be copied into any Node.js project.
 * Docs: https://developer.payway.com.kh  -  our notes: docs/ABA-PAYWAY-GUIDE.md
 */
import crypto from 'node:crypto';

export type Mode = 'demo' | 'sandbox' | 'production';
export type Currency = 'USD' | 'KHR';
export type PaymentOption = 'abapay_khqr' | 'cards';
export type PaymentState = 'paid' | 'pending' | 'cancelled' | 'declined' | 'refunded';

const BASE_URL = { sandbox: 'https://checkout-sandbox.payway.com.kh', production: 'https://checkout.payway.com.kh' };
const API = '/api/payment-gateway/v1/payments';

export class PayWayError extends Error {
  code: string;
  constructor(message: string, code = '') { super(message); this.code = code; }
}

export function paywayMode(): Mode {
  const mode = (process.env.PAYWAY_MODE || 'demo').trim();
  if (mode !== 'demo' && mode !== 'sandbox' && mode !== 'production') throw new PayWayError('PAYWAY_MODE must be demo, sandbox or production.');
  return mode;
}

function credentials() {
  const mode = paywayMode();
  if (mode === 'demo') throw new PayWayError('Demo mode has no PayWay account.');
  const merchantId = process.env.PAYWAY_MERCHANT_ID?.trim(), apiKey = process.env.PAYWAY_API_KEY?.trim();
  if (!merchantId || !apiKey) throw new PayWayError('PAYWAY_MERCHANT_ID and PAYWAY_API_KEY are not set.');
  return { merchantId, apiKey, baseUrl: BASE_URL[mode] };
}

/** base64(HMAC-SHA512(values joined with nothing between them, API key)). The order of the values matters. */
export function sign(values: Array<string | number | undefined>, apiKey: string): string {
  return crypto.createHmac('sha512', apiKey).update(values.map((v) => v ?? '').join(''), 'utf8').digest('base64');
}

/** UTC, YYYYMMDDHHmmss. */
export const requestTime = (now = new Date()) => now.toISOString().replace(/\D/g, '').slice(0, 14);
const base64 = (value: unknown) => Buffer.from(typeof value === 'string' ? value : JSON.stringify(value), 'utf8').toString('base64');
const same = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** At most 20 characters, never reused. */
export const newTranId = () => `W${Date.now().toString(36)}${crypto.randomBytes(5).toString('hex')}`.toUpperCase().slice(0, 20);
/** The amount exactly as it is sent and signed: "12.50" or "10300". */
export const amountText = (amount: number, currency: Currency) => (currency === 'USD' ? amount.toFixed(2) : String(Math.round(amount)));

// ---------- 1. Start a payment ----------

export interface PurchaseInput {
  tranId: string; amount: string; currency: Currency; option: PaymentOption;
  firstname?: string; lastname?: string; phone?: string; email?: string;
  items?: Array<{ name: string; quantity: number; price: number }>;
  /** Shown in the PayWay portal beside the transaction. */
  customFields?: Record<string, string>;
  successUrl: string; cancelUrl: string;
  /** ABA calls this when the customer has paid. The domain must be whitelisted by ABA. */
  callbackUrl?: string;
  /** Comes back in the callback. */
  returnParams?: string;
  lifetimeMinutes?: number;
}

/** The form the customer's browser must POST to PayWay. PayWay then shows its own payment page. */
export function purchaseForm(input: PurchaseInput): { action: string; method: 'POST'; fields: Record<string, string> } {
  const { merchantId, apiKey, baseUrl } = credentials();
  const f: Record<string, string> = {
    req_time: requestTime(), merchant_id: merchantId, tran_id: input.tranId, amount: input.amount,
    items: input.items ? base64(input.items) : '', firstname: input.firstname ?? '', lastname: input.lastname ?? '', email: input.email ?? '', phone: input.phone ?? '',
    type: 'purchase', payment_option: input.option,
    return_url: input.callbackUrl ? base64(input.callbackUrl) : '', cancel_url: input.cancelUrl, continue_success_url: input.successUrl,
    currency: input.currency, custom_fields: input.customFields ? base64(input.customFields) : '', return_params: input.returnParams ?? '',
    lifetime: String(input.lifetimeMinutes ?? 15), skip_success_page: '1',
  };
  // The documented order. return_deeplink, shipping, payout, additional_params, google_pay_token and narrations are not used here.
  f.hash = sign([f.req_time, f.merchant_id, f.tran_id, f.amount, f.items, /* shipping */ '', f.firstname, f.lastname, f.email, f.phone, f.type, f.payment_option,
    f.return_url, f.cancel_url, f.continue_success_url, /* return_deeplink */ '', f.currency, f.custom_fields, f.return_params, /* payout */ '', f.lifetime,
    /* additional_params, google_pay_token */ '', f.skip_success_page], apiKey);
  // Not part of the hash.
  f.view_type = 'hosted_view';
  f.payment_gate = '0';
  return { action: `${baseUrl}${API}/purchase`, method: 'POST', fields: Object.fromEntries(Object.entries(f).filter(([, value]) => value !== '')) };
}

// ---------- 2. Ask PayWay if it is paid (the only proof of payment) ----------

export async function checkTransaction(tranId: string): Promise<{ state: PaymentState; amount: number; apv: string }> {
  const { merchantId, apiKey, baseUrl } = credentials();
  const reqTime = requestTime();
  let data: any;
  try {
    const response = await fetch(`${baseUrl}${API}/check-transaction-2`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ req_time: reqTime, merchant_id: merchantId, tran_id: tranId, hash: sign([reqTime, merchantId, tranId], apiKey) }),
    });
    data = await response.json();
  } catch { throw new PayWayError('PayWay did not answer.', 'unreachable'); }
  const code = String(data?.status?.code ?? ''), message = String(data?.status?.message ?? '');
  // The customer has not started paying yet.
  if (code === '6' && /not found/i.test(message)) return { state: 'pending', amount: 0, apv: '' };
  if ((code !== '0' && code !== '00') || !data?.data) throw new PayWayError(explain(code, message), code);
  const status = String(data.data.payment_status || '').toUpperCase();
  // Use the text: payment_status_code 0 also covers PRE-AUTH, which is only a hold on the money.
  const state: PaymentState = status === 'APPROVED' ? 'paid' : status === 'REFUNDED' ? 'refunded' : status === 'CANCELLED' ? 'cancelled' : status === 'DECLINED' ? 'declined' : 'pending';
  return { state, amount: Number(data.data.original_amount), apv: String(data.data.apv || '') };
}

export function explain(code: string, message = ''): string {
  return ({ '1': 'Wrong hash: check PAYWAY_API_KEY.', '5': 'Wrong hash: check PAYWAY_API_KEY.', '6': 'This domain or server is not whitelisted by ABA.',
    '8': 'Wrong PAYWAY_MERCHANT_ID.', '21': 'The API key has expired. Ask ABA for a new one.' } as Record<string, string>)[code] || `PayWay error ${code}: ${message}`;
}

// ---------- 3. Callback from ABA ----------

/** ABA signs the body: keys sorted A-Z, values joined, HMAC-SHA512 with the API key, in header X-PayWay-HMAC-SHA512. */
export function verifyCallback(body: Record<string, unknown>, signature: string | null): boolean {
  const text = (v: unknown) => (v === null || v === undefined || v === false ? '' : v === true ? '1' : typeof v === 'object' ? JSON.stringify(v) : String(v));
  return !!signature && same(sign(Object.keys(body).sort().map((key) => text(body[key])), credentials().apiKey), signature);
}

// ---------- Order links ----------
// This shop has no database. The order page link carries the amount and a signature, so nobody can change it.

const linkKey = () => (paywayMode() === 'demo' ? 'demo-only-no-money' : credentials().apiKey);
export const signOrder = (tranId: string, amount: string, currency: string, purpose = 'order') =>
  crypto.createHmac('sha256', linkKey()).update(['shop-link', purpose, tranId, amount, currency].join('|')).digest('hex').slice(0, 40);
export const validOrder = (tranId: string, amount: string, currency: string, signature: string, purpose = 'order') =>
  same(signOrder(tranId, amount, currency, purpose), signature);
