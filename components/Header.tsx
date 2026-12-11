'use client';
import Link from 'next/link';
import { SHOP } from '@/lib/shop';
import { cartCount, useCart } from './cart';

export function Header() {
  const count = cartCount(useCart());
  return (
    <header className="header">
      <Link href="/" className="brand">{SHOP.name}</Link>
      <nav>
        <Link href="/">Shop</Link>
        <Link href="/docs">Docs</Link>
        <Link href="/checkout">Cart<span className="count">{count}</span></Link>
      </nav>
    </header>
  );
}
