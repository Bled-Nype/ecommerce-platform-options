import 'server-only';
import { resolveMx, resolve4 } from 'node:dns/promises';

type Resolvers = {
  mx: (d: string) => Promise<unknown[]>;
  a: (d: string) => Promise<unknown[]>;
};
const real: Resolvers = { mx: (d) => resolveMx(d), a: (d) => resolve4(d) };

const withTimeout = <T,>(p: Promise<T>, ms = 3500) =>
  Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' })), ms))]);

const NO_SUCH = new Set(['ENOTFOUND', 'ENODATA']);

/** Outcome of one lookup: has records / definitely none / could not tell. */
async function lookup(fn: () => Promise<unknown[]>): Promise<'yes' | 'no' | 'unknown'> {
  try {
    return (await withTimeout(fn())).length > 0 ? 'yes' : 'no';
  } catch (e) {
    return NO_SUCH.has((e as { code?: string }).code ?? '') ? 'no' : 'unknown';
  }
}

/**
 * Can this email domain receive mail? Fails OPEN: we only say "no" when the domain has neither
 * MX nor address records AND a control lookup of a well-known domain works (so DNS itself is fine).
 * A real customer must never be blocked because of a DNS hiccup.
 */
export async function domainCanReceiveMail(domain: string, r: Resolvers = real): Promise<boolean> {
  const mx = await lookup(() => r.mx(domain));
  if (mx !== 'no') return true; // has MX, or we could not tell
  const a = await lookup(() => r.a(domain));
  if (a !== 'no') return true;
  const control = await lookup(() => r.mx('gmail.com'));
  return control !== 'yes'; // DNS is healthy only if the control resolves; otherwise don't judge
}
