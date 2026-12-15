-- Wasel Egypt - Supabase initial schema
-- Run once in the SQL Editor of a NEW/empty Wasel project.

create extension if not exists pgcrypto;

do $$ begin
  create type public.order_status as enum (
    'pending','accepted','preparing','ready_for_pickup',
    'assigned','picked_up','delivered','cancelled'
  );
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text, phone text,
  role text not null default 'customer'
    check (role in ('customer','merchant','courier','admin')),
  created_at timestamptz not null default now()
);
create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(), name text not null,
  description text, phone text, address text,
  is_active boolean not null default true, created_at timestamptz not null default now()
);
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null, description text,
  price_egp numeric(10,2) not null check (price_egp >= 0),
  image_url text, is_available boolean not null default true,
  created_at timestamptz not null default now()
);
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id),
  store_id uuid references public.stores(id),
  status public.order_status not null default 'pending',
  delivery_address text not null, customer_phone text,
  subtotal_egp numeric(10,2) not null default 0 check (subtotal_egp >= 0),
  delivery_fee_egp numeric(10,2) not null default 0 check (delivery_fee_egp >= 0),
  total_egp numeric(10,2) not null default 0 check (total_egp >= 0),
  notes text, created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name text not null, unit_price_egp numeric(10,2) not null check (unit_price_egp >= 0),
  quantity integer not null check (quantity > 0),
  line_total_egp numeric(10,2) not null check (line_total_egp >= 0)
);
create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null, changed_by uuid references auth.users(id),
  note text, created_at timestamptz not null default now()
);
create index if not exists products_store_id_idx on public.products(store_id);
create index if not exists orders_customer_id_idx on public.orders(customer_id);
create index if not exists orders_status_idx on public.orders(status);
create index if not exists order_items_order_id_idx on public.order_items(order_id);
create index if not exists order_history_order_id_idx on public.order_status_history(order_id);
alter table public.profiles enable row level security;
alter table public.stores enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
drop policy if exists "profiles read own" on public.profiles;
create policy "profiles read own" on public.profiles for select to authenticated using (auth.uid() = id);
drop policy if exists "profiles update own" on public.profiles;
create policy "profiles update own" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "active stores are public" on public.stores;
create policy "active stores are public" on public.stores for select to anon, authenticated using (is_active = true);
drop policy if exists "available products are public" on public.products;
create policy "available products are public" on public.products for select to anon, authenticated using (
  is_available = true and exists (select 1 from public.stores s where s.id = store_id and s.is_active = true)
);
drop policy if exists "customers read own orders" on public.orders;
create policy "customers read own orders" on public.orders for select to authenticated using (customer_id = auth.uid());
drop policy if exists "customers create own orders" on public.orders;
create policy "customers create own orders" on public.orders for insert to authenticated with check (customer_id = auth.uid());
drop policy if exists "customers read own order items" on public.order_items;
create policy "customers read own order items" on public.order_items for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
);
drop policy if exists "customers read own order history" on public.order_status_history;
create policy "customers read own order history" on public.order_status_history for select to authenticated using (
  exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
);
-- Development foundation only. Enforce totals, status transitions, and staff permissions server-side before production.
-- Never expose the Supabase service_role key in a client app.
