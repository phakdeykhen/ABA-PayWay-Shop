import { orderState } from '@/lib/orders';

/** The order page asks this every few seconds until the payment has a result. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const query = new URL(request.url).searchParams;
  const value = (name: string) => query.get(name) ?? '';
  try {
    const order = await orderState({ id: (await params).id, a: value('a'), c: value('c'), k: value('k'), demo: value('demo') });
    if (!order) return Response.json({ error: 'Order not found.' }, { status: 404 });
    return Response.json(order, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('[order]', error instanceof Error ? error.message : error);
    return Response.json({ error: 'Could not check the payment.' }, { status: 503 });
  }
}
