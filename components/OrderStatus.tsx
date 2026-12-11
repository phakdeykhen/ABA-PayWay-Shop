'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { money } from '@/lib/shop';
import { clearCart } from './cart';
import { ReceiptButton } from './ReceiptButton';
import { SuccessArt } from './SuccessArt';

const EVERY_MS = 3000, STOP_AFTER_MS = 5 * 60_000;
const FAILED: Record<string, string> = { cancelled: 'Payment cancelled', declined: 'Payment declined', refunded: 'Payment refunded' };

/** Opening this page proves nothing: it says "Success" only after our server has asked PayWay. */
export function OrderStatus({ id, amount, currency, query }: { id: string; amount: string; currency: string; query: string }) {
  const [state, setState] = useState('pending');
  const [apv, setApv] = useState('');
  const [waiting, setWaiting] = useState(true);
  const [round, setRound] = useState(0);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const until = Date.now() + STOP_AFTER_MS;
    const check = async () => {
      try {
        const response = await fetch(`/api/orders/${encodeURIComponent(id)}?${query}`, { cache: 'no-store' });
        if (response.ok) {
          const order = await response.json();
          if (stopped) return;
          if (order.state !== 'pending') {
            setState(order.state);
            setApv(order.apv);
            if (order.state === 'paid') clearCart();
            return;
          }
        }
      } catch { /* no internet for a moment: ask again */ }
      if (stopped) return;
      if (Date.now() < until) timer = setTimeout(check, EVERY_MS);
      else setWaiting(false);
    };
    void check();
    return () => { stopped = true; clearTimeout(timer); };
  }, [id, query, round]);

  if (state === 'paid') {
    return (
      <div className="result" role="status">
        <SuccessArt />
        <div className="resultBody">
          <h1>Success</h1>
          <p className="big">{money(Number(amount), currency)}</p>
          <dl><dt>Order</dt><dd>{id}</dd>{apv && <><dt>Approval code</dt><dd>{apv}</dd></>}</dl>
          <ReceiptButton id={id} amount={money(Number(amount), currency)} code={apv} codeName="Approval code" demo={apv === 'DEMO'} />
          <Link className="button wide" href="/">Continue Shopping</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="result" role="status">
      <div className="resultBody">
        {state === 'pending' && waiting && <span className="spinner" aria-hidden="true" />}
        <h1>{FAILED[state] || (waiting ? 'Checking your payment' : 'No payment yet')}</h1>
        <dl><dt>Order</dt><dd>{id}</dd><dt>Amount</dt><dd>{money(Number(amount), currency)}</dd></dl>
        {state === 'pending' && !waiting && <button className="button wide" onClick={() => { setWaiting(true); setRound(round + 1); }}>Check again</button>}
        <Link className="button ghost wide" href="/checkout">Back to checkout</Link>
      </div>
    </div>
  );
}
