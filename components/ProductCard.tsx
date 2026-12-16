import Link from 'next/link';
import type { CSSProperties } from 'react';
import { money, effectivePrice, isAvailable, roman, type ShopProduct } from '@/lib/format';
import AddToCart from './AddToCart';
import { L, T } from './I18n';

export default function ProductCard({ p, index }: { p: ShopProduct; index: number }) {
  const price = effectivePrice(p);
  const onSale = p.sale_price_cents != null && p.sale_price_cents < p.price_cents;
  const available = isAvailable(p);
  const few = available && p.max_qty != null && p.max_qty <= 3;
  return (
    <article className="card" style={{ '--i': index } as CSSProperties}>
      <Link href={`/product/${p.id}`} className="imgwrap" aria-label={p.name}>
        {p.image_url ? <img src={p.image_url} alt={`${p.name}, ${p.subtitle}`} loading={index < 3 ? 'eager' : 'lazy'} /> : <div className="noimg"><T>No photo</T></div>}
        <span className="num"><T>No.</T> {roman(index)}</span>
        {!available && <span className="soldveil" />}
        {!available ? <span className="tag sold"><T>Sold out</T></span> : onSale ? <span className="tag"><T>Sale</T></span> : null}
      </Link>
      <div className="cardbody">
        <Link href={`/product/${p.id}`} className="pname">{p.name}</Link>
        <p className="psub"><L en={p.subtitle} sq={p.subtitle_sq} /></p>
        {few && <span className="stockline"><T vars={{ n: p.max_qty ?? 0 }}>{'Only {n} left'}</T></span>}
        <div className="prow">
          <span className="price">
            {money(price)} {onSale && <s>{money(p.price_cents)}</s>}
          </span>
          <AddToCart id={p.id} name={p.name} price_cents={price} image_url={p.image_url} available={available} stock={p.max_qty} small />
        </div>
      </div>
    </article>
  );
}
