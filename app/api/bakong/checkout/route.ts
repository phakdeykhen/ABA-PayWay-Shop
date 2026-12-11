import { newBakongLink } from '@/lib/bakong';
import { saveBakongOrder, shopBakongMode } from '@/lib/bakongShop';
import { MAX_QUANTITY, PRODUCTS, SHOP } from '@/lib/shop';

const text = (value: unknown, max: number) => String(value ?? '').trim().slice(0, max);
const bad = (message: string, status = 400) => Response.json({ error: message }, { status });

/** Bakong only. Checks the cart, works out the total from our own prices, and returns the QR page's link. */
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || !Array.isArray(body.items) || !body.items.length || body.items.length > PRODUCTS.length) return bad('Your cart is empty.');
  let total = 0;
  const lines: string[] = [];
  for (const line of body.items) {
    const product = PRODUCTS.find((p) => p.id === line?.id), quantity = Number(line?.quantity);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return bad('Something in your cart is no longer available.');
    total += product.price * quantity;
    lines.push(`${quantity} x ${product.name}`);
  }
  const name = text(body.name, 80), phone = text(body.phone, 20), address = text(body.address, 200);
  if (!name) return bad('Enter your name.');
  if (!/^[+\d][\d\s-]{7,18}$/.test(phone)) return bad('Enter a valid phone number.');
  if (!address) return bad('Enter your delivery address.');
  try {
    if (shopBakongMode() === 'off') return bad('Bakong is not available.', 404);
    const link = newBakongLink(total, SHOP.currency);
    await saveBakongOrder(link, `${lines.join(', ')}\n${name}, ${phone}\n${address}`);
    const { id, ...query } = link;
    return Response.json({ url: `/bakong/${id}?${new URLSearchParams(query)}` });
  } catch (error) {
    console.error('[bakong checkout]', error instanceof Error ? error.message : error);
    return bad('Bakong payment is not available right now. Please try again later.', 503);
  }
}
