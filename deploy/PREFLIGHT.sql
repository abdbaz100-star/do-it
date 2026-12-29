-- DO IT v11 PREFLIGHT — READ ONLY.
-- Run before any installation SQL. This file does not create, update,
-- delete, grant, revoke or drop anything.
-- Save the complete result with the database backup.
--
-- Missing-table / missing-column safety (fix, 29.12.2026): a real run
-- in Supabase failed with ERROR 42703: column "provider_confirmed"
-- does not exist, because the legacy public.orders table exists
-- without that column and this file queried it after checking only
-- that the table exists. Now every column is checked in
-- information_schema before any use, and row counts run through
-- dynamic SQL only when the column is present with a compatible
-- type. This file must never fail with 42P01/42703 on a missing
-- table or column; instead the column check below reports:
--   INFO  table not installed yet (the install SQL creates it)
--   WARN  existing table is missing a column the install SQL adds
--         with ADD COLUMN IF NOT EXISTS (for example
--         orders.provider_confirmed) — installation may proceed
--   FAIL  existing table has an incompatible column type, or is
--         missing its primary-key column — STOP, do not install
--   PASS  all required columns present with compatible types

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
    ('booking_orders'), ('booking_events'),
    ('orders')
)
select e.table_name,
       (to_regclass('public.' || e.table_name) is not null) as exists_now,
       c.relrowsecurity as rls_enabled,
       c.reltuples::bigint as estimated_rows
from expected e
left join pg_class c
  on c.oid = to_regclass('public.' || e.table_name)
order by e.table_name;

-- Required-column check for every expected table (see header for
-- INFO/WARN/FAIL/PASS). Catalog-only: safe when a table or column
-- does not exist, and a missing column is reported by name instead
-- of crashing the whole preflight with 42703.
with required_raw(table_name, cols) as (
  -- Required columns per table, encoded column:type:repairable.
  -- type is a compatibility category (see required_checked below);
  -- repairable=1 means the install SQL adds the column with
  -- ADD COLUMN IF NOT EXISTS when an existing table lacks it,
  -- repairable=0 is a primary-key column it cannot add.
  values
    ('search_rate_limits', 'bucket:text:1,window_start:timestamptz:1,hits:numeric:1'),
    ('commerce_profiles', 'id:uuid:0,role:text:1,display_name:text:1,created_at:timestamptz:1,updated_at:timestamptz:1'),
    ('commerce_settings', 'id:text:0,markup_pct:numeric:1,payment_enabled:boolean:1,supplier_payment_enabled:boolean:1,updated_by:uuid:1,updated_at:timestamptz:1'),
    ('commerce_supplier_accounts', 'id:uuid:0,user_id:uuid:1,store_id:text:1,display_name:text:1,payout_provider:text:1,payout_account_id:text:1,credit_arrangement:boolean:1,is_active:boolean:1,created_at:timestamptz:1,updated_at:timestamptz:1'),
    ('commerce_products', 'id:uuid:0,supplier_id:uuid:1,sku:text:1,name:text:1,description:text:1,image_url:text:1,variant:text:1,price_minor:numeric:1,currency:text:1,shipping_minor:numeric:1,tax_rate_bps:numeric:1,stock_quantity:numeric:1,delivery_days_min:numeric:1,delivery_days_max:numeric:1,terms:text:1,is_active:boolean:1,created_at:timestamptz:1,updated_at:timestamptz:1'),
    ('commerce_orders', 'id:uuid:0,reference:text:1,owner:uuid:1,client_order_id:text:1,idempotency_key:text:1,stage:text:1,order_status:text:1,payment_status:text:1,cancel_status:text:1,refund_status:text:1,quote:jsonb:1,quote_hash:text:1,approval:jsonb:1,supplier_confirmation:jsonb:1,tracking:jsonb:1,exception_detail:text:1,created_at:timestamptz:1,updated_at:timestamptz:1'),
    ('commerce_order_items', 'id:uuid:0,order_id:uuid:1,supplier_account_id:uuid:1,store_id:text:1,product_id:text:1,supplier_ref:text:1,name:text:1,variant:text:1,quantity:numeric:1,requested:jsonb:1,verified:jsonb:1,created_at:timestamptz:1'),
    ('commerce_evidence', 'id:uuid:0,order_id:uuid:1,owner:uuid:1,store_id:text:1,kind:text:1,external_ref:text:1,verified:boolean:1,detail:text:1,payload:jsonb:1,payload_sha256:text:1,created_at:timestamptz:1'),
    ('commerce_payments', 'id:uuid:0,order_id:uuid:1,owner:uuid:1,provider:text:1,mode:text:1,external_id:text:1,idempotency_key:text:1,status:text:1,amount_minor:numeric:1,currency:text:1,quote_hash:text:1,webhook_verified:boolean:1,evidence_ref:text:1,payload:jsonb:1,created_at:timestamptz:1,updated_at:timestamptz:1'),
    ('commerce_supplier_payments', 'id:uuid:0,order_id:uuid:1,supplier_account_id:uuid:1,store_id:text:1,provider:text:1,external_id:text:1,external_order_id:text:1,idempotency_key:text:1,status:text:1,amount_minor:numeric:1,currency:text:1,evidence_ref:text:1,payload:jsonb:1,created_at:timestamptz:1,updated_at:timestamptz:1'),
    ('commerce_provider_connections', 'id:text:0,state:text:1,capabilities:jsonb:1,last_checked_at:timestamptz:1,last_success_at:timestamptz:1,last_error:text:1,updated_at:timestamptz:1'),
    ('commerce_webhook_events', 'id:text:0,provider:text:1,event_type:text:1,order_id:uuid:1,payload_sha256:text:1,processed_at:timestamptz:1'),
    ('commerce_rate_limits', 'bucket:text:1,window_start:timestamptz:1,hits:numeric:1'),
    ('commerce_audit_log', 'id:numeric:0,actor:uuid:1,action:text:1,entity:text:1,entity_id:text:1,detail:jsonb:1,created_at:timestamptz:1'),
    ('booking_orders', 'id:uuid:0,owner:uuid:1,reference:text:1,idempotency_key:text:1,provider_id:text:1,service:text:1,status:text:1,payload:jsonb:1,created_at:timestamptz:1,updated_at:timestamptz:1'),
    ('booking_events', 'id:uuid:0,order_id:uuid:1,owner:uuid:1,event:text:1,detail:jsonb:1,created_at:timestamptz:1'),
    -- Real live public.orders shape (verified 29.12.2026):
    -- id uuid, customer_id uuid, business_id uuid, service_id uuid,
    -- status text, total_amount numeric, note text,
    -- created_at timestamptz. The earlier numeric id/business_id
    -- expectation was wrong and failed PREFLIGHT on the real table.
    -- owner/order_id/biz/what/when_text/price_text/location_text/
    -- provider_confirmed/history/payload/updated_at are the missing
    -- columns orders-security.sql adds (repairable=1 => WARN here,
    -- never a type change, never a data delete).
    ('orders', 'id:uuid:0,customer_id:uuid:1,business_id:uuid:1,service_id:uuid:1,status:text:1,total_amount:numeric:1,note:text:1,created_at:timestamptz:1,owner:uuid:1,order_id:text:1,biz:text:1,what:text:1,when_text:text:1,price_text:text:1,location_text:text:1,provider_confirmed:boolean:1,history:jsonb:1,payload:jsonb:1,updated_at:timestamptz:1')
), required as (
  select r.table_name,
         split_part(c, ':', 1) as column_name,
         split_part(c, ':', 2) as type_cat,
         split_part(c, ':', 3) = '1' as repairable
  from required_raw r, unnest(string_to_array(r.cols, ',')) as c
), required_checked as (
  select r.table_name, r.column_name, r.type_cat, r.repairable,
         c.data_type as actual_type,
         case
           when c.column_name is null then 'missing'
           when (r.type_cat = 'text'
                   and c.data_type in ('text', 'character varying',
                                       'character'))
             or (r.type_cat = 'uuid' and c.data_type = 'uuid')
             or (r.type_cat = 'boolean' and c.data_type = 'boolean')
             or (r.type_cat = 'jsonb'
                   and c.data_type in ('jsonb', 'json'))
             or (r.type_cat = 'timestamptz'
                   and c.data_type in ('timestamp with time zone',
                                       'timestamp without time zone'))
             or (r.type_cat = 'numeric'
                   and c.data_type in ('bigint', 'integer', 'smallint',
                                       'numeric', 'double precision',
                                       'real'))
           then 'ok' else 'incompatible' end as state
  from required r
  left join information_schema.columns c
    on c.table_schema = 'public'
   and c.table_name = r.table_name
   and c.column_name = r.column_name
)
select t.table_name,
       case
         when to_regclass('public.' || t.table_name) is null then 'INFO'
         when exists (select 1 from required_checked r
                      where r.table_name = t.table_name
                        and (r.state = 'incompatible'
                             or (r.state = 'missing'
                                 and not r.repairable)))
           then 'FAIL'
         when exists (select 1 from required_checked r
                      where r.table_name = t.table_name
                        and r.state = 'missing')
           then 'WARN'
         else 'PASS' end as result,
       case
         when to_regclass('public.' || t.table_name) is null
           then 'table does not exist yet; the install SQL creates it'
         else coalesce(
           (select string_agg(
              case
                when r.state = 'incompatible' then
                  'STOP: column ' || r.column_name || ' has type '
                  || r.actual_type || ', expected ' || r.type_cat
                when r.state = 'missing' and not r.repairable then
                  'STOP: primary-key column ' || r.column_name
                  || ' is missing; install SQL cannot add it'
                when r.state = 'missing' then
                  'column ' || r.column_name
                  || ' is missing; install SQL adds it'
              end, '; ' order by r.column_name)
            from required_checked r
            where r.table_name = t.table_name and r.state <> 'ok'),
           'all required columns present with compatible types')
       end as detail
from (select distinct table_name from required) t
order by result, t.table_name;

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

-- Guarded so PREFLIGHT still runs before booking.sql was ever
-- installed, and when booking_orders exists without a status column:
-- the column is checked in information_schema first, and the counts
-- run as dynamic SQL only when it is present.
do $$
declare
  v_counts text;
  v_outside bigint;
begin
  if to_regclass('public.booking_orders') is null then
    raise notice 'booking_orders does not exist yet';
  elsif not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'booking_orders'
      and column_name = 'status'
  ) then
    raise notice 'WARN: booking_orders.status column is missing; '
      'status counts skipped, booking.sql adds the column '
      '(default pending_send) before the status constraint';
  else
    execute 'select coalesce(string_agg(status || ''='' || n, '', ''), '
      '''empty'') from (select coalesce(status::text, ''null'') '
      'as status, count(*) as n from public.booking_orders '
      'group by status) s'
      into v_counts;
    raise notice 'booking_orders status counts: %', v_counts;
    execute 'select count(*) from public.booking_orders '
      'where status::text not in (''pending_send'', ''quote_ready'', '
      '''customer_approved'', ''change_requested'', '
      '''cancel_requested'', ''confirmed'', ''cancelled'', '
      '''completed'')'
      into v_outside;
    raise notice 'booking_orders rows outside allowed statuses: %',
      v_outside;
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

-- Column-guarded (this block was the 42703 crash): provider_confirmed
-- and status are checked in information_schema, including type,
-- before any dynamic SQL touches them. A missing provider_confirmed
-- is reported as WARN by name, not as an error and not as a pass.
do $$
declare
  v_rows bigint;
  v_confirmed bigint;
  v_counts text;
  v_provider_type text;
begin
  if to_regclass('public.orders') is null then
    raise notice 'legacy orders table does not exist yet';
    return;
  end if;
  execute 'select count(*) from public.orders' into v_rows;
  select data_type into v_provider_type
  from information_schema.columns
  where table_schema = 'public' and table_name = 'orders'
    and column_name = 'provider_confirmed';
  if v_provider_type is null then
    raise notice 'WARN: legacy orders rows: %; provider_confirmed '
      'column is MISSING; confirmed count skipped, '
      'orders-security.sql adds it (boolean default false) before '
      'the guard trigger', v_rows;
  elsif v_provider_type <> 'boolean' then
    raise notice 'FAIL: legacy orders rows: %; provider_confirmed has '
      'incompatible type % (expected boolean) - STOP, do not '
      'install', v_rows, v_provider_type;
  else
    execute 'select count(*) from public.orders '
      'where provider_confirmed'
      into v_confirmed;
    raise notice 'legacy orders rows: %, provider_confirmed=true: %',
      v_rows, v_confirmed;
  end if;
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'orders'
      and column_name = 'status'
  ) then
    execute 'select coalesce(string_agg(status || ''='' || n, '', ''), '
      '''empty'') from (select coalesce(status::text, ''null'') '
      'as status, count(*) as n from public.orders '
      'group by status) s'
      into v_counts;
    raise notice 'legacy orders status counts: %', v_counts;
  else
    raise notice 'WARN: legacy orders.status column is missing; '
      'status counts skipped, orders-security.sql adds it';
  end if;
  raise notice 'legacy orders guard trigger present: %',
    exists (select 1 from pg_trigger
            where tgname = 'orders_guard_sensitive'
              and tgrelid = to_regclass('public.orders'));
end $$;
