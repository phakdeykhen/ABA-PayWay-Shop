import type { Currency } from './payway';

/** Change the shop here: name, currency and products. Prices are always read from this file on the server. */
export const SHOP = { name: 'Fong Coffee', currency: 'USD' as Currency };

export interface Product { id: string; name: string; note: string; price: number; art: 'bag' | 'dripper' | 'cup' | 'tumbler' | 'tea' | 'box' }
export const PRODUCTS: Product[] = [
  { id: 'beans-mondulkiri', name: 'Mondulkiri Beans', note: '250 g, medium roast', price: 8.5, art: 'bag' },
  { id: 'beans-ratanakiri', name: 'Ratanakiri Beans', note: '250 g, dark roast', price: 9, art: 'bag' },
  { id: 'dripper', name: 'Ceramic Dripper', note: 'For 1 to 2 cups', price: 14, art: 'dripper' },
  { id: 'cup', name: 'Stoneware Cup', note: '220 ml', price: 6.5, art: 'cup' },
  { id: 'tumbler', name: 'Steel Tumbler', note: '450 ml', price: 18, art: 'tumbler' },
  { id: 'tea', name: 'Jasmine Tea', note: '20 bags', price: 0.5, art: 'tea' },
];

export const money = (amount: number, currency: string = SHOP.currency) =>
  currency === 'KHR' ? `${Math.round(amount).toLocaleString('en-US')} ៛` : `$${amount.toFixed(2)}`;
/** The amount as ABA's guideline writes it on the KHQR card: "$ 12.50". */
export const khqrMoney = (amount: string, currency: string) => money(Number(amount), currency).replace('$', '$ ');
export const MAX_QUANTITY = 20;
