/* eslint-disable @next/next/no-img-element */
import QRCode from 'qrcode';
import { SHOP } from '@/lib/shop';
import { CardFields, KhqrCard, ScreenHead, SuccessPicture, Totals, WalletScreen } from './PayScreens';

// "Payment Integration Flow" for website and mobile, in ABA's Merchant Integration Guidelines V2.
const AMOUNT = '$ 9.00';
const sampleQr = () => QRCode.toDataURL('SAMPLE ONLY - NOT A PAYMENT', { margin: 0, width: 300 });
type Step = [label: string, screen: React.ReactNode];

const ROWS = [['aba-khqr', 'ABA KHQR', 'Scan to pay with any banking app'], ['card', 'Credit/Debit Card', ''], ['alipay', 'Alipay', 'Scan to pay with Alipay'], ['wechat', 'WeChat', 'Scan to pay with WeChat']];
const Choose = ({ picked }: { picked: string }) => (
  <div className="scChoose">
    <p className="scShop">{SHOP.name}</p>
    <b>Choose way to pay</b>
    {ROWS.map(([logo, name, text]) => (
      <div key={logo} className={logo === picked ? 'option picked' : 'option'}>
        <img className="optionLogo" src={`/payway/${logo}.png`} alt="" />
        <span className="optionText"><strong>{name}</strong>{text ? <span>{text}</span> : <img className="brands" src="/payway/card-brands.png" alt="" />}</span>
      </div>
    ))}
  </div>
);
const Shop = ({ children }: { children: React.ReactNode }) => <><p className="scShop">{SHOP.name}</p>{children}</>;
const Khqr = ({ qr }: { qr: string }) => <div className="scQr"><KhqrCard shop={SHOP.name} amount={AMOUNT} qr={qr} alt="" /></div>;
const CardForm = () => <><ScreenHead title="Credit/Debit Card" /><CardFields /><div className="scFoot"><Totals amount={AMOUNT} /><span className="button wide">Pay {AMOUNT}</span></div></>;

function Flows({ flows, frame }: { flows: Array<{ name: string; note?: string; steps: Step[] }>; frame: 'phone' | 'popup' }) {
  return flows.map((flow) => (
    <div key={flow.name} className={`flowRow ${frame}s`}>
      <h3>{flow.name}</h3>{flow.note && <p className="muted">{flow.note}</p>}
      <ol>{flow.steps.map(([label, screen]) => <li key={label}><span>{label}</span><div className="frame" aria-hidden="true"><div className={frame}>{screen}</div></div></li>)}</ol>
    </div>
  ));
}

const OFF = 'Not turned on in this shop.';

export async function WebsiteFlow() {
  const qr = await sampleQr(), done: Step = ['Payment success', <SuccessPicture key="done" amount={AMOUNT} />];
  return (
    <Flows frame="popup" flows={[
      { name: '1. Pay via ABA KHQR', steps: [['Scan the QR code', <div key="q"><ScreenHead title="ABA KHQR" /><Khqr qr={qr} /><p className="scNote">Scan with Bakong App or Mobile Banking app that supports KHQR</p></div>], done] },
      { name: '2. Pay via Credit/Debit Card', steps: [['Fill in card information', <CardForm key="c" />], done] },
      { name: '3. Pay via Alipay', note: OFF, steps: [['Scan the QR code with Alipay', <WalletScreen key="a" wallet="alipay" qr={qr} amount={AMOUNT} />], done] },
      { name: '4. Pay via WeChat', note: OFF, steps: [['Scan the QR code with WeChat', <WalletScreen key="w" wallet="wechat" qr={qr} amount={AMOUNT} />], done] },
    ]} />
  );
}

export async function MobileFlow() {
  const qr = await sampleQr(), done: Step = ['Payment success', <Shop key="done"><SuccessPicture amount={AMOUNT} /></Shop>];
  return (
    <Flows frame="phone" flows={[
      { name: '1. Pay via ABA PAY', note: 'The customer has ABA Mobile on the phone.', steps: [
        ['Checkout', <Choose key="c" picked="aba-khqr" />],
        ['ABA Mobile opens', <div key="a" className="scAba"><p>{SHOP.name}</p><b>9.00<small>USD</small></b><em>PAY NOW</em></div>],
        ['Enter PIN', <div key="p" className="scAba"><p>Enter PIN</p><span className="scDots"><i /><i /><i /><i /></span><span className="scKeys">{['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'].map((key) => <i key={key}>{key}</i>)}</span></div>], done] },
      { name: '2. Pay via ABA KHQR', note: 'The customer does not have ABA Mobile.', steps: [
        ['Checkout', <Choose key="c" picked="aba-khqr" />],
        ['Pay with any banking app', <Shop key="q"><div className="scGrey"><Khqr qr={qr} /><p className="scScan"><b>Scan to Pay</b>or<strong>Download QR</strong></p><p className="scNote">and upload to Mobile Banking app supporting KHQR</p></div></Shop>], done] },
      { name: '3. Pay via Credit/Debit Card', steps: [['Checkout', <Choose key="c" picked="card" />], ['Fill in card information', <Shop key="f"><div className="scGrey"><CardForm /></div></Shop>], done] },
      { name: '4. Pay via Alipay', note: OFF, steps: [['Checkout', <Choose key="c" picked="alipay" />], ['Scan with the Alipay app', <Shop key="a"><WalletScreen wallet="alipay" qr={qr} amount={AMOUNT} /></Shop>], done] },
      { name: '5. Pay via WeChat', note: OFF, steps: [['Checkout', <Choose key="c" picked="wechat" />], ['Scan with the WeChat app', <Shop key="w"><WalletScreen wallet="wechat" qr={qr} amount={AMOUNT} /></Shop>], done] },
    ]} />
  );
}
