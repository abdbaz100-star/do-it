-- ============================================================================
-- OPEN NOW — Backend schema (PostgreSQL / Supabase-compatible)
-- Status: DEPLOYED in the owner Supabase project (same project as DO IT).
-- Verified live 2026-12-30: on_* tables exist and Auth responds, but table
-- GRANTs were missing (42501 permission denied) — run the ADDENDUM at the
-- end of this file once in the SQL Editor to enable reads/writes + the
-- alternative-time RPCs. Then run ADDENDUM 2 (availability-slot model:
-- natural unique key per service+date+time, service<->business composite
-- FK, slot edit/delete guard) and ADDENDUM 3 (business registration
-- fields + lifecycle status) at the end of this file, once each; both are
-- additive and idempotent, and ADDENDUM 2 merges any pre-existing
-- duplicate slots without losing bookings. Then run ADDENDUM 4 (secure
-- business_owner role assignment: account_type persisted at signup +
-- on_claim_business_owner RPC + insert RLS requiring the server role).
-- Verified live 2026-12-30 before ADDENDUM 4: on_profiles.account_type
-- does not exist and on_claim_business_owner returns PGRST202, so until
-- ADDENDUM 4 runs the client refuses business creation with that exact
-- message instead of flipping the role locally.
-- The app is preconfigured with the project URL +
-- publishable key; no service-role key ever belongs in the browser.
-- No payment tables are charged by this schema: on_payments stay 'pending'
-- until an authorized clearing provider is connected server-side.
-- ALL OPEN NOW tables carry the on_ prefix (on_profiles, on_businesses, ...)
-- so this schema can be deployed into the SAME Supabase project as DO IT
-- without any table-name conflict; DO IT tables are not touched.
-- Note: if an older unprefixed copy was already deployed somewhere, this
-- file creates the new on_* tables alongside it; it does not rename, drop
-- or migrate data from the old tables.
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------- roles ----------
do $$ begin
  create type public.on_role as enum ('customer','business_owner','business_staff','admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.on_request_status as enum
    ('Pending','Confirmed','InProgress','Completed','Cancelled','Rejected','Refunded');
exception when duplicate_object then null; end $$;

-- ---------- on_profiles (1:1 with auth.users) ----------
create table if not exists public.on_profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  role        public.on_role not null default 'customer',
  account_type text not null default 'customer'
              check (account_type in ('customer','business')),
  display_name text not null default '',
  phone       text not null default '',
  locale      text not null default 'he',
  country     text not null default 'IL',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Auto-create a profile on signup. role ALWAYS starts 'customer' (also for
-- business signups); the chosen account_type is snapshotted from signup
-- metadata into on_profiles (validated, default 'customer') so the choice
-- survives email confirmation and later metadata edits cannot rewrite it.
-- business_owner is assigned afterwards only by on_claim_business_owner().
create or replace function public.on_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.on_profiles (id, role, account_type, display_name, phone)
  values (new.id, 'customer',
          case when new.raw_user_meta_data->>'account_type' = 'business'
               then 'business' else 'customer' end,
          coalesce(new.raw_user_meta_data->>'display_name',''),
          coalesce(new.raw_user_meta_data->>'phone',''))
  on conflict (id) do nothing;
  return new;
end $$;

-- true only when the SERVER profile says this user may own a business
create or replace function public.on_is_business_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.on_profiles p
                 where p.id = auth.uid()
                   and p.role in ('business_owner','admin'));
$$;
drop trigger if exists on_now_auth_user_created on auth.users;
create trigger on_now_auth_user_created
  after insert on auth.users
  for each row execute function public.on_handle_new_user();

create or replace function public.on_is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.on_profiles p
                 where p.id = auth.uid() and p.role = 'admin');
$$;

-- ---------- on_businesses / providers ----------
create table if not exists public.on_businesses (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references public.on_profiles(id) on delete cascade,
  client_id    text not null,               -- id generated by the client session
  name         text not null check (char_length(name) between 1 and 120),
  category     text not null,
  city         text not null,
  description  text not null default '',
  phone        text not null default '',
  address      text not null default '',
  opening_hours text not null default '',
  service_areas text not null default '',
  photo_paths  text[] not null default '{}',  -- private bucket on-attachments paths
  lifecycle_status text not null default 'pending_verification'
               check (lifecycle_status in
                 ('draft','pending_verification','active','suspended')),
  verification text not null default 'pending'
               check (verification in ('pending','verified','rejected')),
  is_demo      boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (owner_id, client_id)
);

create table if not exists public.on_business_members (
  business_id uuid not null references public.on_businesses(id) on delete cascade,
  user_id     uuid not null references public.on_profiles(id) on delete cascade,
  role        public.on_role not null default 'business_staff'
              check (role in ('business_owner','business_staff')),
  shift       text not null default '',
  created_at  timestamptz not null default now(),
  primary key (business_id, user_id)
);

create or replace function public.on_is_business_member(bid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.on_businesses b
                 where b.id = bid and b.owner_id = auth.uid())
      or exists (select 1 from public.on_business_members m
                 where m.business_id = bid and m.user_id = auth.uid());
$$;

-- ---------- on_services & on_availability_slots ----------
create table if not exists public.on_services (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.on_businesses(id) on delete cascade,
  client_id    text not null,
  name         text not null check (char_length(name) between 1 and 120),
  category     text not null,
  price_agorot bigint not null default 0 check (price_agorot >= 0),
  duration_min int not null default 60 check (duration_min between 1 and 1440),
  area         text not null default '',
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (business_id, client_id),
  -- referenced by the slots composite FK below, so a slot's business_id
  -- can never disagree with its service's business_id
  constraint on_services_id_business_key unique (id, business_id)
);

-- Availability calendar: a business may publish MANY slots for the same
-- service, including several different times on the same day. The identity
-- of a business slot is (service_id, slot_date, slot_time) — that triple is
-- unique, so the same slot can never be created twice, while different
-- times/days/services are unlimited. client_id is NOT a customer id: it is
-- the client-generated sync id of the slot row itself (a UUID per slot),
-- kept unique per business only so a re-sync upserts instead of duplicating.
create table if not exists public.on_availability_slots (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.on_businesses(id) on delete cascade,
  service_id   uuid not null references public.on_services(id) on delete cascade,
  client_id    text not null,               -- client-generated slot sync id
  slot_date    date not null,
  slot_time    time not null,
  capacity     int not null check (capacity between 1 and 1000),
  booked       int not null default 0 check (booked >= 0),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (business_id, client_id),          -- sync idempotency, not a limit
  constraint on_slots_service_business_fk
    foreign key (service_id, business_id)
    references public.on_services (id, business_id) on delete cascade,
  check (booked <= capacity)          -- hard stop against over-booking
);
-- one row per business slot; also serves the (service, date, time) lookup
create unique index if not exists on_slots_natural_unique
  on public.on_availability_slots (service_id, slot_date, slot_time);

-- ---------- on_requests / bookings ----------
create table if not exists public.on_requests (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,
  customer_id     uuid not null references public.on_profiles(id) on delete cascade,
  business_id     uuid not null references public.on_businesses(id) on delete cascade,
  service_id      uuid not null references public.on_services(id) on delete cascade,
  slot_id         uuid references public.on_availability_slots(id) on delete set null,
  alt_slot_id     uuid references public.on_availability_slots(id) on delete set null,
  customer_name   text not null default '',
  customer_phone  text not null default '',
  note            text not null default '',
  price_agorot    bigint not null default 0 check (price_agorot >= 0),
  status          public.on_request_status not null default 'Pending',
  idempotency_key text not null,      -- client-generated, one per submission
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (customer_id, idempotency_key)   -- duplicate submit = same row
);
create index if not exists on_requests_business_status
  on public.on_requests (business_id, status, created_at desc);
create index if not exists on_requests_customer
  on public.on_requests (customer_id, created_at desc);

create table if not exists public.on_request_history (
  id         bigint generated always as identity primary key,
  request_id uuid not null references public.on_requests(id) on delete cascade,
  actor_id   uuid references public.on_profiles(id) on delete set null,
  from_status text,
  to_status   text not null,
  created_at timestamptz not null default now()
);

-- Slot edit/delete guard. A business may edit or cancel a slot freely while
-- no active booking depends on it. While a request is Pending/Confirmed/
-- InProgress on the slot (or Pending with this slot proposed as the
-- alternative), its date/time/service/business cannot move and it cannot be
-- deleted; capacity may still grow (and shrink down to booked, enforced by
-- the booked<=capacity check). booked itself is writable ONLY by the
-- booking RPCs, which set the transaction-local flag on.slot_booking;
-- direct API writes cannot fake or release capacity. Inserts always start
-- at booked=0 for API users. SQL-editor/service-role sessions
-- (auth.uid() is null) are the owner's maintenance path and bypass this
-- guard entirely (e.g. cascade cleanup); every API caller has a uid, and
-- the booking RPCs keep the caller's uid, so they stay guarded.
create or replace function public.on_guard_slot_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_active boolean;
begin
  if auth.uid() is null then                      -- owner maintenance path
    if tg_op = 'DELETE' then return old; end if;
    if tg_op = 'UPDATE' then new.updated_at := now(); end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.booked := 0;
    return new;
  end if;
  select exists (
    select 1 from public.on_requests r
     where (r.slot_id = old.id and r.status in ('Pending','Confirmed','InProgress'))
        or (r.alt_slot_id = old.id and r.status = 'Pending')
  ) into v_active;
  if tg_op = 'DELETE' then
    if v_active then raise exception 'SLOT_IN_USE'; end if;
    return old;
  end if;
  -- UPDATE
  if new.booked is distinct from old.booked
     and coalesce(current_setting('on.slot_booking', true), '') <> '1' then
    raise exception 'SLOT_BOOKED_READONLY';
  end if;
  if v_active and (new.slot_date is distinct from old.slot_date
                or new.slot_time is distinct from old.slot_time
                or new.service_id is distinct from old.service_id
                or new.business_id is distinct from old.business_id) then
    raise exception 'SLOT_IN_USE';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists on_now_slots_guard on public.on_availability_slots;
create trigger on_now_slots_guard
  before insert or update or delete on public.on_availability_slots
  for each row execute function public.on_guard_slot_change();

-- ---------- on_payments (records only; no clearing connected) ----------
create table if not exists public.on_payments (
  id           uuid primary key default gen_random_uuid(),
  request_id   uuid not null references public.on_requests(id) on delete cascade,
  amount_agorot bigint not null check (amount_agorot >= 0),
  currency     text not null default 'ILS',
  status       text not null default 'pending'
               check (status in ('pending','authorized','captured','refunded','failed')),
  provider     text,                  -- null until an authorized provider exists
  provider_ref text,
  idempotency_key text not null unique,
  created_at   timestamptz not null default now()
);

-- ---------- on_reviews (one per completed request) ----------
create table if not exists public.on_reviews (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null unique references public.on_requests(id) on delete cascade,
  business_id uuid not null references public.on_businesses(id) on delete cascade,
  customer_id uuid not null references public.on_profiles(id) on delete cascade,
  stars       int not null check (stars between 1 and 5),
  body        text not null default '',
  created_at  timestamptz not null default now()
);

-- ---------- on_attachments metadata (files live in private storage) ----------
create table if not exists public.on_attachments (
  id           uuid primary key default gen_random_uuid(),
  owner_id     uuid not null references public.on_profiles(id) on delete cascade,
  request_id   uuid references public.on_requests(id) on delete cascade,
  storage_path text not null,         -- bucket 'on-attachments', private
  file_name    text not null,
  mime_type    text not null,
  size_bytes   bigint not null check (size_bytes between 1 and 10485760),
  created_at   timestamptz not null default now()
);

-- ---------- on_audit_log (append-only) ----------
create table if not exists public.on_audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references public.on_profiles(id) on delete set null,
  actor_role  text not null default 'customer',
  action      text not null,
  entity      text not null default '',
  entity_id   text not null default '',
  idempotency_key text not null default '',
  detail      jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists on_audit_created on public.on_audit_log (created_at desc);

-- ---------- on_idempotency_keys registry for sync operations ----------
create table if not exists public.on_idempotency_keys (
  user_id    uuid not null references public.on_profiles(id) on delete cascade,
  key        text not null,
  operation  text not null,
  result     jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- ============================================================================
-- Atomic request creation: idempotent + capacity-safe in ONE transaction.
-- The slot row is locked (FOR UPDATE), so two customers racing for the last
-- place cannot both succeed; a retried submission returns the original row.
-- ============================================================================
create or replace function public.on_create_request(
  p_service_id uuid, p_slot_id uuid, p_customer_name text,
  p_customer_phone text, p_note text, p_idempotency_key text)
returns public.on_requests
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_svc public.on_services;
  v_slot public.on_availability_slots;
  v_req public.on_requests;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_idempotency_key is null or char_length(p_idempotency_key) < 8 then
    raise exception 'IDEMPOTENCY_KEY_REQUIRED';
  end if;

  select * into v_req from public.on_requests
   where customer_id = v_uid and idempotency_key = p_idempotency_key;
  if found then return v_req; end if;                 -- safe retry

  select * into v_svc from public.on_services where id = p_service_id and active;
  if not found then raise exception 'SERVICE_NOT_FOUND'; end if;

  select * into v_slot from public.on_availability_slots
   where id = p_slot_id and service_id = p_service_id
     and business_id = v_svc.business_id
   for update;                                          -- capacity lock
  if not found then raise exception 'SLOT_NOT_FOUND'; end if;
  if v_slot.booked >= v_slot.capacity then raise exception 'SLOT_FULL'; end if;

  perform set_config('on.slot_booking', '1', true);     -- guard: RPC may move booked
  update public.on_availability_slots
     set booked = booked + 1, updated_at = now() where id = v_slot.id;

  insert into public.on_requests
    (code, customer_id, business_id, service_id, slot_id, customer_name,
     customer_phone, note, price_agorot, status, idempotency_key)
  values
    ('ON-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
     v_uid, v_svc.business_id, v_svc.id, v_slot.id,
     coalesce(p_customer_name,''), coalesce(p_customer_phone,''),
     coalesce(p_note,''), v_svc.price_agorot, 'Pending', p_idempotency_key)
  returning * into v_req;

  insert into public.on_request_history (request_id, actor_id, to_status)
  values (v_req.id, v_uid, 'Pending');
  insert into public.on_audit_log (actor_id, action, entity, entity_id, idempotency_key)
  values (v_uid, 'request.created', 'on_requests', v_req.id::text, p_idempotency_key);
  return v_req;
exception when unique_violation then
  select * into v_req from public.on_requests
   where customer_id = v_uid and idempotency_key = p_idempotency_key;
  return v_req;                                         -- concurrent retry
end $$;

-- Status transitions with role checks + slot release, also atomic.
create or replace function public.on_set_request_status(
  p_request_id uuid, p_status public.on_request_status)
returns public.on_requests
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_req public.on_requests;
  v_is_customer boolean;
  v_is_member boolean;
  v_ok boolean := false;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_req from public.on_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  v_is_customer := v_req.customer_id = v_uid;
  v_is_member := public.on_is_business_member(v_req.business_id);
  if not (v_is_customer or v_is_member or public.on_is_admin()) then
    raise exception 'FORBIDDEN';
  end if;

  if v_req.status = 'Pending' and p_status in ('Confirmed','Rejected') and v_is_member then v_ok := true; end if;
  if v_req.status in ('Pending','Confirmed') and p_status = 'Cancelled' and v_is_customer then v_ok := true; end if;
  if v_req.status = 'Confirmed' and p_status = 'InProgress' and v_is_member then v_ok := true; end if;
  if v_req.status = 'InProgress' and p_status = 'Completed' and v_is_member then v_ok := true; end if;
  if not v_ok then raise exception 'ILLEGAL_TRANSITION % -> %', v_req.status, p_status; end if;

  if p_status in ('Cancelled','Rejected') and v_req.slot_id is not null then
    perform set_config('on.slot_booking', '1', true);   -- guard: RPC may move booked
    update public.on_availability_slots
       set booked = greatest(0, booked - 1), updated_at = now()
     where id = v_req.slot_id;
  end if;

  update public.on_requests set status = p_status, alt_slot_id = null, updated_at = now()
   where id = v_req.id returning * into v_req;
  insert into public.on_request_history (request_id, actor_id, from_status, to_status)
  values (v_req.id, v_uid, null, p_status::text);
  insert into public.on_audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'request.' || lower(p_status::text), 'on_requests', v_req.id::text);
  return v_req;
end $$;

-- ============================================================================
-- Row Level Security: customers see only their own data, a business sees
-- only its own, admins see all. Public search reads active services and
-- non-sensitive business fields of registered businesses.
-- ============================================================================
alter table public.on_profiles           enable row level security;
alter table public.on_businesses         enable row level security;
alter table public.on_business_members   enable row level security;
alter table public.on_services           enable row level security;
alter table public.on_availability_slots enable row level security;
alter table public.on_requests           enable row level security;
alter table public.on_request_history    enable row level security;
alter table public.on_payments           enable row level security;
alter table public.on_reviews            enable row level security;
alter table public.on_attachments        enable row level security;
alter table public.on_audit_log          enable row level security;
alter table public.on_idempotency_keys   enable row level security;

drop policy if exists on_profiles_self on public.on_profiles;
create policy on_profiles_self on public.on_profiles
  for all using (id = auth.uid() or public.on_is_admin())
  with check (id = auth.uid() or public.on_is_admin());
-- belt-and-braces: clients cannot write the role column at all via the API;
-- role promotion happens in the SQL editor / service role only. The
-- on_guard_profile_role BEFORE UPDATE trigger at the end of this file
-- additionally rejects any non-admin role change.
revoke insert, update, delete on public.on_profiles from authenticated, anon;
grant insert (id, display_name, phone, locale, country) on public.on_profiles to authenticated;
grant update (display_name, phone, locale, country) on public.on_profiles to authenticated;

drop policy if exists on_businesses_read on public.on_businesses;
create policy on_businesses_read on public.on_businesses
  for select using (true);                       -- public registry (no secrets here)
-- Creating a business requires the server-assigned business_owner role
-- (ADDENDUM 4) AND owner_id = the authenticated user: nobody can create a
-- business in someone else's name, and a customer-role account cannot
-- create one at all until on_claim_business_owner() promotes it.
-- Update/delete stay owner-or-admin so a pre-existing owner row is never
-- locked away from its owner; the client claims the role before writing.
drop policy if exists on_businesses_write on public.on_businesses;
drop policy if exists on_businesses_insert on public.on_businesses;
create policy on_businesses_insert on public.on_businesses
  for insert with check (owner_id = auth.uid()
                         and public.on_is_business_owner());
drop policy if exists on_businesses_update on public.on_businesses;
create policy on_businesses_update on public.on_businesses
  for update using (owner_id = auth.uid() or public.on_is_admin())
  with check (owner_id = auth.uid() or public.on_is_admin());
drop policy if exists on_businesses_delete on public.on_businesses;
create policy on_businesses_delete on public.on_businesses
  for delete using (owner_id = auth.uid() or public.on_is_admin());

drop policy if exists on_members_rw on public.on_business_members;
create policy on_members_rw on public.on_business_members
  for all using (public.on_is_business_member(business_id) or public.on_is_admin())
  with check (exists (select 1 from public.on_businesses b
                      where b.id = business_id and b.owner_id = auth.uid())
              or public.on_is_admin());

drop policy if exists on_services_read on public.on_services;
create policy on_services_read on public.on_services for select using (true);
drop policy if exists on_services_write on public.on_services;
create policy on_services_write on public.on_services
  for all using (public.on_is_business_member(business_id) or public.on_is_admin())
  with check (public.on_is_business_member(business_id) or public.on_is_admin());

drop policy if exists on_slots_read on public.on_availability_slots;
create policy on_slots_read on public.on_availability_slots for select using (true);
drop policy if exists on_slots_write on public.on_availability_slots;
create policy on_slots_write on public.on_availability_slots
  for all using (public.on_is_business_member(business_id) or public.on_is_admin())
  with check (public.on_is_business_member(business_id) or public.on_is_admin());

-- requests are created/transitioned ONLY through the RPCs above
drop policy if exists on_requests_read on public.on_requests;
create policy on_requests_read on public.on_requests
  for select using (customer_id = auth.uid()
                    or public.on_is_business_member(business_id)
                    or public.on_is_admin());

drop policy if exists on_history_read on public.on_request_history;
create policy on_history_read on public.on_request_history
  for select using (exists (select 1 from public.on_requests r where r.id = request_id
                    and (r.customer_id = auth.uid()
                         or public.on_is_business_member(r.business_id)
                         or public.on_is_admin())));

drop policy if exists on_payments_read on public.on_payments;
create policy on_payments_read on public.on_payments
  for select using (exists (select 1 from public.on_requests r where r.id = request_id
                    and (r.customer_id = auth.uid()
                         or public.on_is_business_member(r.business_id)
                         or public.on_is_admin())));

drop policy if exists on_reviews_read on public.on_reviews;
create policy on_reviews_read on public.on_reviews for select using (true);
drop policy if exists on_reviews_insert on public.on_reviews;
create policy on_reviews_insert on public.on_reviews
  for insert with check (customer_id = auth.uid() and exists (
    select 1 from public.on_requests r
     where r.id = request_id and r.customer_id = auth.uid()
       and r.status = 'Completed' and r.business_id = business_id));

drop policy if exists on_attachments_rw on public.on_attachments;
create policy on_attachments_rw on public.on_attachments
  for all using (owner_id = auth.uid() or public.on_is_admin())
  with check (owner_id = auth.uid() or public.on_is_admin());

-- audit log: insert own actions, read only as admin (append-only: no update/delete)
drop policy if exists on_audit_insert on public.on_audit_log;
create policy on_audit_insert on public.on_audit_log
  for insert with check (actor_id = auth.uid());
drop policy if exists on_audit_read on public.on_audit_log;
create policy on_audit_read on public.on_audit_log
  for select using (public.on_is_admin() or actor_id = auth.uid());

drop policy if exists on_idem_rw on public.on_idempotency_keys;
create policy on_idem_rw on public.on_idempotency_keys
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- private storage bucket for attachments (run once; safe to re-run)
insert into storage.buckets (id, name, public)
values ('on-attachments','on-attachments', false)
on conflict (id) do nothing;

-- verification query (run after deployment; expect 12 on_* tables + on_* functions)
-- select tablename from pg_tables where schemaname='public' and tablename like 'on\_%' order by 1;
-- select proname from pg_proc where proname like 'on_%' order by 1;

-- ---------- role-escalation guard (added after security review) ----------
-- A customer must not be able to PATCH their own profile role to 'admin'.
-- Role changes are allowed only for an existing admin, or from the SQL
-- editor / service role (auth.uid() is null) for first-admin bootstrap.
create or replace function public.on_guard_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.on_is_admin() then
    if tg_op = 'INSERT' and new.role <> 'customer' then
      raise exception 'ROLE_CHANGE_FORBIDDEN';
    end if;
    if tg_op = 'UPDATE' then
      -- The ONE self-service promotion: on_claim_business_owner() sets the
      -- transaction-local flag below and may only move the caller's own
      -- profile customer/business_staff -> business_owner. It can never
      -- produce 'admin' or touch another user's row, and no REST call can
      -- set this flag (PostgREST exposes no set_config endpoint).
      if current_setting('on.role_assignment', true) = 'business_owner_claim'
         and new.id = auth.uid()
         and old.role in ('customer','business_staff')
         and new.role = 'business_owner' then
        null; -- allowed claim; account_type may move to 'business' with it
      elsif new.role is distinct from old.role
         or new.account_type is distinct from old.account_type then
        raise exception 'ROLE_CHANGE_FORBIDDEN';
      end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists on_now_profiles_guard_role on public.on_profiles;
create trigger on_now_profiles_guard_role
  before insert or update on public.on_profiles
  for each row execute function public.on_guard_profile_role();

-- one audit row per sync operation, so client retries cannot duplicate it
create unique index if not exists on_audit_idem_unique
  on public.on_audit_log (actor_id, idempotency_key)
  where idempotency_key <> '';

-- ============================================================================
-- ADDENDUM 2026-12-30 — run this section ONCE in the SQL Editor.
-- Verified live against the owner project: the on_* tables exist, but
-- anon/authenticated have NO table privileges (HTTP 401, SQLSTATE 42501
-- "permission denied for table on_businesses"), so the app cannot read or
-- write. RLS policies alone are not enough; GRANTs are required too.
-- This section is additive and idempotent; it does not alter existing data.
-- ============================================================================

-- public registry reads (search) for guests and signed-in users
grant select on public.on_businesses, public.on_services,
  public.on_availability_slots, public.on_reviews to anon, authenticated;

-- business-side writes (RLS still restricts rows to owner/members)
grant select, insert, update, delete on public.on_businesses,
  public.on_business_members, public.on_services,
  public.on_availability_slots, public.on_attachments,
  public.on_idempotency_keys to authenticated;

-- requests/history/payments: read own rows; writes only via RPC below
grant select on public.on_requests, public.on_request_history,
  public.on_payments to authenticated;

-- reviews + audit: insert own, read per policy (append-only audit)
grant select, insert on public.on_reviews, public.on_audit_log to authenticated;

-- identity sequences used by history/audit inserts inside RPCs
grant usage, select on sequence public.on_request_history_id_seq,
  public.on_audit_log_id_seq to authenticated;

-- RLS helper functions must be executable by the querying roles
grant execute on function public.on_is_admin() to anon, authenticated;
grant execute on function public.on_is_business_member(uuid) to anon, authenticated;

-- request RPCs: signed-in users only
revoke execute on function public.on_create_request(uuid,uuid,text,text,text,text) from public, anon;
revoke execute on function public.on_set_request_status(uuid,public.on_request_status) from public, anon;
grant execute on function public.on_create_request(uuid,uuid,text,text,text,text) to authenticated;
grant execute on function public.on_set_request_status(uuid,public.on_request_status) to authenticated;

-- ---------- alternative-time flow (business offers, customer decides) ----------
create or replace function public.on_offer_alt(
  p_request_id uuid, p_alt_slot_id uuid)
returns public.on_requests
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_req public.on_requests;
  v_slot public.on_availability_slots;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_req from public.on_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  if not (public.on_is_business_member(v_req.business_id) or public.on_is_admin()) then
    raise exception 'FORBIDDEN';
  end if;
  if v_req.status <> 'Pending' then
    raise exception 'ILLEGAL_TRANSITION % -> AltProposed', v_req.status;
  end if;
  select * into v_slot from public.on_availability_slots
   where id = p_alt_slot_id and service_id = v_req.service_id
     and business_id = v_req.business_id;
  if not found then raise exception 'SLOT_NOT_FOUND'; end if;
  if v_slot.id = v_req.slot_id then raise exception 'ALT_SAME_SLOT'; end if;
  if v_slot.booked >= v_slot.capacity then raise exception 'SLOT_FULL'; end if;
  -- proposal only: the original slot stays held until the customer accepts
  update public.on_requests set alt_slot_id = v_slot.id, updated_at = now()
   where id = v_req.id returning * into v_req;
  insert into public.on_request_history (request_id, actor_id, from_status, to_status)
  values (v_req.id, v_uid, v_req.status::text, 'AltProposed');
  insert into public.on_audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'request.alt_proposed', 'on_requests', v_req.id::text);
  return v_req;
end $$;

create or replace function public.on_accept_alt(p_request_id uuid)
returns public.on_requests
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_req public.on_requests;
  v_alt public.on_availability_slots;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_req from public.on_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  if v_req.customer_id <> v_uid and not public.on_is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  if v_req.alt_slot_id is null then raise exception 'NO_ALT_PROPOSED'; end if;
  -- lock both slots in id order: two customers swapping slots cannot deadlock
  perform 1 from public.on_availability_slots
   where id in (v_req.alt_slot_id, v_req.slot_id) order by id for update;
  select * into v_alt from public.on_availability_slots
   where id = v_req.alt_slot_id and business_id = v_req.business_id;
  if not found then raise exception 'SLOT_NOT_FOUND'; end if;
  if v_alt.booked >= v_alt.capacity then raise exception 'SLOT_FULL'; end if;
  perform set_config('on.slot_booking', '1', true);     -- guard: RPC may move booked
  if v_req.slot_id is not null then
    update public.on_availability_slots
       set booked = greatest(0, booked - 1), updated_at = now()
     where id = v_req.slot_id;
  end if;
  update public.on_availability_slots
     set booked = booked + 1, updated_at = now() where id = v_alt.id;
  update public.on_requests
     set slot_id = v_alt.id, alt_slot_id = null, updated_at = now()
   where id = v_req.id returning * into v_req;
  insert into public.on_request_history (request_id, actor_id, from_status, to_status)
  values (v_req.id, v_uid, v_req.status::text, 'AltAccepted');
  insert into public.on_audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'request.alt_accepted', 'on_requests', v_req.id::text);
  return v_req;
end $$;

create or replace function public.on_decline_alt(p_request_id uuid)
returns public.on_requests
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_req public.on_requests;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_req from public.on_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  if v_req.customer_id <> v_uid and not public.on_is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  update public.on_requests set alt_slot_id = null, updated_at = now()
   where id = v_req.id returning * into v_req;
  insert into public.on_request_history (request_id, actor_id, from_status, to_status)
  values (v_req.id, v_uid, v_req.status::text, 'AltDeclined');
  insert into public.on_audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'request.alt_declined', 'on_requests', v_req.id::text);
  return v_req;
end $$;

revoke execute on function public.on_offer_alt(uuid,uuid) from public, anon;
revoke execute on function public.on_accept_alt(uuid) from public, anon;
revoke execute on function public.on_decline_alt(uuid) from public, anon;
grant execute on function public.on_offer_alt(uuid,uuid) to authenticated;
grant execute on function public.on_accept_alt(uuid) to authenticated;
grant execute on function public.on_decline_alt(uuid) to authenticated;

-- verification after running this section (as anon key, expect HTTP 200 []):
--   GET /rest/v1/on_businesses?select=id&limit=1

-- ============================================================================
-- ADDENDUM 2 — 2026-12-30 — availability-slot model fix. Run this section
-- ONCE in the SQL Editor (after ADDENDUM above). Safe to re-run.
--
-- Problem: on_availability_slots was unique only on (business_id,
-- client_id). client_id is the client-generated sync id of the slot row
-- (not a customer), so that constraint never limited the calendar — but it
-- also never identified a business slot: the same service+date+time could
-- be inserted twice as two rows (double capacity, split bookings), a slot
-- could point at a service of a different business, and a business could
-- edit/delete a slot out from under active bookings or rewrite booked
-- directly through the API.
--
-- Fix: the business-slot identity (service_id, slot_date, slot_time)
-- becomes unique — many slots per service and per day stay allowed,
-- duplicates of the same slot do not. A composite FK ties slot.business_id
-- to its service's business. A guard trigger blocks date/time/service
-- moves and deletes while active bookings depend on the slot, and makes
-- booked writable only by the booking RPCs (which keep the FOR UPDATE
-- capacity lock, so parallel requests cannot take the same place).
-- Existing data is preserved: mismatched business_id is corrected from the
-- service, and duplicate slots are merged into the earliest row with their
-- requests repointed and booked summed — no booking is deleted.
-- ============================================================================

-- 1) a slot belongs to its service's business (service is source of truth)
update public.on_availability_slots s
   set business_id = v.business_id, updated_at = now()
  from public.on_services v
 where v.id = s.service_id and s.business_id <> v.business_id;

-- 2) merge duplicate business slots (same service+date+time), keeping the
--    earliest row; requests are repointed first so nothing is orphaned
with groups as (
  select service_id, slot_date, slot_time,
         (array_agg(id order by created_at, id))[1] as keep_id
    from public.on_availability_slots
   group by service_id, slot_date, slot_time
  having count(*) > 1
), dup as (
  select s.id as dup_id, g.keep_id
    from public.on_availability_slots s
    join groups g on g.service_id = s.service_id
                 and g.slot_date = s.slot_date and g.slot_time = s.slot_time
   where s.id <> g.keep_id
)
update public.on_requests r set slot_id = d.keep_id
  from dup d where r.slot_id = d.dup_id;

with groups as (
  select service_id, slot_date, slot_time,
         (array_agg(id order by created_at, id))[1] as keep_id
    from public.on_availability_slots
   group by service_id, slot_date, slot_time
  having count(*) > 1
), dup as (
  select s.id as dup_id, g.keep_id
    from public.on_availability_slots s
    join groups g on g.service_id = s.service_id
                 and g.slot_date = s.slot_date and g.slot_time = s.slot_time
   where s.id <> g.keep_id
)
update public.on_requests r set alt_slot_id = d.keep_id
  from dup d where r.alt_slot_id = d.dup_id;

-- keeper inherits the summed bookings; capacity never drops below booked
-- (if summed booked ever exceeded 1000 the capacity check stops the script
-- loudly instead of silently losing bookings — fix those rows manually)
with groups as (
  select service_id, slot_date, slot_time,
         (array_agg(id order by created_at, id))[1] as keep_id,
         sum(booked) as total_booked, max(capacity) as max_capacity
    from public.on_availability_slots
   group by service_id, slot_date, slot_time
  having count(*) > 1
)
update public.on_availability_slots s
   set booked = g.total_booked,
       capacity = least(1000, greatest(g.max_capacity, g.total_booked)),
       updated_at = now()
  from groups g where s.id = g.keep_id;

with groups as (
  select service_id, slot_date, slot_time,
         (array_agg(id order by created_at, id))[1] as keep_id
    from public.on_availability_slots
   group by service_id, slot_date, slot_time
  having count(*) > 1
)
delete from public.on_availability_slots s
 using groups g
 where s.service_id = g.service_id and s.slot_date = g.slot_date
   and s.slot_time = g.slot_time and s.id <> g.keep_id;

-- 3) constraints: service<->business composite FK + natural unique key
do $$ begin
  if not exists (select 1 from pg_constraint
                  where conname = 'on_services_id_business_key'
                    and conrelid = 'public.on_services'::regclass) then
    alter table public.on_services
      add constraint on_services_id_business_key unique (id, business_id);
  end if;
end $$;

do $$ begin
  if not exists (select 1 from pg_constraint
                  where conname = 'on_slots_service_business_fk'
                    and conrelid = 'public.on_availability_slots'::regclass) then
    alter table public.on_availability_slots
      add constraint on_slots_service_business_fk
      foreign key (service_id, business_id)
      references public.on_services (id, business_id)
      on delete cascade not valid;
  end if;
end $$;

do $$ begin
  alter table public.on_availability_slots
    validate constraint on_slots_service_business_fk;
exception when others then
  -- NOT VALID still enforces every new/updated row; only pre-existing
  -- violations (none expected after step 1) would remain unvalidated
  raise notice 'on_slots_service_business_fk left NOT VALID: %', sqlerrm;
end $$;

create unique index if not exists on_slots_natural_unique
  on public.on_availability_slots (service_id, slot_date, slot_time);

-- 4) slot edit/delete guard (identical to the base-schema definition)
create or replace function public.on_guard_slot_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_active boolean;
begin
  if auth.uid() is null then                      -- owner maintenance path
    if tg_op = 'DELETE' then return old; end if;
    if tg_op = 'UPDATE' then new.updated_at := now(); end if;
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.booked := 0;
    return new;
  end if;
  select exists (
    select 1 from public.on_requests r
     where (r.slot_id = old.id and r.status in ('Pending','Confirmed','InProgress'))
        or (r.alt_slot_id = old.id and r.status = 'Pending')
  ) into v_active;
  if tg_op = 'DELETE' then
    if v_active then raise exception 'SLOT_IN_USE'; end if;
    return old;
  end if;
  -- UPDATE
  if new.booked is distinct from old.booked
     and coalesce(current_setting('on.slot_booking', true), '') <> '1' then
    raise exception 'SLOT_BOOKED_READONLY';
  end if;
  if v_active and (new.slot_date is distinct from old.slot_date
                or new.slot_time is distinct from old.slot_time
                or new.service_id is distinct from old.service_id
                or new.business_id is distinct from old.business_id) then
    raise exception 'SLOT_IN_USE';
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists on_now_slots_guard on public.on_availability_slots;
create trigger on_now_slots_guard
  before insert or update or delete on public.on_availability_slots
  for each row execute function public.on_guard_slot_change();

-- 5) booking RPCs: same contracts, now setting the guard flag before
--    moving booked, verifying slot<->business, locking in id order
create or replace function public.on_create_request(
  p_service_id uuid, p_slot_id uuid, p_customer_name text,
  p_customer_phone text, p_note text, p_idempotency_key text)
returns public.on_requests
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_svc public.on_services;
  v_slot public.on_availability_slots;
  v_req public.on_requests;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  if p_idempotency_key is null or char_length(p_idempotency_key) < 8 then
    raise exception 'IDEMPOTENCY_KEY_REQUIRED';
  end if;

  select * into v_req from public.on_requests
   where customer_id = v_uid and idempotency_key = p_idempotency_key;
  if found then return v_req; end if;                 -- safe retry

  select * into v_svc from public.on_services where id = p_service_id and active;
  if not found then raise exception 'SERVICE_NOT_FOUND'; end if;

  select * into v_slot from public.on_availability_slots
   where id = p_slot_id and service_id = p_service_id
     and business_id = v_svc.business_id
   for update;                                          -- capacity lock
  if not found then raise exception 'SLOT_NOT_FOUND'; end if;
  if v_slot.booked >= v_slot.capacity then raise exception 'SLOT_FULL'; end if;

  perform set_config('on.slot_booking', '1', true);     -- guard: RPC may move booked
  update public.on_availability_slots
     set booked = booked + 1, updated_at = now() where id = v_slot.id;

  insert into public.on_requests
    (code, customer_id, business_id, service_id, slot_id, customer_name,
     customer_phone, note, price_agorot, status, idempotency_key)
  values
    ('ON-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
     v_uid, v_svc.business_id, v_svc.id, v_slot.id,
     coalesce(p_customer_name,''), coalesce(p_customer_phone,''),
     coalesce(p_note,''), v_svc.price_agorot, 'Pending', p_idempotency_key)
  returning * into v_req;

  insert into public.on_request_history (request_id, actor_id, to_status)
  values (v_req.id, v_uid, 'Pending');
  insert into public.on_audit_log (actor_id, action, entity, entity_id, idempotency_key)
  values (v_uid, 'request.created', 'on_requests', v_req.id::text, p_idempotency_key);
  return v_req;
exception when unique_violation then
  select * into v_req from public.on_requests
   where customer_id = v_uid and idempotency_key = p_idempotency_key;
  return v_req;                                         -- concurrent retry
end $$;

create or replace function public.on_set_request_status(
  p_request_id uuid, p_status public.on_request_status)
returns public.on_requests
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_req public.on_requests;
  v_is_customer boolean;
  v_is_member boolean;
  v_ok boolean := false;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_req from public.on_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  v_is_customer := v_req.customer_id = v_uid;
  v_is_member := public.on_is_business_member(v_req.business_id);
  if not (v_is_customer or v_is_member or public.on_is_admin()) then
    raise exception 'FORBIDDEN';
  end if;

  if v_req.status = 'Pending' and p_status in ('Confirmed','Rejected') and v_is_member then v_ok := true; end if;
  if v_req.status in ('Pending','Confirmed') and p_status = 'Cancelled' and v_is_customer then v_ok := true; end if;
  if v_req.status = 'Confirmed' and p_status = 'InProgress' and v_is_member then v_ok := true; end if;
  if v_req.status = 'InProgress' and p_status = 'Completed' and v_is_member then v_ok := true; end if;
  if not v_ok then raise exception 'ILLEGAL_TRANSITION % -> %', v_req.status, p_status; end if;

  if p_status in ('Cancelled','Rejected') and v_req.slot_id is not null then
    perform set_config('on.slot_booking', '1', true);   -- guard: RPC may move booked
    update public.on_availability_slots
       set booked = greatest(0, booked - 1), updated_at = now()
     where id = v_req.slot_id;
  end if;

  update public.on_requests set status = p_status, alt_slot_id = null, updated_at = now()
   where id = v_req.id returning * into v_req;
  insert into public.on_request_history (request_id, actor_id, from_status, to_status)
  values (v_req.id, v_uid, null, p_status::text);
  insert into public.on_audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'request.' || lower(p_status::text), 'on_requests', v_req.id::text);
  return v_req;
end $$;

create or replace function public.on_offer_alt(
  p_request_id uuid, p_alt_slot_id uuid)
returns public.on_requests
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_req public.on_requests;
  v_slot public.on_availability_slots;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_req from public.on_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  if not (public.on_is_business_member(v_req.business_id) or public.on_is_admin()) then
    raise exception 'FORBIDDEN';
  end if;
  if v_req.status <> 'Pending' then
    raise exception 'ILLEGAL_TRANSITION % -> AltProposed', v_req.status;
  end if;
  select * into v_slot from public.on_availability_slots
   where id = p_alt_slot_id and service_id = v_req.service_id
     and business_id = v_req.business_id;
  if not found then raise exception 'SLOT_NOT_FOUND'; end if;
  if v_slot.id = v_req.slot_id then raise exception 'ALT_SAME_SLOT'; end if;
  if v_slot.booked >= v_slot.capacity then raise exception 'SLOT_FULL'; end if;
  -- proposal only: the original slot stays held until the customer accepts
  update public.on_requests set alt_slot_id = v_slot.id, updated_at = now()
   where id = v_req.id returning * into v_req;
  insert into public.on_request_history (request_id, actor_id, from_status, to_status)
  values (v_req.id, v_uid, v_req.status::text, 'AltProposed');
  insert into public.on_audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'request.alt_proposed', 'on_requests', v_req.id::text);
  return v_req;
end $$;

create or replace function public.on_accept_alt(p_request_id uuid)
returns public.on_requests
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_req public.on_requests;
  v_alt public.on_availability_slots;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  select * into v_req from public.on_requests where id = p_request_id for update;
  if not found then raise exception 'REQUEST_NOT_FOUND'; end if;
  if v_req.customer_id <> v_uid and not public.on_is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  if v_req.alt_slot_id is null then raise exception 'NO_ALT_PROPOSED'; end if;
  -- lock both slots in id order: two customers swapping slots cannot deadlock
  perform 1 from public.on_availability_slots
   where id in (v_req.alt_slot_id, v_req.slot_id) order by id for update;
  select * into v_alt from public.on_availability_slots
   where id = v_req.alt_slot_id and business_id = v_req.business_id;
  if not found then raise exception 'SLOT_NOT_FOUND'; end if;
  if v_alt.booked >= v_alt.capacity then raise exception 'SLOT_FULL'; end if;
  perform set_config('on.slot_booking', '1', true);     -- guard: RPC may move booked
  if v_req.slot_id is not null then
    update public.on_availability_slots
       set booked = greatest(0, booked - 1), updated_at = now()
     where id = v_req.slot_id;
  end if;
  update public.on_availability_slots
     set booked = booked + 1, updated_at = now() where id = v_alt.id;
  update public.on_requests
     set slot_id = v_alt.id, alt_slot_id = null, updated_at = now()
   where id = v_req.id returning * into v_req;
  insert into public.on_request_history (request_id, actor_id, from_status, to_status)
  values (v_req.id, v_uid, v_req.status::text, 'AltAccepted');
  insert into public.on_audit_log (actor_id, action, entity, entity_id)
  values (v_uid, 'request.alt_accepted', 'on_requests', v_req.id::text);
  return v_req;
end $$;

revoke execute on function public.on_create_request(uuid,uuid,text,text,text,text) from public, anon;
revoke execute on function public.on_set_request_status(uuid,public.on_request_status) from public, anon;
revoke execute on function public.on_offer_alt(uuid,uuid) from public, anon;
revoke execute on function public.on_accept_alt(uuid) from public, anon;
grant execute on function public.on_create_request(uuid,uuid,text,text,text,text) to authenticated;
grant execute on function public.on_set_request_status(uuid,public.on_request_status) to authenticated;
grant execute on function public.on_offer_alt(uuid,uuid) to authenticated;
grant execute on function public.on_accept_alt(uuid) to authenticated;

-- verification after running this section (expect: 0 duplicate groups,
-- the unique index present, and the guard trigger present):
--   select service_id, slot_date, slot_time, count(*) from
--     public.on_availability_slots group by 1,2,3 having count(*) > 1;
--   select indexname from pg_indexes where tablename = 'on_availability_slots';
--   select tgname from pg_trigger where tgrelid =
--     'public.on_availability_slots'::regclass and not tgisinternal;

-- ============================================================================
-- ADDENDUM 3 — 2026-12-30 — business registration flow. Run this section
-- ONCE in the SQL Editor (after ADDENDUM and ADDENDUM 2). Safe to re-run.
-- Additive only: no table is recreated and no data is deleted.
--
-- Adds the registration details a new business enters (address/location,
-- opening hours, service areas, photo paths in the private on-attachments
-- bucket) and an explicit lifecycle status:
--   draft                — being set up, NOT shown to customers
--   pending_verification — submitted, awaiting verification, NOT verified
--   active               — live after verification (admin decision)
--   suspended            — suspended (admin decision), not shown
-- A guard trigger stops a business from verifying or activating itself:
-- non-admin API users may only move draft <-> pending_verification and can
-- never change verification. Until this section runs, the client saves the
-- base columns and tells the user the extra fields are not on the server yet.
-- ============================================================================

alter table public.on_businesses
  add column if not exists address text not null default '',
  add column if not exists opening_hours text not null default '',
  add column if not exists service_areas text not null default '',
  add column if not exists photo_paths text[] not null default '{}',
  add column if not exists lifecycle_status text not null
    default 'pending_verification';

do $$ begin
  alter table public.on_businesses
    add constraint on_businesses_lifecycle_check
    check (lifecycle_status in
      ('draft','pending_verification','active','suspended'));
exception when duplicate_object then null; end $$;

-- backfill existing rows from their verification state (idempotent)
update public.on_businesses
   set lifecycle_status = case verification
         when 'verified' then 'active'
         when 'rejected' then 'suspended'
         else 'pending_verification' end
 where lifecycle_status = 'pending_verification'
   and verification <> 'pending';

create or replace function public.on_guard_business_status()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.on_is_admin() then
    return new;  -- owner maintenance (SQL editor) / admin: full control
  end if;
  if tg_op = 'INSERT' then
    if new.verification <> 'pending' then
      raise exception 'VERIFICATION_ADMIN_ONLY';
    end if;
    if new.lifecycle_status not in ('draft','pending_verification') then
      raise exception 'LIFECYCLE_ADMIN_ONLY';
    end if;
    return new;
  end if;
  -- UPDATE by the owner/member: details may change, status may only move
  -- between draft and pending_verification; verification never changes.
  if new.verification is distinct from old.verification then
    raise exception 'VERIFICATION_ADMIN_ONLY';
  end if;
  if new.lifecycle_status is distinct from old.lifecycle_status
     and not (old.lifecycle_status in ('draft','pending_verification')
              and new.lifecycle_status in ('draft','pending_verification')) then
    raise exception 'LIFECYCLE_ADMIN_ONLY';
  end if;
  return new;
end $$;
drop trigger if exists on_now_businesses_guard_status on public.on_businesses;
create trigger on_now_businesses_guard_status
  before insert or update on public.on_businesses
  for each row execute function public.on_guard_business_status();

-- business photos: private bucket, each user only inside their own folder
-- (path: <auth.uid()>/business/<business_id>/<file>)
drop policy if exists on_attachments_own_folder on storage.objects;
create policy on_attachments_own_folder on storage.objects
  for all to authenticated
  using (bucket_id = 'on-attachments'
         and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'on-attachments'
         and (storage.foldername(name))[1] = auth.uid()::text);

-- verification after running this section (expect the 5 columns + trigger):
--   select column_name from information_schema.columns
--    where table_name = 'on_businesses' order by 1;
--   select tgname from pg_trigger where tgrelid =
--     'public.on_businesses'::regclass and not tgisinternal;


-- ============================================================================
-- ADDENDUM 4 — 2026-12-30 — secure business_owner role assignment.
-- Run this section ONCE in the SQL Editor (after ADDENDUM, 2 and 3).
-- Safe to re-run. Additive only: no table is recreated, no data is deleted.
--
-- The bug this fixes: every signup was created role='customer' and the
-- client flipped S.backend.role to 'business_owner' locally after business
-- registration. That local flip grants nothing in RLS. Now:
--   1. account_type chosen at signup is persisted server-side on
--      on_profiles by the signup trigger (default 'customer').
--   2. role still always starts 'customer'. business_owner is assigned
--      ONLY by on_claim_business_owner() below: authenticated caller,
--      confirmed email, own profile row locked FOR UPDATE, promotion
--      customer/business_staff -> business_owner only (never admin),
--      audited in on_audit_log. No service-role key in the browser, no
--      client PATCH of role/account_type (column grants + guard trigger).
--   3. on_businesses INSERT requires owner_id = auth.uid() AND the server
--      role business_owner/admin, so a business can be created only after
--      the server has actually assigned the role, and never for another
--      user. Existing rows keep owner update/delete (no lock-out).
-- Business registration is open self-service by design, so any confirmed
-- account may claim business_owner for ITSELF (that is what "register as a
-- business" means); the claim grants no access to anyone else's data.
-- ============================================================================

alter table public.on_profiles
  add column if not exists account_type text not null default 'customer';

do $$ begin
  alter table public.on_profiles
    add constraint on_profiles_account_type_check
    check (account_type in ('customer','business'));
exception when duplicate_object then null; end $$;

-- backfill: accounts that already own a business (or already hold the role)
-- chose the business path; everyone else stays 'customer' (idempotent)
update public.on_profiles p set account_type = 'business'
 where p.account_type = 'customer'
   and (p.role = 'business_owner'
        or exists (select 1 from public.on_businesses b
                    where b.owner_id = p.id));

-- signup trigger: persist account_type, role always 'customer'
create or replace function public.on_handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.on_profiles (id, role, account_type, display_name, phone)
  values (new.id, 'customer',
          case when new.raw_user_meta_data->>'account_type' = 'business'
               then 'business' else 'customer' end,
          coalesce(new.raw_user_meta_data->>'display_name',''),
          coalesce(new.raw_user_meta_data->>'phone',''))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_now_auth_user_created on auth.users;
create trigger on_now_auth_user_created
  after insert on auth.users
  for each row execute function public.on_handle_new_user();

create or replace function public.on_is_business_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.on_profiles p
                 where p.id = auth.uid()
                   and p.role in ('business_owner','admin'));
$$;
grant execute on function public.on_is_business_owner() to anon, authenticated;

-- guard trigger: role/account_type are not client-writable; the only
-- self-service move is the claim RPC's customer/business_staff ->
-- business_owner on the caller's own row (see base definition above)
create or replace function public.on_guard_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.on_is_admin() then
    if tg_op = 'INSERT' and new.role <> 'customer' then
      raise exception 'ROLE_CHANGE_FORBIDDEN';
    end if;
    if tg_op = 'UPDATE' then
      if current_setting('on.role_assignment', true) = 'business_owner_claim'
         and new.id = auth.uid()
         and old.role in ('customer','business_staff')
         and new.role = 'business_owner' then
        null;
      elsif new.role is distinct from old.role
         or new.account_type is distinct from old.account_type then
        raise exception 'ROLE_CHANGE_FORBIDDEN';
      end if;
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists on_now_profiles_guard_role on public.on_profiles;
create trigger on_now_profiles_guard_role
  before insert or update on public.on_profiles
  for each row execute function public.on_guard_profile_role();

-- clients may read their own profile and edit display fields only;
-- role and account_type have no client write grant at all
grant select on public.on_profiles to authenticated;
revoke insert, update, delete on public.on_profiles from authenticated, anon;
grant insert (id, display_name, phone, locale, country)
  on public.on_profiles to authenticated;
grant update (display_name, phone, locale, country)
  on public.on_profiles to authenticated;

-- the secure assignment itself
create or replace function public.on_claim_business_owner()
returns table (role public.on_role, account_type text)
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_prof public.on_profiles;
  v_meta jsonb;
begin
  if v_uid is null then raise exception 'AUTH_REQUIRED'; end if;
  -- business_owner only for a confirmed account (email verification done;
  -- with autoconfirm Supabase stamps email_confirmed_at at signup)
  if not exists (select 1 from auth.users u
                  where u.id = v_uid and u.email_confirmed_at is not null) then
    raise exception 'EMAIL_NOT_CONFIRMED';
  end if;
  -- legacy account without a profile row: create it as customer first
  select u.raw_user_meta_data into v_meta from auth.users u where u.id = v_uid;
  insert into public.on_profiles (id, role, account_type, display_name, phone)
  values (v_uid, 'customer',
          case when v_meta->>'account_type' = 'business'
               then 'business' else 'customer' end,
          coalesce(v_meta->>'display_name',''),
          coalesce(v_meta->>'phone',''))
  on conflict (id) do nothing;
  select * into v_prof from public.on_profiles
   where id = v_uid for update;
  if not found then raise exception 'PROFILE_NOT_FOUND'; end if;
  if v_prof.role in ('business_owner','admin') then
    return query select v_prof.role, v_prof.account_type;  -- idempotent
    return;
  end if;
  -- customer / business_staff -> business_owner, own row only, audited.
  -- The guard trigger admits exactly this move under the flag below.
  perform set_config('on.role_assignment', 'business_owner_claim', true);
  update public.on_profiles
     set role = 'business_owner', account_type = 'business', updated_at = now()
   where id = v_uid
   returning * into v_prof;
  insert into public.on_audit_log
    (actor_id, actor_role, action, entity, entity_id)
  values (v_uid, 'business_owner', 'role.business_owner_claimed',
          'on_profiles', v_uid::text);
  return query select v_prof.role, v_prof.account_type;
end $$;
revoke execute on function public.on_claim_business_owner() from public, anon;
grant execute on function public.on_claim_business_owner() to authenticated;

-- business creation now requires the server role (see base policies above)
drop policy if exists on_businesses_write on public.on_businesses;
drop policy if exists on_businesses_insert on public.on_businesses;
create policy on_businesses_insert on public.on_businesses
  for insert with check (owner_id = auth.uid()
                         and public.on_is_business_owner());
drop policy if exists on_businesses_update on public.on_businesses;
create policy on_businesses_update on public.on_businesses
  for update using (owner_id = auth.uid() or public.on_is_admin())
  with check (owner_id = auth.uid() or public.on_is_admin());
drop policy if exists on_businesses_delete on public.on_businesses;
create policy on_businesses_delete on public.on_businesses
  for delete using (owner_id = auth.uid() or public.on_is_admin());

-- verification after running this section:
--   select column_name from information_schema.columns
--    where table_name = 'on_profiles' and column_name = 'account_type';
--   select proname from pg_proc where proname = 'on_claim_business_owner';
--   -- as a signed-in business user (expect one row, role business_owner):
--   POST /rest/v1/rpc/on_claim_business_owner  {}
--   -- then GET /rest/v1/on_profiles?select=role,account_type (own row):
--   --   [{"role":"business_owner","account_type":"business"}]
--   -- negative checks: PATCH on_profiles {"role":"admin"} must fail
--   -- (no column grant / ROLE_CHANGE_FORBIDDEN), and a customer-role
--   -- INSERT into on_businesses must fail RLS until the claim succeeds.
