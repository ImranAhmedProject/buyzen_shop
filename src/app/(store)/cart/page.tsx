import { CartView } from '@/features/cart/CartView';

export const metadata = { title: 'কার্ট', robots: { index: false } };

export default function CartPage() {
  return <CartView />;
}
