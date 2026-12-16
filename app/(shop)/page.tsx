import Link from 'next/link';
import { loadShopProducts } from '@/lib/shop';
import ProductCard from '@/components/ProductCard';
import HeroVideo from '@/components/HeroVideo';
import { money } from '@/lib/format';
import { SHIPPING_CENTS } from '@/lib/config';
import { T } from '@/components/I18n';

export const dynamic = 'force-dynamic';

const CRAFT = [
  ['Stacked by hand', 'Every block is chosen, set and bonded one at a time. Nothing is poured or moulded.'],
  ['Lit from within', 'A small bulb and a lot of glass. The light bends, pools and turns the colour of the block.'],
  ['Made in small numbers', 'When a piece is gone, we make it again when we can. No two are exactly the same.'],
];

export default async function Home() {
  const products = await loadShopProducts();

  return (
    <>
      {/* Banner: the glass shade being swapped on a lamp */}
      <section className="hero">
        <HeroVideo src="/video/banner.mp4" poster="/images/banner-poster.jpg" />
        <div className="wrap" style={{ width: '100%' }}>
          <div className="hero-content">
            <span className="eyebrow">QELQ FORM · <T>Glass objects</T></span>
            <h1 className="hero-title">
              <T>Light, held</T> <em><T>in glass.</T></em>
            </h1>
            <p className="hero-sub">
              <T>Lamps, tables and vessels built from glass blocks. Each piece is named after a place or a word from this part of the world.</T>
            </p>
            <div className="hero-actions">
              <Link href="#collection" className="btn primary"><T>Explore the collection</T></Link>
              <Link href="#story" className="btn"><T>The story</T></Link>
            </div>
          </div>
        </div>
        <span className="hero-caption">Shkëndija · <T>watch the glass change</T></span>
      </section>

      <section className="wrap section" id="collection">
        <div className="section-head">
          <span className="eyebrow"><T>The collection</T></span>
          <h2>{products.length ? <T vars={{ n: products.length }}>{'{n} pieces.'}</T> : <T>Coming soon.</T>}</h2>
          <p><T>Every piece is made to order in small numbers. When one is gone, it may be a while before we can make it again.</T></p>
        </div>
        {products.length === 0 ? (
          <p className="muted"><T>The collection is being prepared. Please check back soon.</T></p>
        ) : (
          <div className="grid">
            {products.map((p, i) => (
              <ProductCard key={p.id} p={p} index={i} />
            ))}
          </div>
        )}

        <div className="steps">
          <div><span className="n">i.</span><h3><T>Choose</T></h3><p><T>Pick your pieces and tell us where to send them: Kosovo, Albania, Montenegro or North Macedonia.</T></p></div>
          <div><span className="n">ii.</span><h3><T>We call you</T></h3><p><T>We confirm your order by phone and arrange the delivery or pickup with you.</T></p></div>
          <div><span className="n">iii.</span><h3><T>Pay in cash</T></h3><p><T vars={{ price: money(SHIPPING_CENTS) }}>{'Pay when it arrives. Shipping is {price} flat, and pickup is free.'}</T></p></div>
        </div>
      </section>

      <section className="wrap story" id="story">
        <div>
          <span className="eyebrow"><T>The story</T></span>
          <h2>
            <em>Qelq</em> <T>is the Albanian word for glass.</T>
          </h2>
          <p>
            <T>We take the plain glass block and stack it into small architecture: lamps that glow, tables for candlelight, vessels for a single flower.</T>
          </p>
          <p>
            <T>Every piece carries a name from our own history: an ancient city, a lost kingdom, or an Albanian word for what glass does best.</T>
          </p>
          <ul className="places">
            {CRAFT.map(([title, text]) => (
              <li key={title}><b><T>{title}</T></b><span><T>{text}</T></span></li>
            ))}
          </ul>
        </div>
        <img src="/images/atmosphere-lantern.jpg" alt="A lantern glowing in a dark room" loading="lazy" />
      </section>
    </>
  );
}
