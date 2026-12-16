import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { loadShopProducts } from '@/lib/shop';
import AddToCart from '@/components/AddToCart';
import Gallery from '@/components/Gallery';
import { money, effectivePrice, isAvailable } from '@/lib/format';
import { SHIPPING_CENTS, WHATSAPP } from '@/lib/config';

export const dynamic = 'force-dynamic';

async function load(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  return (await loadShopProducts(id))[0] ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = await load((await params).id);
  return p ? { title: `${p.name}, ${p.subtitle}`, description: p.description.split('\n')[0] } : {};
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const p = await load((await params).id);
  if (!p) notFound();
  const price = effectivePrice(p);
  const onSale = p.sale_price_cents != null && p.sale_price_cents < p.price_cents;
  const available = isAvailable(p);
  const images = [p.image_url, ...(p.gallery ?? [])].filter(Boolean) as string[];
  const paras = p.description.split(/\n\s*\n/).map((s) => s.trim()).filter(Boolean);
  const origin = paras.length > 1 ? paras.pop()! : null;

  return (
    <div className="wrap page">
      <p><Link href="/#collection" className="back">← The collection</Link></p>
      <div className="detail">
        <div>
          <Gallery images={images} alt={`${p.name}, ${p.subtitle}`} />
          {p.video_url && <video className="vid" src={p.video_url} controls muted loop playsInline preload="metadata" poster={images[0]} />}
        </div>
        <div className="info">
          {p.category && <span className="eyebrow">{p.category}</span>}
          <h1>{p.name}</h1>
          <p className="sub">{p.subtitle}</p>
          <p className="bigprice">
            {money(price)} {onSale && <s>{money(p.price_cents)}</s>}
          </p>
          <div className="desc">
            {paras.map((t, i) => <p key={i}>{t}</p>)}
            {origin && <p className="origin">{origin}</p>}
          </div>

          {!available && (
            <div className="notice">
              This piece is sold out and we can&apos;t make it at the moment.
              {WHATSAPP && <> <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--amber)' }}>Ask us when it returns.</a></>}
            </div>
          )}
          {available && p.max_qty != null && p.max_qty <= 3 && <p className="stockline">Only {p.max_qty} left</p>}
          <div style={{ marginTop: 18 }}>
            <AddToCart id={p.id} name={p.name} price_cents={price} image_url={p.image_url} available={available} stock={p.max_qty} />
          </div>

          <ul className="facts">
            <li>Pay in cash on delivery or at pickup</li>
            <li>Delivery in Kosovo, Albania, Montenegro and North Macedonia: {money(SHIPPING_CENTS)} flat</li>
            <li>Pickup is free</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
