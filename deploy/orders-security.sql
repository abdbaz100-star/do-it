-- DO IT v11.2 — legacy public.orders hardening.
-- Run ONLY in the controlled deployment order (DEPLOYMENT.md):
-- verified backup -> PREFLIGHT.sql -> search-security.sql ->
-- commerce.sql -> booking.sql -> THIS FILE -> VERIFY.sql (all PASS).
-- Impact checked before revoking (29.12.2026): the app's order sync
-- no longer writes public.orders directly. muSyncOrders now calls
-- do-it-booking action "sync_legacy_orders" (service_role), which
-- forces owner=auth user, keeps only client-safe statuses, stores a
-- claimed confirmed/paid status as a claim, and never sets
-- provider_confirmed from the client. Read-back stays a SELECT of
-- the owner's own rows, which this file preserves.
-- No data is deleted or rewritten by this file, and no existing
-- column type is ever changed.
--
-- REAL LIVE SCHEMA (verified in Supabase, 29.12.2026):
-- public.orders already exists with id uuid, customer_id uuid,
-- business_id uuid, service_id uuid, status text,
-- total_amount numeric, note text, created_at timestamptz.
-- An earlier version of this file (and PREFLIGHT/VERIFY) wrongly
-- assumed numeric id/business_id, so PREFLIGHT failed on the real
-- table. This file now matches the real uuid schema: on the live
-- table it only ADDS the missing columns owner, order_id, biz,
-- what, when_text, price_text, location_text, provider_confirmed,
-- history, payload and updated_at. The CREATE below only takes
-- effect on a database where orders does not exist yet, and it
-- creates that same real shape plus the added columns.
-- customer_id/business_id/service_id deliberately get no foreign
-- key here: their referenced tables are not this file's to assume,
-- and adding an FK could reject existing live rows.

create extension if not exists pgcrypto;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid,
  business_id uuid,
  service_id uuid,
  status text,
  total_amount numeric,
  note text,
  created_at timestamptz default now(),
  owner uuid references auth.users on delete set null,
  order_id text, biz text, what text, when_text text, price_text text,
  location_text text,
  provider_confirmed boolean default false,
  history jsonb default '[]'::jsonb, payload jsonb,
  updated_at timestamptz default now(),
  unique (owner, order_id)
);

-- Type guard: never convert an existing column. If a pre-existing
-- orders table has a non-uuid id/customer_id/business_id/
-- service_id (for example a bigint table created by an old embedded
-- SQL copy), stop with a clear message instead of altering types
-- or deleting data; PREFLIGHT reports the same shape as FAIL.
-- A missing id column also stops: it cannot be added safely here.
do $$
declare
  v_col text;
  v_type text;
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'orders'
      and column_name = 'id'
  ) then
    raise exception
      'STOP: public.orders exists without its id column; '
      'orders-security.sql cannot repair it - inspect PREFLIGHT.sql';
  end if;
  foreach v_col in array array['id','customer_id','business_id',
                               'service_id']
  loop
    select data_type into v_type
    from information_schema.columns
    where table_schema = 'public' and table_name = 'orders'
      and column_name = v_col;
    if v_type is not null and v_type <> 'uuid' then
      raise exception
        'STOP: public.orders.% has type %, expected uuid (real live '
        'schema); no type is changed and no data is deleted by this '
        'file - inspect PREFLIGHT.sql output', v_col, v_type;
    end if;
  end loop;
end $$;

-- Existing-table repair (29.12.2026): CREATE TABLE IF NOT EXISTS
-- does not add columns to a table that already exists (the live
-- orders table lacks provider_confirmed and the other sync
-- columns). Add only the missing columns, each with the real
-- schema's type, before anything below references them. Columns
-- that already exist are untouched (ADD COLUMN IF NOT EXISTS is a
-- no-op for them, whatever their current default). Added columns
-- are nullable (defaults kept), so existing rows are never
-- rewritten or rejected; no data is deleted.
alter table public.orders
  add column if not exists customer_id uuid,
  add column if not exists business_id uuid,
  add column if not exists service_id uuid,
  add column if not exists status text,
  add column if not exists total_amount numeric,
  add column if not exists note text,
  add column if not exists created_at timestamptz default now(),
  add column if not exists owner uuid references auth.users on delete set null,
  add column if not exists order_id text,
  add column if not exists biz text,
  add column if not exists what text,
  add column if not exists when_text text,
  add column if not exists price_text text,
  add column if not exists location_text text,
  add column if not exists provider_confirmed boolean default false,
  add column if not exists history jsonb default '[]'::jsonb,
  add column if not exists payload jsonb,
  add column if not exists updated_at timestamptz default now();

-- The server sync inserts rows without an id, so a uuid id needs a
-- generator default. Setting the default does not change the
-- column type or any existing row. (Guarded by the type check
-- above: id is uuid here.)
alter table public.orders
  alter column id set default gen_random_uuid();

-- The legacy sync upserts ON CONFLICT (owner, order_id), which
-- needs a unique index/constraint on exactly (owner, order_id); create one only if none exists yet. If duplicate
-- rows already violate it, this fails loudly: stop and inspect
-- those rows, never force it.
do $$
begin
  if not exists (
    select 1
    from pg_index i
    join pg_class rel on rel.oid = i.indrelid
    join pg_namespace ns on ns.oid = rel.relnamespace
    where ns.nspname = 'public' and rel.relname = 'orders'
      and i.indisunique and i.indpred is null and i.indnatts = 2
      and (select string_agg(att.attname, ',' order by att.attname)
           from unnest(i.indkey) as key(attnum)
           join pg_attribute att
             on att.attrelid = rel.oid and att.attnum = key.attnum)
          = 'order_id,owner'
  ) then
    create unique index orders_owner_order_uidx
      on public.orders (owner, order_id);
  end if;
end $$;

alter table public.orders enable row level security;

-- Remove every client write path: the old orders_own "for all"
-- policy let a signed-in user INSERT/UPDATE their own row with any
-- status and provider_confirmed=true directly via PostgREST.
-- Dropping known names only is NOT enough: on the live database
-- (29.12.2026) write policies named orders_insert, orders_update
-- and orders_delete survived this file, so VERIFY failed on
-- no_write_policy:orders. Drop EVERY existing policy on
-- public.orders, whatever its name and whatever its command
-- (INSERT / UPDATE / DELETE / ALL write policies, and any stray
-- SELECT policy), then recreate the single owner-read policy
-- below. This touches policies only; no row is deleted.
do $$
declare
  pol record;
begin
  for pol in
    select policyname, cmd
    from pg_policies
    where schemaname = 'public'
      and tablename = 'orders'
  loop
    execute format('drop policy if exists %I on public.orders',
                   pol.policyname);
  end loop;
end $$;
create policy orders_select on public.orders
  for select using (auth.uid() = owner);

revoke all on public.orders from anon, authenticated;
grant select on public.orders to authenticated;

-- Defense in depth: even if a write grant is ever re-added by
-- mistake, browser roles cannot set provider confirmation or a
-- server-owned status. The authorized server (service_role) and
-- dashboard/admin sessions are unaffected.
create or replace function public.guard_orders_sensitive()
returns trigger language plpgsql security definer
set search_path = public as $$
begin
  if current_user in ('anon', 'authenticated') then
    if new.provider_confirmed is distinct from
       coalesce(old.provider_confirmed, false) then
      raise exception 'provider confirmation is server-only';
    end if;
    if new.status in ('confirmed','onway','started','done',
                      'paid','completed')
       and new.status is distinct from old.status then
      raise exception 'order status is server-only';
    end if;
  end if;
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists orders_guard_sensitive on public.orders;
create trigger orders_guard_sensitive
  before insert or update on public.orders
  for each row execute function public.guard_orders_sensitive();

create index if not exists orders_owner_idx on public.orders (owner);
