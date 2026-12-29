-- DO IT v11 VERIFY — READ ONLY.
-- Run after search-security.sql, commerce.sql, booking.sql and
-- orders-security.sql (v11.2 legacy orders hardening).
-- Every row should be PASS before functions are treated as deployed.
-- This verifies database structure only; it does not prove an order,
-- provider confirmation or payment.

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
), checks as (
  select 'table_exists:' || e.table_name as check_name,
         to_regclass('public.' || e.table_name) is not null as ok,
         'expected public.' || e.table_name as detail
  from expected e
  union all
  select 'rls_enabled:' || e.table_name,
         coalesce(c.relrowsecurity, false),
         'RLS must be enabled'
  from expected e
  left join pg_class c on c.oid = to_regclass('public.' || e.table_name)
  union all
  select 'policy_exists:' || x.policy_name,
         exists (
           select 1 from pg_policies p
           where p.schemaname = 'public'
             and p.tablename = x.table_name
             and p.policyname = x.policy_name),
         'expected owner/scoped policy'
  from (values
    ('commerce_profiles','commerce_profiles_own'),
    ('commerce_orders','commerce_orders_scoped'),
    ('commerce_order_items','commerce_order_items_scoped'),
    ('commerce_payments','commerce_payments_own'),
    ('booking_orders','booking_orders_own'),
    ('booking_events','booking_events_own')
  ) as x(table_name, policy_name)
  union all
  select 'anon_has_no_access:' || x.table_name,
         not exists (
           select 1 from information_schema.role_table_grants g
           where g.table_schema = 'public'
             and g.table_name = x.table_name
             and g.grantee = 'anon'),
         'anon must not read or write private order/payment data'
  from (values
    ('search_rate_limits'), ('commerce_orders'), ('commerce_payments'),
    ('commerce_audit_log'), ('booking_orders'), ('booking_events'),
    ('orders')
  ) as x(table_name)
  union all
  select 'authenticated_cannot_write:' || x.table_name,
         not exists (
           select 1 from information_schema.role_table_grants g
           where g.table_schema = 'public'
             and g.table_name = x.table_name
             and g.grantee = 'authenticated'
             and g.privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE')),
         'writes must go through the authorized Edge Function (service_role)'
  from (values
    ('commerce_orders'), ('commerce_order_items'),
    ('commerce_payments'), ('commerce_supplier_payments'),
    ('commerce_audit_log'), ('commerce_webhook_events'),
    -- v11.1: booking direct-write hole closed. A user must not insert
    -- a forged order/event or update their own order status directly.
    ('booking_orders'), ('booking_events'),
    -- v11.2: legacy orders direct-write hole closed the same way.
    ('orders')
  ) as x(table_name)
  union all
  select 'no_write_policy:' || x.table_name,
         not exists (
           select 1 from pg_policies p
           where p.schemaname = 'public'
             and p.tablename = x.table_name
             and p.cmd in ('INSERT','UPDATE','DELETE','ALL')),
         'no INSERT/UPDATE/DELETE/ALL policy may exist for browser roles'
  from (values
    ('booking_orders'), ('booking_events'),
    ('commerce_orders'), ('commerce_payments'), ('orders')
  ) as x(table_name)
  union all
  select 'select_policy_is_owner_scoped:' || x.table_name,
         exists (
           select 1 from pg_policies p
           where p.schemaname = 'public'
             and p.tablename = x.table_name
             and p.cmd = 'SELECT'
             and p.qual ilike '%auth.uid()%'),
         'read policy must scope rows to auth.uid() (user 1 cannot read user 2)'
  from (values
    ('booking_orders'), ('booking_events'), ('orders')
  ) as x(table_name)
  union all
  select 'authenticated_can_read:' || x.table_name,
         exists (
           select 1 from information_schema.role_table_grants g
           where g.table_schema = 'public'
             and g.table_name = x.table_name
             and g.grantee = 'authenticated'
             and g.privilege_type = 'SELECT'),
         'signed-in owner keeps read access; only writes are server-only'
  from (values
    ('booking_orders'), ('booking_events'), ('orders')
  ) as x(table_name)
  union all
  select 'orders_guard_trigger',
         exists (
           select 1 from pg_trigger
           where tgname = 'orders_guard_sensitive'
             and tgrelid = to_regclass('public.orders')),
         'browser roles cannot set provider_confirmed or server status'
  union all
  select 'booking_status_constraint',
         exists (
           select 1 from pg_constraint
           where conname = 'booking_orders_status_check'
             and conrelid = to_regclass('public.booking_orders')),
         'only known lifecycle states may be stored'
  union all
  select 'unique_index:' || x.index_name,
         to_regclass('public.' || x.index_name) is not null,
         'idempotency / external-id uniqueness'
  from (values
    ('commerce_payments_external_idx')
  ) as x(index_name)
  union all
  select 'unique_constraint:' || x.table_name || ':' || x.columns,
         exists (
           select 1
           from pg_constraint con
           join pg_class rel on rel.oid = con.conrelid
           join pg_namespace ns on ns.oid = rel.relnamespace
           where ns.nspname = 'public'
             and rel.relname = x.table_name
             and con.contype = 'u'
             and (
               select string_agg(att.attname, ',' order by key.ord)
               from unnest(con.conkey) with ordinality as key(attnum, ord)
               join pg_attribute att
                 on att.attrelid = rel.oid and att.attnum = key.attnum
             ) = x.columns),
         'duplicate orders must be rejected by the database'
  from (values
    ('commerce_orders','owner,idempotency_key'),
    ('commerce_payments','idempotency_key'),
    ('commerce_supplier_payments','idempotency_key'),
    ('booking_orders','owner,idempotency_key'),
    ('booking_orders','reference')
  ) as x(table_name, columns)
  union all
  select 'function_exists:' || x.function_name,
         exists (
           select 1 from pg_proc p
           join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = x.function_name),
         'required server helper'
  from (values
    ('search_rate_limit'), ('commerce_rate_limit'), ('commerce_is_admin')
  ) as x(function_name)
  union all
  select 'payments_default_off',
         coalesce((
           select not payment_enabled and not supplier_payment_enabled
           from public.commerce_settings where id = 'default'), false),
         'commerce_settings must keep customer and supplier payments off'
)
select case when ok then 'PASS' else 'FAIL' end as result,
       check_name, detail
from checks
order by result, check_name;
