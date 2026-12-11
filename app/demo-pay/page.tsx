/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { CardSheet } from '@/components/CardSheet';
import { paywayMode, signOrder, validOrder } from '@/lib/payway';
import { khqrMoney, SHOP } from '@/lib/shop';

/** Stands in for ABA's payment page while PAYWAY_MODE=demo. It does not exist in sandbox or production. */
export default async function DemoPay({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { id = '', a = '', c = '', k = '', option = '' } = await searchParams;
  if (paywayMode() !== 'demo' || !validOrder(String(id), String(a), String(c), String(k))) notFound();
  const query = new URLSearchParams({ a, c, k, demo: signOrder(id, a, c, 'demo-paid') });
  const paid = `/order/${id}?${query}`, cancel = '/checkout?cancelled=1';
  if (option === 'cards') {
    return (
      <div className="demoPay">
        <h1>Pretend payment page</h1>
        <CardSheet amount={a} currency={c} close={<Link className="cardClose" href={cancel} aria-label="Cancel payment">✕</Link>}>
          <Link className="button wide" href={paid} prefetch={false}>Pay {khqrMoney(a, c)}</Link>
        </CardSheet>
        <p className="muted">Sample card, no real money. On the real site, the customer types the card on ABA’s own page.</p>
      </div>
    );
  }
  // Plain text, not a KHQR code: a bank app must never be able to pay it.
  const qr = await QRCode.toDataURL(`DEMO ONLY - NOT A PAYMENT - ORDER ${id}`, { errorCorrectionLevel: 'H', margin: 0, width: 600 });
  return (
    <div className="demoPay">
      <h1>Pretend payment page</h1>
      <div className="khqr">
        <div className="khqrHead"><img src="/payway/khqr.png" alt="KHQR" /></div>
        <div className="khqrInfo"><span>{SHOP.name}</span><strong>{khqrMoney(a, c)}</strong></div>
        <div className="khqrCode">
          <img src={qr} alt="Sample QR code, not a real payment" />
          <span className="khqrMark" aria-hidden="true">{c === 'KHR' ? '៛' : '$'}</span>
        </div>
      </div>
      <p className="muted">Sample QR: bank apps cannot pay it. The real one comes from ABA.</p>
      <Link className="button wide" href={paid} prefetch={false}>Pay with pretend money</Link>
      <Link className="button ghost wide" href={cancel}>Cancel</Link>
    </div>
  );
}
