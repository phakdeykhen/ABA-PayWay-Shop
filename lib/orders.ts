import { checkTransaction, paywayMode, validOrder, type PaymentState } from './payway';

export interface OrderLink { id: string; a: string; c: string; k: string; demo?: string }

/** Reads an order link. Null = the link was changed or is not ours. */
export async function orderState(link: OrderLink): Promise<{ state: PaymentState; apv: string } | null> {
  if (!link.id || !link.a || !link.c || !link.k || !validOrder(link.id, link.a, link.c, link.k)) return null;
  if (paywayMode() === 'demo') {
    return { state: link.demo && validOrder(link.id, link.a, link.c, link.demo, 'demo-paid') ? 'paid' : 'pending', apv: 'DEMO' };
  }
  const result = await checkTransaction(link.id);
  // Paid, but not the amount of this order: never call it paid.
  if (result.state === 'paid' && Math.abs(result.amount - Number(link.a)) > 0.001) return { state: 'declined', apv: '' };
  return { state: result.state, apv: result.apv };
}

/**
 * Runs when ABA's callback says an order is paid and Check Transaction agrees. ABA may send it more than once.
 * Add your own work here: save to a database, send an email, print a receipt.
 */
export async function onPaid(order: { id: string; amount: string; currency: string; apv: string; details: string }) {
  console.log(`[order paid] ${order.id} ${order.amount} ${order.currency}`);
  const token = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return;
  const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: AbortSignal.timeout(8000),
    body: JSON.stringify({ chat_id: chat, text: `Paid order ${order.id}\n${order.amount} ${order.currency}\n${order.details}` }),
  });
  if (!response.ok) throw new Error(`Telegram answered ${response.status}`);
}
