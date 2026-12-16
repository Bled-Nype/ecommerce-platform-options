import Link from 'next/link';
import { CartProvider } from '@/components/CartProvider';
import CartLink from '@/components/CartLink';
import Intro from '@/components/Intro';
import { LangProvider, LangSwitch, T } from '@/components/I18n';
import { money } from '@/lib/format';
import { COUNTRIES } from '@/lib/validate';
import { SHIPPING_CENTS, STORE_NAME, WHATSAPP } from '@/lib/config';

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return (
    <LangProvider>
    <CartProvider>
      <Intro />
      <div className="announce">
        <T>Delivery in</T> {COUNTRIES.map((c) => <T key={c.code}>{c.name}</T>).reduce<React.ReactNode[]>((a, x, i) => (i ? [...a, ' · ', x] : [x]), [])} — <b>{money(SHIPPING_CENTS)} <T>flat</T></b> <T>or free pickup</T> — <T>pay in cash</T>
      </div>
      <header className="header">
        <div className="wrap">
          <Link href="/" className="logo" aria-label={STORE_NAME}>
            <img className="logo-img" src="/brand/logo-wide.png" alt={STORE_NAME} width={91} height={26} />
          </Link>
          <nav className="nav">
            <Link href="/#collection" className="hide-sm"><T>Collection</T></Link>
            <Link href="/#story" className="hide-sm"><T>Story</T></Link>
            <CartLink />
            <LangSwitch />
          </nav>
        </div>
      </header>
      <main>{children}</main>
      <footer className="footer">
        <div className="wrap">
          <div className="cols">
            <div>
              <img className="stack" src="/brand/logo-stack.png" alt="" />
              <p><T>Lamps, tables and vessels built from glass blocks.</T></p>
            </div>
            <div>
              <h4><T>Delivery</T></h4>
              <ul>
                {COUNTRIES.map((c) => <li key={c.code}><T>{c.name}</T></li>)}
              </ul>
              <p style={{ marginTop: 10 }}>{money(SHIPPING_CENTS)} <T>flat shipping, or free pickup.</T></p>
            </div>
            <div>
              <h4><T>Payment</T></h4>
              <p><T>Cash only, paid on delivery or at pickup. Nothing to pay online.</T></p>
              {WHATSAPP && <p><a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer"><T>Message us on WhatsApp</T></a></p>}
            </div>
          </div>
          <div className="legal">© {new Date().getFullYear()} {STORE_NAME}. <T>All rights reserved.</T></div>
        </div>
      </footer>
      {WHATSAPP && (
        <a className="wa" href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>
      )}
    </CartProvider>
    </LangProvider>
  );
}
