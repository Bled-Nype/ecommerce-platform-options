import { notFound } from 'next/navigation';
import Link from 'next/link';
import { adminClient } from '@/lib/supabase/admin';
import ClearCart from '@/components/ClearCart';
import { money, STATUS_LABELS, type Order, type OrderItem } from '@/lib/format';
import { countryByCode } from '@/lib/validate';
import { T } from '@/components/I18n';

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
      <span className="eyebrow"><T>Order</T> #{o.number}</span>
      <h1 style={{ marginTop: 12 }}><T vars={{ name: o.customer_name.split(' ')[0] }}>{'Thank you, {name}.'}</T></h1>
      <div className="ok">
        <T vars={{ phone: o.phone ?? '', email: o.email ?? '' }}>{'Your order has been received. We will call you on {phone} to confirm, and we have emailed a copy to {email}.'}</T>
      </div>
      <div className="lines">
        {list.map((i) => (
          <div key={i.id} className="line" style={{ gridTemplateColumns: '1fr auto' }}>
            <span className="nm">{i.qty} × {i.name}</span>
            <span>{money(i.qty * i.price_cents)}</span>
          </div>
        ))}
        <div className="sumrow"><span><T>Subtotal</T></span><span>{money(subtotal)}</span></div>
        <div className="sumrow"><span><T>{o.delivery_method === 'pickup' ? 'Pickup' : 'Shipping'}</T></span><span>{o.shipping_cents ? money(o.shipping_cents) : <T>Free</T>}</span></div>
        <div className="totalrow"><span><T>Pay in cash</T></span><span>{money(o.total_cents)}</span></div>
      </div>
      <p className="muted">
        <T>Status:</T> <b style={{ color: 'var(--fg)' }}><T>{STATUS_LABELS[o.status] ?? o.status}</T></b> ·{' '}
        {o.delivery_method === 'pickup'
          ? <T>Pickup</T>
          : <><T>Delivery to</T> {o.address}, {o.city}, <T>{countryByCode(o.country)?.name ?? o.country ?? ''}</T></>}
      </p>
      <Link href="/" className="btn"><T>Back to the collection</T></Link>
    </div>
  );
}
