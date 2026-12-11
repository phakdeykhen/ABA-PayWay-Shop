/* eslint-disable @next/next/no-img-element */

const STEPS = [
  ['Checkout', 'The customer chooses how to pay. Our server works out the total and signs the form.'],
  ['Pay at ABA', 'The browser opens ABA’s payment page: a KHQR to scan, or a card form.'],
  ['Check', 'Our server asks ABA with Check Transaction. Only APPROVED for the right amount counts.'],
  ['Success', 'The customer sees the Success page, and the cart is emptied.'],
];
export function PaymentFlow() {
  return (
    <>
      <h3>Payment flow on this website</h3>
      <ol className="flow">{STEPS.map(([title, text]) => <li key={title}><strong>{title}</strong><span>{text}</span></li>)}</ol>
    </>
  );
}

// Logos and colours from ABA's Merchant Integration Guidelines V2.
const METHODS: Array<{ logo: string; name: string; text: string; colors: string[] }> = [
  { logo: 'aba-khqr', name: 'ABA KHQR', text: 'Opens ABA Mobile, or shows a KHQR for any Bakong bank app', colors: ['#005E7B', '#E1232E'] },
  { logo: 'visa', name: 'Visa', text: 'Credit and debit cards', colors: ['#1B5BA6'] },
  { logo: 'mastercard', name: 'Mastercard', text: 'Credit and debit cards', colors: ['#EB001B', '#FF5F00', '#F79E1B'] },
  { logo: 'unionpay', name: 'UnionPay', text: 'Credit and debit cards', colors: ['#DD1F2B', '#1A4580', '#057A8B'] },
  { logo: 'jcb', name: 'JCB', text: 'Credit and debit cards', colors: ['#006DBA', '#E50039', '#59B432'] },
  { logo: 'alipay', name: 'Alipay', text: 'Scan with the Alipay app. Not turned on in this shop', colors: ['#00A0E9'] },
  { logo: 'wechat', name: 'WeChat', text: 'Scan with the WeChat app. Not turned on in this shop', colors: ['#00C800'] },
];
export function LogoPanels() {
  return (
    <>
      <h3>Logos and colours</h3>
      <ul className="logos">
        {METHODS.map((method) => (
          <li key={method.logo}>
            <img src={`/payway/${method.logo}.png`} alt={`${method.name} logo`} width={70} height={70} />
            <div>
              <strong>{method.name}</strong>
              <span>{method.text}</span>
              <span className="swatches">{method.colors.map((color) => <span key={color}><i style={{ background: color }} />{color}</span>)}</span>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
