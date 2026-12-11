import { CheckoutForm } from '@/components/CheckoutForm';
import { shopBakongMode } from '@/lib/bakongShop';

export default async function Checkout({ searchParams }: { searchParams: Promise<{ cancelled?: string }> }) {
  return <CheckoutForm cancelled={!!(await searchParams).cancelled} bakong={shopBakongMode() !== 'off'} />;
}
