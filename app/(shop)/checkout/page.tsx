'use client';
import { startTransition, useActionState, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useCart } from '@/components/CartProvider';
import { placeOrder, type OrderState } from '@/app/actions/order';
import { money } from '@/lib/format';
import { SHIPPING_CENTS } from '@/lib/config';
import { COUNTRIES, validateOrderInput, type FieldErrors, type OrderInput } from '@/lib/validate';
import { dialList } from '@/lib/phone-countries';
import { T, useLang } from '@/components/I18n';

const EMPTY: OrderInput = { name: '', phoneCountry: 'XK', phone: '', email: '', country: 'XK', method: 'delivery', city: '', address: '', notes: '' };

export default function CheckoutPage() {
  const { lines, total, ready } = useCart();
  const { t } = useLang();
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
  const err = (k: keyof OrderInput) => (errors[k] ? t(errors[k]!) : undefined);

  if (!ready) return <div className="wrap page" />;
  if (lines.length === 0)
    return (
      <div className="wrap page">
        <h1><T>Checkout</T></h1>
        <p className="muted"><T>Your cart is empty.</T></p>
        <Link href="/#collection" className="btn primary"><T>Explore the collection</T></Link>
      </div>
    );

  const shipping = v.method === 'delivery' ? SHIPPING_CENTS : 0;

  return (
    <div className="wrap page">
      <h1><T>Checkout</T></h1>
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

          <div className="fieldset-title"><T>Your details</T></div>
          <label htmlFor="name"><T>Full name</T></label>
          <input id="name" name="name" autoComplete="name" value={v.name} maxLength={100} aria-invalid={!!err('name')}
            onChange={(e) => set('name', e.target.value)} onBlur={() => check('name')} />
          <div className="fielderr" role="alert">{err('name')}</div>

          <label htmlFor="phone"><T>Phone number</T></label>
          <div className="phone">
            <select name="phone_country" aria-label={t('Country code')} value={v.phoneCountry}
              onChange={(e) => { phoneTouched.current = true; set('phoneCountry', e.target.value); }}>
              {dials.map((c) => (
                <option key={c.iso} value={c.iso}>{c.flag} +{c.dial} {t(c.name)}</option>
              ))}
            </select>
            <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel-national" value={v.phone} maxLength={25}
              placeholder="44 278 913" aria-invalid={!!err('phone')}
              onChange={(e) => set('phone', e.target.value)} onBlur={() => check('phone')} />
          </div>
          <div className="fielderr" role="alert">{err('phone')}</div>
          <div className="muted" style={{ fontSize: 13, marginTop: 6 }}><T>We will call you to confirm. Calls from anywhere in the world are fine.</T></div>

          <label htmlFor="email"><T>Email</T></label>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" value={v.email} maxLength={150}
            placeholder="you@example.com" aria-invalid={!!err('email')}
            onChange={(e) => set('email', e.target.value)} onBlur={() => check('email')} />
          <div className="fielderr" role="alert">{err('email')}</div>

          <div className="fieldset-title" style={{ marginTop: 34 }}><T>Delivery</T></div>
          <div className="choice" style={{ marginTop: 14 }}>
            <label className={v.method === 'delivery' ? 'on' : ''}>
              <input type="radio" name="method" value="delivery" checked={v.method === 'delivery'} onChange={() => set('method', 'delivery')} />
              <span><T>Delivery</T><small>{money(SHIPPING_CENTS)} <T>flat, cash on delivery</T></small></span>
            </label>
            <label className={v.method === 'pickup' ? 'on' : ''}>
              <input type="radio" name="method" value="pickup" checked={v.method === 'pickup'} onChange={() => set('method', 'pickup')} />
              <span><T>Pickup</T><small><T>Free, cash at pickup. We will tell you where.</T></small></span>
            </label>
          </div>

          <label htmlFor="country">{v.method === 'delivery' ? t('Delivery country') : t('Your country')}</label>
          <select id="country" name="country" value={v.country} aria-invalid={!!err('country')}
            onChange={(e) => {
              set('country', e.target.value);
              if (!phoneTouched.current) set('phoneCountry', e.target.value); // dial code follows the country until you pick one yourself
            }}>
            {COUNTRIES.map((c) => <option key={c.code} value={c.code}>{t(c.name)}</option>)}
          </select>
          <div className="fielderr" role="alert">{err('country')}</div>

          {v.method === 'delivery' && (
            <>
              <div className="row">
                <div>
                  <label htmlFor="city"><T>City / town</T></label>
                  <input id="city" name="city" autoComplete="address-level2" value={v.city} maxLength={60} aria-invalid={!!err('city')}
                    onChange={(e) => set('city', e.target.value)} onBlur={() => check('city')} />
                  <div className="fielderr" role="alert">{err('city')}</div>
                </div>
              </div>
              <label htmlFor="address"><T>Street address</T></label>
              <input id="address" name="address" autoComplete="street-address" value={v.address} maxLength={150}
                placeholder={t('Street, number, apartment')} aria-invalid={!!err('address')}
                onChange={(e) => set('address', e.target.value)} onBlur={() => check('address')} />
              <div className="fielderr" role="alert">{err('address')}</div>
            </>
          )}

          <label htmlFor="notes"><T>Notes (optional)</T></label>
          <textarea id="notes" name="notes" maxLength={500} value={v.notes} aria-invalid={!!err('notes')}
            onChange={(e) => set('notes', e.target.value)} onBlur={() => check('notes')} />
          <div className="fielderr" role="alert">{err('notes')}</div>

          {state.error && <div className="err">{t(state.error)}</div>}
          <button className="btn primary" disabled={pending} style={{ width: '100%', marginTop: 22, padding: 18 }}>
            {pending ? t('Placing your order…') : `${t('Place order')} · ${money(total + shipping)}`}
          </button>
          <p className="muted" style={{ fontSize: 13, textAlign: 'center', marginBottom: 0 }}>
            {v.method === 'delivery' ? t('You pay in cash on delivery. Nothing is charged online.') : t('You pay in cash on pickup. Nothing is charged online.')}
          </p>
        </form>

        <aside>
          <div className="lines">
            {lines.map((l) => (
              <div className="line" key={l.id} style={{ gridTemplateColumns: '56px 1fr auto' }}>
                {l.image_url ? <img className="thumb" style={{ width: 56, height: 56 }} src={l.image_url} alt="" /> : <div className="thumb" style={{ width: 56, height: 56 }} />}
                <div><div className="nm" style={{ fontSize: 20 }}>{l.name}</div><div className="muted"><T>Qty</T> {l.qty}</div></div>
                <div>{money(l.price_cents * l.qty)}</div>
              </div>
            ))}
            <div className="sumrow"><span><T>Subtotal</T></span><span>{money(total)}</span></div>
            <div className="sumrow"><span>{v.method === 'delivery' ? t('Shipping') : t('Pickup')}</span><span>{shipping ? money(shipping) : t('Free')}</span></div>
            <div className="totalrow"><span><T>Total</T></span><span>{money(total + shipping)}</span></div>
          </div>
        </aside>
      </div>
    </div>
  );
}
