import { notFound } from 'next/navigation';
import { OrderStatus } from '@/components/OrderStatus';
import { validOrder } from '@/lib/payway';

export default async function Order({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const { id } = await params;
  const { a = '', c = '', k = '', demo = '' } = await searchParams;
  if (!validOrder(id, String(a), String(c), String(k))) notFound();
  return <OrderStatus id={id} amount={a} currency={c} query={new URLSearchParams({ a, c, k, ...(demo ? { demo: String(demo) } : {}) }).toString()} />;
}
