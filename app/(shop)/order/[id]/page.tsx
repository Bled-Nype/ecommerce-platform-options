import { notFound } from 'next/navigation';
import Link from 'next/link';
import { adminClient } from '@/lib/supabase/admin';
import ClearCart from '@/components/ClearCart';
import { money, STATUS_LABELS, type Order, type OrderItem } from '@/lib/format';
import { countryByCode } from '@/lib/validate';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Order received', robots: { index: false } };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = adminClient();
  const { data: order } = await db.from('orders').select('*').eq('id', id).maybeSingle();
  if (!order) notFound();
  const o = order as Order;
  const { data: items } = await db.from('order_items').select('*').eq('order_id', id);
  const list = (items ?? []) as OrderItem[];
  const subtotal = list.reduce((n, i) => n + i.qty * i.price_cents, 0);

  return (
    <div className="wrap page" style={{ maxWidth: 760 }}>
      <ClearCart />
      <span className="eyebrow">Order #{o.number}</span>
      <h1 style={{ marginTop: 12 }}>Thank you, {o.customer_name.split(' ')[0]}.</h1>
      <div className="ok">
        Your order has been received. We will call you on {o.phone} to confirm, and we have emailed a copy to {o.email}.
      </div>
      <div className="lines">
        {list.map((i) => (
          <div key={i.id} className="line" style={{ gridTemplateColumns: '1fr auto' }}>
            <span className="nm">{i.qty} × {i.name}</span>
            <span>{money(i.qty * i.price_cents)}</span>
          </div>
        ))}
        <div className="sumrow"><span>Subtotal</span><span>{money(subtotal)}</span></div>
        <div className="sumrow"><span>{o.delivery_method === 'pickup' ? 'Pickup' : 'Shipping'}</span><span>{o.shipping_cents ? money(o.shipping_cents) : 'Free'}</span></div>
        <div className="totalrow"><span>Pay in cash</span><span>{money(o.total_cents)}</span></div>
      </div>
      <p className="muted">
        Status: <b style={{ color: 'var(--fg)' }}>{STATUS_LABELS[o.status] ?? o.status}</b> ·{' '}
        {o.delivery_method === 'pickup'
          ? 'Pickup'
          : `Delivery to ${o.address}, ${o.city}, ${countryByCode(o.country)?.name ?? o.country}`}
      </p>
      <Link href="/" className="btn">Back to the collection</Link>
    </div>
  );
}
