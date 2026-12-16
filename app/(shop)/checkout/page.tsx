'use client';
import { startTransition, useActionState, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/components/CartProvider';
import { placeOrder, type OrderState } from '@/app/actions/order';
import { money } from '@/lib/format';
import { SHIPPING_CENTS } from '@/lib/config';
import { COUNTRIES, validateOrderInput, type FieldErrors, type OrderInput } from '@/lib/validate';
import { dialList } from '@/lib/phone-countries';

const EMPTY: OrderInput = { name: '', phoneCountry: 'XK', phone: '', email: '', country: 'XK', method: 'delivery', city: '', address: '', notes: '' };

export default function CheckoutPage() {
  const { lines, total, ready } = useCart();
  const [v, setV] = useState<OrderInput>(EMPTY);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [state, action, pending] = useActionState<OrderState, FormData>(placeOrder, {});
  const opened = useRef(Date.now());
  const phoneTouched = useRef(false);
  const dials = useMemo(() => dialList(), []);

  // Show whatever the server rejected (it runs the same checks again, plus an email-domain lookup).
  useEffect(() => {
    if (state.fieldErrors) setErrors(state.fieldErrors);
  }, [state]);

  const set = <K extends keyof OrderInput>(k: K, val: OrderInput[K]) => setV((cur) => ({ ...cur, [k]: val }));
  const check = (k: keyof OrderInput) => setErrors((e) => ({ ...e, [k]: validateOrderInput(v).errors[k] }));
  const err = (k: keyof OrderInput) => errors[k];

  if (!ready) return <div className="wrap page" />;
  if (lines.length === 0)
    return (
      <div className="wrap page">
        <h1>Checkout</h1>
        <p className="muted">Your cart is empty.</p>
        <Link href="/#collection" className="btn primary">Explore the collection</Link>
      </div>
    );

  const shipping = v.method === 'delivery' ? SHIPPING_CENTS : 0;

  return (
    <div className="wrap page">
      <h1>Checkout</h1>
      <div className="checkout">
        <form
          noValidate
          className="form"
          onSubmit={(e) => {
            // We call the action ourselves: React would otherwise clear the form after every submit.
            e.preventDefault();
            const { errors: found } = validateOrderInput(v);
            setErrors(found);
            if (Object.keys(found).length > 0) {
              document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
              return;
            }
            const fd = new FormData(e.currentTarget);
            startTransition(() => action(fd));
          }}
        >
          <input type="hidden" name="cart" value={JSON.stringify(lines.map((l) => ({ id: l.id, qty: l.qty })))} />
          <input type="hidden" name="t" value={opened.current} />
          <input type="text" name="website" tabIndex={-1} autoComplete="off" style={{ position: 'absolute', left: '-9999px' }} aria-hidden />

          <div className="fieldset-title">Your details</div>
          <label htmlFor="name">Full name</label>
          <input id="name" name="name" autoComplete="name" value={v.name} maxLength={100} aria-invalid={!!err('name')}
            onChange={(e) => set('name', e.target.value)} onBlur={() => check('name')} />
          <div className="fielderr" role="alert">{err('name')}</div>

          <label htmlFor="phone">Phone number</label>
          <div className="phone">
            <select name="phone_country" aria-label="Country code" value={v.phoneCountry}
              onChange={(e) => { phoneTouched.current = true; set('phoneCountry', e.target.value); }}>
              {dials.map((c) => (
                <option key={c.iso} value={c.iso}>{c.flag} +{c.dial} {c.name}</option>
              ))}
            </select>
            <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" value={v.phone} maxLength={25}
              placeholder="44 278 913" aria-invalid={!!err('phone')}
              onChange={(e) => set('phone', e.target.value)} onBlur={() => check('phone')} />
          </div>
          <div className="fielderr" role="alert">{err('phone')}</div>
          <div className="muted" style={{ fontSize: 13, marginTop: 6 }}>We will call you to confirm. Calls from anywhere in the world are fine.</div>

          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" value={v.email} maxLength={150}
            placeholder="you@example.com" aria-invalid={!!err('email')}
            onChange={(e) => set('email', e.target.value)} onBlur={() => check('email')} />
          <div className="fielderr" role="alert">{err('email')}</div>

          <div className="fieldset-title" style={{ marginTop: 34 }}>Delivery</div>
          <div className="choice" style={{ marginTop: 14 }}>
            <label className={v.method === 'delivery' ? 'on' : ''}>
              <input type="radio" name="method" value="delivery" checked={v.method === 'delivery'} onChange={() => set('method', 'delivery')} />
              <span>Delivery<small>{money(SHIPPING_CENTS)} flat, cash on delivery</small></span>
            </label>
            <label className={v.method === 'pickup' ? 'on' : ''}>
              <input type="radio" name="method" value="pickup" checked={v.method === 'pickup'} onChange={() => set('method', 'pickup')} />
              <span>Pickup<small>Free, cash at pickup. We will tell you where.</small></span>
            </label>
          </div>

          <label htmlFor="country">{v.method === 'delivery' ? 'Delivery country' : 'Your country'}</label>
          <select id="country" name="country" value={v.country} aria-invalid={!!err('country')}
            onChange={(e) => {
              set('country', e.target.value);
              if (!phoneTouched.current) set('phoneCountry', e.target.value); // dial code follows the country until you pick one yourself
            }}>
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
          </select>
          <div className="fielderr" role="alert">{err('country')}</div>

          {v.method === 'delivery' && (
            <>
              <div className="row">
                <div>
                  <label htmlFor="city">City / town</label>
                  <input id="city" name="city" autoComplete="address-level2" value={v.city} maxLength={60} aria-invalid={!!err('city')}
                    onChange={(e) => set('city', e.target.value)} onBlur={() => check('city')} />
                  <div className="fielderr" role="alert">{err('city')}</div>
                </div>
              </div>
              <label htmlFor="address">Street address</label>
              <input id="address" name="address" autoComplete="street-address" value={v.address} maxLength={150}
                placeholder="Street, number, apartment" aria-invalid={!!err('address')}
                onChange={(e) => set('address', e.target.value)} onBlur={() => check('address')} />
              <div className="fielderr" role="alert">{err('address')}</div>
            </>
          )}

          <label htmlFor="notes">Notes (optional)</label>
          <textarea id="notes" name="notes" maxLength={500} value={v.notes} aria-invalid={!!err('notes')}
            onChange={(e) => set('notes', e.target.value)} onBlur={() => check('notes')} />
          <div className="fielderr" role="alert">{err('notes')}</div>

          {state.error && <div className="err">{state.error}</div>}
          <button className="btn primary" disabled={pending} style={{ width: '100%', marginTop: 22, padding: 18 }}>
            {pending ? 'Placing your order…' : `Place order · ${money(total + shipping)}`}
          </button>
          <p className="muted" style={{ fontSize: 13, textAlign: 'center', marginBottom: 0 }}>
            You pay in cash on {v.method === 'delivery' ? 'delivery' : 'pickup'}. Nothing is charged online.
          </p>
        </form>

        <aside>
          <div className="lines">
            {lines.map((l) => (
              <div className="line" key={l.id} style={{ gridTemplateColumns: '56px 1fr auto' }}>
                {l.image_url ? <img className="thumb" style={{ width: 56, height: 56 }} src={l.image_url} alt="" /> : <div className="thumb" style={{ width: 56, height: 56 }} />}
                <div><div className="nm" style={{ fontSize: 20 }}>{l.name}</div><div className="muted">Qty {l.qty}</div></div>
                <div>{money(l.price_cents * l.qty)}</div>
              </div>
            ))}
            <div className="sumrow"><span>Subtotal</span><span>{money(total)}</span></div>
            <div className="sumrow"><span>{v.method === 'delivery' ? 'Shipping' : 'Pickup'}</span><span>{shipping ? money(shipping) : 'Free'}</span></div>
            <div className="totalrow"><span>Total</span><span>{money(total + shipping)}</span></div>
          </div>
        </aside>
      </div>
    </div>
  );
}
