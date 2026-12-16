# QELQ FORM: cash-only online store

Next.js 15 + Supabase + Resend, hosted on Vercel. Customers pay cash on delivery or pickup. Delivery: Kosovo, Albania, Montenegro, North Macedonia (flat €10, pickup free).

## What is in it
- **Languages**: the shop switches between English and Albanian (SQ/EN in the header). Interface text lives in `lib/sq.ts`; each product has optional Albanian subtitle/description fields in admin.
- **Shop**: intro video on first visit, banner video, product pages, cart, checkout, order confirmation.
- **Checkout protection**: real phone validation with a worldwide country-code list (numbers stored as +E.164), fake-number and fake-email rejection (disposable domains, typos like `gmial.com`, mail-server check), honeypot, minimum fill time, max 3 orders per phone/email per 30 min. Prices are always re-read from the database.
- **Emails**: the customer gets a thank-you with the purchase, total and address (reply goes to you). You get a new-order email, and a "time to buy more" email when a material runs low.
- **Admin** (`/admin`, only `ADMIN_EMAIL` can enter):
  - Orders: status, cash collected, source filter, search.
  - Products: add/edit, photos, video, price, sale price, bulk price change, switch off.
  - **Stock**: materials (e.g. "Clear block", "Ruby block"), a recipe per product (e.g. Theranda = 10 clear + 1 ruby), "I bought more" / "I counted", low-stock alerts, movement log.
  - **+ Sale**: record manual sales from Instagram, WhatsApp, etc. (custom items allowed). Tick "Record anyway" to sell while short; the dashboard then shows how many blocks to buy.
- **Stock links to the shop**: a piece's availability = how many full recipes your blocks cover. At 0 it shows Sold out automatically; cancelling an order puts the blocks back.

## Setup (about 30 minutes)
1. **Supabase**: create a project. In SQL Editor run `supabase/schema.sql`, then `supabase/seed.sql` (the 7 starter pieces; photo-to-product mapping is a guess, swap images in admin). Authentication > Users > add your own user (email + password) using the same email as `ADMIN_EMAIL`; turn off public sign-ups. Copy the URL, anon key and service_role key (Project Settings > API).
2. **Resend**: create an API key and verify your domain (needed so customer emails can reach any address). Set `ORDER_EMAIL_FROM` to an address on that domain.
3. **Vercel**: put the code on GitHub, import it in Vercel, and add every variable from `.env.example` (never commit `.env.local`; `SUPABASE_SERVICE_ROLE_KEY` is server-only).
4. **Namecheap domain**: in Vercel > Domains add your domain; in Namecheap > Advanced DNS add the records Vercel shows (typically `A @ 76.76.21.21` and `CNAME www cname.vercel-dns.com`). Then set `NEXT_PUBLIC_SITE_URL` to it.
5. **First use**: log in at `/admin/login`, go to Stock, add your materials, then open each product and set its recipe.

Still to fill in later: contact details (WhatsApp `NEXT_PUBLIC_WHATSAPP`, Instagram, pickup address in the footer/checkout text).

## Run locally
```bash
npm install
cp .env.example .env.local   # fill in
npm run dev
```

## Security notes
- Admin access is checked on the server for every page and action, not just by hiding links.
- Orders, materials and stock are only reachable with the server-side service key; the public can read only active products.
- Only the final "can sell N" number is exposed to visitors, never your block counts.
