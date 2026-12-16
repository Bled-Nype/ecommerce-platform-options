'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { adminClient } from '@/lib/supabase/admin';
import { isAdminEmail, requireAdmin } from '@/lib/auth';
import { randomUUID } from 'node:crypto';
import { MANUAL_SOURCES, SOURCE_LABELS, STATUSES, effectivePrice, toCents, type Product } from '@/lib/format';
import { consume, restore } from '@/lib/inventory';
import { validateEmail } from '@/lib/validate';

export type FormState = { error?: string; ok?: string };

/* ---------- auth ---------- */

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  if (!isAdminEmail(email)) return { error: 'Wrong email or password.' };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: 'Wrong email or password.' };
  redirect('/admin');
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect('/admin/login');
}

/* ---------- products ---------- */

async function uploadImage(file: File): Promise<string | null> {
  if (!file || file.size === 0) return null;
  if (!file.type.startsWith('image/')) throw new Error('The photo must be an image file.');
  if (file.size > 5 * 1024 * 1024) throw new Error('The photo is too large (max 5 MB).');
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'jpg';
  const path = `${crypto.randomUUID()}.${ext}`;
  const db = adminClient();
  const { error } = await db.storage.from('products').upload(path, file, { contentType: file.type });
  if (error) throw new Error('Photo upload failed: ' + error.message);
  return db.storage.from('products').getPublicUrl(path).data.publicUrl;
}

export async function saveProduct(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const name = String(formData.get('name') ?? '').trim();
  const price = toCents(formData.get('price'));
  const sale = toCents(formData.get('sale_price'));
  if (!name) return { error: 'Name is required.' };
  if (price == null) return { error: 'Enter a valid price.' };
  if (sale != null && sale >= price) return { error: 'The sale price must be lower than the regular price.' };

  const stockRaw = String(formData.get('stock') ?? '').trim();
  let stock: number | null = null;
  if (stockRaw !== '') {
    stock = Math.floor(Number(stockRaw));
    if (!Number.isFinite(stock) || stock < 0 || stock > 100000) return { error: 'Stock must be a whole number (or empty for unlimited).' };
  }
  const video = String(formData.get('video_url') ?? '').trim();
  if (video && !/^(\/|https:\/\/)/.test(video)) return { error: 'The video link must start with https:// (or /).' };
  const order = Math.floor(Number(String(formData.get('sort_order') ?? '0')) || 0);
  const recipe = parseRecipe(String(formData.get('recipe') ?? '[]'));
  if (typeof recipe === 'string') return { error: recipe };

  const row: Record<string, unknown> = {
    name,
    subtitle: String(formData.get('subtitle') ?? '').trim(),
    description: String(formData.get('description') ?? '').trim(),
    subtitle_sq: String(formData.get('subtitle_sq') ?? '').trim(),
    description_sq: String(formData.get('description_sq') ?? '').trim(),
    category: String(formData.get('category') ?? '').trim(),
    price_cents: price,
    sale_price_cents: sale,
    stock,
    video_url: video || null,
    sort_order: order,
    in_stock: formData.get('in_stock') === 'on',
    active: formData.get('active') === 'on',
  };

  const db = adminClient();
  const isEdit = !!id && id !== 'new';
  try {
    const cover = await uploadImage(formData.get('image') as File);
    if (cover) row.image_url = cover;

    // Gallery: keep what is stored (minus ticked removals), then add new uploads.
    let gallery: string[] = [];
    if (isEdit) {
      const { data: cur } = await db.from('products').select('gallery').eq('id', id).maybeSingle();
      const removed = new Set(formData.getAll('remove_gallery').map(String));
      gallery = ((cur?.gallery as string[] | null) ?? []).filter((u) => !removed.has(u));
    }
    for (const f of formData.getAll('photos')) {
      const url = await uploadImage(f as File);
      if (url) gallery.push(url);
    }
    row.gallery = gallery;
  } catch (e) {
    return { error: (e as Error).message };
  }

  let productId = id;
  if (isEdit) {
    const { error } = await db.from('products').update(row).eq('id', id);
    if (error) return { error: error.message };
  } else {
    const { data, error } = await db.from('products').insert(row).select('id').single();
    if (error || !data) return { error: error?.message ?? 'Could not save the product.' };
    productId = data.id;
  }
  // Replace the recipe (materials needed per piece).
  await db.from('product_materials').delete().eq('product_id', productId);
  if (recipe.length > 0) {
    const { error } = await db.from('product_materials').insert(recipe.map((r) => ({ product_id: productId, ...r })));
    if (error) return { error: 'Product saved, but the materials list failed: ' + error.message };
  }
  revalidatePath('/', 'layout');
  redirect('/admin/products');
}

export async function deleteProduct(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  await adminClient().from('products').delete().eq('id', id);
  revalidatePath('/', 'layout');
  redirect('/admin/products');
}

/** Quick edit from the products table: price, sale price and stock. */
export async function quickUpdate(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const price = toCents(formData.get('price'));
  const sale = toCents(formData.get('sale_price'));
  if (!id || price == null) return;
  if (sale != null && sale >= price) return;
  const stockRaw = String(formData.get('stock') ?? '').trim();
  const update: Record<string, unknown> = { price_cents: price, sale_price_cents: sale };
  if (stockRaw === '') update.stock = null;
  else {
    const n = Math.floor(Number(stockRaw));
    if (!Number.isFinite(n) || n < 0 || n > 100000) return;
    update.stock = n;
    if (n === 0) update.in_stock = false;
  }
  await adminClient().from('products').update(update).eq('id', id);
  revalidatePath('/', 'layout');
}

export async function toggleProduct(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const field = String(formData.get('field') ?? '');
  const value = formData.get('value') === 'true';
  if (!id || !['in_stock', 'active'].includes(field)) return;
  await adminClient().from('products').update({ [field]: value }).eq('id', id);
  revalidatePath('/', 'layout');
}

/** Raise or lower prices by a percentage, for everything or one category. */
export async function bulkPrice(formData: FormData) {
  await requireAdmin();
  const pct = Number(String(formData.get('percent') ?? '').replace(',', '.'));
  const category = String(formData.get('category') ?? '');
  if (!Number.isFinite(pct) || pct === 0 || pct < -90 || pct > 500) return;
  const db = adminClient();
  let q = db.from('products').select('id, price_cents, sale_price_cents');
  if (category) q = q.eq('category', category);
  const { data } = await q;
  const factor = 1 + pct / 100;
  for (const p of data ?? []) {
    await db
      .from('products')
      .update({
        price_cents: Math.max(0, Math.round(p.price_cents * factor)),
        sale_price_cents: p.sale_price_cents == null ? null : Math.max(0, Math.round(p.sale_price_cents * factor)),
      })
      .eq('id', p.id);
  }
  revalidatePath('/', 'layout');
}

/* ---------- orders ---------- */

export async function setOrderStatus(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const status = String(formData.get('status') ?? '');
  if (!id || !STATUSES.includes(status)) return;
  const db = adminClient();
  const { data: order } = await db.from('orders').select('id,status,stock_restored').eq('id', id).maybeSingle();
  if (!order) return;
  const { data: items } = await db.from('order_items').select('product_id,qty').eq('order_id', id);
  const lines = (items ?? []) as { product_id: string | null; qty: number }[];

  const update: Record<string, unknown> = { status };
  // Delivered orders are paid in cash: mark collected unless explicitly changed later.
  if (status === 'delivered') update.cash_collected = true;
  if (status === 'cancelled' && !order.stock_restored) {
    await restore(db, lines, { orderId: id, note: 'Order cancelled' }); // glass blocks go back into stock
    update.stock_restored = true;
  } else if (status !== 'cancelled' && order.stock_restored) {
    const r = await consume(db, lines, { orderId: id, reason: 'reopen', requireEnough: false, note: 'Order reopened' });
    if (!r.ok) return;
    update.stock_restored = false;
  }
  await db.from('orders').update(update).eq('id', id);
  revalidatePath('/', 'layout');
}

export async function setCashCollected(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const value = formData.get('value') === 'true';
  if (!id) return;
  await adminClient().from('orders').update({ cash_collected: value }).eq('id', id);
  revalidatePath('/admin', 'layout');
}


/* ---------- recipe helper ---------- */

function parseRecipe(raw: string): { material_id: string; qty: number }[] | string {
  let list: unknown;
  try {
    list = JSON.parse(raw || '[]');
  } catch {
    return 'The materials list could not be read.';
  }
  if (!Array.isArray(list)) return 'The materials list could not be read.';
  const seen = new Set<string>();
  const out: { material_id: string; qty: number }[] = [];
  for (const r of list) {
    const material_id = String(r?.material_id ?? '');
    const qty = Math.floor(Number(r?.qty));
    if (!material_id) continue; // empty row
    if (!/^[0-9a-f-]{36}$/i.test(material_id)) return 'Pick a material for every row in the materials list.';
    if (!Number.isFinite(qty) || qty < 1 || qty > 10000) return 'Each material needs a quantity of 1 or more.';
    if (seen.has(material_id)) return 'The same material appears twice. Combine those rows.';
    seen.add(material_id);
    out.push({ material_id, qty });
  }
  return out;
}

/* ---------- materials (glass blocks, colours, ...) ---------- */

const back = (kind: 'msg' | 'err', text: string): never => redirect(`/admin/inventory?${kind}=${encodeURIComponent(text)}`);
const wholeNumber = (v: FormDataEntryValue | null, min = 0, max = 1_000_000) => {
  const n = Math.floor(Number(String(v ?? '').trim()));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};

export async function createMaterial(formData: FormData) {
  await requireAdmin();
  const name = String(formData.get('name') ?? '').trim().slice(0, 100);
  if (!name) back('err', 'Give the material a name.');
  const start = wholeNumber(formData.get('on_hand')) ?? 0;
  const threshold = wholeNumber(formData.get('low_threshold')) ?? 0;
  const db = adminClient();
  const { data, error } = await db
    .from('materials')
    .insert({
      name,
      color: String(formData.get('color') ?? '').trim().slice(0, 60),
      unit: String(formData.get('unit') ?? '').trim().slice(0, 20) || 'blocks',
      on_hand: 0,
      low_threshold: threshold,
      unit_cost_cents: toCents(formData.get('unit_cost')),
      notes: String(formData.get('notes') ?? '').trim().slice(0, 500),
    })
    .select('id')
    .single();
  if (error || !data) back('err', error?.message ?? 'Could not add the material.');
  if (start > 0) await db.rpc('adjust_material', { p_material: data!.id, p_change: start, p_reason: 'adjustment', p_note: 'Starting stock' });
  revalidatePath('/admin', 'layout');
  back('msg', `Added ${name}.`);
}

export async function updateMaterial(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const name = String(formData.get('name') ?? '').trim().slice(0, 100);
  if (!id || !name) back('err', 'The material needs a name.');
  const { error } = await adminClient()
    .from('materials')
    .update({
      name,
      color: String(formData.get('color') ?? '').trim().slice(0, 60),
      unit: String(formData.get('unit') ?? '').trim().slice(0, 20) || 'blocks',
      low_threshold: wholeNumber(formData.get('low_threshold')) ?? 0,
      unit_cost_cents: toCents(formData.get('unit_cost')),
      notes: String(formData.get('notes') ?? '').trim().slice(0, 500),
    })
    .eq('id', id);
  if (error) back('err', error.message);
  revalidatePath('/', 'layout');
  back('msg', `Saved ${name}.`);
}

/** You bought more: add to stock (and remember the latest price). */
export async function purchaseMaterial(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const qty = wholeNumber(formData.get('qty'), 1, 100000);
  if (!id || qty == null) back('err', 'Enter how many you bought (1 or more).');
  const db = adminClient();
  const { error } = await db.rpc('adjust_material', {
    p_material: id, p_change: qty, p_reason: 'purchase', p_note: String(formData.get('note') ?? '').trim().slice(0, 200),
  });
  if (error) back('err', 'Could not add stock: ' + error.message);
  const cost = toCents(formData.get('unit_cost'));
  if (cost != null) await db.from('materials').update({ unit_cost_cents: cost }).eq('id', id);
  revalidatePath('/', 'layout');
  back('msg', `Added ${qty} to stock.`);
}

/** After counting what is really on the shelf: set the exact number. */
export async function countMaterial(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const count = wholeNumber(formData.get('count'), 0, 1_000_000);
  if (!id || count == null) back('err', 'Enter the exact number you counted (0 or more).');
  const db = adminClient();
  const { data } = await db.from('materials').select('on_hand,name').eq('id', id).maybeSingle();
  if (!data) back('err', 'Material not found.');
  const delta = count! - data!.on_hand;
  if (delta !== 0)
    await db.rpc('adjust_material', { p_material: id, p_change: delta, p_reason: 'count', p_note: String(formData.get('note') ?? '').trim().slice(0, 200) || 'Stock count' });
  revalidatePath('/', 'layout');
  back('msg', `${data!.name} is now ${count}.`);
}

export async function deleteMaterial(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get('id') ?? '');
  const db = adminClient();
  const { count } = await db.from('product_materials').select('product_id', { count: 'exact', head: true }).eq('material_id', id);
  if ((count ?? 0) > 0) back('err', 'That material is used by a product. Remove it from the product first.');
  await db.from('materials').delete().eq('id', id);
  revalidatePath('/admin', 'layout');
  back('msg', 'Material deleted.');
}

/* ---------- manual sales (Instagram, WhatsApp, in person, ...) ---------- */

const text = (v: FormDataEntryValue | null, max: number) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max);

export async function createManualSale(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const source = String(formData.get('source') ?? '');
  if (!MANUAL_SOURCES.includes(source)) return { error: 'Choose where the sale came from.' };
  const name = text(formData.get('name'), 100);
  if (name.length < 2) return { error: 'Enter the customer’s name (or Instagram name).' };

  const phone = text(formData.get('phone'), 30);
  if (phone && !/^[+\d\s().-]{5,30}$/.test(phone)) return { error: 'The phone number can only contain digits, spaces and +.' };
  const emailRaw = text(formData.get('email'), 150);
  let email: string | null = null;
  if (emailRaw) {
    const e = validateEmail(emailRaw);
    if (!e.ok) return { error: e.error };
    email = e.email;
  }
  const method = formData.get('method') === 'delivery' ? 'delivery' : 'pickup';
  const shippingCents = toCents(formData.get('shipping')) ?? 0;
  const status = STATUSES.includes(String(formData.get('status'))) && formData.get('status') !== 'cancelled' ? String(formData.get('status')) : 'confirmed';

  let rows: { product_id?: string; name?: string; qty?: number; price?: string }[] = [];
  try {
    rows = JSON.parse(String(formData.get('items') ?? '[]'));
  } catch {}
  if (!Array.isArray(rows) || rows.length === 0) return { error: 'Add at least one item.' };
  if (rows.length > 30) return { error: 'Too many items in one sale.' };

  const db = adminClient();
  const ids = [...new Set(rows.map((r) => String(r.product_id ?? '')).filter((x) => /^[0-9a-f-]{36}$/i.test(x)))];
  const { data: prods } = ids.length ? await db.from('products').select('*').in('id', ids) : { data: [] };
  const byId = new Map(((prods ?? []) as Product[]).map((p) => [p.id, p]));

  const items: { product_id: string | null; name: string; price_cents: number; qty: number }[] = [];
  for (const r of rows) {
    const qty = Math.floor(Number(r.qty));
    if (!Number.isFinite(qty) || qty < 1 || qty > 999) return { error: 'Each item needs a quantity of 1 or more.' };
    const pid = String(r.product_id ?? '');
    const p = byId.get(pid);
    if (pid && !p) return { error: 'One of the products no longer exists.' };
    const price = toCents(r.price ?? '') ?? (p ? effectivePrice(p) : null);
    if (price == null) return { error: 'Every item needs a price.' };
    const itemName = p ? p.name : text(r.name ?? '', 150);
    if (!itemName) return { error: 'Give each custom item a name.' };
    items.push({ product_id: p ? p.id : null, name: itemName, price_cents: price, qty });
  }
  const total = items.reduce((n, i) => n + i.price_cents * i.qty, 0) + shippingCents;

  // Take the pieces / glass blocks. If short, stop and say exactly how many to buy (unless you chose to record anyway).
  const orderId = randomUUID();
  const allowShort = formData.get('allow_short') === 'on';
  const used = await consume(db, items.map((i) => ({ product_id: i.product_id, qty: i.qty })), {
    orderId, reason: 'manual_sale', requireEnough: !allowShort, note: `${SOURCE_LABELS[source]} sale`,
  });
  if (!used.ok) return { error: used.error + (allowShort ? '' : ' Buy more first, or tick “Record anyway” to save the sale and show a shortage.') };

  const { error } = await db.from('orders').insert({
    id: orderId,
    customer_name: name,
    phone: phone || null,
    email,
    country: null,
    city: text(formData.get('city'), 60) || null,
    address: text(formData.get('address'), 150) || null,
    notes: text(formData.get('notes'), 500) || null,
    delivery_method: method,
    shipping_cents: shippingCents,
    total_cents: total,
    status,
    cash_collected: formData.get('cash_collected') === 'on',
    source,
    source_ref: text(formData.get('source_ref'), 80) || null,
  });
  if (error) {
    await restore(db, items, { orderId, note: 'Sale could not be saved' });
    return { error: error.message };
  }
  const { error: iErr } = await db.from('order_items').insert(items.map((i) => ({ ...i, order_id: orderId })));
  if (iErr) {
    await db.from('orders').delete().eq('id', orderId);
    await restore(db, items, { orderId, note: 'Sale could not be saved' });
    return { error: iErr.message };
  }
  revalidatePath('/', 'layout');
  redirect(`/admin/orders/${orderId}`);
}
