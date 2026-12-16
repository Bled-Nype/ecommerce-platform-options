const currency = process.env.NEXT_PUBLIC_CURRENCY || 'EUR';

export function money(cents: number): string {
  return new Intl.NumberFormat('en-IE', { style: 'currency', currency, minimumFractionDigits: cents % 100 === 0 ? 0 : 2 }).format(cents / 100);
}

/** "12.50" -> 1250. Returns null for empty / invalid input. */
export function toCents(input: FormDataEntryValue | null | undefined): number | null {
  if (input == null) return null;
  const s = String(input).trim().replace(',', '.');
  if (s === '') return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

export function fromCents(cents: number | null | undefined): string {
  return cents == null ? '' : (cents / 100).toFixed(2);
}

export const STATUS_LABELS: Record<string, string> = {
  new: 'New',
  confirmed: 'Confirmed',
  out_for_delivery: 'Out for delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
export const STATUSES = Object.keys(STATUS_LABELS);

export type Product = {
  id: string;
  name: string;
  subtitle: string;
  subtitle_sq?: string | null;
  description: string;
  description_sq?: string | null;
  category: string;
  price_cents: number;
  sale_price_cents: number | null;
  image_url: string | null;
  gallery: string[];
  video_url: string | null;
  stock: number | null;
  in_stock: boolean;
  active: boolean;
  sort_order: number;
  created_at: string;
};

/** A product as the shop sees it: max_qty is how many can be ordered right now (null = no limit, 0 = sold out). */
export type ShopProduct = Product & { max_qty: number | null };
export const isAvailable = (p: Pick<ShopProduct, 'max_qty'>) => p.max_qty == null || p.max_qty > 0;

export type Material = {
  id: string;
  name: string;
  color: string;
  unit: string;
  on_hand: number;
  low_threshold: number;
  unit_cost_cents: number | null;
  notes: string;
  created_at: string;
};
export type RecipeLine = { product_id: string; material_id: string; qty: number };
export type StockMovement = {
  id: string;
  material_id: string;
  change: number;
  balance: number;
  reason: string;
  order_id: string | null;
  note: string;
  created_at: string;
};
export const MOVEMENT_LABELS: Record<string, string> = {
  purchase: 'Bought', order: 'Website order', manual_sale: 'Manual sale', cancel: 'Order cancelled',
  reopen: 'Order reopened', adjustment: 'Adjustment', count: 'Stock count',
};

export const SOURCE_LABELS: Record<string, string> = {
  website: 'Website', instagram: 'Instagram', whatsapp: 'WhatsApp', facebook: 'Facebook', tiktok: 'TikTok', in_person: 'In person', other: 'Other',
};
export const MANUAL_SOURCES = Object.keys(SOURCE_LABELS).filter((s) => s !== 'website');

const ROMAN = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII','XIII','XIV','XV','XVI','XVII','XVIII','XIX','XX'];
export const roman = (i: number) => ROMAN[i] ?? String(i + 1);

export type Order = {
  id: string;
  number: number;
  customer_name: string;
  phone: string | null;
  email: string | null;
  country: string | null;
  source: string;
  source_ref: string | null;
  stock_restored: boolean;
  city: string | null;
  address: string | null;
  notes: string | null;
  delivery_method: 'delivery' | 'pickup';
  shipping_cents: number;
  status: string;
  cash_collected: boolean;
  total_cents: number;
  created_at: string;
};

export type OrderItem = {
  id: string;
  order_id: string;
  product_id: string | null;
  name: string;
  price_cents: number;
  qty: number;
};

export const effectivePrice = (p: Pick<Product, 'price_cents' | 'sale_price_cents'>) =>
  p.sale_price_cents ?? p.price_cents;
