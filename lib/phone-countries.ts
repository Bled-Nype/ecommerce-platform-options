import { getCountries, getCountryCallingCode, type CountryCode } from 'libphonenumber-js/min';

export type DialEntry = { iso: string; name: string; dial: string; flag: string };

const flag = (iso: string) => [...iso.toUpperCase()].map((c) => String.fromCodePoint(127397 + c.charCodeAt(0))).join('');

// Shown first: the countries we deliver to, then where many customers (and the diaspora) live.
const TOP = ['XK', 'AL', 'ME', 'MK', 'CH', 'DE', 'IT', 'AT', 'GB', 'US', 'SE', 'FR', 'NL', 'BE', 'DK', 'NO', 'CA', 'AU', 'GR', 'TR', 'SI', 'HR', 'RS', 'BA'];

/** Every country with its dial code, for the phone dropdown. */
export function dialList(): DialEntry[] {
  const names = new Intl.DisplayNames(['en'], { type: 'region' });
  const all = (getCountries() as string[])
    .map((iso) => {
      let name = iso;
      try {
        name = names.of(iso) || iso;
      } catch {}
      return { iso, name, dial: String(getCountryCallingCode(iso as CountryCode)), flag: flag(iso) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  const top = TOP.map((iso) => all.find((c) => c.iso === iso)).filter(Boolean) as DialEntry[];
  return [...top, ...all.filter((c) => !TOP.includes(c.iso))];
}
