import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Material, Product, RecipeLine } from '@/lib/format';

/* ------------------------------------------------------------------ loading */

export async function loadInventory(db: SupabaseClient) {
  const [m, r] = await Promise.all([
    db.from('materials').select('*').order('name', { ascending: true }),
    db.from('product_materials').select('*'),
  ]);
  const materials = (m.data ?? []) as Material[];
  const recipes = (r.data ?? []) as RecipeLine[];
  return { materials, recipes, byId: new Map(materials.map((x) => [x.id, x])) };
}
export type Inventory = Awaited<ReturnType<typeof loadInventory>>;

/* ---------------------------------------------------------------- capacity */

export type Capacity = {
  /** How many can be made / sold right now. null = no limit. */
  max: number | null;
  /** The material that runs out first (only for products with a recipe). */
  limiting: Material | null;
  /** To make ONE more piece you are short by this many of the limiting material. */
  shortBy: number;
};

export function capacityOf(p: Pick<Product, 'id' | 'in_stock' | 'stock'>, inv: Inventory): Capacity {
  const recipe = inv.recipes.filter((r) => r.product_id === p.id);
  let max: number | null = p.stock; // null = unlimited
  let limiting: Material | null = null;
  let shortBy = 0;
  if (recipe.length > 0) {
    let best = Infinity;
    for (const line of recipe) {
      const m = inv.byId.get(line.material_id);
      const can = m ? Math.max(0, Math.floor(m.on_hand / line.qty)) : 0;
      if (can < best) {
        best = can;
        limiting = m ?? null;
        shortBy = m ? Math.max(0, line.qty - Math.max(0, m.on_hand)) : line.qty;
      }
    }
    max = max == null ? best : Math.min(max, best);
    if (best > 0) shortBy = 0;
  }
  if (!p.in_stock) max = 0;
  return { max, limiting, shortBy };
}

/* ------------------------------------------------------------------ alerts */

export type MaterialAlert = { material: Material; level: 'short' | 'out' | 'low' };
export type ProductAlert = { product: Product; limiting: Material; shortBy: number; perPiece: number };

export function materialAlerts(inv: Inventory): MaterialAlert[] {
  const out: MaterialAlert[] = [];
  for (const m of inv.materials) {
    if (m.on_hand < 0) out.push({ material: m, level: 'short' });
    else if (m.on_hand === 0) out.push({ material: m, level: 'out' });
    else if (m.low_threshold > 0 && m.on_hand <= m.low_threshold) out.push({ material: m, level: 'low' });
  }
  return out;
}

/** Products that can't be made right now because a material ran out, and exactly how many to buy. */
export function blockedProducts(products: Product[], inv: Inventory): ProductAlert[] {
  const out: ProductAlert[] = [];
  for (const p of products) {
    if (!p.active || !p.in_stock) continue;
    const recipe = inv.recipes.filter((r) => r.product_id === p.id);
    if (recipe.length === 0) continue;
    const cap = capacityOf(p, inv);
    if (cap.max === 0 && cap.limiting && cap.shortBy > 0) {
      const line = recipe.find((r) => r.material_id === cap.limiting!.id)!;
      out.push({ product: p, limiting: cap.limiting, shortBy: cap.shortBy, perPiece: line.qty });
    }
  }
  return out;
}

/* ------------------------------------------------------ consume / restore */

type Line = { product_id: string | null; qty: number };
type Ctx = { orderId: string; reason: 'order' | 'manual_sale' | 'reopen'; requireEnough: boolean; note?: string };
export type ConsumeResult = { ok: true; lowNow: Material[] } | { ok: false; error: string };

/** Sum of each material needed for these lines. */
function needsFor(lines: Line[], recipes: RecipeLine[]) {
  const needs = new Map<string, number>();
  for (const l of lines) {
    if (!l.product_id) continue;
    for (const r of recipes) if (r.product_id === l.product_id) needs.set(r.material_id, (needs.get(r.material_id) ?? 0) + r.qty * l.qty);
  }
  return needs;
}

/**
 * Takes the pieces and materials an order needs. All-or-nothing: if anything can't be reserved,
 * everything already reserved is put back and an error is returned.
 */
export async function consume(db: SupabaseClient, lines: Line[], ctx: Ctx): Promise<ConsumeResult> {
  const real = lines.filter((l) => l.product_id && l.qty > 0);
  if (real.length === 0) return { ok: true, lowNow: [] };
  const ids = [...new Set(real.map((l) => l.product_id!))];

  const [{ data: prods }, { data: recipes }, { data: mats }] = await Promise.all([
    db.from('products').select('id,name,stock').in('id', ids),
    db.from('product_materials').select('*').in('product_id', ids),
    db.from('materials').select('*'),
  ]);
  const matById = new Map(((mats ?? []) as Material[]).map((m) => [m.id, m]));
  const prodById = new Map((prods ?? []).map((p) => [p.id as string, p as { id: string; name: string; stock: number | null }]));

  const doneStock: { id: string; qty: number }[] = [];
  const doneMat: { id: string; qty: number }[] = [];
  const undo = async () => {
    for (const d of doneStock) {
      const { data } = await db.from('products').select('stock').eq('id', d.id).maybeSingle();
      if (data && data.stock != null) await db.from('products').update({ stock: data.stock + d.qty }).eq('id', d.id);
    }
    for (const d of doneMat) await db.rpc('adjust_material', { p_material: d.id, p_change: d.qty, p_reason: 'cancel', p_order: ctx.orderId, p_note: 'Rolled back' });
  };

  // 1) finished-piece stock (optimistic: only succeeds if nobody changed it meanwhile)
  const perProduct = new Map<string, number>();
  for (const l of real) perProduct.set(l.product_id!, (perProduct.get(l.product_id!) ?? 0) + l.qty);
  for (const [id, qty] of perProduct) {
    const p = prodById.get(id);
    if (!p || p.stock == null) continue;
    if (p.stock < qty && ctx.requireEnough) { await undo(); return { ok: false, error: `Only ${p.stock} of ${p.name} left.` }; }
    const left = ctx.requireEnough ? p.stock - qty : Math.max(0, p.stock - qty);
    const { data, error } = await db.from('products').update({ stock: left }).eq('id', id).eq('stock', p.stock).select('id');
    if (error || !data || data.length === 0) { await undo(); return { ok: false, error: `${p.name} changed while ordering. Please try again.` }; }
    doneStock.push({ id, qty: p.stock - left });
  }

  // 2) materials, one atomic database call per material
  const needs = needsFor(real, (recipes ?? []) as RecipeLine[]);
  const lowNow: Material[] = [];
  for (const [mid, need] of needs) {
    const m = matById.get(mid);
    const { data: bal, error } = await db.rpc('adjust_material', {
      p_material: mid, p_change: -need, p_reason: ctx.reason, p_order: ctx.orderId, p_note: ctx.note ?? '', p_require_enough: ctx.requireEnough,
    });
    if (error) {
      await undo();
      const short = m ? Math.max(0, need - Math.max(0, m.on_hand)) : need;
      return { ok: false, error: m ? `Not enough ${m.name}${m.color ? ' (' + m.color + ')' : ''}: need ${need}, have ${Math.max(0, m.on_hand)}. Short by ${short}.` : 'A material for this piece no longer exists.' };
    }
    doneMat.push({ id: mid, qty: need });
    if (m) {
      const balance = Number(bal);
      if (balance <= 0 || (m.low_threshold > 0 && balance <= m.low_threshold)) lowNow.push({ ...m, on_hand: balance });
    }
  }
  return { ok: true, lowNow };
}

/** Puts pieces and materials back (cancelled order). */
export async function restore(db: SupabaseClient, lines: Line[], ctx: { orderId: string; note?: string }) {
  const real = lines.filter((l) => l.product_id && l.qty > 0);
  if (real.length === 0) return;
  const ids = [...new Set(real.map((l) => l.product_id!))];
  const [{ data: recipes }, { data: prods }] = await Promise.all([
    db.from('product_materials').select('*').in('product_id', ids),
    db.from('products').select('id,stock').in('id', ids),
  ]);
  const perProduct = new Map<string, number>();
  for (const l of real) perProduct.set(l.product_id!, (perProduct.get(l.product_id!) ?? 0) + l.qty);
  for (const p of prods ?? []) if (p.stock != null) await db.from('products').update({ stock: p.stock + (perProduct.get(p.id) ?? 0) }).eq('id', p.id);
  for (const [mid, qty] of needsFor(real, (recipes ?? []) as RecipeLine[]))
    await db.rpc('adjust_material', { p_material: mid, p_change: qty, p_reason: 'cancel', p_order: ctx.orderId, p_note: ctx.note ?? 'Order cancelled' });
}
