import { notFound } from 'next/navigation';
import Link from 'next/link';
import { adminClient } from '@/lib/supabase/admin';
import type { Product } from '@/lib/format';
import { deleteProduct } from '../../../actions';
import { capacityOf, loadInventory } from '@/lib/inventory';
import ProductForm from './ProductForm';

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = adminClient();
  let product: Product | null = null;
  if (id !== 'new') {
    if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
    const { data } = await db.from('products').select('*').eq('id', id).maybeSingle();
    if (!data) notFound();
    product = data as Product;
  }
  const inv = await loadInventory(db);
  const recipe = product ? inv.recipes.filter((r) => r.product_id === product!.id).map((r) => ({ material_id: r.material_id, qty: r.qty })) : [];
  let canMake: string | null = null;
  if (product && recipe.length > 0) {
    const c = capacityOf(product, inv);
    canMake = c.max === 0 && c.limiting
      ? `Can’t be made right now: ${c.limiting.name}${c.limiting.color ? ' (' + c.limiting.color + ')' : ''} is short. Buy ${c.shortBy} more to make one.`
      : `You can make ${c.max} right now.${c.limiting ? ' First to run out: ' + c.limiting.name + (c.limiting.color ? ' (' + c.limiting.color + ')' : '') + '.' : ''}`;
  }
  const { data: cats } = await db.from('products').select('category');
  const categories = [...new Set((cats ?? []).map((c) => c.category as string).filter(Boolean))].sort();

  return (
    <>
      <p><Link href="/admin/products">← Products</Link></p>
      <h1>{product ? 'Edit product' : 'Add product'}</h1>
      <ProductForm product={product} categories={categories} materials={inv.materials.map((m) => ({ id: m.id, name: m.name, color: m.color, unit: m.unit }))} recipe={recipe} canMake={canMake} />
      {product && (
        <form action={deleteProduct} style={{ marginTop: 20 }}>
          <input type="hidden" name="id" value={product.id} />
          <button className="btn danger sm">Delete product</button>
          <span className="muted"> Past orders keep their item names and prices. To just hide it, untick “Visible”.</span>
        </form>
      )}
    </>
  );
}
