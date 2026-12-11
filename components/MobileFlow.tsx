/* eslint-disable @next/next/no-img-element */
import QRCode from 'qrcode';
import { SHOP } from '@/lib/shop';
import { CardSheet } from './CardSheet';

// Simple drawings of "Payment Integration Flow (Mobile)" in ABA's Merchant Integration Guidelines V2.
const Choose = ({ picked }: { picked: 'aba-khqr' | 'card' }) => (
  <div className="pChoose">
    <b>Choose way to pay</b>
    {([['aba-khqr', 'ABA KHQR'], ['card', 'Credit/Debit Card']] as const).map(([logo, name]) => (
      <span key={logo} className={logo === picked ? 'picked' : ''}>
        <img src={`/payway/${logo}.png`} alt="" />
        <span><strong>{name}</strong>{logo === 'card' ? <img className="pBrands" src="/payway/card-brands.png" alt="" /> : 'Scan to pay with any banking app'}</span>
        <i>›</i>
      </span>
    ))}
  </div>
);
const Confirm = () => <div className="pAba"><small>{SHOP.name}</small><b>$9.00</b><em>PAY NOW</em></div>;
const Pin = () => <div className="pAba"><small>Enter PIN</small><span className="pDots"><i /><i /><i /><i /></span></div>;
const Qr = ({ src }: { src: string }) => (
  <div className="pQr"><div><img className="pKhqr" src="/payway/khqr.png" alt="" /><b>$ 9.00</b><img src={src} alt="" /></div><small>Download QR</small></div>
);
const Card = () => <div className="pCard"><CardSheet amount="9.00" currency="USD"><em>Pay $ 9.00</em></CardSheet></div>;
const Success = () => (
  <div className="pDone"><svg viewBox="0 0 96 96"><circle cx="48" cy="48" r="48" fill="#3DB049" /><path d="m28 50 14 14 27-31" fill="none" stroke="#fff" strokeWidth="8" /></svg><b>Success</b></div>
);

export async function MobileFlow() {
  const qr = await QRCode.toDataURL('SAMPLE ONLY - NOT A PAYMENT', { margin: 0, width: 240 });
  const flows: Array<{ name: string; steps: Array<[string, React.ReactNode]> }> = [
    { name: '1. ABA Mobile is installed', steps: [['Choose ABA KHQR', <Choose key="a" picked="aba-khqr" />], ['ABA Mobile opens', <Confirm key="b" />], ['Enter PIN', <Pin key="c" />], ['Back to the shop', <Success key="d" />]] },
    { name: '2. Another bank app', steps: [['Choose ABA KHQR', <Choose key="a" picked="aba-khqr" />], ['Save the QR, pay in the bank app', <Qr key="b" src={qr} />], ['Payment success', <Success key="c" />]] },
    { name: '3. Credit or debit card', steps: [['Choose card', <Choose key="a" picked="card" />], ['Fill in the card', <Card key="b" />], ['Payment success', <Success key="c" />]] },
  ];
  return (
    <>
      {flows.map((flow) => (
        <div key={flow.name} className="mobileFlow">
          <h3>{flow.name}</h3>
          <ol>{flow.steps.map(([label, screen]) => <li key={label}><span>{label}</span><div className="phone" aria-hidden="true">{screen}</div></li>)}</ol>
        </div>
      ))}
    </>
  );
}
