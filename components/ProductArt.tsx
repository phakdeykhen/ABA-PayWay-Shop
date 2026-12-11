import type { Product } from '@/lib/shop';

const SHAPES: Record<Product['art'], React.ReactNode> = {
  bag: <><path d="M34 34h52l6 64H28z" fill="#fff" /><path d="M34 34h52v-9H34z" /><path d="M34 34h52l6 64H28z" /><path d="M60 54c-9 5-9 19 0 25 9-6 9-20 0-25zM60 54v25" /></>,
  dripper: <><path d="M26 34h62L66 72H48z" fill="#fff" /><path d="M86 42c14 0 14 18-5 18M38 76h38M40 34l12 34M57 34v34M74 34 62 68" /><path d="M42 84h30v10a8 8 0 0 1-8 8H50a8 8 0 0 1-8-8z" fill="#fff" /></>,
  cup: <><path d="M28 44h54v24a22 22 0 0 1-22 22H50a22 22 0 0 1-22-22z" fill="#fff" /><path d="M82 50h6a11 11 0 0 1 0 22h-7M24 98h62M44 34c-4-6 4-8 0-14M58 34c-4-6 4-8 0-14" /></>,
  tumbler: <><path d="M40 34h40l-5 68H45z" fill="#fff" /><path d="M36 26h48v8H36zM42 54h36M43 70h34" /><path d="M64 26V14" /></>,
  tea: <><path d="M36 52h46v46H36z" fill="#fff" /><path d="M36 52 59 36l23 16M59 36V20h22" /><path d="M76 14h14v12H76zM59 64c-10 5-9 18 0 22 9-4 10-17 0-22zM59 68v18" /></>,
  box: <><path d="M26 46h68v50H26z" fill="#fff" /><path d="M22 34h76v12H22zM60 34v62M60 34c-18 0-18-18-6-16 6 1 6 10 6 16zm0 0c18 0 18-18 6-16-6 1-6 10-6 16z" /></>,
};

export function ProductArt({ product, className }: { product: Product; className?: string }) {
  return (
    <div className={className} style={{ background: product.tint }}>
      <svg viewBox="0 0 120 120" fill="none" stroke="#1C2B33" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{SHAPES[product.art]}</svg>
    </div>
  );
}
