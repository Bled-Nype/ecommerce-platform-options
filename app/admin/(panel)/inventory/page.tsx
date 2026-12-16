import Link from 'next/link';
import { adminClient } from '@/lib/supabase/admin';
import { blockedProducts, capacityOf, loadInventory, materialAlerts } from '@/lib/inventory';
import { MOVEMENT_LABELS, fromCents, money, type Product, type StockMovement } from '@/lib/format';
import { countMaterial, createMaterial, deleteMaterial, purchaseMaterial, updateMaterial } from '../../actions';

export const metadata = { title: 'Stock' };

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ msg?: string; err?: string }> }) {
  const { msg, err } = await searchParams;
  const db = adminClient();
  const [inv, { data: prods }, { data: mv }] = await Promise.all([
    loadInventory(db),
    db.from('products').select('*').order('sort_order', { ascending: true }),
    db.from('stock_movements').select('*').order('created_at', { ascending: false }).limit(40),
  ]);
  const products = (prods ?? []) as Product[];
  const movements = (mv ?? []) as StockMovement[];
  const alerts = materialAlerts(inv);
  const blocked = blockedProducts(products, inv);
  const usedBy = (mid: string) => inv.recipes.filter((r) => r.material_id === mid).map((r) => ({ p: products.find((p) => p.id === r.product_id), qty: r.qty })).filter((x) => x.p);
  const withRecipe = products.filter((p) => inv.recipes.some((r) => r.product_id === p.id));
  const label = (m: { name: string; color: string }) => (m.color ? `${m.name} (${m.color})` : m.name);

  return (
    <>
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0 }}>Stock</h1>
        <a href="#new-material" className="btn primary">+ Add material</a>
      </div>
      {msg && <div className="ok">{msg}</div>}
      {err && <div className="err">{err}</div>}

      {(alerts.length > 0 || blocked.length > 0) && (
        <div className="alertbox">
          <b>Needs attention</b>
          <ul>
            {blocked.map((b) => (
              <li key={b.product.id}>
                <b>{b.product.name}</b> can’t be made right now: it needs {b.perPiece} × {label(b.limiting)}, you have {Math.max(0, b.limiting.on_hand)}.{' '}
                <b>Buy {b.shortBy} more</b> to put it back on sale. The shop already shows it as sold out.
              </li>
            ))}
            {alerts.map((a) => (
              <li key={a.material.id}>
                <b>{label(a.material)}</b>:{' '}
                {a.level === 'short' ? <>short by {-a.material.on_hand} (recorded sales used more than you had). <b>Buy {-a.material.on_hand} or more.</b></> : a.level === 'out' ? <>none left. <b>Buy more.</b></> : <>only {a.material.on_hand} left (alert at {a.material.low_threshold}). <b>Time to buy more.</b></>}
              </li>
            ))}
          </ul>
        </div>
      )}

      {withRecipe.length > 0 && (
        <>
          <h2>What you can make now</h2>
          <div className="tablewrap">
            <table>
              <thead><tr><th>Piece</th><th>Can make</th><th>Runs out first</th></tr></thead>
              <tbody>
                {withRecipe.map((p) => {
                  const c = capacityOf(p, inv);
                  return (
                    <tr key={p.id}>
                      <td><Link href={`/admin/products/${p.id}`}>{p.name}</Link> <span className="muted">{p.subtitle}</span></td>
                      <td>{c.max === 0 ? <span className="pill cancelled">0, sold out in shop</span> : <b>{c.max}</b>}</td>
                      <td>{c.limiting ? label(c.limiting) : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      <h2>Materials</h2>
      {inv.materials.length === 0 ? (
        <p className="muted">No materials yet. Add your glass blocks (for example “Clear diamond block” with its colour and how many you have), then open a product and list what one piece needs.</p>
      ) : (
        <div className="tablewrap">
          <table>
            <thead><tr><th>Material</th><th>In stock</th><th>Alert at</th><th>Cost each</th><th>Used in</th><th></th></tr></thead>
            <tbody>
              {inv.materials.map((m) => {
                const level = m.on_hand < 0 ? 'cancelled' : m.on_hand === 0 ? 'cancelled' : m.low_threshold > 0 && m.on_hand <= m.low_threshold ? 'new' : 'delivered';
                const used = usedBy(m.id);
                return (
                  <tr key={m.id} id={`m-${m.id}`}>
                    <td><b>{m.name}</b>{m.color && <><br /><span className="muted">{m.color}</span></>}</td>
                    <td>
                      <span className={`pill ${level}`}>{m.on_hand < 0 ? `short by ${-m.on_hand}` : `${m.on_hand} ${m.unit}`}</span>
                    </td>
                    <td>{m.low_threshold > 0 ? m.low_threshold : <span className="muted">—</span>}</td>
                    <td>{m.unit_cost_cents != null ? money(m.unit_cost_cents) : <span className="muted">—</span>}</td>
                    <td>{used.length ? used.map((u) => `${u.p!.name} ×${u.qty}`).join(', ') : <span className="muted">no product yet</span>}</td>
                    <td>
                      <details className="more">
                        <summary className="btn sm">Update</summary>
                        <div className="panel">
                          <form action={purchaseMaterial} className="mini">
                            <b>I bought more</b>
                            <input type="hidden" name="id" value={m.id} />
                            <input name="qty" inputMode="numeric" placeholder="How many" required />
                            <input name="unit_cost" inputMode="decimal" placeholder="Cost each (optional)" />
                            <input name="note" placeholder="Note, e.g. supplier (optional)" />
                            <button className="btn sm primary">Add to stock</button>
                          </form>
                          <form action={countMaterial} className="mini">
                            <b>I counted them</b>
                            <input type="hidden" name="id" value={m.id} />
                            <input name="count" inputMode="numeric" placeholder="Exact number on the shelf" required />
                            <button className="btn sm">Set count</button>
                          </form>
                          <form action={updateMaterial} className="mini">
                            <b>Details</b>
                            <input type="hidden" name="id" value={m.id} />
                            <input name="name" defaultValue={m.name} required placeholder="Name" />
                            <input name="color" defaultValue={m.color} placeholder="Colour" />
                            <input name="unit" defaultValue={m.unit} placeholder="Unit (blocks)" />
                            <input name="low_threshold" defaultValue={m.low_threshold} inputMode="numeric" placeholder="Alert when at or below" />
                            <input name="unit_cost" defaultValue={fromCents(m.unit_cost_cents)} inputMode="decimal" placeholder="Cost each" />
                            <input name="notes" defaultValue={m.notes} placeholder="Notes" />
                            <button className="btn sm">Save details</button>
                          </form>
                          <form action={deleteMaterial} className="mini">
                            <input type="hidden" name="id" value={m.id} />
                            <button className="btn sm danger">Delete material</button>
                          </form>
                        </div>
                      </details>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <h2 id="new-material">Add a material</h2>
      <form action={createMaterial} className="form">
        <div className="row">
          <div><label>Name</label><input name="name" required placeholder="Clear diamond block" /></div>
          <div><label>Colour / type</label><input name="color" placeholder="Clear, ruby red, green…" /></div>
          <div><label>Unit</label><input name="unit" placeholder="blocks" defaultValue="blocks" /></div>
        </div>
        <div className="row">
          <div><label>How many you have now</label><input name="on_hand" inputMode="numeric" defaultValue="0" /></div>
          <div><label>Alert me when at or below</label><input name="low_threshold" inputMode="numeric" defaultValue="0" /></div>
          <div><label>Cost each (optional)</label><input name="unit_cost" inputMode="decimal" /></div>
        </div>
        <label>Notes (optional)</label>
        <input name="notes" placeholder="Supplier, size, anything useful" />
        <button className="btn primary" style={{ marginTop: 18 }}>Add material</button>
      </form>

      <h2>Recent changes</h2>
      <div className="tablewrap">
        <table>
          <thead><tr><th>When</th><th>Material</th><th>Change</th><th>Now</th><th>Why</th></tr></thead>
          <tbody>
            {movements.map((x) => {
              const m = inv.byId.get(x.material_id);
              return (
                <tr key={x.id}>
                  <td>{new Date(x.created_at).toLocaleString()}</td>
                  <td>{m ? label(m) : '—'}</td>
                  <td style={{ color: x.change < 0 ? 'var(--danger)' : 'var(--ok)', fontWeight: 600 }}>{x.change > 0 ? '+' : ''}{x.change}</td>
                  <td>{x.balance}</td>
                  <td>{MOVEMENT_LABELS[x.reason] ?? x.reason}{x.order_id && <> · <Link href={`/admin/orders/${x.order_id}`}>order</Link></>}{x.note && <span className="muted"> · {x.note}</span>}</td>
                </tr>
              );
            })}
            {movements.length === 0 && <tr><td colSpan={5} className="muted">Nothing yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
