'use client';
import Link from 'next/link';
import { useCart } from './CartProvider';
import { T } from './I18n';

export default function CartLink() {
  const { count } = useCart();
  return (
    <Link href="/cart" className="cartlink">
      <T>Cart</T>{count > 0 && <span className="badge">{count}</span>}
    </Link>
  );
}
