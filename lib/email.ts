import 'server-only';
import { money } from '@/lib/format';
import type { Material, Order, OrderItem } from '@/lib/format';
import { countryByCode } from '@/lib/validate';
import { STORE_NAME } from '@/lib/config';

type Item = Pick<OrderItem, 'name' | 'qty' | 'price_cents'>;

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const ownerEmail = () => process.env.ORDER_EMAIL_TO || process.env.ADMIN_EMAIL || '';

async function send(to: string, subject: string, html: string, replyTo?: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ORDER_EMAIL_FROM;
  if (!key || !from || !to) {
    console.warn('Email skipped: set RESEND_API_KEY, ORDER_EMAIL_FROM and ORDER_EMAIL_TO');
    return;
  }
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
    });
    if (!res.ok) console.error('Resend error', res.status, await res.text());
  } catch (e) {
    console.error('Email failed', e);
  }
}

/** Shared look for all emails: plain, readable in every mail app, dark text on white. */
function layout(inner: string) {
  return `<div style="background:#f4f1ea;padding:24px 12px;font-family:Georgia,'Times New Roman',serif;color:#1c1b18">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:6px;overflow:hidden">
    <div style="background:#0a0a09;padding:22px 28px;color:#e9a84c;font-size:13px;letter-spacing:.3em;text-transform:uppercase;font-family:Arial,sans-serif">${esc(STORE_NAME)}</div>
    <div style="padding:28px;font-size:16px;line-height:1.55">${inner}</div>
  </div></div>`;
}

function table(order: Order, items: Item[]) {
  const th = 'padding:8px 6px;border-bottom:1px solid #ddd;font:600 12px Arial,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:#777;text-align:left';
  const td = 'padding:10px 6px;border-bottom:1px solid #eee';
  const rows = items
    .map((i) => `<tr><td style="${td}">${esc(i.name)}</td><td style="${td};text-align:center">${i.qty}</td><td style="${td};text-align:right">${money(i.price_cents * i.qty)}</td></tr>`)
    .join('');
  const sub = items.reduce((n, i) => n + i.price_cents * i.qty, 0);
  return `<table width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;margin:18px 0">
    <tr><th style="${th}">Piece</th><th style="${th};text-align:center">Qty</th><th style="${th};text-align:right">Total</th></tr>${rows}
    <tr><td style="${td}" colspan="2">Subtotal</td><td style="${td};text-align:right">${money(sub)}</td></tr>
    <tr><td style="${td}" colspan="2">${order.delivery_method === 'pickup' ? 'Pickup' : 'Shipping'}</td><td style="${td};text-align:right">${order.shipping_cents ? money(order.shipping_cents) : 'Free'}</td></tr>
    <tr><td style="padding:14px 6px;font-size:18px" colspan="2"><b>Total, paid in cash</b></td><td style="padding:14px 6px;font-size:18px;text-align:right"><b>${money(order.total_cents)}</b></td></tr>
  </table>`;
}

const where = (o: Order) =>
  o.delivery_method === 'pickup'
    ? 'Pickup'
    : `Delivery to ${esc(o.address || '')}, ${esc(o.city || '')}, ${esc(countryByCode(o.country)?.name || o.country || '')}`;

/** Emails the owner about a new website order. Never throws: a failed email must not fail the order. */
export async function notifyNewOrder(order: Order, items: Item[]) {
  const site = process.env.NEXT_PUBLIC_SITE_URL || '';
  const html = layout(`
    <h2 style="margin:0 0 6px;font-weight:500">New order #${order.number}</h2>
    <p style="margin:0 0 6px"><b>${esc(order.customer_name)}</b><br>
    Phone: <a href="tel:${esc(order.phone || '')}">${esc(order.phone || '')}</a><br>
    Email: ${esc(order.email || '')}<br>
    ${where(order)}${order.notes ? '<br>Notes: ' + esc(order.notes) : ''}</p>
    ${table(order, items)}
    ${site ? `<p><a href="${esc(site)}/admin/orders/${order.id}" style="color:#9a6a1f">Open in admin</a></p>` : ''}`);
  await send(ownerEmail(), `New order #${order.number} · ${money(order.total_cents)} · ${order.customer_name}`, html, order.email || undefined);
}

/** The "thank you for your order" email to the customer. Replies go to the owner. */
export async function notifyCustomer(order: Order, items: Item[]) {
  if (!order.email) return;
  const first = esc(order.customer_name.split(' ')[0]);
  const html = layout(`
    <h2 style="margin:0 0 10px;font-weight:500;font-size:26px">Thank you, ${first}.</h2>
    <p style="margin:0 0 6px">We have received your order <b>#${order.number}</b>. We will call you on <b>${esc(order.phone || '')}</b> to confirm it and arrange ${order.delivery_method === 'pickup' ? 'the pickup' : 'the delivery'}.</p>
    ${table(order, items)}
    <p style="margin:0 0 6px"><b>${where(order)}</b></p>
    <p style="margin:0 0 18px;color:#555">You pay in cash when your order ${order.delivery_method === 'pickup' ? 'is picked up' : 'arrives'}. Nothing was charged online.</p>
    <p style="margin:0;color:#555">If anything is wrong, just reply to this email.</p>`);
  await send(order.email, `Thank you for your order #${order.number} · ${STORE_NAME}`, html, ownerEmail() || undefined);
}

/** Tells the owner which materials just ran low, so there is time to buy more. */
export async function notifyLowStock(materials: Material[]) {
  if (materials.length === 0) return;
  const site = process.env.NEXT_PUBLIC_SITE_URL || '';
  const list = materials
    .map((m) => `<li><b>${esc(m.name)}${m.color ? ' (' + esc(m.color) + ')' : ''}</b>: ${m.on_hand <= 0 ? '<span style="color:#b3261e">none left</span>' : m.on_hand + ' ' + esc(m.unit) + ' left'}</li>`)
    .join('');
  const html = layout(`
    <h2 style="margin:0 0 10px;font-weight:500">Time to buy more</h2>
    <p>After the last order, these materials are low or finished:</p>
    <ul>${list}</ul>
    ${site ? `<p><a href="${esc(site)}/admin/inventory" style="color:#9a6a1f">Open the stock page</a></p>` : ''}`);
  await send(ownerEmail(), `Buy more: ${materials.map((m) => m.name).join(', ')}`, html);
}
