'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { khqrMoney, money } from '@/lib/shop';
import { clearCart } from './cart';
import { ReceiptButton } from './ReceiptButton';
import { SuccessArt } from './SuccessArt';

interface Props { id: string; amount: string; currency: string; name: string; query: string; qr: string; download: string; expires: number; demoProof: string; noApp: boolean }

/** Bakong's own QR page. It says "Success" only after our server has asked Bakong. */
export function BakongPay({ id, amount, currency, name, query, qr, download, expires, demoProof, noApp }: Props) {
  const [state, setState] = useState('pending');
  const [hash, setHash] = useState('');
  const [proof, setProof] = useState('');
  const [left, setLeft] = useState<number | null>(null);
  const [trouble, setTrouble] = useState(false);

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.ceil((expires - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [expires]);

  useEffect(() => {
    let stopped = false, busy = false;
    let timer: ReturnType<typeof setTimeout>;
    const start = Date.now();
    const check = async () => {
      clearTimeout(timer);
      // Bakong limits requests per day: do not ask while the page is hidden. Coming back asks at once.
      if (stopped || busy || document.hidden) return;
      busy = true;
      try {
        const response = await fetch(`/api/bakong/orders?${query}${proof ? `&demo=${proof}` : ''}`, { cache: 'no-store' });
        if (stopped) return;
        setTrouble(!response.ok);
        if (response.ok) {
          const order = await response.json();
          if (stopped) return;
          if (order.state !== 'pending') {
            stopped = true;
            setState(order.state);
            setHash(order.hash);
            if (order.state === 'paid') clearCart();
            return;
          }
        }
      } catch { if (!stopped) setTrouble(true); } finally { busy = false; }
      if (!stopped) timer = setTimeout(check, Date.now() - start < 60_000 ? 5000 : 10_000);
    };
    void check();
    document.addEventListener('visibilitychange', check);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', check); };
  }, [query, proof]);

  if (state === 'paid') {
    return (
      <div className="result" role="status">
        <SuccessArt />
        <div className="resultBody">
          <h1>Success</h1>
          <p className="big">{money(Number(amount), currency)}</p>
          <dl><dt>Order</dt><dd>{id}</dd><dt>Bakong code</dt><dd>{hash.slice(0, 8)}</dd></dl>
          <ReceiptButton id={id} amount={money(Number(amount), currency)} code={hash.slice(0, 8)} codeName="Bakong code" demo={!!demoProof} />
          <Link className="button wide" href="/">Continue Shopping</Link>
        </div>
      </div>
    );
  }
  const expired = state === 'expired' || left === 0;
  return (
    <div className="demoPay">
      <h1>{expired ? 'This QR has expired' : 'Pay with Bakong KHQR'}</h1>
      {expired ? (
        <>
          <p className="muted" role="status">{state === 'expired' ? 'We did not receive a payment for this order.' : 'Do not pay this QR now. We are checking one last time.'}</p>
          <dl><dt>Order</dt><dd>{id}</dd></dl>
          <Link className="button wide" href="/checkout">Back to checkout</Link>
        </>
      ) : (
        <>
          <div className="khqr">
            <div className="khqrHead"><img src="/bakong/khqr.png" alt="KHQR" /></div>
            <div className="khqrInfo"><span>{name}</span><strong>{khqrMoney(amount, currency)}</strong></div>
            <div className="khqrCode">
              <img src={qr} alt={demoProof ? 'Sample QR code, not a real payment' : 'KHQR code to pay this order'} />
              <span className="khqrMark" aria-hidden="true">{currency === 'KHR' ? '៛' : '$'}</span>
            </div>
          </div>
          <p className="muted">{demoProof ? 'Sample QR: bank apps cannot pay it.' : 'Scan with Bakong App or Mobile Banking app that supports KHQR.'}{left !== null && <> Time left <span className="time">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span></>}</p>
          {trouble && <p className="error" role="alert">We cannot check the payment right now. If you already paid, do not pay again. Keep this page open.</p>}
          {noApp && <p className="error" role="alert">The bank app could not open. Download the QR and open it in your bank app.</p>}
          {demoProof
            ? <button className="button wide" onClick={() => setProof(demoProof)}>Pay with pretend money</button>
            : <a className="button wide phoneOnly" href={`/api/bakong/open?${query}`}>Open bank app</a>}
          <a className="button ghost wide phoneOnly" href={download} download={`KHQR-${id}.png`}>Download QR</a>
          <Link className="button ghost wide" href="/checkout?cancelled=1">Cancel</Link>
        </>
      )}
    </div>
  );
}
