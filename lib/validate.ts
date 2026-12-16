// Shared by the checkout form (instant feedback) and the server action (the real gatekeeper).
// Never trust the browser: the server runs all of this again.

import { parsePhoneNumberFromString, getCountryCallingCode, type CountryCode as PhoneIso } from 'libphonenumber-js/min';

/** Countries we deliver to. (Phone numbers can be from anywhere in the world.) */
export const COUNTRIES = [
  { code: 'XK', name: 'Kosovo', dial: '383' },
  { code: 'AL', name: 'Albania', dial: '355' },
  { code: 'ME', name: 'Montenegro', dial: '382' },
  { code: 'MK', name: 'North Macedonia', dial: '389' },
] as const;

export type CountryCode = (typeof COUNTRIES)[number]['code'];
export const countryByCode = (code: string | null | undefined) => COUNTRIES.find((c) => c.code === code);

export type OrderInput = {
  name: string;
  phoneCountry: string; // ISO code of the dial-code dropdown, e.g. "XK", "CH", "US"
  phone: string;
  email: string;
  country: string;
  method: string;
  city: string;
  address: string;
  notes: string;
};
export type FieldErrors = Partial<Record<keyof OrderInput, string>>;

const URL_RE = /https?:|www\.|\.(com|net|org|ru|xyz|top|info|biz|click|link)\b/i;

/* ---------- phone ---------- */

function looksFakeNumber(d: string): boolean {
  if (new Set(d).size < 4) return true; // 44000000, 11111111, 12121212...
  if (/(\d)\1{4,}/.test(d)) return true; // 5+ identical digits in a row
  // runs of 6+ ascending or descending digits (123456, 654321)
  for (let i = 0; i + 6 <= d.length; i++) {
    let up = true,
      down = true;
    for (let j = 1; j < 6; j++) {
      const diff = (Number(d[i + j]) - Number(d[i + j - 1]) + 10) % 10;
      if (diff !== 1) up = false;
      if (diff !== 9) down = false;
    }
    if (up || down) return true;
  }
  return false;
}

export type PhoneResult = { ok: true; e164: string } | { ok: false; error: string };

/**
 * raw: what the customer typed. phoneCountry: ISO code picked in the dial-code list.
 * A number typed with +… or 00… is read as international and the list is ignored.
 */
export function validatePhone(raw: string, phoneCountry: string): PhoneResult {
  const s = raw.trim();
  if (!s) return { ok: false, error: 'Please enter your phone number.' };
  if (!/^[+\d\s().-]+$/.test(s)) return { ok: false, error: 'Phone numbers can only contain digits, spaces and a leading +.' };
  if (s.length > 25) return { ok: false, error: 'That phone number is too long.' };

  const bad: PhoneResult = { ok: false, error: 'Please enter a valid phone number, for example +383 44 278 913.' };
  const digits = s.replace(/\D/g, '');
  const international = s.startsWith('+') || s.startsWith('00');
  const asIntl = '+' + (s.startsWith('00') ? digits.slice(2) : digits);

  let p = international ? parsePhoneNumberFromString(asIntl) : undefined;
  if (!international) {
    // Typed the country code without "+" (e.g. 38344278913): read it as international first.
    let dial = '';
    try {
      dial = String(getCountryCallingCode(phoneCountry as PhoneIso));
    } catch {}
    if (dial && digits.startsWith(dial)) {
      const alt = parsePhoneNumberFromString(asIntl);
      if (alt && alt.isValid()) p = alt;
    }
    if (!p) p = parsePhoneNumberFromString(s, phoneCountry as PhoneIso);
    if (!p || !p.isValid()) {
      const alt = parsePhoneNumberFromString(asIntl);
      if (alt && alt.isValid()) p = alt;
    }
  }
  if (!p || !p.isValid()) return bad;
  if (looksFakeNumber(p.nationalNumber)) return { ok: false, error: 'That phone number does not look real. Please check it.' };
  return { ok: true, e164: p.number };
}

/* ---------- email ---------- */

const EMAIL_RE =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

const BLOCKED_DOMAINS = new Set([
  'example.com', 'example.org', 'example.net', 'test.com', 'test.test', 'domain.com', 'email.com', 'mail.com.com',
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com', '10minutemail.com', 'tempmail.com',
  'temp-mail.org', 'yopmail.com', 'trashmail.com', 'getnada.com', 'dispostable.com', 'maildrop.cc', 'throwawaymail.com',
  'fakeinbox.com', 'mailnesia.com', 'mintemail.com', 'spam4.me', 'tempinbox.com', 'emailondeck.com', 'mohmal.com',
]);
const TYPO_DOMAINS: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gamil.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com',
  'gnail.com': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com', 'outlok.com': 'outlook.com', 'outlook.con': 'outlook.com', 'iclod.com': 'icloud.com',
};

export type EmailResult = { ok: true; email: string; domain: string } | { ok: false; error: string };

export function validateEmail(raw: string): EmailResult {
  const email = raw.trim().toLowerCase();
  if (!email) return { ok: false, error: 'Please enter your email.' };
  const bad = { ok: false as const, error: 'Please enter a valid email address, like name@gmail.com.' };
  if (email.length > 254 || !EMAIL_RE.test(email)) return bad;
  const [local, domain] = email.split('@');
  if (local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return bad;
  const tld = domain.split('.').pop()!;
  if (!/^[a-z]{2,24}$/.test(tld)) return bad;
  if (TYPO_DOMAINS[domain]) return { ok: false, error: `Did you mean ${local}@${TYPO_DOMAINS[domain]}?` };
  if (BLOCKED_DOMAINS.has(domain)) return { ok: false, error: 'Please use your real email address (temporary or test addresses are not accepted).' };
  if (/(.)\1{4,}/.test(local) || /^(test|asdf|qwerty|fake|none|noemail|abc|xyz|aaa|no)$/.test(local))
    return { ok: false, error: 'That email address does not look real. Please check it.' };
  return { ok: true, email, domain };
}

/* ---------- name / address / notes ---------- */

export function validateName(raw: string): string | null {
  const v = raw.trim().replace(/\s+/g, ' ');
  if (!v) return 'Please enter your full name.';
  if (v.length < 4 || v.length > 80) return 'Please enter your first and last name.';
  if (!/^[\p{L}][\p{L}\p{M}'’.\- ]*$/u.test(v)) return 'Names can only contain letters.';
  const words = v.split(' ').filter((w) => w.replace(/[^\p{L}]/gu, '').length >= 2);
  if (words.length < 2) return 'Please enter your first and last name.';
  if (/(.)\1{3,}/u.test(v.toLowerCase())) return 'That name does not look real. Please check it.';
  return null;
}

export function validateCity(raw: string): string | null {
  const v = raw.trim();
  if (!v) return 'Please enter your city or town.';
  if (!/^[\p{L}][\p{L}\p{M}'’.\- ]{1,59}$/u.test(v)) return 'Please enter a valid city or town (letters only).';
  if (/(.)\1{3,}/u.test(v.toLowerCase())) return 'That city does not look real. Please check it.';
  return null;
}

export function validateAddress(raw: string): string | null {
  const v = raw.trim();
  if (!v) return 'Please enter your street address.';
  if (v.length < 5 || v.length > 150) return 'Please enter your full street address (street, number, apartment).';
  if (!/\p{L}/u.test(v)) return 'The address needs a street name.';
  if (URL_RE.test(v) || /(.)\1{4,}/u.test(v.toLowerCase())) return 'That address does not look real. Please check it.';
  return null;
}

export function validateNotes(raw: string): string | null {
  if (raw.length > 500) return 'Notes are limited to 500 characters.';
  if (URL_RE.test(raw)) return 'Please remove links from your notes.';
  return null;
}

/** Everything the browser can check on its own (the server adds the email domain lookup). */
export function validateOrderInput(v: OrderInput): { errors: FieldErrors; phone?: string; email?: string } {
  const errors: FieldErrors = {};
  const n = validateName(v.name);
  if (n) errors.name = n;
  if (!countryByCode(v.country)) errors.country = 'Please choose your country.';
  const p = validatePhone(v.phone, v.phoneCountry);
  if (!p.ok) errors.phone = p.error;
  const e = validateEmail(v.email);
  if (!e.ok) errors.email = e.error;
  if (v.method !== 'delivery' && v.method !== 'pickup') errors.method = 'Please choose delivery or pickup.';
  if (v.method === 'delivery') {
    const c = validateCity(v.city);
    if (c) errors.city = c;
    const a = validateAddress(v.address);
    if (a) errors.address = a;
  }
  const no = validateNotes(v.notes);
  if (no) errors.notes = no;
  return { errors, phone: p.ok ? p.e164 : undefined, email: e.ok ? e.email : undefined };
}
