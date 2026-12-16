import Link from 'next/link';
import { adminClient } from '@/lib/supabase/admin';
import { money, SOURCE_LABELS, STATUS_LABELS, type Order, type OrderItem, type Product } from '@/lib/format';
import { blockedProducts, loadInventory, materialAlerts } from '@/lib/inventory';

export default async function Dashboard() {
  const db = adminClient();
  const [{ data: orders }, { data: items }, { count: lowStock }, inv, { data: prods }] = await Promise.all([
    db.from('orders').select('*').order('created_at', { ascending: false }),
    db.from('order_items').select('name, qty, price_cents, order_id'),
    db.from('products').select('id', { count: 'exact', head: true }).eq('in_stock', false).eq('active', true),
    loadInventory(db),
    db.from('products').select('*'),
  ]);
  const alerts = materialAlerts(inv);
  const blocked = blockedProducts((prods ?? []) as Product[], inv);
  const all = (orders ?? []) as Order[];
  const live = all.filter((o) => o.status !== 'cancelled');
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const today = live.filter((o) => new Date(o.created_at) >= startOfDay);
  const newCount = all.filter((o) => o.status === 'new').length;
  const toCollect = live.filter((o) => !o.cash_collected).reduce((n, o) => n + o.total_cents, 0);
  const collected = live.filter((o) => o.cash_collected).reduce((n, o) => n + o.total_cents, 0);
  const collectedToday = today.filter((o) => o.cash_collected).reduce((n, o) => n + o.total_cents, 0);

  const website = live.filter((o) => o.source === 'website');
  const manual = live.filter((o) => o.source !== 'website');
  const sum = (l: Order[]) => l.reduce((n, o) => n + o.total_cents, 0);

  const liveIds = new Set(live.map((o) => o.id));
  const best = new Map<string, number>();
  for (const i of (items ?? []) as OrderItem[]) {
    if (liveIds.has(i.order_id)) best.set(i.name, (best.get(i.name) ?? 0) + i.qty);
  }
  const top = [...best.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <>
      <h1>Overview</h1>
      {(alerts.length > 0 || blocked.length > 0) && (
        <div className="alertbox">
          <b>Needs attention</b>
          <ul>
            {blocked.map((b) => (
              <li key={b.product.id}><b>{b.product.name}</b> can’t be made: buy <b>{b.shortBy} more {b.limiting.name}{b.limiting.color ? ` (${b.limiting.color})` : ''}</b>. It shows as sold out in the shop.</li>
            ))}
            {alerts.map((a) => (
              <li key={a.material.id}>
                <b>{a.material.name}{a.material.color ? ` (${a.material.color})` : ''}</b>:{' '}
                {a.level === 'short' ? `short by ${-a.material.on_hand}, buy more` : a.level === 'out' ? 'none left, buy more' : `only ${a.material.on_hand} left, time to buy more`}
              </li>
            ))}
          </ul>
          <Link href="/admin/inventory" className="btn sm">Open stock</Link>
        </div>
      )}
      <div className="stats">
        <div className="stat"><span className="muted">New orders</span><b>{newCount}</b></div>
        <div className="stat"><span className="muted">Orders today</span><b>{today.length}</b></div>
        <div className="stat"><span className="muted">Cash collected today</span><b>{money(collectedToday)}</b></div>
        <div className="stat"><span className="muted">Cash still to collect</span><b>{money(toCollect)}</b></div>
        <div className="stat"><span className="muted">Cash collected, all time</span><b>{money(collected)}</b></div>
        <div className="stat"><span className="muted">Website sales</span><b>{money(sum(website))}</b><span className="muted">{website.length} orders</span></div>
        <div className="stat"><span className="muted">Manual sales (Instagram, WhatsApp…)</span><b>{money(sum(manual))}</b><span className="muted">{manual.length} sales · <Link href="/admin/sales/new">add one</Link></span></div>
        <div className="stat"><span className="muted">Switched-off products</span><b>{lowStock ?? 0}</b></div>
      </div>

      <h2>Latest orders</h2>
      <div className="tablewrap">
        <table>
          <thead><tr><th>#</th><th>Customer</th><th>From</th><th>Total</th><th>Status</th><th>Cash</th><th>Placed</th></tr></thead>
          <tbody>
            {all.slice(0, 8).map((o) => (
              <tr key={o.id}>
                <td><Link href={`/admin/orders/${o.id}`}>#{o.number}</Link></td>
                <td>{o.customer_name}</td>
                <td>{SOURCE_LABELS[o.source] ?? o.source}</td>
                <td>{money(o.total_cents)}</td>
                <td><span className={`pill ${o.status}`}>{STATUS_LABELS[o.status]}</span></td>
                <td>{o.cash_collected ? 'Collected' : '—'}</td>
                <td>{new Date(o.created_at).toLocaleString()}</td>
              </tr>
            ))}
            {all.length === 0 && <tr><td colSpan={7} className="muted">No orders yet.</td></tr>}
          </tbody>
        </table>
      </div>

      <h2>Best sellers</h2>
      {top.length === 0 ? <p className="muted">Nothing sold yet.</p> : (
        <table><tbody>{top.map(([n, q]) => <tr key={n}><td>{n}</td><td>{q} sold</td></tr>)}</tbody></table>
      )}
    </>
  );
}
