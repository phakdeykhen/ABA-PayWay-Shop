import { MAX_QUANTITY, PRODUCTS, SHOP } from '@/lib/shop';
import { amountText, newTranId, paywayMode, purchaseForm, signOrder, type PaymentOption } from '@/lib/payway';

const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);
const bad = (message: string, status = 400) => Response.json({ error: message }, { status });

/** Checks the cart, works out the total from our own prices, and returns the form that opens the payment page. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.items) || !body.items.length || body.items.length > PRODUCTS.length) return bad('Your cart is empty.');
  const items = [];
  for (const line of body.items) {
    const product = PRODUCTS.find((p) => p.id === line?.id), quantity = Number(line?.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return bad('Something in your cart is no longer available.');
    items.push({ name: product.name, quantity, price: product.price });
  }
  const name = text(body.name, 80), phone = text(body.phone, 20), address = text(body.address, 200);
  if (!name) return bad('Enter your name.');
  if (!/^[+\d][\d\s-]{7,18}$/.test(phone)) return bad('Enter a valid phone number.');
  if (!address) return bad('Enter your delivery address.');
  if (body.option !== 'abapay_khqr' && body.option !== 'cards') return bad('Choose how to pay.');

  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tranId = newTranId(), amount = amountText(total, SHOP.currency);
  try {
    const demo = paywayMode() === 'demo';
    const origin = process.env.APP_URL?.trim().replace(/\/+$/, '') || new URL(request.url).origin;
    const link = new URLSearchParams({ a: amount, c: SHOP.currency, k: signOrder(tranId, amount, SHOP.currency) });
    const orderUrl = `${origin}/order/${tranId}?${link}`;
    if (demo) {
      return Response.json({ tranId, amount, form: { action: '/demo-pay', method: 'GET', fields: { id: tranId, option: body.option, ...Object.fromEntries(link) } } });
    }
    const details = items.map((item) => `${item.quantity} x ${item.name}`).join(', ');
    return Response.json({
      tranId, amount,
      form: purchaseForm({
        tranId, amount, currency: SHOP.currency, option: body.option as PaymentOption, firstname: name, phone, items,
        customFields: { Order: details, Address: address }, successUrl: orderUrl, cancelUrl: `${origin}/checkout?cancelled=1`,
        ...(process.env.PAYWAY_USE_CALLBACK === 'true' ? {
          callbackUrl: `${origin}/api/payway/callback`,
          returnParams: JSON.stringify({ a: amount, c: SHOP.currency, k: link.get('k'), details: `${details}\n${name}, ${phone}\n${address}` }),
        } : {}),
      }),
    });
  } catch (error) {
    console.error('[checkout]', error instanceof Error ? error.message : error);
    return bad('Payment is not available right now. Please try again later.', 503);
  }
}
