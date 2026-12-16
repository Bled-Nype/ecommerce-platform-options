import Link from 'next/link';
import { adminClient } from '@/lib/supabase/admin';
import { effectivePrice, type Product } from '@/lib/format';
import ManualSaleForm from './ManualSaleForm';

export const metadata = { title: 'Add a sale' };

export default async function NewSale() {
  const { data } = await adminClient().from('products').select('*').order('sort_order', { ascending: true });
  const products = ((data ?? []) as Product[]).map((p) => ({ id: p.id, name: p.name, subtitle: p.subtitle, price_cents: effectivePrice(p) }));
  return (
    <>
      <p><Link href="/admin/orders">← All orders</Link></p>
      <h1>Add a sale</h1>
      <p className="muted" style={{ marginTop: -8 }}>For sales that did not come through the website: Instagram, WhatsApp, in person… It counts in your totals and takes the materials out of stock.</p>
      <ManualSaleForm products={products} />
    </>
  );
}
