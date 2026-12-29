-- DO IT v11 VERIFY — READ ONLY (one session-local temp table, below,
-- holds a dynamically-checked result; nothing persistent is changed).
-- Run after search-security.sql, commerce.sql, booking.sql and
-- orders-security.sql (v11.2 legacy orders hardening).
-- Every row should be PASS before functions are treated as deployed.
-- This verifies database structure only; it does not prove an order,
-- provider confirmation or payment.
--
-- Missing-table / missing-column safety (fix, 29.12.2026): no check
-- references a possibly-missing table or column statically, so this
-- file never dies with 42P01/42703 (the PREFLIGHT crash on legacy
-- orders.provider_confirmed) and hides the remaining results. A
-- missing table, a missing required column, or an incompatible
-- column type is a real FAIL row naming the column. The one check
-- that must read row values (payments_default_off) first verifies
-- the table and its columns in information_schema / to_regclass,
-- then reads them through dynamic SQL into the temp table; if they
-- are absent it records FAIL instead of raising.

-- payments_default_off, checked dynamically (see header). The temp
-- table is session-local and dropped with the session.
drop table if exists pg_temp.do_it_verify_extra;
create temp table do_it_verify_extra (
  check_name text, ok boolean, detail text);
do $$
declare
  v_ok boolean;
begin
  if to_regclass('public.commerce_settings') is null then
    insert into do_it_verify_extra values (
      'payments_default_off', false,
      'public.commerce_settings does not exist');
  elsif (
    select count(*) from information_schema.columns
    where table_schema = 'public'
      and table_name = 'commerce_settings'
      and ((column_name = 'id'
              and data_type in ('text', 'character varying',
                                'character'))
           or (column_name in ('payment_enabled',
                               'supplier_payment_enabled')
               and data_type = 'boolean'))
  ) < 3 then
    insert into do_it_verify_extra values (
      'payments_default_off', false,
      'commerce_settings is missing id / payment_enabled / '
      || 'supplier_payment_enabled with compatible types');
  else
    execute 'select coalesce(bool_and(payment_enabled is false '
      || 'and supplier_payment_enabled is false), false) '
      || 'from public.commerce_settings where id = ''default'''
      into v_ok;
    insert into do_it_verify_extra values (
      'payments_default_off', v_ok,
      'commerce_settings must keep customer and supplier '
      || 'payments off');
  end if;
end $$;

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
    -- created_at timestamptz, plus the columns orders-security.sql
    -- adds (owner, order_id, biz, what, when_text, price_text,
    -- location_text, provider_confirmed, history, payload,
    -- updated_at). columns:orders PASSes only when every one of
    -- these is present with exactly this type category; a numeric
    -- id/business_id (the old wrong expectation) is a FAIL.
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
),
expected(table_name) as (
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
  -- Every required column present with a compatible type. Missing
  -- table/column or wrong type is a FAIL naming the column, never a
  -- 42703 crash and never a silent pass.
  select 'columns:' || t.table_name,
         to_regclass('public.' || t.table_name) is not null
           and not exists (select 1 from required_checked r
                           where r.table_name = t.table_name
                             and r.state <> 'ok'),
         case
           when to_regclass('public.' || t.table_name) is null
             then 'table does not exist'
           else coalesce(
             (select string_agg(
                case when r.state = 'missing'
                       then 'missing column ' || r.column_name
                       else 'column ' || r.column_name || ' has type '
                            || r.actual_type || ', expected '
                            || r.type_cat
                end, '; ' order by r.column_name)
              from required_checked r
              where r.table_name = t.table_name and r.state <> 'ok'),
             'all required columns present with compatible types')
         end
  from (select distinct table_name from required) t
  union all
  -- Unique index/constraint on exactly these columns (any order):
  -- the ON CONFLICT targets the servers upsert against. A unique
  -- constraint also creates such an index, so both satisfy this.
  select 'unique_columns:' || x.table_name || ':' || x.columns,
         exists (
           select 1
           from pg_index i
           join pg_class rel on rel.oid = i.indrelid
           join pg_namespace ns on ns.oid = rel.relnamespace
           where ns.nspname = 'public'
             and rel.relname = x.table_name
             and i.indisunique
             and i.indpred is null
             and i.indnatts = x.n
             and (
               select string_agg(att.attname, ','
                                 order by att.attname)
               from unnest(i.indkey) as key(attnum)
               join pg_attribute att
                 on att.attrelid = rel.oid
                and att.attnum = key.attnum
             ) = x.columns),
         'upsert ON CONFLICT target must be unique'
  from (values
    ('orders', 'order_id,owner', 2),
    ('search_rate_limits', 'bucket,window_start', 2),
    ('commerce_rate_limits', 'bucket', 1),
    ('commerce_settings', 'id', 1),
    ('commerce_provider_connections', 'id', 1),
    ('commerce_supplier_payments', 'idempotency_key', 1)
  ) as x(table_name, columns, n)
  union all
  select check_name, ok, detail from do_it_verify_extra
)
select case when ok then 'PASS' else 'FAIL' end as result,
       check_name, detail
from checks
order by result, check_name;
