'use client';
import { startTransition, useActionState, useState } from 'react';
import { createManualSale, type FormState } from '../../../actions';
import { MANUAL_SOURCES, SOURCE_LABELS, STATUS_LABELS, money } from '@/lib/format';

type Prod = { id: string; name: string; subtitle: string; price_cents: number };
type Row = { product_id: string; name: string; qty: string; price: string };
const blank = (): Row => ({ product_id: '', name: '', qty: '1', price: '' });

export default function ManualSaleForm({ products }: { products: Prod[] }) {
  const [state, action, pending] = useActionState<FormState, FormData>(createManualSale, {});
  const [rows, setRows] = useState<Row[]>([blank()]);
  const [shipping, setShipping] = useState('');
  const [method, setMethod] = useState('pickup');

  const set = (i: number, patch: Partial<Row>) => setRows((cur) => cur.map((r, n) => (n === i ? { ...r, ...patch } : r)));
  const pickProduct = (i: number, id: string) => {
    const p = products.find((x) => x.id === id);
    set(i, { product_id: id, price: p ? (p.price_cents / 100).toFixed(2) : '', name: '' });
  };
  const num = (s: string) => Number(String(s).replace(',', '.')) || 0;
  const subtotal = rows.reduce((n, r) => n + Math.round(num(r.price) * 100) * (Math.floor(Number(r.qty)) || 0), 0);
  const total = subtotal + Math.round(num(shipping) * 100);

  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }}>
      <input type="hidden" name="items" value={JSON.stringify(rows.filter((r) => r.product_id || r.name.trim()))} />

      <div className="fieldset-title">Where did it come from?</div>
      <div className="row">
        <div>
          <label>Source</label>
          <select name="source" defaultValue="instagram">
            {MANUAL_SOURCES.map((s) => <option key={s} value={s}>{SOURCE_LABELS[s]}</option>)}
          </select>
        </div>
        <div>
          <label>Their handle / contact (optional)</label>
          <input name="source_ref" placeholder="@name" maxLength={80} />
        </div>
      </div>

      <div className="fieldset-title" style={{ marginTop: 30 }}>Customer</div>
      <div className="row">
        <div><label>Name</label><input name="name" required maxLength={100} /></div>
        <div><label>Phone (optional)</label><input name="phone" inputMode="tel" maxLength={30} /></div>
        <div><label>Email (optional)</label><input name="email" type="email" maxLength={150} /></div>
      </div>

      <div className="fieldset-title" style={{ marginTop: 30 }}>What they bought</div>
      {rows.map((r, i) => (
        <div className="sale-row" key={i}>
          <select value={r.product_id} onChange={(e) => pickProduct(i, e.target.value)} aria-label="Product">
            <option value="">Custom item…</option>
            {products.map((p) => <option key={p.id} value={p.id}>{p.name}, {p.subtitle}</option>)}
          </select>
          {!r.product_id && <input placeholder="Item name" value={r.name} onChange={(e) => set(i, { name: e.target.value })} aria-label="Item name" />}
          <input value={r.qty} onChange={(e) => set(i, { qty: e.target.value })} inputMode="numeric" aria-label="Quantity" placeholder="Qty" style={{ maxWidth: 80 }} />
          <input value={r.price} onChange={(e) => set(i, { price: e.target.value })} inputMode="decimal" aria-label="Price each" placeholder="Price each" style={{ maxWidth: 120 }} />
          {rows.length > 1 && <button type="button" className="btn sm" onClick={() => setRows((c) => c.filter((_, n) => n !== i))}>Remove</button>}
        </div>
      ))}
      <button type="button" className="btn sm" onClick={() => setRows((c) => [...c, blank()])}>+ Add another item</button>
      <div className="muted" style={{ fontSize: 13, marginTop: 8 }}>Prices fill in from the shop but you can change them (a discount for a friend, a special price). Products with materials take their blocks out of stock automatically.</div>

      <div className="fieldset-title" style={{ marginTop: 30 }}>Delivery and payment</div>
      <div className="row">
        <div>
          <label>Delivery</label>
          <select name="method" value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="pickup">Pickup</option>
            <option value="delivery">Delivery</option>
          </select>
        </div>
        <div><label>Shipping fee</label><input name="shipping" value={shipping} onChange={(e) => setShipping(e.target.value)} inputMode="decimal" placeholder="0" /></div>
        <div>
          <label>Status</label>
          <select name="status" defaultValue="confirmed">
            {Object.entries(STATUS_LABELS).filter(([k]) => k !== 'cancelled').map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
      </div>
      {method === 'delivery' && (
        <div className="row">
          <div><label>City</label><input name="city" maxLength={60} /></div>
          <div><label>Address</label><input name="address" maxLength={150} /></div>
        </div>
      )}
      <label>Notes (optional)</label>
      <textarea name="notes" maxLength={500} />

      <div className="checks">
        <label><input type="checkbox" name="cash_collected" /> Cash already collected</label>
        <label><input type="checkbox" name="allow_short" /> Record anyway if I don’t have enough blocks (shows a shortage)</label>
      </div>

      <div className="totalrow" style={{ padding: '22px 0 0', border: 0 }}><span>Total</span><span>{money(total)}</span></div>
      {state.error && <div className="err">{state.error}</div>}
      <button className="btn primary" disabled={pending} style={{ marginTop: 14 }}>{pending ? 'Saving…' : 'Save sale'}</button>
    </form>
  );
}
