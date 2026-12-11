import type { Metadata } from 'next';
import { GuidePage } from '@/components/GuidePage';

export const metadata: Metadata = { title: 'Bakong KHQR guide' };

const STEPS = [
  ['Checkout', 'The customer chooses Bakong KHQR. Our server works out the total and saves the order.'],
  ['Show the QR', 'Our server makes the KHQR. The customer scans it with any bank app.'],
  ['Check', 'Our server asks Bakong with the md5. The account, currency and amount must be right.'],
  ['Success', 'The customer sees the Success page, and the cart is emptied.'],
];

export default function BakongDocs() {
  const flow = (
    <>
      <h3>Payment flow on this website</h3>
      <ol className="flow">{STEPS.map(([title, text]) => <li key={title}><strong>{title}</strong><span>{text}</span></li>)}</ol>
    </>
  );
  return <GuidePage guide="Bakong" after={{ 'what-bakong-is': flow }} />;
}
