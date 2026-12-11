import Link from 'next/link';
import { notFound } from 'next/navigation';
import { paywayMode, signOrder, validOrder } from '@/lib/payway';
import { money } from '@/lib/shop';

/** Stands in for ABA's payment page while PAYWAY_MODE=demo. It does not exist in sandbox or production. */
export default async function DemoPay({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { id = '', a = '', c = '', k = '' } = await searchParams;
  if (paywayMode() !== 'demo' || !validOrder(String(id), String(a), String(c), String(k))) notFound();
  const query = new URLSearchParams({ a, c, k, demo: signOrder(id, a, c, 'demo-paid') });
  return (
    <div className="result">
      <div className="resultBody">
        <h1>Pretend payment page</h1>
        <p className="muted">On the real site, ABA PayWay’s own page opens here.</p>
        <p className="big">{money(Number(a), c)}</p>
        <Link className="button wide" href={`/order/${id}?${query}`} prefetch={false}>Pay with pretend money</Link>
        <Link className="button ghost wide" href="/checkout?cancelled=1">Cancel</Link>
      </div>
    </div>
  );
}
