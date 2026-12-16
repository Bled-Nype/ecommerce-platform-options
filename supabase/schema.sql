-- Run this once in Supabase: SQL Editor > New query > paste > Run.
-- Then run supabase/seed.sql to load the first 7 products.

create table if not exists products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  subtitle text not null default '',
  subtitle_sq text not null default '',      -- Albanian version (optional)
  description text not null default '',
  description_sq text not null default '',   -- Albanian version (optional)
  category text not null default '',
  price_cents integer not null check (price_cents >= 0),
  sale_price_cents integer check (sale_price_cents is null or sale_price_cents >= 0),
  image_url text,
  gallery text[] not null default '{}',
  video_url text,
  -- stock: null = made to order / unlimited, 0 = sold out, n = pieces left
  stock integer check (stock is null or stock >= 0),
  in_stock boolean not null default true,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  number bigint generated always as identity,
  customer_name text not null,
  phone text,
  email text,
  country text check (country is null or country in ('XK','AL','ME','MK')),
  city text,
  address text,
  notes text,
  delivery_method text not null default 'delivery' check (delivery_method in ('delivery','pickup')),
  shipping_cents integer not null default 0,
  status text not null default 'new' check (status in ('new','confirmed','out_for_delivery','delivered','cancelled')),
  cash_collected boolean not null default false,
  total_cents integer not null,
  -- where the sale came from: the website, or a manual sale entered in the admin
  source text not null default 'website' check (source in ('website','instagram','whatsapp','facebook','tiktok','in_person','other')),
  source_ref text,                       -- e.g. the Instagram handle
  stock_restored boolean not null default false,   -- true once a cancelled order's materials were put back
  created_at timestamptz not null default now()
);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  name text not null,
  price_cents integer not null,
  qty integer not null check (qty > 0)
);

-- ============ Materials stock (glass blocks, colours, ...) ============
create table if not exists materials (
  id uuid primary key default gen_random_uuid(),
  name text not null,                    -- e.g. "Clear diamond block"
  color text not null default '',        -- e.g. "Clear", "Ruby red"
  unit text not null default 'blocks',
  on_hand integer not null default 0,    -- can go negative only after a manual sale you chose to record anyway = "short by"
  low_threshold integer not null default 0,   -- alert when on_hand is at or below this
  unit_cost_cents integer check (unit_cost_cents is null or unit_cost_cents >= 0),
  notes text not null default '',
  created_at timestamptz not null default now()
);

-- Recipe: how many of each material one piece needs.
create table if not exists product_materials (
  product_id uuid not null references products(id) on delete cascade,
  material_id uuid not null references materials(id) on delete restrict,
  qty integer not null check (qty > 0),
  primary key (product_id, material_id)
);

-- Every change to a material's count, for history.
create table if not exists stock_movements (
  id uuid primary key default gen_random_uuid(),
  material_id uuid not null references materials(id) on delete cascade,
  change integer not null,
  balance integer not null,
  reason text not null check (reason in ('purchase','order','manual_sale','cancel','reopen','adjustment','count')),
  order_id uuid,                         -- no foreign key: stock is reserved just before the order row exists
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists stock_movements_material_idx on stock_movements (material_id, created_at desc);

-- Atomically change a material's count and log it. With p_require_enough, refuses to go below zero.
create or replace function adjust_material(
  p_material uuid, p_change integer, p_reason text,
  p_order uuid default null, p_note text default '', p_require_enough boolean default false
) returns integer language plpgsql as $$
declare v_new integer;
begin
  update materials set on_hand = on_hand + p_change
   where id = p_material and (not p_require_enough or p_change >= 0 or on_hand + p_change >= 0)
   returning on_hand into v_new;
  if not found then raise exception 'insufficient_stock'; end if;
  insert into stock_movements (material_id, change, balance, reason, order_id, note)
  values (p_material, p_change, v_new, p_reason, p_order, coalesce(p_note, ''));
  return v_new;
end $$;
revoke all on function adjust_material(uuid, integer, text, uuid, text, boolean) from public, anon, authenticated;
grant execute on function adjust_material(uuid, integer, text, uuid, text, boolean) to service_role;

create index if not exists orders_created_idx on orders (created_at desc);
create index if not exists orders_phone_idx on orders (phone, created_at desc);
create index if not exists orders_email_idx on orders (email, created_at desc);
create index if not exists order_items_order_idx on order_items (order_id);

-- Row level security: visitors may only READ active products.
-- Orders are written/read exclusively by the server using the service role key.
alter table products enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table materials enable row level security;          -- private: no policy = only the server (service role) can touch them
alter table product_materials enable row level security;
alter table stock_movements enable row level security;

drop policy if exists "public can read active products" on products;
create policy "public can read active products" on products
  for select using (active = true);

-- Public bucket for product photos (uploads happen server-side only).
insert into storage.buckets (id, name, public)
values ('products', 'products', true)
on conflict (id) do nothing;
