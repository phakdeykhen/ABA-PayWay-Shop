import type { Metadata, Viewport } from 'next';
import { connection } from 'next/server';
import { Header } from '@/components/Header';
import { paywayMode } from '@/lib/payway';
import { SHOP } from '@/lib/shop';
import './globals.css';

export const metadata: Metadata = { title: SHOP.name, description: `Coffee, tea and brewing tools from ${SHOP.name}` };
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default async function Layout({ children }: { children: React.ReactNode }) {
  await connection(); // read PAYWAY_MODE on each visit, not once at build time
  const mode = paywayMode();
  return (
    <html lang="en">
      <body>
        {mode !== 'production' && <p className="testBar">{mode === 'demo' ? 'Demo shop: no real payment' : 'ABA sandbox: test money only'}</p>}
        <Header />
        <main>{children}</main>
        <footer className="footer">
          <span>© {SHOP.name}</span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="accept">We accept: <img src="/payway/we-accept.png" alt="ABA, KHQR, Visa, Mastercard, UnionPay, JCB" /></span>
        </footer>
      </body>
    </html>
  );
}
