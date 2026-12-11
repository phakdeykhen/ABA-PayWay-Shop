'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { money } from '@/lib/shop';
import { cartLines, cartTotal, setQuantity, useCart } from './cart';
import { ProductArt } from './ProductArt';
import { Stepper } from './ProductGrid';

type Option = 'abapay_khqr' | 'cards' | 'bakong';

/** Leaves this site for the payment page. The fields are already signed by our server. */
function openPaymentPage(form: { action: string; method: string; fields: Record<string, string> }) {
  const element = document.createElement('form');
  element.action = form.action;
  element.method = form.method;
  for (const [name, value] of Object.entries(form.fields)) {
    const input = document.createElement('input');
    input.type = 'hidden'; input.name = name; input.value = value;
    element.append(input);
  }
  document.body.append(element);
  element.submit();
}

export function CheckoutForm({ cancelled, bakong }: { cancelled: boolean; bakong: boolean }) {
  const cart = useCart();
  const lines = cartLines(cart);
  const [option, setOption] = useState<Option>('abapay_khqr');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // The browser's Back button can bring this page back exactly as it was left.
  useEffect(() => {
    const show = () => setBusy(false);
    window.addEventListener('pageshow', show);
    return () => window.removeEventListener('pageshow', show);
  }, []);

  const pay = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      const response = await fetch(option === 'bakong' ? '/api/bakong/checkout' : '/api/checkout', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: lines.map((l) => ({ id: l.product.id, quantity: l.quantity })), name: form.get('name'), phone: form.get('phone'), address: form.get('address'), option }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (option === 'bakong') window.location.assign(result.url);
      else openPaymentPage(result.form);
    } catch (problem) {
      setBusy(false);
      setError(problem instanceof Error && problem.message && !(problem instanceof TypeError) ? problem.message : 'Could not reach the shop. Check your internet and try again.');
    }
  };

  if (!lines.length) {
    return <div className="empty"><h1>Your cart is empty</h1><Link className="button" href="/">See products</Link></div>;
  }
  return (
    <>
      <h1>Checkout</h1>
      {cancelled && <p className="notice" role="status">Payment cancelled. Your cart is still here.</p>}
      <form className="checkout" onSubmit={pay}>
        <section aria-label="Your order" className="panel">
          <ul className="lines">
            {lines.map(({ product, quantity }) => (
              <li key={product.id}>
                <ProductArt product={product} className="thumb" />
                <div className="lineName"><strong>{product.name}</strong><span className="muted">{money(product.price)}</span></div>
                <Stepper name={product.name} quantity={quantity} onChange={(n) => setQuantity(product.id, n)} />
                <span className="lineTotal">{money(product.price * quantity)}</span>
              </li>
            ))}
          </ul>
          <p className="total"><span>Total</span><strong>{money(cartTotal(cart))}</strong></p>
        </section>
        <section aria-label="Delivery and payment" className="panel">
          <label>Name<input name="name" autoComplete="name" maxLength={80} required /></label>
          <label>Phone<input name="phone" type="tel" autoComplete="tel" maxLength={20} pattern="[+0-9][0-9 \-]{7,18}" title="For example 012 345 678" required /></label>
          <label>Delivery address<textarea name="address" autoComplete="street-address" rows={2} maxLength={200} required /></label>
          <fieldset>
            <legend>Choose way to pay</legend>
            <label className="option">
              <img src="/payway/aba-khqr.png" alt="" width={44} height={44} />
              <span><strong>ABA KHQR</strong><span className="muted">Scan to pay with any banking app</span></span>
              <input type="radio" name="option" checked={option === 'abapay_khqr'} onChange={() => setOption('abapay_khqr')} />
            </label>
            <label className="option">
              <img src="/payway/card.png" alt="" width={44} height={44} />
              <span><strong>Credit/Debit Card</strong><img src="/payway/card-brands.png" alt="Visa, Mastercard, UnionPay, JCB" width={120} height={16} /></span>
              <input type="radio" name="option" checked={option === 'cards'} onChange={() => setOption('cards')} />
            </label>
            {bakong && (
              <label className="option">
                <img src="/bakong/bakong.png" alt="" width={44} height={44} />
                <span><strong>Bakong KHQR</strong><span className="muted">Scan to pay with Bakong or any bank app</span></span>
                <input type="radio" name="option" checked={option === 'bakong'} onChange={() => setOption('bakong')} />
              </label>
            )}
          </fieldset>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button wide" disabled={busy}>{busy ? 'Opening payment…' : `Pay ${money(cartTotal(cart))}`}</button>
        </section>
      </form>
    </>
  );
}
