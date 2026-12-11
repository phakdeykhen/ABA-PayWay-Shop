import Link from 'next/link';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { Countdown } from '@/components/Countdown';
import { CardFields, KhqrCard, ScreenHead, Totals } from '@/components/PayScreens';
import { paywayMode, signOrder, validOrder } from '@/lib/payway';
import { khqrMoney, SHOP } from '@/lib/shop';

/**
 * Stands in for ABA's payment page while PAYWAY_MODE=demo. It does not exist in sandbox or production.
 * It looks like ABA's guideline, but has no PayWay logo and always says it is a demo.
 */
export default async function DemoPay({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const { id = '', a = '', c = '', k = '', option = '' } = await searchParams;
  if (paywayMode() !== 'demo' || !validOrder(String(id), String(a), String(c), String(k))) notFound();
  const paid = `/order/${id}?${new URLSearchParams({ a, c, k, demo: signOrder(id, a, c, 'demo-paid') })}`;
  const card = option === 'cards', amount = khqrMoney(a, c);
  // Plain text, not a KHQR code: a bank app must never be able to pay it.
  const qr = card ? '' : await QRCode.toDataURL(`DEMO ONLY - NOT A PAYMENT - ORDER ${id}`, { errorCorrectionLevel: 'H', margin: 0, width: 600 });
  return (
    <div className="payStage">
      <p className="payShop">{SHOP.name}</p>
      <div className="payModal">
        <ScreenHead title={card ? 'Credit/Debit Card' : 'ABA KHQR'}>
          <Countdown minutes={15} />
          <Link className="scClose" href="/checkout?cancelled=1" aria-label="Cancel payment"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m4 4 12 12M16 4 4 16" /></svg></Link>
        </ScreenHead>
        {card ? (
          <>
            <CardFields />
            <div className="scFoot">
              <Totals amount={a} currency={c} />
              <Link className="button wide" href={paid} prefetch={false}>Pay {amount}</Link>
              <p className="scNote">Demo with ABA’s test card. Nothing can be typed, and no money moves.</p>
            </div>
          </>
        ) : (
          <>
            <div className="scQr"><KhqrCard shop={SHOP.name} amount={amount} qr={qr} alt="Sample QR code, not a real payment" riel={c === 'KHR'} /></div>
            <p className="scNote">Scan with Bakong App or Mobile Banking app that supports KHQR</p>
            <div className="scFoot">
              <Link className="button wide" href={paid} prefetch={false}>Pay with pretend money</Link>
              <p className="scNote">Demo: this sample QR cannot be paid.</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
