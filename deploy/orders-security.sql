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
-- No data is deleted or rewritten by this file. A pre-existing
-- orders table missing columns (the real 29.12.2026 case:
-- provider_confirmed absent, PREFLIGHT ERROR 42703) gets them
-- added below before the policy, guard trigger and index use them.

create table if not exists public.orders (
  id bigint generated always as identity primary key,
  owner uuid references auth.users on delete set null,
  business_id bigint,
  order_id text, biz text, what text, when_text text, price_text text,
  location_text text, status text,
  provider_confirmed boolean default false,
  history jsonb default '[]'::jsonb, payload jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (owner, order_id)
);

-- Existing-table repair (29.12.2026): CREATE TABLE IF NOT EXISTS
-- does not add columns to a table that already exists with an older
-- shape (the legacy orders table lacked provider_confirmed and
-- PREFLIGHT died with 42703). Add every missing non-primary-key
-- column before anything below references it. Added columns are
-- nullable (defaults kept), so existing rows are never rewritten
-- or rejected; no data is deleted.
alter table public.orders
  add column if not exists owner uuid references auth.users on delete set null,
  add column if not exists business_id bigint,
  add column if not exists order_id text,
  add column if not exists biz text,
  add column if not exists what text,
  add column if not exists when_text text,
  add column if not exists price_text text,
  add column if not exists location_text text,
  add column if not exists status text,
  add column if not exists provider_confirmed boolean default false,
  add column if not exists history jsonb default '[]'::jsonb,
  add column if not exists payload jsonb,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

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
drop policy if exists orders_own on public.orders;
drop policy if exists orders_select on public.orders;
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
