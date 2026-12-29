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
-- No data is deleted or rewritten by this file.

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
