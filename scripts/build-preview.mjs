// Builds a static, read-only preview of the storefront for GitHub Pages.
// The real shop needs a server (database, orders, admin, email), which Pages cannot run.
// This script works on a temporary copy, so the real app files are never touched.
import { cpSync, rmSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, symlinkSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const work = join(root, '.preview-build');
const BASE = process.env.PAGES_BASE ?? '/ecommerce-platform-options';

rmSync(work, { recursive: true, force: true });
mkdirSync(work);
for (const name of ['app', 'components', 'lib', 'public', 'package.json', 'package-lock.json', 'tsconfig.json']) {
  cpSync(join(root, name), join(work, name), { recursive: true });
}
if (!existsSync(join(root, 'node_modules'))) throw new Error('Run npm ci first');
symlinkSync(join(root, 'node_modules'), join(work, 'node_modules'), 'dir');

// Parts that need a server are removed or replaced by demo versions.
for (const p of ['app/admin', 'app/(shop)/order']) rmSync(join(work, p), { recursive: true, force: true });

// Demo products come from the same seed file the real shop uses.
const seed = readFileSync(join(root, 'supabase/seed.sql'), 'utf8');
const re = /\('((?:[^']|'')*)',\s*'((?:[^']|'')*)',\s*'((?:[^']|'')*)',\s*E'((?:[^']|'')*)',\s*E'((?:[^']|'')*)',\s*'([^']*)',\s*(\d+),\s*'([^']*)',\s*(array\[[^\]]*\]|'\{\}'),\s*(null|'[^']*'),\s*(\d+)\)/g;
const un = (s) => s.replace(/''/g, "'");
const products = [];
for (const m of seed.matchAll(re)) {
  const name = un(m[1]);
  products.push({
    id: name.toLowerCase().normalize('NFD').replace(/[^a-z]/g, ''),
    name, subtitle: un(m[2]), subtitle_sq: un(m[3]), description: un(m[4]).replace(/\\n/g, '\n'), description_sq: un(m[5]).replace(/\\n/g, '\n'),
    category: m[6], price_cents: Number(m[7]), sale_price_cents: null, image_url: m[8],
    gallery: [...m[9].matchAll(/'([^']*)'/g)].map((g) => g[1]).filter((g) => g !== '{}'),
    video_url: m[10] === 'null' ? null : m[10].slice(1, -1),
    stock: null, in_stock: true, active: true, sort_order: Number(m[11]), created_at: '2026-01-01T00:00:00Z', max_qty: null,
  });
}
if (products.length < 7) throw new Error(`Expected 7 products in seed.sql, parsed ${products.length}`);

writeFileSync(join(work, 'lib/shop.ts'), `import type { ShopProduct } from '@/lib/format';
const PRODUCTS: ShopProduct[] = ${JSON.stringify(products, null, 2)};
export async function loadShopProducts(id?: string): Promise<ShopProduct[]> {
  return id ? PRODUCTS.filter((p) => p.id === id) : PRODUCTS;
}
`);
writeFileSync(join(work, 'app/actions/order.ts'), `import type { FieldErrors } from '@/lib/validate';
export type OrderState = { error?: string; fieldErrors?: FieldErrors };
export async function placeOrder(_prev: OrderState, _fd: FormData): Promise<OrderState> {
  return { error: 'This is a preview of the shop, so orders are not taken here yet.' };
}
`);

const edit = (file, fn) => { const f = join(work, file); writeFileSync(f, fn(readFileSync(f, 'utf8'))); };
edit('app/(shop)/product/[id]/page.tsx', (s) =>
  s.replace("if (!/^[0-9a-f-]{36}$/i.test(id)) return null;", '')
   + '\nexport async function generateStaticParams() { return (await loadShopProducts()).map((p) => ({ id: p.id })); }\n');
for (const f of ['app/(shop)/page.tsx', 'app/(shop)/product/[id]/page.tsx', 'app/(shop)/layout.tsx']) {
  edit(f, (s) => s.replace("export const dynamic = 'force-dynamic';", ''));
}

writeFileSync(join(work, 'next.config.mjs'), `export default { output: 'export', trailingSlash: true, basePath: '${BASE}', images: { unoptimized: true } };\n`);

execSync('npx next build', { cwd: work, stdio: 'inherit', env: { ...process.env, NEXT_PUBLIC_STORE_NAME: 'QELQ FORM', NEXT_PUBLIC_CURRENCY: 'EUR', NEXT_PUBLIC_SHIPPING_EUR: '10' } });

// Plain <img>/<video> paths are not prefixed by basePath, so do it here.
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
for (const f of walk(join(work, 'out')).filter((p) => /\.(html|js|css|txt)$/.test(p))) {
  const s = readFileSync(f, 'utf8');
  const t = s.replace(/(["'(])\/(images|video|brand)\//g, `$1${BASE}/$2/`);
  if (t !== s) writeFileSync(f, t);
}
rmSync(join(root, 'preview-out'), { recursive: true, force: true });
cpSync(join(work, 'out'), join(root, 'preview-out'), { recursive: true });
rmSync(work, { recursive: true, force: true });
console.log('Preview written to preview-out/');
