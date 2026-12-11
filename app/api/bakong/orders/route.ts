import { bakongOrderState } from '@/lib/bakong';
import { readBakongLink, shopBakongMode } from '@/lib/bakongShop';

/** The QR page asks this until the payment has a result. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  try {
    const order = shopBakongMode() === 'off' ? null : await bakongOrderState(readBakongLink(query.get('id') ?? '', query));
    if (!order) return Response.json({ error: 'Order not found.' }, { status: 404 });
    return Response.json(order, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[bakong order]', error instanceof Error ? error.message : error);
    return Response.json({ error: 'Could not check the payment.' }, { status: 503 });
  }
}
