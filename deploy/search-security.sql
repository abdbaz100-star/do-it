-- DO IT search rate limiting. Run once in Supabase SQL Editor only
-- after explicit owner approval. The Edge Function calls this RPC
-- with the service-role key; clients cannot call it directly.
create table if not exists public.search_rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 0,
  primary key (bucket, window_start)
);

-- Existing-table repair (29.12.2026): CREATE TABLE IF NOT EXISTS
-- does not add columns to a table that already exists with an older
-- shape (the legacy orders table lacked provider_confirmed and
-- PREFLIGHT died with 42703). Add every missing non-primary-key
-- column before anything below references it. Added columns are
-- nullable (defaults kept), so existing rows are never rewritten
-- or rejected; no data is deleted.
alter table public.search_rate_limits
  add column if not exists bucket text,
  add column if not exists window_start timestamptz,
  add column if not exists hits integer default 0;

-- The rate-limit function upserts ON CONFLICT (bucket, window_start), which
-- needs a unique index/constraint on exactly (bucket, window_start); create one only if none exists yet. If duplicate
-- rows already violate it, this fails loudly: stop and inspect
-- those rows, never force it.
do $$
begin
  if not exists (
    select 1
    from pg_index i
    join pg_class rel on rel.oid = i.indrelid
    join pg_namespace ns on ns.oid = rel.relnamespace
    where ns.nspname = 'public' and rel.relname = 'search_rate_limits'
      and i.indisunique and i.indpred is null and i.indnatts = 2
      and (select string_agg(att.attname, ',' order by att.attname)
           from unnest(i.indkey) as key(attnum)
           join pg_attribute att
             on att.attrelid = rel.oid and att.attnum = key.attnum)
          = 'bucket,window_start'
  ) then
    create unique index search_rate_limits_bucket_window_uidx
      on public.search_rate_limits (bucket, window_start);
  end if;
end $$;

alter table public.search_rate_limits enable row level security;
revoke all on public.search_rate_limits from anon, authenticated;

create or replace function public.search_rate_limit(
  p_bucket text,
  p_limit integer,
  p_window_seconds integer
) returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_window timestamptz;
  v_hits integer;
begin
  if p_bucket is null or length(p_bucket) > 200
     or p_limit < 1 or p_limit > 1000
     or p_window_seconds < 1 or p_window_seconds > 86400 then
    return false;
  end if;
  v_window := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  insert into public.search_rate_limits(bucket, window_start, hits)
  values (p_bucket, v_window, 1)
  on conflict (bucket, window_start)
  do update set hits = public.search_rate_limits.hits + 1
  returning hits into v_hits;
  delete from public.search_rate_limits
   where window_start < now() - interval '2 days';
  return v_hits <= p_limit;
end;
$$;
revoke all on function public.search_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.search_rate_limit(text, integer, integer) to service_role;
