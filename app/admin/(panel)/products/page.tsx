import Link from 'next/link';
import { adminClient } from '@/lib/supabase/admin';
import { fromCents, type Product } from '@/lib/format';
import { capacityOf, loadInventory } from '@/lib/inventory';
import { bulkPrice, quickUpdate, toggleProduct } from '../../actions';

export default async function ProductsAdmin() {
  const db = adminClient();
  const [{ data }, inv] = await Promise.all([db.from('products').select('*').order('sort_order', { ascending: true }).order('created_at', { ascending: true }), loadInventory(db)]);
  const products = (data ?? []) as Product[];
  const categories = [...new Set(products.map((p) => p.category).filter(Boolean))].sort();

  return (
    <>
      <div className="toolbar" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ margin: 0 }}>Products</h1>
        <Link href="/admin/products/new" className="btn primary">+ Add product</Link>
      </div>

      <div className="form" style={{ marginBottom: 16 }}>
        <b>Change many prices at once</b>
        <form action={bulkPrice} className="toolbar" style={{ marginTop: 8, marginBottom: 0 }}>
          <input name="percent" placeholder="e.g. 10 or -5" required style={{ width: 130 }} /> %
          <select name="category">
            <option value="">All products</option>
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button className="btn sm">Apply</button>
        </form>
        <span className="muted">Use a negative number to lower prices. Sale prices change too. Leave “stock” empty for made-to-order pieces; 0 marks a piece as sold out.</span>
      </div>

      <div className="tablewrap">
        <table>
          <thead><tr><th></th><th>Name</th><th>Price / Sale / Stock left</th><th>Can make / sell</th><th>Visible</th><th></th></tr></thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>{p.image_url ? <img className="thumbsm" src={p.image_url} alt="" /> : <div className="thumbsm" />}</td>
                <td><b>{p.name}</b><br /><span className="muted">{p.subtitle || p.category}</span></td>
                <td>
                  <form action={quickUpdate} className="inline">
                    <input type="hidden" name="id" value={p.id} />
                    <input name="price" defaultValue={fromCents(p.price_cents)} inputMode="decimal" aria-label="Price" />
                    <input name="sale_price" defaultValue={fromCents(p.sale_price_cents)} inputMode="decimal" placeholder="sale" aria-label="Sale price" />
                    <input name="stock" defaultValue={p.stock ?? ''} inputMode="numeric" placeholder="∞" aria-label="Stock left (empty = unlimited)" style={{ width: 64 }} />
                    <button className="btn sm">Save</button>
                  </form>
                </td>
                <td>
                  <form action={toggleProduct}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="field" value="in_stock" />
                    <input type="hidden" name="value" value={String(!p.in_stock)} />
                    <button className="btn sm" title="Switch availability on or off">{(() => { const c = capacityOf(p, inv).max; return !p.in_stock ? 'Switched off' : c === 0 ? 'Sold out' : c == null ? 'Made to order' : `${c} available`; })()}</button>
                  </form>
                </td>
                <td>
                  <form action={toggleProduct}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="field" value="active" />
                    <input type="hidden" name="value" value={String(!p.active)} />
                    <button className="btn sm">{p.active ? 'Shown' : 'Hidden'}</button>
                  </form>
                </td>
                <td><Link href={`/admin/products/${p.id}`} className="btn sm">Edit</Link></td>
              </tr>
            ))}
            {products.length === 0 && <tr><td colSpan={6} className="muted">No products yet. Click “Add product”.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
