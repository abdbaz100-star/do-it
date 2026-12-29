-- DO IT commerce server schema (additive; run once in Supabase SQL Editor)
-- Existing DO IT tables are not dropped or renamed.
-- Browser clients get read-only, row-scoped access. All commerce writes go
-- through the do-it-commerce Edge Function with the service-role key, which
-- must exist only in Edge Function secrets.

create extension if not exists pgcrypto;

create table if not exists public.commerce_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'customer'
    check (role in ('customer','supplier','admin')),
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.commerce_settings (
  id text primary key default 'default',
  markup_pct numeric(6,2) not null default 10 check (markup_pct >= 0 and markup_pct <= 200),
  payment_enabled boolean not null default false,
  supplier_payment_enabled boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.commerce_settings (id) values ('default')
on conflict (id) do nothing;

create table if not exists public.commerce_supplier_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  store_id text not null default 'doit',
  display_name text not null,
  payout_provider text,
  payout_account_id text,
  credit_arrangement boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.commerce_products (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references public.commerce_supplier_accounts(id) on delete cascade,
  sku text,
  name text not null,
  description text,
  image_url text,
  variant text,
  price_minor bigint not null check (price_minor >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  shipping_minor bigint check (shipping_minor is null or shipping_minor >= 0),
  tax_rate_bps integer check (tax_rate_bps is null or tax_rate_bps >= 0),
  stock_quantity integer check (stock_quantity is null or stock_quantity >= 0),
  delivery_days_min integer check (delivery_days_min is null or delivery_days_min >= 0),
  delivery_days_max integer check (delivery_days_max is null or delivery_days_max >= 0),
  terms text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (supplier_id, sku)
);
create index if not exists commerce_products_active_name_idx
  on public.commerce_products (is_active, lower(name));

create table if not exists public.commerce_orders (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique,
  owner uuid not null references auth.users(id) on delete cascade,
  client_order_id text,
  idempotency_key text not null,
  stage text not null default 'request' check (stage in (
    'request','awaiting_supplier','quote_ready','quote_approved',
    'payment_requested','payment_verified','supplier_paid','confirmed',
    'exception','cancelled')),
  order_status text not null default 'pending_send',
  payment_status text not null default 'not_charged',
  cancel_status text,
  refund_status text,
  quote jsonb,
  quote_hash text,
  approval jsonb,
  supplier_confirmation jsonb,
  tracking jsonb,
  exception_detail text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner, idempotency_key)
);
create index if not exists commerce_orders_owner_idx
  on public.commerce_orders (owner, created_at desc);

create table if not exists public.commerce_order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.commerce_orders(id) on delete cascade,
  supplier_account_id uuid references public.commerce_supplier_accounts(id) on delete set null,
  store_id text not null,
  product_id text,
  supplier_ref text,
  name text not null,
  variant text,
  quantity integer not null check (quantity > 0),
  requested jsonb not null default '{}'::jsonb,
  verified jsonb,
  created_at timestamptz not null default now()
);
create index if not exists commerce_order_items_order_idx
  on public.commerce_order_items (order_id);
create index if not exists commerce_order_items_supplier_idx
  on public.commerce_order_items (supplier_account_id);

create table if not exists public.commerce_evidence (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.commerce_orders(id) on delete cascade,
  owner uuid references auth.users(id) on delete set null,
  store_id text,
  kind text not null,
  external_ref text,
  verified boolean not null default false,
  detail text,
  payload jsonb not null default '{}'::jsonb,
  payload_sha256 text,
  created_at timestamptz not null default now()
);
create index if not exists commerce_evidence_order_idx
  on public.commerce_evidence (order_id, created_at desc);

create table if not exists public.commerce_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.commerce_orders(id) on delete cascade,
  owner uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  mode text not null default 'sandbox' check (mode in ('sandbox','live')),
  external_id text,
  idempotency_key text not null unique,
  status text not null default 'requested',
  amount_minor bigint not null check (amount_minor >= 0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  quote_hash text not null,
  webhook_verified boolean not null default false,
  evidence_ref text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists commerce_payments_external_idx
  on public.commerce_payments (provider, external_id)
  where external_id is not null;

create table if not exists public.commerce_supplier_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.commerce_orders(id) on delete cascade,
  supplier_account_id uuid references public.commerce_supplier_accounts(id) on delete set null,
  store_id text not null,
  provider text not null,
  external_id text,
  external_order_id text,
  idempotency_key text not null unique,
  status text not null default 'requested',
  amount_minor bigint check (amount_minor is null or amount_minor >= 0),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  evidence_ref text,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.commerce_provider_connections (
  id text primary key,
  state text not null,
  capabilities jsonb not null default '{}'::jsonb,
  last_checked_at timestamptz,
  last_success_at timestamptz,
  last_error text,
  updated_at timestamptz not null default now()
);

create table if not exists public.commerce_webhook_events (
  id text primary key,
  provider text not null,
  event_type text not null,
  order_id uuid references public.commerce_orders(id) on delete set null,
  payload_sha256 text not null,
  processed_at timestamptz not null default now()
);

create table if not exists public.commerce_rate_limits (
  bucket text primary key,
  window_start timestamptz not null,
  hits integer not null default 0
);

create table if not exists public.commerce_audit_log (
  id bigint generated always as identity primary key,
  actor uuid references auth.users(id) on delete set null,
  action text not null,
  entity text,
  entity_id text,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.commerce_is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
      or exists (
        select 1 from public.commerce_profiles p
        where p.id = auth.uid() and p.role = 'admin'
      )
$$;

create or replace function public.commerce_touch_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'commerce_profiles','commerce_settings','commerce_supplier_accounts',
    'commerce_products','commerce_orders','commerce_payments',
    'commerce_supplier_payments','commerce_provider_connections']
  loop
    execute format('drop trigger if exists %I_touch on public.%I', t, t);
    execute format(
      'create trigger %I_touch before update on public.%I
       for each row execute function public.commerce_touch_updated_at()', t, t);
  end loop;
end;
$$;

create or replace function public.commerce_rate_limit(
  p_bucket text, p_limit integer, p_window_seconds integer)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  v_now timestamptz := now();
  v_row public.commerce_rate_limits%rowtype;
begin
  insert into public.commerce_rate_limits(bucket, window_start, hits)
  values (p_bucket, v_now, 1)
  on conflict (bucket) do update
    set hits = case
          when public.commerce_rate_limits.window_start
               <= v_now - make_interval(secs => p_window_seconds) then 1
          else public.commerce_rate_limits.hits + 1 end,
        window_start = case
          when public.commerce_rate_limits.window_start
               <= v_now - make_interval(secs => p_window_seconds) then v_now
          else public.commerce_rate_limits.window_start end
  returning * into v_row;
  return v_row.hits <= p_limit;
end;
$$;
revoke all on function public.commerce_rate_limit(text,integer,integer)
  from public, anon, authenticated;
grant execute on function public.commerce_rate_limit(text,integer,integer)
  to service_role;

alter table public.commerce_profiles enable row level security;
alter table public.commerce_settings enable row level security;
alter table public.commerce_supplier_accounts enable row level security;
alter table public.commerce_products enable row level security;
alter table public.commerce_orders enable row level security;
alter table public.commerce_order_items enable row level security;
alter table public.commerce_evidence enable row level security;
alter table public.commerce_payments enable row level security;
alter table public.commerce_supplier_payments enable row level security;
alter table public.commerce_provider_connections enable row level security;
alter table public.commerce_webhook_events enable row level security;
alter table public.commerce_rate_limits enable row level security;
alter table public.commerce_audit_log enable row level security;

revoke all on public.commerce_profiles, public.commerce_settings,
  public.commerce_supplier_accounts, public.commerce_products,
  public.commerce_orders, public.commerce_order_items,
  public.commerce_evidence, public.commerce_payments,
  public.commerce_supplier_payments, public.commerce_provider_connections,
  public.commerce_webhook_events, public.commerce_rate_limits,
  public.commerce_audit_log
from anon, authenticated;

grant select on public.commerce_settings, public.commerce_products to anon;
grant select on public.commerce_profiles, public.commerce_settings,
  public.commerce_supplier_accounts, public.commerce_products,
  public.commerce_orders, public.commerce_order_items,
  public.commerce_evidence, public.commerce_payments,
  public.commerce_supplier_payments, public.commerce_provider_connections
to authenticated;

drop policy if exists commerce_profiles_own on public.commerce_profiles;
create policy commerce_profiles_own on public.commerce_profiles
  for select using (id = auth.uid() or public.commerce_is_admin());

drop policy if exists commerce_settings_read on public.commerce_settings;
create policy commerce_settings_read on public.commerce_settings
  for select using (true);

drop policy if exists commerce_supplier_accounts_own
  on public.commerce_supplier_accounts;
create policy commerce_supplier_accounts_own
  on public.commerce_supplier_accounts
  for select using (user_id = auth.uid() or public.commerce_is_admin());

drop policy if exists commerce_products_public on public.commerce_products;
create policy commerce_products_public on public.commerce_products
  for select using (
    is_active or public.commerce_is_admin() or exists (
      select 1 from public.commerce_supplier_accounts s
      where s.id = supplier_id and s.user_id = auth.uid()));

drop policy if exists commerce_orders_scoped on public.commerce_orders;
create policy commerce_orders_scoped on public.commerce_orders
  for select using (
    owner = auth.uid() or public.commerce_is_admin() or exists (
      select 1
      from public.commerce_order_items i
      join public.commerce_supplier_accounts s on s.id = i.supplier_account_id
      where i.order_id = commerce_orders.id and s.user_id = auth.uid()));

drop policy if exists commerce_order_items_scoped
  on public.commerce_order_items;
create policy commerce_order_items_scoped on public.commerce_order_items
  for select using (
    public.commerce_is_admin() or exists (
      select 1 from public.commerce_orders o
      where o.id = order_id and o.owner = auth.uid())
    or exists (
      select 1 from public.commerce_supplier_accounts s
      where s.id = supplier_account_id and s.user_id = auth.uid()));

drop policy if exists commerce_evidence_scoped on public.commerce_evidence;
create policy commerce_evidence_scoped on public.commerce_evidence
  for select using (
    owner = auth.uid() or public.commerce_is_admin() or exists (
      select 1
      from public.commerce_order_items i
      join public.commerce_supplier_accounts s on s.id = i.supplier_account_id
      where i.order_id = commerce_evidence.order_id and s.user_id = auth.uid()));

drop policy if exists commerce_payments_own on public.commerce_payments;
create policy commerce_payments_own on public.commerce_payments
  for select using (owner = auth.uid() or public.commerce_is_admin());

drop policy if exists commerce_supplier_payments_scoped
  on public.commerce_supplier_payments;
create policy commerce_supplier_payments_scoped
  on public.commerce_supplier_payments
  for select using (
    public.commerce_is_admin() or exists (
      select 1 from public.commerce_orders o
      where o.id = order_id and o.owner = auth.uid())
    or exists (
      select 1 from public.commerce_supplier_accounts s
      where s.id = supplier_account_id and s.user_id = auth.uid()));

drop policy if exists commerce_provider_connections_read
  on public.commerce_provider_connections;
create policy commerce_provider_connections_read
  on public.commerce_provider_connections
  for select using (auth.role() = 'authenticated');

-- No policies for webhook events, rate limits or audit log: service-role only.
-- Never grant anon/authenticated write access to commerce state. The Edge
-- Function validates ownership, stage transitions and idempotency, then
-- writes with service_role from server secrets only.
