import Link from 'next/link';
import { adminClient } from '@/lib/supabase/admin';
import { money, SOURCE_LABELS, STATUSES, STATUS_LABELS, type Order } from '@/lib/format';

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; q?: string; source?: string }>;
}) {
  const { status = '', q = '', source = '' } = await searchParams;
  let query = adminClient().from('orders').select('*').order('created_at', { ascending: false }).limit(300);
  if (STATUSES.includes(status)) query = query.eq('status', status);
  if (SOURCE_LABELS[source]) query = query.eq('source', source);
  const { data } = await query;
  const term = q.trim().toLowerCase();
  const orders = ((data ?? []) as Order[]).filter(
    (o) =>
      !term ||
      o.customer_name.toLowerCase().includes(term) ||
      (o.phone ?? '').includes(term) ||
      (o.source_ref ?? '').toLowerCase().includes(term) ||
      String(o.number) === term.replace('#', '')
  );

  return (
    <>
      <h1>Orders</h1>
      <div className="toolbar">
        <Link className={`chip ${!status ? 'on' : ''}`} href={`/admin/orders${source ? `?source=${source}` : ''}`}>All</Link>
        {STATUSES.map((s) => (
          <Link key={s} className={`chip ${status === s ? 'on' : ''}`} href={`/admin/orders?status=${s}${source ? `&source=${source}` : ''}`}>{STATUS_LABELS[s]}</Link>
        ))}
        <form action="/admin/orders">
          {status && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} placeholder="Name, phone or #" />
          <button className="btn sm">Search</button>
        </form>
      </div>
      <div className="toolbar">
        <span className="muted">From:</span>
        <Link className={`chip ${!source ? 'on' : ''}`} href={`/admin/orders${status ? `?status=${status}` : ''}`}>Everywhere</Link>
        {Object.entries(SOURCE_LABELS).map(([k, v]) => (
          <Link key={k} className={`chip ${source === k ? 'on' : ''}`} href={`/admin/orders?source=${k}${status ? `&status=${status}` : ''}`}>{v}</Link>
        ))}
      </div>
      <div className="tablewrap">
        <table>
          <thead><tr><th>#</th><th>Customer</th><th>Source</th><th>Total</th><th>Status</th><th>Cash</th><th>Placed</th></tr></thead>
          <tbody>
            {orders.map((o) => (
              <tr key={o.id}>
                <td><Link href={`/admin/orders/${o.id}`}>#{o.number}</Link></td>
                <td>{o.customer_name}<br /><span className="muted">{o.phone || o.source_ref || ''}</span></td>
                <td>{SOURCE_LABELS[o.source] ?? o.source}<br /><span className="muted">{o.delivery_method === 'pickup' ? 'Pickup' : `Delivery${o.city ? ' · ' + o.city : ''}`}</span></td>
                <td>{money(o.total_cents)}</td>
                <td><span className={`pill ${o.status}`}>{STATUS_LABELS[o.status]}</span></td>
                <td>{o.cash_collected ? 'Collected' : '—'}</td>
                <td>{new Date(o.created_at).toLocaleString()}</td>
              </tr>
            ))}
            {orders.length === 0 && <tr><td colSpan={7} className="muted">No orders found.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
