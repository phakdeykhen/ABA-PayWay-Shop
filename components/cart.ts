'use client';
import { useSyncExternalStore } from 'react';
import { MAX_QUANTITY, PRODUCTS } from '@/lib/shop';

/** The cart lives in the visitor's browser: { productId: quantity }. */
export type Cart = Record<string, number>;
const KEY = 'shop-cart', EMPTY: Cart = {};
const listeners = new Set<() => void>();
let cached: Cart = EMPTY, cachedText = '';

function read(): Cart {
  let text = '';
  try { text = localStorage.getItem(KEY) || ''; } catch { return cached; }
  if (text === cachedText) return cached;
  cachedText = text;
  try {
    const saved = JSON.parse(text || '{}');
    cached = Object.fromEntries(PRODUCTS.flatMap((p) => {
      const n = Number(saved[p.id]);
      return Number.isInteger(n) && n > 0 ? [[p.id, Math.min(n, MAX_QUANTITY)]] : [];
    }));
  } catch { cached = EMPTY; }
  return cached;
}
function write(cart: Cart) {
  cached = cart; cachedText = JSON.stringify(cart);
  try { localStorage.setItem(KEY, cachedText); } catch { /* private window: the cart lasts until the tab closes */ }
  listeners.forEach((listener) => listener());
}
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => { listeners.delete(listener); window.removeEventListener('storage', listener); };
};

export const useCart = () => useSyncExternalStore(subscribe, read, () => EMPTY);
export const setQuantity = (id: string, quantity: number) => {
  const { [id]: _old, ...rest } = read();
  write(quantity > 0 ? { ...rest, [id]: Math.min(quantity, MAX_QUANTITY) } : rest);
};
export const addToCart = (id: string) => setQuantity(id, (read()[id] || 0) + 1);
export const clearCart = () => write({});
export const cartLines = (cart: Cart) => PRODUCTS.filter((p) => cart[p.id]).map((product) => ({ product, quantity: cart[product.id] }));
export const cartTotal = (cart: Cart) => cartLines(cart).reduce((sum, line) => sum + line.product.price * line.quantity, 0);
export const cartCount = (cart: Cart) => Object.values(cart).reduce((sum, n) => sum + n, 0);
