'use client';
import { money, PRODUCTS } from '@/lib/shop';
import { addToCart, setQuantity, useCart } from './cart';
import { ProductArt } from './ProductArt';

export function ProductGrid() {
  const cart = useCart();
  return (
    <ul className="grid">
      {PRODUCTS.map((product) => (
        <li key={product.id} className="product">
          <ProductArt product={product} className="art" />
          <h2>{product.name}</h2>
          <p className="muted">{product.note}</p>
          <div className="buy">
            <strong>{money(product.price)}</strong>
            {cart[product.id]
              ? <Stepper name={product.name} quantity={cart[product.id]} onChange={(n) => setQuantity(product.id, n)} />
              : <button className="button small" onClick={() => addToCart(product.id)} aria-label={`Add ${product.name} to cart`}>Add to cart</button>}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Stepper({ name, quantity, onChange }: { name: string; quantity: number; onChange: (quantity: number) => void }) {
  return (
    <div className="stepper">
      <button type="button" onClick={() => onChange(quantity - 1)} aria-label={`One less ${name}`}>−</button>
      <span aria-live="polite">{quantity}</span>
      <button type="button" onClick={() => onChange(quantity + 1)} aria-label={`One more ${name}`}>+</button>
    </div>
  );
}
