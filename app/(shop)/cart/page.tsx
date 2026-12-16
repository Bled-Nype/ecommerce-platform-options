'use client';
import Link from 'next/link';
import { useCart } from '@/components/CartProvider';
import { money } from '@/lib/format';
import { SHIPPING_CENTS } from '@/lib/config';

export default function CartPage() {
  const { lines, total, ready, setQty, remove } = useCart();
  if (!ready) return <div className="wrap page" />;
  if (lines.length === 0)
    return (
      <div className="wrap page">
        <h1>Your cart</h1>
        <p className="muted">Your cart is empty.</p>
        <Link href="/#collection" className="btn primary">Explore the collection</Link>
      </div>
    );
  return (
    <div className="wrap page" style={{ maxWidth: 820 }}>
      <h1>Your cart</h1>
      <div className="lines">
        {lines.map((l) => (
          <div className="line" key={l.id}>
            {l.image_url ? <img className="thumb" src={l.image_url} alt="" /> : <div className="thumb" />}
            <div>
              <div className="nm">{l.name}</div>
              <div className="muted">{money(l.price_cents)}</div>
              <div className="qty">
                <button onClick={() => setQty(l.id, l.qty - 1)} aria-label="Fewer">−</button>
                <span>{l.qty}</span>
                <button onClick={() => setQty(l.id, l.qty + 1)} aria-label="More" disabled={l.qty >= l.max}>+</button>
                <button onClick={() => remove(l.id)}>Remove</button>
              </div>
            </div>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 24 }}>{money(l.price_cents * l.qty)}</div>
          </div>
        ))}
        <div className="sumrow"><span>Subtotal</span><span>{money(total)}</span></div>
        <div className="sumrow"><span>Shipping</span><span>{money(SHIPPING_CENTS)} for delivery, free for pickup</span></div>
      </div>
      <p className="muted">Pay in cash when your order arrives. Prices are confirmed again when you place the order.</p>
      <Link href="/checkout" className="btn primary">Checkout</Link>
    </div>
  );
}
