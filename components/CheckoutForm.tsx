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

/** One payment method, as in ABA's guideline: logo, name, grey text and an arrow. Pressing it starts the payment. */
function PayRow({ option, logo, name, busy, children }: { option: Option; logo: string; name: string; busy: Option | ''; children: React.ReactNode }) {
  return (
    <button className="option" type="submit" value={option} disabled={!!busy}>
      <img className="optionLogo" src={logo} alt="" />
      <span className="optionText"><strong>{name}</strong><span>{busy === option ? 'Opening payment…' : children}</span></span>
      <span className="arrow" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7" fill="none" stroke="#50505f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
    </button>
  );
}

export function CheckoutForm({ cancelled, bakong }: { cancelled: boolean; bakong: boolean }) {
  const cart = useCart();
  const lines = cartLines(cart);
  const [busy, setBusy] = useState<Option | ''>('');
  const [error, setError] = useState('');

  // The browser's Back button can bring this page back exactly as it was left.
  useEffect(() => {
    const show = () => setBusy('');
    window.addEventListener('pageshow', show);
    return () => window.removeEventListener('pageshow', show);
  }, []);

  const pay = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    const option = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value as Option | undefined;
    if (!option) return;
    const form = new FormData(event.currentTarget);
    setBusy(option);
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
      setBusy('');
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
          {/* Pressing Enter in a field must not start a payment: the first submit button is off. */}
          <button type="submit" disabled hidden />
          <div role="group" aria-labelledby="ways">
            <h2 id="ways" className="ways">Choose way to pay</h2>
            {error && <p className="error" role="alert">{error}</p>}
            <PayRow option="abapay_khqr" logo="/payway/aba-khqr.png" name="ABA KHQR" busy={busy}>Scan to pay with any banking app</PayRow>
            <PayRow option="cards" logo="/payway/card.png" name="Credit/Debit Card" busy={busy}>
              <img className="brands" src="/payway/card-brands.png" alt="Visa, Mastercard, UnionPay, JCB" />
            </PayRow>
            {bakong && <PayRow option="bakong" logo="/bakong/bakong.png" name="Bakong KHQR" busy={busy}>Scan to pay with Bakong or any banking app</PayRow>}
          </div>
        </section>
      </form>
    </>
  );
}
