import { bakongMode, checkBakongSettings, type BakongLink, type BakongMode } from './bakong';

/**
 * Bakong is off until BAKONG_MODE is set. Only a full demo shop (no PAYWAY_MODE and no BAKONG_MODE, or both demo)
 * shows it by itself. A pretend Bakong payment can never be used in a shop that takes real money.
 */
export function shopBakongMode(): BakongMode {
  const shop = process.env.PAYWAY_MODE?.trim() || 'demo';
  const mode = bakongMode(shop === 'demo' ? 'demo' : 'off');
  return mode === 'demo' && shop === 'production' ? 'off' : mode;
}

/**
 * Bakong only moves the money. It does not know the customer's name or address, so the order must be saved here,
 * before the customer pays. Now: a Telegram message. Change this to save to your database.
 */
export async function saveBakongOrder(link: BakongLink, details: string) {
  if (shopBakongMode() === 'demo') return;
  checkBakongSettings();
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim(), chat = process.env.TELEGRAM_CHAT_ID?.trim();
  if (!token || !chat) {
    if (shopBakongMode() === 'production') throw new Error('Set TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID, or save the order in a database. If not, delivery details are lost.');
    return;
  }
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ chat_id: chat, text: `New Bakong order ${link.id}: NOT PAID YET\n${link.a} ${link.c}\n${details}\nBefore you send it, check that your bank app received this order number.` }),
  });
  if (!response.ok) throw new Error(`Telegram answered ${response.status}`);
}

export function readBakongLink(id: string, query: URLSearchParams): BakongLink {
  const value = (name: string) => query.get(name) ?? '';
  return { id, a: value('a'), c: value('c'), t: value('t'), k: value('k'), ...(value('demo') ? { demo: value('demo') } : {}) };
}
