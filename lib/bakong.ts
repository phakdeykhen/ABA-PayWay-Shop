/**
 * Bakong KHQR for a website. SERVER ONLY: it uses the Bakong token.
 * Separate from ABA PayWay. No imports from this project, so this one file can be copied into any Node.js project.
 * Notes: docs/BAKONG-GUIDE.md
 */
import crypto from 'node:crypto';

export type BakongMode = 'off' | 'demo' | 'sandbox' | 'production';
export type BakongCurrency = 'USD' | 'KHR';
export type BakongState = 'paid' | 'pending' | 'expired';

const BASE_URL = { sandbox: 'https://sit-api-bakong.nbc.gov.kh', production: 'https://api-bakong.nbc.gov.kh' };
export const QR_MINUTES = 10;

export class BakongError extends Error {
  code: string;
  constructor(message: string, code = '') { super(message); this.code = code; }
}

export function bakongMode(fallback: BakongMode = 'off'): BakongMode {
  const mode = process.env.BAKONG_MODE?.trim() || fallback;
  if (mode !== 'off' && mode !== 'demo' && mode !== 'sandbox' && mode !== 'production') throw new BakongError('BAKONG_MODE must be off, demo, sandbox or production.');
  return mode;
}

function account() {
  const value = (name: string) => process.env[name]?.trim() || '';
  const config = { accountId: value('BAKONG_ACCOUNT_ID'), name: value('BAKONG_MERCHANT_NAME'), city: value('BAKONG_MERCHANT_CITY') || 'Phnom Penh', merchantId: value('BAKONG_MERCHANT_ID'), bank: value('BAKONG_ACQUIRING_BANK') };
  if (!config.accountId || !config.name) throw new BakongError('BAKONG_ACCOUNT_ID and BAKONG_MERCHANT_NAME are not set.');
  return config;
}

function api() {
  const mode = bakongMode(), token = process.env.BAKONG_TOKEN?.trim();
  if (mode !== 'sandbox' && mode !== 'production') throw new BakongError('Bakong is not turned on.');
  if (!token) throw new BakongError('BAKONG_TOKEN is not set.');
  // BAKONG_API_URL: your own server in Cambodia that passes requests on to Bakong. See the guide.
  return { token, baseUrl: (process.env.BAKONG_API_URL?.trim() || BASE_URL[mode]).replace(/\/+$/, '') };
}

/** Throws when a setting is missing, so checkout stops before the customer sees a QR that cannot be checked. */
export function checkBakongSettings() { account(); api(); }

// ---------- 1. Make the QR ----------

/** Tag, length in 2 digits, value. */
const field = (tag: string, value: string) => `${tag}${String(value.length).padStart(2, '0')}${value}`;

/** CRC-16/CCITT-FALSE, the checksum at the end of every KHQR. */
export function crc16(text: string): string {
  let crc = 0xffff;
  for (const byte of Buffer.from(text, 'utf8')) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export interface KhqrInput {
  accountId: string; name: string; city: string;
  /** Both only for a Bakong merchant account. Empty = a personal account. */
  merchantId?: string; bank?: string;
  amount: number; currency: BakongCurrency; billNumber: string;
  /** Milliseconds. */
  createdAt: number; expiresAt: number;
}

/** The same text as NBC's official package (bakong-khqr 1.0.20) makes. */
export function buildKhqr(input: KhqrInput): { qr: string; md5: string } {
  const fits = (label: string, value: string, max: number) => {
    if (!value || value.length > max || !/^[\x20-\x7e]+$/.test(value)) throw new BakongError(`${label} must be 1 to ${max} English letters or numbers.`);
    return value;
  };
  if (!/^[^@\s]+@[^@\s]+$/.test(input.accountId)) throw new BakongError('BAKONG_ACCOUNT_ID must look like name@bank.');
  if (!(input.amount > 0)) throw new BakongError('The amount must be more than 0.');
  if (input.expiresAt <= input.createdAt) throw new BakongError('The QR must expire after it is made.');
  const amount = input.currency === 'KHR' || Number.isInteger(input.amount) ? String(Math.round(input.amount)) : input.amount.toFixed(2);
  const owner = field('00', fits('BAKONG_ACCOUNT_ID', input.accountId, 32))
    + (input.merchantId ? field('01', fits('BAKONG_MERCHANT_ID', input.merchantId, 32)) : '')
    + (input.bank ? field('02', fits('BAKONG_ACQUIRING_BANK', input.bank, 32)) : '');
  const body = field('00', '01') + field('01', '12') + field(input.merchantId ? '30' : '29', owner) + field('52', '5999')
    + field('53', input.currency === 'USD' ? '840' : '116') + field('54', fits('The amount', amount, 13)) + field('58', 'KH')
    + field('59', fits('BAKONG_MERCHANT_NAME', input.name, 25)) + field('60', fits('BAKONG_MERCHANT_CITY', input.city, 15))
    + field('62', field('01', fits('The order number', input.billNumber, 25)))
    + field('99', field('00', String(input.createdAt)) + field('01', String(input.expiresAt))) + '6304';
  const qr = body + crc16(body);
  return { qr, md5: crypto.createHash('md5').update(qr).digest('hex') };
}

// ---------- 2. One order = one link ----------
// No database: the link holds the order number, amount and time, with a signature. The same link always makes the same QR.

export interface BakongLink { id: string; a: string; c: string; t: string; k: string; demo?: string }

const linkKey = () => (bakongMode('demo') === 'demo' ? 'demo-only-no-money' : api().token);
const signature = (link: Omit<BakongLink, 'k'>, purpose: string) =>
  crypto.createHmac('sha256', linkKey()).update(['bakong', purpose, link.id, link.a, link.c, link.t].join('|')).digest('hex').slice(0, 40);
const same = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function newBakongLink(amount: number, currency: BakongCurrency): BakongLink {
  const t = String(Date.now());
  const id = `B${Number(t).toString(36)}${crypto.randomBytes(4).toString('hex')}`.toUpperCase();
  const link = { id, a: currency === 'USD' ? amount.toFixed(2) : String(Math.round(amount)), c: currency, t };
  return { ...link, k: signature(link, 'order') };
}
export const validBakongLink = (link: BakongLink) => /^[\x21-\x7e]{40}$/.test(link.k) && same(signature(link, 'order'), link.k);
/** Only for the pretend payment in demo mode. */
export const demoPaidProof = (link: BakongLink) => signature(link, 'demo-paid');
export const expiresAt = (link: BakongLink) => Number(link.t) + QR_MINUTES * 60_000;

/** In demo mode this is plain text, not a KHQR: a bank app must never be able to pay it. */
export function orderQr(link: BakongLink): { qr: string; md5: string; name: string } {
  if (bakongMode('demo') === 'demo') return { qr: `DEMO ONLY - NOT A PAYMENT - ORDER ${link.id}`, md5: '', name: '' };
  const { accountId, name, city, merchantId, bank } = account();
  return { ...buildKhqr({ accountId, name, city, merchantId, bank, amount: Number(link.a), currency: link.c as BakongCurrency, billNumber: link.id, createdAt: Number(link.t), expiresAt: expiresAt(link) }), name };
}

// ---------- 3. Ask Bakong if it is paid (the only proof of payment) ----------

async function post(path: string, body: unknown): Promise<any> {
  const { token, baseUrl } = api();
  let response: Response, data: any;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(8000),
    });
    data = await response.json().catch(() => null);
  } catch { throw new BakongError('Bakong did not answer.', 'unreachable'); }
  if (response.status === 401) throw new BakongError('The Bakong token is wrong or has expired. Renew it.', '401');
  if (response.status === 403) throw new BakongError('Bakong refused this server. The token may have expired, or the server is outside Cambodia.', '403');
  if (response.status === 429) throw new BakongError('Too many requests to Bakong today.', '429');
  if (!response.ok || !data) throw new BakongError(`Bakong answered ${response.status}.`, String(response.status));
  return data;
}

export async function checkByMd5(md5: string, expected: { amount: number; currency: string }): Promise<{ paid: boolean; hash: string }> {
  const data = await post('/v1/check_transaction_by_md5', { md5 });
  if (data.responseCode === 0 && data.data?.hash) {
    const { toAccountId, currency, amount, hash } = data.data;
    const right = String(toAccountId).toLowerCase() === account().accountId.toLowerCase() && String(currency).toUpperCase() === expected.currency && Math.abs(Number(amount) - expected.amount) < 0.001;
    if (!right) throw new BakongError('A payment was found, but for another account or amount.', 'mismatch');
    return { paid: true, hash: String(hash) };
  }
  // 1 = not found (not paid yet), 3 = the payment failed.
  if (data.errorCode === 1 || data.errorCode === 3) return { paid: false, hash: '' };
  if (data.errorCode === 6) throw new BakongError('The Bakong token is wrong or has expired. Renew it.', '6');
  throw new BakongError(`Bakong error ${data.errorCode}: ${data.responseMessage}`, String(data.errorCode));
}

// Bakong limits requests per day, so the same order is asked at most once every 4 seconds.
const recent = new Map<string, { at: number; answer: ReturnType<typeof checkByMd5> }>();

/** Null = the link was changed or is not ours. */
export async function bakongOrderState(link: BakongLink): Promise<{ state: BakongState; hash: string } | null> {
  if (!validBakongLink(link)) return null;
  const late = Date.now() > expiresAt(link) + 60_000;
  if (bakongMode('demo') === 'demo') {
    if (link.demo && same(demoPaidProof(link), link.demo)) return { state: 'paid', hash: 'DEMO' };
    return { state: late ? 'expired' : 'pending', hash: '' };
  }
  const { md5 } = orderQr(link);
  let last = recent.get(md5);
  if (!last || Date.now() - last.at > 4000) {
    if (recent.size > 500) recent.clear();
    last = { at: Date.now(), answer: checkByMd5(md5, { amount: Number(link.a), currency: link.c }) };
    recent.set(md5, last);
  }
  const { paid, hash } = await last.answer;
  return { state: paid ? 'paid' : late ? 'expired' : 'pending', hash };
}

// ---------- 4. Open a bank app on a phone ----------

export async function bakongDeeplink(qr: string, app: { name: string; iconUrl: string; returnUrl: string }): Promise<string> {
  const data = await post('/v1/generate_deeplink_by_qr', { qr, sourceInfo: { appName: app.name, appIconUrl: app.iconUrl, appDeepLinkCallback: app.returnUrl } });
  const link = String(data.data?.shortLink || '');
  if (data.responseCode !== 0 || !link.startsWith('https://')) throw new BakongError('Bakong did not make a link.', String(data.errorCode ?? ''));
  return link;
}
