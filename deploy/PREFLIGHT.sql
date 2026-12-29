-- DO IT v11 PREFLIGHT — READ ONLY.
-- Run before any installation SQL. This file does not create, update,
-- delete, grant, revoke or drop anything.
-- Save the complete result with the database backup.
-- STOP if an existing expected table is missing required columns or
-- has incompatible types: CREATE TABLE IF NOT EXISTS will not repair it.

select now() as checked_at, current_database() as database_name,
       current_user as database_user;

with expected(table_name) as (
  values
    ('search_rate_limits'),
    ('commerce_profiles'), ('commerce_settings'),
    ('commerce_supplier_accounts'), ('commerce_products'),
    ('commerce_orders'), ('commerce_order_items'),
    ('commerce_evidence'), ('commerce_payments'),
    ('commerce_supplier_payments'), ('commerce_provider_connections'),
    ('commerce_webhook_events'), ('commerce_rate_limits'),
    ('commerce_audit_log'),
    ('booking_orders'), ('booking_events')
)
select e.table_name,
       (to_regclass('public.' || e.table_name) is not null) as exists_now,
       c.relrowsecurity as rls_enabled,
       c.reltuples::bigint as estimated_rows
from expected e
left join pg_class c
  on c.oid = to_regclass('public.' || e.table_name)
order by e.table_name;

-- Existing columns for every expected table that is already present.
select table_name, ordinal_position, column_name, data_type,
       is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'search_rate_limits','commerce_profiles','commerce_settings',
    'commerce_supplier_accounts','commerce_products','commerce_orders',
    'commerce_order_items','commerce_evidence','commerce_payments',
    'commerce_supplier_payments','commerce_provider_connections',
    'commerce_webhook_events','commerce_rate_limits','commerce_audit_log',
    'booking_orders','booking_events')
order by table_name, ordinal_position;

-- Existing RLS policies. Back up these definitions before installation;
-- the install files replace only their own named policies.
select schemaname, tablename, policyname, permissive, roles, cmd,
       qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in (
    'search_rate_limits','commerce_profiles','commerce_settings',
    'commerce_supplier_accounts','commerce_products','commerce_orders',
    'commerce_order_items','commerce_evidence','commerce_payments',
    'commerce_supplier_payments','commerce_provider_connections',
    'commerce_webhook_events','commerce_rate_limits','commerce_audit_log',
    'booking_orders','booking_events')
order by tablename, policyname;

-- Existing table privileges, especially anon/authenticated access.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in (
    'search_rate_limits','commerce_profiles','commerce_settings',
    'commerce_supplier_accounts','commerce_products','commerce_orders',
    'commerce_order_items','commerce_evidence','commerce_payments',
    'commerce_supplier_payments','commerce_provider_connections',
    'commerce_webhook_events','commerce_rate_limits','commerce_audit_log',
    'booking_orders','booking_events')
order by table_name, grantee, privilege_type;

-- Existing helper functions and who may execute them.
select p.proname as function_name,
       pg_get_function_identity_arguments(p.oid) as arguments,
       p.prosecdef as security_definer,
       coalesce(array_to_string(p.proacl, ', '), 'default ACL') as acl
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'search_rate_limit','commerce_rate_limit','commerce_is_admin',
    'commerce_touch_updated_at')
order by p.proname;

select extname, extversion
from pg_extension
where extname in ('pgcrypto','uuid-ossp')
order by extname;

-- v11.1 booking direct-write audit (read only). Before installing the
-- hardened booking.sql, record whether browser roles can currently
-- write booking tables directly, and whether any existing order holds
-- a status outside the allowed lifecycle (the new CHECK constraint
-- would fail on such rows: stop and inspect, never force).
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('booking_orders','booking_events')
  and grantee in ('anon','authenticated')
order by table_name, grantee, privilege_type;

select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('booking_orders','booking_events')
order by tablename, policyname;

-- Guarded so PREFLIGHT still runs before booking.sql was ever installed.
do $$
begin
  if to_regclass('public.booking_orders') is not null then
    raise notice 'booking_orders status counts: %',
      (select coalesce(string_agg(status || '=' || n, ', '), 'empty')
       from (select status, count(*) as n
             from public.booking_orders group by status) s);
    raise notice 'booking_orders rows outside allowed statuses: %',
      (select count(*) from public.booking_orders
       where status not in ('pending_send','quote_ready',
         'customer_approved','change_requested','cancel_requested',
         'confirmed','cancelled','completed'));
  else
    raise notice 'booking_orders does not exist yet';
  end if;
end $$;

-- v11.2 legacy public.orders audit (read only). Record every
-- INSERT/UPDATE/DELETE grant and write policy for anon/authenticated
-- BEFORE orders-security.sql revokes them, and confirm the sync
-- impact: the app must already sync via do-it-booking
-- (sync_legacy_orders); if an old app build still writes directly,
-- revoking will break its sync — stop and update the app first.
select table_name, grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'orders'
order by grantee, privilege_type;

select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'orders'
order by policyname;

select column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public' and table_name = 'orders'
order by ordinal_position;

do $$
begin
  if to_regclass('public.orders') is not null then
    raise notice 'legacy orders rows: %, provider_confirmed=true: %',
      (select count(*) from public.orders),
      (select count(*) from public.orders where provider_confirmed);
    raise notice 'legacy orders status counts: %',
      (select coalesce(string_agg(coalesce(status,'null') || '=' || n, ', '), 'empty')
       from (select status, count(*) as n
             from public.orders group by status) s);
    raise notice 'legacy orders guard trigger present: %',
      exists (select 1 from pg_trigger
              where tgname = 'orders_guard_sensitive'
                and tgrelid = 'public.orders'::regclass);
  else
    raise notice 'legacy orders table does not exist yet';
  end if;
end $$;
