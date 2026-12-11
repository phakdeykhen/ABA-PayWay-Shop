/* eslint-disable @next/next/no-img-element */
import { SuccessArt } from './SuccessArt';

// The payment screens in "Checkout Flows" of ABA's Merchant Integration Guidelines V2.
// The demo payment page and the pictures in the docs both use these, so they always look the same.

const digits = (amount: string) => amount.replace(/[^\d.,]/g, '');

export function ScreenHead({ title, logo, children }: { title: string; logo?: string; children?: React.ReactNode }) {
  return <div className="scHead">{logo && <img src={logo} alt="" />}<h1>{title}</h1>{children}</div>;
}

export function KhqrCard({ shop, amount, qr, alt, riel = false }: { shop: string; amount: string; qr: string; alt: string; riel?: boolean }) {
  return (
    <div className="khqr">
      <div className="khqrHead"><img src="/payway/khqr.png" alt="KHQR" /></div>
      <div className="khqrInfo"><span>{shop}</span><strong>{amount}</strong></div>
      <div className="khqrCode"><img src={qr} alt={alt} /><span className="khqrMark" aria-hidden="true">{riel ? '៛' : '$'}</span></div>
    </div>
  );
}

/**
 * A picture of ABA's card form. The card is ABA's public test card and nothing can be typed:
 * this shop must never ask for a card number. Real card numbers are only typed on ABA's own page.
 */
export function CardFields() {
  return (
    <div className="scCard">
      <div><span>Card number</span><b>4286 0900 0000 0206<i className="visa"><img src="/payway/card-brands.png" alt="Visa" /></i></b></div>
      <div><span>Expiry date</span><b>04/30</b></div>
      <div><span>CVV</span><b>•••<i className="cvv" /></b></div>
    </div>
  );
}

export function Totals({ amount, currency = 'USD' }: { amount: string; currency?: string }) {
  return (
    <dl className="scTotals">
      <dt>Subtotal:</dt><dd>{digits(amount)} {currency}</dd>
      <dt>Transaction fee:</dt><dd>Free</dd>
      <dt className="sum">TOTAL:</dt><dd className="sum"><strong>{digits(amount)}</strong> {currency}</dd>
    </dl>
  );
}

/** Alipay and WeChat. Only in the docs: they are not turned on in this shop. */
export function WalletScreen({ wallet, qr, amount }: { wallet: 'alipay' | 'wechat'; qr: string; amount: string }) {
  return (
    <>
      <ScreenHead title={wallet === 'alipay' ? 'Alipay' : 'WeChat'} logo={`/payway/${wallet}.png`} />
      <div className="scWallet"><p><strong>{digits(amount)}</strong> USD</p><span>Scan to pay</span><div><img src={qr} alt="" /></div></div>
    </>
  );
}

export function SuccessPicture({ amount }: { amount: string }) {
  return (
    <div className="scDone">
      <SuccessArt />
      <h1>Success</h1>
      <p><strong>{digits(amount)}</strong> USD</p>
      <span className="button ghost wide">Download Receipt</span><span className="button wide">Continue Shopping</span>
    </div>
  );
}
