'use client';
import Link from 'next/link';
import { useCart } from '@/components/CartProvider';
import { money } from '@/lib/format';
import { SHIPPING_CENTS } from '@/lib/config';
import { T, useLang } from '@/components/I18n';

export default function CartPage() {
  const { lines, total, ready, setQty, remove } = useCart();
  const { t } = useLang();
  if (!ready) return <div className="wrap page" />;
  if (lines.length === 0)
    return (
      <div className="wrap page">
        <h1><T>Your cart</T></h1>
        <p className="muted"><T>Your cart is empty.</T></p>
        <Link href="/#collection" className="btn primary"><T>Explore the collection</T></Link>
      </div>
    );
  return (
    <div className="wrap page" style={{ maxWidth: 820 }}>
      <h1><T>Your cart</T></h1>
      <div className="lines">
        {lines.map((l) => (
          <div className="line" key={l.id}>
            {l.image_url ? <img className="thumb" src={l.image_url} alt="" /> : <div className="thumb" />}
            <div>
              <div className="nm">{l.name}</div>
              <div className="muted">{money(l.price_cents)}</div>
              <div className="qty">
                <button onClick={() => setQty(l.id, l.qty - 1)} aria-label={t('Fewer')}>−</button>
                <span>{l.qty}</span>
                <button onClick={() => setQty(l.id, l.qty + 1)} aria-label={t('More')} disabled={l.qty >= l.max}>+</button>
                <button onClick={() => remove(l.id)}><T>Remove</T></button>
              </div>
            </div>
            <div style={{ fontFamily: 'var(--serif)', fontSize: 24 }}>{money(l.price_cents * l.qty)}</div>
          </div>
        ))}
        <div className="sumrow"><span><T>Subtotal</T></span><span>{money(total)}</span></div>
        <div className="sumrow"><span><T>Shipping</T></span><span><T vars={{ price: money(SHIPPING_CENTS) }}>{'{price} for delivery, free for pickup'}</T></span></div>
      </div>
      <p className="muted"><T>Pay in cash when your order arrives. Prices are confirmed again when you place the order.</T></p>
      <Link href="/checkout" className="btn primary"><T>Checkout</T></Link>
    </div>
  );
}
