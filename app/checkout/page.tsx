import { CheckoutForm } from '@/components/CheckoutForm';

export default async function Checkout({ searchParams }: { searchParams: Promise<{ cancelled?: string }> }) {
  return <CheckoutForm cancelled={!!(await searchParams).cancelled} />;
}
