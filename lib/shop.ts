import type { Currency } from './payway';

/** Change the shop here: name, currency and products. Prices are always read from this file on the server. */
export const SHOP = { name: 'Fong Coffee', currency: 'USD' as Currency };

export interface Product { id: string; name: string; note: string; price: number; art: 'bag' | 'dripper' | 'cup' | 'tumbler' | 'tea' | 'box'; tint: string }
export const PRODUCTS: Product[] = [
  { id: 'beans-mondulkiri', name: 'Mondulkiri Beans', note: '250 g, medium roast', price: 8.5, art: 'bag', tint: '#E9D8C3' },
  { id: 'beans-ratanakiri', name: 'Ratanakiri Beans', note: '250 g, dark roast', price: 9, art: 'bag', tint: '#D9C9E0' },
  { id: 'dripper', name: 'Ceramic Dripper', note: 'For 1 to 2 cups', price: 14, art: 'dripper', tint: '#CFE3DF' },
  { id: 'cup', name: 'Stoneware Cup', note: '220 ml', price: 6.5, art: 'cup', tint: '#F3D9CF' },
  { id: 'tumbler', name: 'Steel Tumbler', note: '450 ml', price: 18, art: 'tumbler', tint: '#CFDDEE' },
  { id: 'tea', name: 'Jasmine Tea', note: '20 bags', price: 0.5, art: 'tea', tint: '#E4E8C6' },
];

export const money = (amount: number, currency: string = SHOP.currency) =>
  currency === 'KHR' ? `${Math.round(amount).toLocaleString('en-US')} ៛` : `$${amount.toFixed(2)}`;
export const MAX_QUANTITY = 20;
