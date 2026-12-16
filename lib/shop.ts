import 'server-only';
import { adminClient } from '@/lib/supabase/admin';
import { capacityOf, loadInventory } from '@/lib/inventory';
import type { Product, ShopProduct } from '@/lib/format';

/**
 * Products for the public shop, with how many can be ordered right now.
 * That number is worked out from your materials stock (and the product's own piece count),
 * but only the final number leaves the server: never the material counts.
 */
export async function loadShopProducts(id?: string): Promise<ShopProduct[]> {
  const db = adminClient();
  let q = db.from('products').select('*').eq('active', true).order('sort_order', { ascending: true }).order('created_at', { ascending: true });
  if (id) q = q.eq('id', id);
  const [{ data }, inv] = await Promise.all([q, loadInventory(db)]);
  return ((data ?? []) as Product[]).map((p) => ({ ...p, max_qty: capacityOf(p, inv).max }));
}
