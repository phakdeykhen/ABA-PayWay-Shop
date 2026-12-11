import { onPaid, orderState } from '@/lib/orders';
import { paywayMode, verifyCallback } from '@/lib/payway';

/** ABA calls this after a payment. The message alone is never trusted: we also ask PayWay. */
export async function POST(request: Request) {
  if (paywayMode() === 'demo') return new Response('Not found', { status: 404 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body) || !verifyCallback(body, request.headers.get('x-payway-hmac-sha512'))) {
    return new Response('Invalid signature', { status: 401 });
  }
  try {
    const saved = JSON.parse(String(body.return_params || '{}'));
    const id = String(body.tran_id || '');
    const order = await orderState({ id, a: String(saved.a ?? ''), c: String(saved.c ?? ''), k: String(saved.k ?? '') });
    if (order?.state === 'paid') await onPaid({ id, amount: saved.a, currency: saved.c, apv: order.apv, details: String(saved.details || '') });
    return Response.json({ ok: true });
  } catch (error) {
    console.error('[callback]', error instanceof Error ? error.message : error);
    return new Response('Try again', { status: 500 });
  }
}
