'use client';
import { useState } from 'react';

type Mat = { id: string; name: string; color: string; unit: string };
type Row = { material_id: string; qty: string };

/** "What does ONE piece need?" Rows of material + quantity, saved with the product. */
export default function RecipeEditor({ materials, initial }: { materials: Mat[]; initial: { material_id: string; qty: number }[] }) {
  const [rows, setRows] = useState<Row[]>(initial.map((r) => ({ material_id: r.material_id, qty: String(r.qty) })));
  const json = JSON.stringify(rows.filter((r) => r.material_id).map((r) => ({ material_id: r.material_id, qty: Number(r.qty) || 0 })));
  const set = (i: number, patch: Partial<Row>) => setRows((cur) => cur.map((r, n) => (n === i ? { ...r, ...patch } : r)));

  if (materials.length === 0)
    return <p className="muted">No materials yet. Add them on the <a href="/admin/inventory#new-material" style={{ color: 'var(--amber)' }}>Stock page</a> first, then come back to say how many one piece needs.</p>;

  return (
    <div>
      <input type="hidden" name="recipe" value={json} />
      {rows.map((r, i) => (
        <div className="recipe-row" key={i}>
          <select value={r.material_id} onChange={(e) => set(i, { material_id: e.target.value })} aria-label="Material">
            <option value="">Choose material…</option>
            {materials.map((m) => <option key={m.id} value={m.id}>{m.name}{m.color ? ` (${m.color})` : ''}</option>)}
          </select>
          <input value={r.qty} onChange={(e) => set(i, { qty: e.target.value })} inputMode="numeric" placeholder="How many" aria-label="Quantity per piece" />
          <button type="button" className="btn sm" onClick={() => setRows((cur) => cur.filter((_, n) => n !== i))}>Remove</button>
        </div>
      ))}
      <button type="button" className="btn sm" onClick={() => setRows((cur) => [...cur, { material_id: '', qty: '1' }])}>+ Add material</button>
    </div>
  );
}
