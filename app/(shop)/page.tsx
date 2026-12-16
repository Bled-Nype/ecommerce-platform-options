import Link from 'next/link';
import { loadShopProducts } from '@/lib/shop';
import ProductCard from '@/components/ProductCard';
import HeroVideo from '@/components/HeroVideo';
import { money } from '@/lib/format';
import { SHIPPING_CENTS } from '@/lib/config';

export const dynamic = 'force-dynamic';

const PLACES = [
  ['Dardania', 'Kosovo'],
  ['Scodra', 'Albania & Montenegro'],
  ['Apollonia', 'Albania'],
  ['Lychnidos', 'North Macedonia'],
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
            <span className="eyebrow">QELQ FORM · Glass objects</span>
            <h1 className="hero-title">
              Light, held <em>in glass.</em>
            </h1>
            <p className="hero-sub">
              Lamps, tables and vessels built from glass blocks. Each piece is named after a place or a word from this part of the world.
            </p>
            <div className="hero-actions">
              <Link href="#collection" className="btn primary">Explore the collection</Link>
              <Link href="#story" className="btn">The story</Link>
            </div>
          </div>
        </div>
        <span className="hero-caption">Shkëndija · watch the glass change</span>
      </section>

      <section className="wrap section" id="collection">
        <div className="section-head">
          <span className="eyebrow">The collection</span>
          <h2>{products.length ? `${products.length} pieces.` : 'Coming soon.'}</h2>
          <p>Every piece is made to order in small numbers. When one is gone, it may be a while before we can make it again.</p>
        </div>
        {products.length === 0 ? (
          <p className="muted">The collection is being prepared. Please check back soon.</p>
        ) : (
          <div className="grid">
            {products.map((p, i) => (
              <ProductCard key={p.id} p={p} index={i} />
            ))}
          </div>
        )}

        <div className="steps">
          <div><span className="n">i.</span><h3>Choose</h3><p>Pick your pieces and tell us where to send them: Kosovo, Albania, Montenegro or North Macedonia.</p></div>
          <div><span className="n">ii.</span><h3>We call you</h3><p>We confirm your order by phone and arrange the delivery or pickup with you.</p></div>
          <div><span className="n">iii.</span><h3>Pay in cash</h3><p>Pay when it arrives. Shipping is {money(SHIPPING_CENTS)} flat, and pickup is free.</p></div>
        </div>
      </section>

      <section className="wrap story" id="story">
        <div>
          <span className="eyebrow">The story</span>
          <h2>
            <em>Qelq</em> is the Albanian word for glass.
          </h2>
          <p>
            We take the plain glass block and stack it into small architecture: lamps that glow, tables for candlelight, vessels for a single flower.
          </p>
          <p>
            Every piece carries a name from the Balkans: an ancient city, a lost kingdom, or an Albanian word for what glass does best. Four places, four countries we deliver to.
          </p>
          <ul className="places">
            {PLACES.map(([name, where]) => (
              <li key={name}><b>{name}</b><span>{where}</span></li>
            ))}
          </ul>
        </div>
        <img src="/images/atmosphere-lantern.jpg" alt="A lantern glowing in a dark room" loading="lazy" />
      </section>
    </>
  );
}
