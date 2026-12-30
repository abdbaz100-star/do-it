-- DO IT Stage 15 — orchestration tables (30.12.2026)
-- STATUS: deploy-ready, NOT applied yet. Run in the owner's
-- existing Supabase project only with explicit approval, then
-- verify RLS with two users before claiming sync works.
-- Rules: RLS on every private table, user separation, order
-- status separate from payment status, idempotency unique key,
-- audit log append-only for owners.

create table if not exists public.doit_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  request text not null,
  status text not null default 'new'
    check (status in ('new','approved','in_progress','done',
                      'failed','cancelled')),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create table if not exists public.doit_plan_steps (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.doit_plans(id)
    on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  step_key text not null,
  domain text not null,
  title text not null,
  kind text not null
    check (kind in ('info','request','booking','payment')),
  provider_state text not null
    check (provider_state in ('connected_verified','info_only',
      'waiting_agreement','waiting_integration')),
  -- order and payment statuses stay separate, always
  order_status text not null default 'new'
    check (order_status in ('new','waiting','approved',
      'in_progress','done','failed','cancelled')),
  payment_status text not null default 'not_started'
    check (payment_status in ('not_started','pending','paid',
      'refunded','failed')),
  provider_confirmed boolean not null default false,
  retries int not null default 0 check (retries between 0 and 3),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  unique (plan_id, idempotency_key),
  -- a booking can never be done without provider confirmation
  check (kind <> 'booking' or order_status <> 'done'
         or provider_confirmed)
);

create table if not exists public.doit_audit_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  plan_id uuid references public.doit_plans(id) on delete set null,
  event text not null,
  detail text,
  created_at timestamptz not null default now()
);

alter table public.doit_plans enable row level security;
alter table public.doit_plan_steps enable row level security;
alter table public.doit_audit_log enable row level security;

drop policy if exists doit_plans_owner on public.doit_plans;
create policy doit_plans_owner on public.doit_plans
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists doit_steps_owner on public.doit_plan_steps;
create policy doit_steps_owner on public.doit_plan_steps
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists doit_audit_owner_read on public.doit_audit_log;
create policy doit_audit_owner_read on public.doit_audit_log
  for select using (auth.uid() = user_id);
drop policy if exists doit_audit_owner_insert on public.doit_audit_log;
create policy doit_audit_owner_insert on public.doit_audit_log
  for insert with check (auth.uid() = user_id);
-- no update/delete policy on the audit log: append-only for owners
