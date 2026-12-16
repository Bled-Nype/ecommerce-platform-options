import { notFound } from 'next/navigation';
import Link from 'next/link';
import { adminClient } from '@/lib/supabase/admin';
import { money, SOURCE_LABELS, STATUSES, STATUS_LABELS, type Order, type OrderItem } from '@/lib/format';
import { countryByCode } from '@/lib/validate';
import { setCashCollected, setOrderStatus } from '../../../actions';

export default async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const db = adminClient();
  const { data } = await db.from('orders').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  const o = data as Order;
  const { data: items } = await db.from('order_items').select('*').eq('order_id', id);
  const wa = (o.phone ?? '').replace(/\D/g, '');

  return (
    <>
      <p><Link href="/admin/orders">← All orders</Link></p>
      <h1>Order #{o.number} <span className={`pill ${o.status}`}>{STATUS_LABELS[o.status]}</span></h1>
      <p className="muted">{new Date(o.created_at).toLocaleString()}</p>

      <div className="form">
        <p><b>{o.customer_name}</b> <span className="pill">{SOURCE_LABELS[o.source] ?? o.source}</span>{o.source_ref && <span className="muted"> {o.source_ref}</span>}</p>
        <p>
          {o.phone && <><a className="btn sm" href={`tel:${o.phone}`}>Call {o.phone}</a>{' '}</>}
          {wa && <a className="btn sm" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
          {o.email && <> <a className="btn sm" href={`mailto:${o.email}`}>{o.email}</a></>}
          {!o.phone && !o.email && <span className="muted">No phone or email saved.</span>}
        </p>
        <p>{o.delivery_method === 'pickup' ? <b>Pickup</b> : <><b>Delivery:</b> <span style={{ whiteSpace: 'pre-wrap' }}>{[o.address, o.city, countryByCode(o.country)?.name].filter(Boolean).join(', ')}</span></>}</p>
        {o.notes && <p><b>Notes:</b> <span style={{ whiteSpace: 'pre-wrap' }}>{o.notes}</span></p>}
      </div>

      <h2>Items</h2>
      <table>
        <thead><tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead>
        <tbody>
          {((items ?? []) as OrderItem[]).map((i) => (
            <tr key={i.id}><td>{i.name}</td><td>{i.qty}</td><td>{money(i.price_cents)}</td><td>{money(i.qty * i.price_cents)}</td></tr>
          ))}
          <tr><td colSpan={3}>{o.delivery_method === 'pickup' ? 'Pickup' : 'Shipping'}</td><td>{o.shipping_cents ? money(o.shipping_cents) : 'Free'}</td></tr>
          <tr><td colSpan={3}><b>Total (cash)</b></td><td><b>{money(o.total_cents)}</b></td></tr>
        </tbody>
      </table>

      <h2>Update</h2>
      <div className="toolbar">
        <form action={setOrderStatus}>
          <input type="hidden" name="id" value={o.id} />
          <select name="status" defaultValue={o.status}>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
          <button className="btn primary sm">Save status</button>
        </form>
        <form action={setCashCollected}>
          <input type="hidden" name="id" value={o.id} />
          <input type="hidden" name="value" value={String(!o.cash_collected)} />
          <button className="btn sm">{o.cash_collected ? 'Mark cash NOT collected' : 'Mark cash collected'}</button>
        </form>
      </div>
      <p className="muted">Cash: {o.cash_collected ? 'collected ✓' : 'not collected yet'}{o.stock_restored && ' · cancelled: materials were put back in stock'}</p>
    </>
  );
}
