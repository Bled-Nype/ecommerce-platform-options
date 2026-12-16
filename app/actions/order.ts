'use server';
import { redirect } from 'next/navigation';
import { randomUUID } from 'node:crypto';
import { adminClient } from '@/lib/supabase/admin';
import { notifyNewOrder, notifyCustomer, notifyLowStock } from '@/lib/email';
import { capacityOf, consume, loadInventory, restore } from '@/lib/inventory';
import { effectivePrice, type Order, type Product } from '@/lib/format';
import { SHIPPING_CENTS } from '@/lib/config';
import { domainCanReceiveMail } from '@/lib/mail-domain';
import { validateOrderInput, validateEmail, type FieldErrors, type OrderInput } from '@/lib/validate';

export type OrderState = { error?: string; fieldErrors?: FieldErrors };

const clean = (v: FormDataEntryValue | null, max: number) => String(v ?? '').trim().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').slice(0, max);

export async function placeOrder(_prev: OrderState, formData: FormData): Promise<OrderState> {
  // Bot traps: a hidden field real people never fill, and forms submitted impossibly fast.
  if (clean(formData.get('website'), 50)) return { error: 'Something went wrong. Please try again.' };
  const opened = Number(formData.get('t'));
  if (!Number.isFinite(opened) || Date.now() - opened < 2500) return { error: 'Please take a moment to check your details, then try again.' };

  const input: OrderInput = {
    name: clean(formData.get('name'), 100).replace(/\s+/g, ' '),
    phoneCountry: clean(formData.get('phone_country'), 2).toUpperCase(),
    phone: clean(formData.get('phone'), 40),
    email: clean(formData.get('email'), 150),
    country: clean(formData.get('country'), 2),
    method: clean(formData.get('method'), 10),
    city: clean(formData.get('city'), 60),
    address: clean(formData.get('address'), 150),
    notes: clean(formData.get('notes'), 500),
  };

  const { errors, phone, email } = validateOrderInput(input);
  if (Object.keys(errors).length > 0 || !phone || !email) return { fieldErrors: errors, error: 'Please fix the highlighted fields.' };

  const mail = validateEmail(email);
  if (mail.ok && !(await domainCanReceiveMail(mail.domain)))
    return { fieldErrors: { email: 'That email domain does not exist. Please check for typos.' }, error: 'Please fix the highlighted fields.' };

  // Cart: ids + quantities only. Prices always come from the database.
  const wanted = new Map<string, number>();
  try {
    const parsed = JSON.parse(String(formData.get('cart') ?? '[]'));
    if (Array.isArray(parsed)) {
      for (const l of parsed) {
        const id = String(l?.id);
        const qty = Math.floor(Number(l?.qty));
        if (/^[0-9a-f-]{36}$/i.test(id) && qty >= 1 && qty <= 99) wanted.set(id, Math.min(99, (wanted.get(id) ?? 0) + qty));
      }
    }
  } catch {}
  if (wanted.size === 0) return { error: 'Your cart is empty.' };

  const db = adminClient();

  // Anti-spam: at most 3 orders per phone / email in 30 minutes.
  const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const [byPhone, byEmail] = await Promise.all([
    db.from('orders').select('id', { count: 'exact', head: true }).eq('phone', phone).gte('created_at', since),
    db.from('orders').select('id', { count: 'exact', head: true }).eq('email', email).gte('created_at', since),
  ]);
  if ((byPhone.count ?? 0) >= 3 || (byEmail.count ?? 0) >= 3)
    return { error: 'We already received several orders from you. Please wait a little, or contact us directly.' };

  const { data: prods, error: pErr } = await db.from('products').select('*').in('id', [...wanted.keys()]);
  if (pErr) return { error: 'Could not place the order right now. Please try again.' };
  const byId = new Map((prods as Product[]).map((p) => [p.id, p]));
  const inv = await loadInventory(db);

  const items: { product_id: string; name: string; price_cents: number; qty: number }[] = [];
  for (const [id, qty] of wanted) {
    const p = byId.get(id);
    if (!p || !p.active) return { error: 'A piece in your cart is no longer available. Please review your cart.' };
    const cap = capacityOf(p, inv).max; // from the materials you have + the product's own piece count
    if (cap === 0) return { error: `${p.name} is sold out and we can't make it at the moment. Please remove it from your cart.` };
    if (cap != null && qty > cap)
      return { error: cap === 1 ? `Only 1 ${p.name} is left. Please lower the quantity.` : `Only ${cap} of ${p.name} are left. Please lower the quantity.` };
    items.push({ product_id: p.id, name: p.name, price_cents: effectivePrice(p), qty });
  }

  const subtotal = items.reduce((n, i) => n + i.price_cents * i.qty, 0);
  const shipping = input.method === 'delivery' ? SHIPPING_CENTS : 0;

  // Reserve the pieces and the glass blocks they need (all or nothing, atomic per material).
  const orderId = randomUUID();
  const lines = items.map((i) => ({ product_id: i.product_id, qty: i.qty }));
  const reserved = await consume(db, lines, { orderId, reason: 'order', requireEnough: true });
  if (!reserved.ok) return { error: 'Someone else just ordered that piece. Please review your cart and try again.' };

  const { data: order, error: oErr } = await db
    .from('orders')
    .insert({
      id: orderId,
      customer_name: input.name,
      phone,
      email,
      country: input.country,
      city: input.method === 'delivery' ? input.city : null,
      address: input.method === 'delivery' ? input.address : null,
      notes: input.notes || null,
      delivery_method: input.method,
      shipping_cents: shipping,
      total_cents: subtotal + shipping,
      source: 'website',
    })
    .select('*')
    .single();
  if (oErr || !order) {
    await restore(db, lines, { orderId, note: 'Order could not be saved' });
    return { error: 'Could not place the order right now. Please try again.' };
  }

  const { error: iErr } = await db
    .from('order_items')
    .insert(items.map((i) => ({ order_id: order.id, product_id: i.product_id, name: i.name, price_cents: i.price_cents, qty: i.qty })));
  if (iErr) {
    await db.from('orders').delete().eq('id', order.id);
    await restore(db, lines, { orderId, note: 'Order could not be saved' });
    return { error: 'Could not place the order right now. Please try again.' };
  }

  await Promise.all([notifyNewOrder(order as Order, items), notifyCustomer(order as Order, items), notifyLowStock(reserved.lowNow)]);
  redirect(`/order/${order.id}`);
}
