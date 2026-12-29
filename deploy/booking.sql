-- DO IT booking tables (version 11.1 security fix, 2026-12-29).
-- Run ONLY after owner approval and a Supabase backup, in SQL Editor.
-- Safe to re-run: creates tables/policies if missing, never drops data.
--
-- SECURITY (v11.1): clients may READ only their own orders/events.
-- There is NO direct INSERT/UPDATE/DELETE for anon or authenticated:
-- a signed-in user must not be able to create a forged order, insert a
-- fake event, or move their own order to confirmed/paid/completed by
-- writing to the table directly. Every write goes through the
-- do-it-booking Edge Function, which authenticates the user, checks
-- ownership and the allowed state transition, then writes with
-- service_role. Provider confirmation, payment confirmation and order
-- completion can therefore only be recorded by the authorized server
-- (signed webhook / provider answer), never by the client.
-- Re-running this file on an older install replaces the old
-- "for all" policies and revokes the old direct-write grants.

create extension if not exists pgcrypto;

create table if not exists public.booking_orders (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null,
  reference text not null unique,
  idempotency_key text not null,
  provider_id text,
  service text not null,
  status text not null default 'pending_send',
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner, idempotency_key)
);

-- Existing-table repair (29.12.2026): CREATE TABLE IF NOT EXISTS
-- does not add columns to a table that already exists with an older
-- shape (the legacy orders table lacked provider_confirmed and
-- PREFLIGHT died with 42703). Add every missing non-primary-key
-- column before anything below references it. Added columns are
-- nullable (defaults kept), so existing rows are never rewritten
-- or rejected; no data is deleted.
alter table public.booking_orders
  add column if not exists owner uuid,
  add column if not exists reference text,
  add column if not exists idempotency_key text,
  add column if not exists provider_id text,
  add column if not exists service text,
  add column if not exists status text default 'pending_send',
  add column if not exists payload jsonb default '{}'::jsonb,
  add column if not exists created_at timestamptz default now(),
  add column if not exists updated_at timestamptz default now();

-- Primary-key columns cannot be added to a pre-existing table by
-- this file. If one is missing, stop with a clear message instead
-- of failing later with 42703 inside a policy/index/function.
-- (PREFLIGHT.sql reports this as FAIL before installation.)
do $$
declare
  t text;
begin
  foreach t in array array['booking_orders']
  loop
    if not exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = t
        and column_name = 'id'
    ) then
      raise exception
        'STOP: public.% exists without its id column; % cannot '
        'repair it - inspect PREFLIGHT.sql output', t, 'booking.sql';
    end if;
  end loop;
end $$;

create table if not exists public.booking_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.booking_orders(id) on delete cascade,
  owner uuid,
  event text not null,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.booking_events
  add column if not exists order_id uuid references public.booking_orders(id) on delete cascade,
  add column if not exists owner uuid,
  add column if not exists event text,
  add column if not exists detail jsonb default '{}'::jsonb,
  add column if not exists created_at timestamptz default now();

-- Primary-key columns cannot be added to a pre-existing table by
-- this file. If one is missing, stop with a clear message instead
-- of failing later with 42703 inside a policy/index/function.
-- (PREFLIGHT.sql reports this as FAIL before installation.)
do $$
declare
  t text;
begin
  foreach t in array array['booking_events']
  loop
    if not exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = t
        and column_name = 'id'
    ) then
      raise exception
        'STOP: public.% exists without its id column; % cannot '
        'repair it - inspect PREFLIGHT.sql output', t, 'booking.sql';
    end if;
  end loop;
end $$;

-- Only known lifecycle states may ever be stored. If an existing table
-- holds another status, adding this constraint fails loudly: stop,
-- inspect those rows (PREFLIGHT.sql lists them), do not force it.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'booking_orders_status_check'
      and conrelid = 'public.booking_orders'::regclass
  ) then
    alter table public.booking_orders
      add constraint booking_orders_status_check check (status in (
        'pending_send', 'quote_ready', 'customer_approved',
        'change_requested', 'cancel_requested',
        'confirmed', 'cancelled', 'completed'));
  end if;
end $$;

create index if not exists booking_orders_owner_created_idx
  on public.booking_orders (owner, created_at desc);
create index if not exists booking_events_order_created_idx
  on public.booking_events (order_id, created_at);

alter table public.booking_orders enable row level security;
alter table public.booking_events enable row level security;

-- Read-own only. No write policy exists for browser roles at all, so
-- even a leaked user JWT cannot write these tables through PostgREST.
drop policy if exists booking_orders_own on public.booking_orders;
create policy booking_orders_own on public.booking_orders for select
  to authenticated
  using (owner = auth.uid());

drop policy if exists booking_events_own on public.booking_events;
create policy booking_events_own on public.booking_events for select
  to authenticated
  using (owner = auth.uid());

-- Anon gets nothing. Authenticated gets SELECT only; the old
-- insert/update grants are revoked explicitly so re-running this file
-- closes the direct-write hole on an existing install.
revoke all on public.booking_orders, public.booking_events
  from anon, authenticated;
grant select on public.booking_orders, public.booking_events
  to authenticated;
