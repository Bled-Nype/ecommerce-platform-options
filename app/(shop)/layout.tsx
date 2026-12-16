import Link from 'next/link';
import { CartProvider } from '@/components/CartProvider';
import CartLink from '@/components/CartLink';
import Intro from '@/components/Intro';
import { money } from '@/lib/format';
import { COUNTRIES } from '@/lib/validate';
import { SHIPPING_CENTS, STORE_NAME, WHATSAPP } from '@/lib/config';

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <Intro />
      <div className="announce">
        Delivery in {COUNTRIES.map((c) => c.name).join(' · ')} — <b>{money(SHIPPING_CENTS)} flat</b> or free pickup — pay in cash
      </div>
      <header className="header">
        <div className="wrap">
          <Link href="/" className="logo" aria-label={STORE_NAME}>
            <img className="logo-img" src="/brand/logo-wide.png" alt={STORE_NAME} width={91} height={26} />
          </Link>
          <nav className="nav">
            <Link href="/#collection" className="hide-sm">Collection</Link>
            <Link href="/#story" className="hide-sm">Story</Link>
            <CartLink />
          </nav>
        </div>
      </header>
      <main>{children}</main>
      <footer className="footer">
        <div className="wrap">
          <div className="cols">
            <div>
              <img className="stack" src="/brand/logo-stack.png" alt="" />
              <p>Lamps, tables and vessels built from glass blocks.</p>
            </div>
            <div>
              <h4>Delivery</h4>
              <ul>
                {COUNTRIES.map((c) => <li key={c.code}>{c.name}</li>)}
              </ul>
              <p style={{ marginTop: 10 }}>{money(SHIPPING_CENTS)} flat shipping, or free pickup.</p>
            </div>
            <div>
              <h4>Payment</h4>
              <p>Cash only, paid on delivery or at pickup. Nothing to pay online.</p>
              {WHATSAPP && <p><a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer">Message us on WhatsApp</a></p>}
            </div>
          </div>
          <div className="legal">© {new Date().getFullYear()} {STORE_NAME}. All rights reserved.</div>
        </div>
      </footer>
      {WHATSAPP && (
        <a className="wa" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      )}
    </CartProvider>
  );
}
