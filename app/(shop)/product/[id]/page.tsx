import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { loadShopProducts } from '@/lib/shop';
import AddToCart from '@/components/AddToCart';
import Gallery from '@/components/Gallery';
import { money, effectivePrice, isAvailable } from '@/lib/format';
import { SHIPPING_CENTS, WHATSAPP } from '@/lib/config';
import { Desc, L, T } from '@/components/I18n';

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

  return (
    <div className="wrap page">
      <p><Link href="/#collection" className="back">← <T>The collection</T></Link></p>
      <div className="detail">
        <div>
          <Gallery images={images} alt={`${p.name}, ${p.subtitle}`} />
          {p.video_url && <video className="vid" src={p.video_url} controls muted loop playsInline preload="metadata" poster={images[0]} />}
        </div>
        <div className="info">
          {p.category && <span className="eyebrow"><T>{p.category}</T></span>}
          <h1>{p.name}</h1>
          <p className="sub"><L en={p.subtitle} sq={p.subtitle_sq} /></p>
          <p className="bigprice">
            {money(price)} {onSale && <s>{money(p.price_cents)}</s>}
          </p>
          <Desc en={p.description} sq={p.description_sq} />

          {!available && (
            <div className="notice">
              <T>This piece is sold out and we can&apos;t make it at the moment.</T>
              {WHATSAPP && <> <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--amber)' }}><T>Ask us when it returns.</T></a></>}
            </div>
          )}
          {available && p.max_qty != null && p.max_qty <= 3 && <p className="stockline"><T vars={{ n: p.max_qty }}>{'Only {n} left'}</T></p>}
          <div style={{ marginTop: 18 }}>
            <AddToCart id={p.id} name={p.name} price_cents={price} image_url={p.image_url} available={available} stock={p.max_qty} />
          </div>

          <ul className="facts">
            <li><T>Pay in cash on delivery or at pickup</T></li>
            <li><T vars={{ price: money(SHIPPING_CENTS) }}>{'Delivery in Kosovo, Albania, Montenegro and North Macedonia: {price} flat'}</T></li>
            <li><T>Pickup is free</T></li>
          </ul>
        </div>
      </div>
    </div>
  );
}
