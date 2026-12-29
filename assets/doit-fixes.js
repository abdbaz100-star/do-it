function frFetchStatus(url,opts,timeoutMs){
  var ctrl=(typeof AbortController!=='undefined')?new AbortController():null;
  var timer=ctrl?setTimeout(function(){ctrl.abort();},timeoutMs||12000):null;
  opts=opts||{};if(ctrl)opts.signal=ctrl.signal;
  return fetch(url,opts).then(function(r){
    if(timer)clearTimeout(timer);
    return r.text().then(function(txt){
      var data=null;try{data=JSON.parse(txt);}catch(e){}
      return {status:r.status,ok:r.ok,data:data};
    });
  }).catch(function(e){
    if(timer)clearTimeout(timer);
    return {status:0,ok:false,error:String(e&&e.message||e)};
  });
}
function frSbHeaders(token){
  return {'Content-Type':'application/json','Accept':'application/json',
    'apikey':SUPABASE_ANON_KEY,
    'Authorization':'Bearer '+(token||SUPABASE_ANON_KEY)};
}
function frProbeAll(){
  if(frProbeState.running)return Promise.resolve(frProbeState);
  var now=Date.now();
  if(frProbeState.atMs&&now-frProbeState.atMs<60000){
    toast(t('הבדיקה האחרונה עדיין תקפה — מוגבלת כדי לא להעמיס על השרת',
      'Last probe is still valid — rate-limited to protect the server'));
    return Promise.resolve(frProbeState);
  }
  frProbeState.running=true;
  var out=$('frProbeOut');
  if(out)out.innerHTML='<div class="note"><span class="spin"></span>'+
    t('בודק Supabase, חיפוש, AI ו-do-it-booking…',
      'Probing Supabase, search, AI and do-it-booking…')+'</div>';
  var base=SUPABASE_SEARCH_URL.replace(/\/functions\/v1\/do-it-search$/,'');
  var token=(typeof MU!=='undefined'&&MU.auth&&MU.auth.access_token)||'';
  var tables=['businesses','categories','services'];
  if(token)tables=tables.concat(['profiles','customer_requests','orders',
    'activity_log','documents_meta']);
  var jobs=[
    frFetchStatus(base+'/auth/v1/settings',{headers:frSbHeaders()},12000)
      .then(function(r){return {name:'Supabase Auth',status:r.status,
        state:r.ok?'tested':(r.status?'error':'unknown'),
        detail:r.ok?t('הרשמה/התחברות באימייל זמינות מהשרת',
          'Email sign-up/sign-in available from server'):'HTTP '+r.status};}),
    Promise.all(tables.map(function(name){
      return frFetchStatus(base+'/rest/v1/'+name+'?select=id&limit=1',
        {headers:frSbHeaders(token)},12000).then(function(r){
          return name+'='+(r.status===200?'✓':
            (r.status===401||r.status===403)?'🔒':
            r.status===404?'404':'HTTP '+r.status);
        });
    })).then(function(rows){
      frProbeState.tables=rows.join(' · ')+
        (token?'':' · '+t('טבלאות אישיות נבדקות רק אחרי התחברות',
          'personal tables probed only after sign-in'));
      return {name:t('טבלאות Supabase','Supabase tables'),status:200,
        state:'tested',detail:frProbeState.tables};
    }),
    frFetchStatus(SUPABASE_SEARCH_URL,{method:'POST',headers:frSbHeaders(),
      body:JSON.stringify({query:'מסעדה תל אביב',lat:32.0853,lon:34.7818,
        type:'restaurant',lang:'he'})},30000)
      .then(function(r){
        var d=r.data||{},n=(d.results||[]).length;
        frProbeState.search={at:new Date().toLocaleString(),count:n,
          providers:d.providers||null,status:r.status};
        return {name:'do-it-search · Geoapify/Foursquare/Overpass',
          status:r.status,state:r.ok&&d.success?'tested':'error',
          detail:r.ok?n+' '+t('תוצאות בבדיקת תל אביב','results in Tel Aviv probe')+
            (d.providers?' · '+JSON.stringify(d.providers):''):
            'HTTP '+r.status};
      }),
    frFetchStatus(base+'/functions/v1/do-it-ai',{method:'POST',
      headers:frSbHeaders(),body:JSON.stringify({task:'classify',
        query:'מסעדה',types:[{id:'restaurant',he:'מסעדה',en:'Restaurant'}]})},12000)
      .then(function(r){
        var d=r.data||{};
        frProbeState.ai={status:r.status,state:r.ok&&d.success?'tested':
          r.status===404?'waiting_deploy':'error'};
        return {name:'do-it-ai',status:r.status,state:frProbeState.ai.state,
          detail:r.ok?t('השרת ענה לבדיקת סיווג','Server answered classification probe'):
            'HTTP '+r.status};
      }),
    frFetchStatus(base+'/functions/v1/do-it-booking',{method:'POST',
      headers:frSbHeaders(token),body:JSON.stringify({action:'health'})},12000)
      .then(function(r){
        var d=r.data||{};
        var state=r.status===404?'waiting_deploy':
          r.ok&&d.success?'tested':(r.status===401||r.status===403)?'protected':'error';
        frProbeState.booking={status:r.status,state:state,
          capabilities:d.capabilities||null};
        return {name:'do-it-booking',status:r.status,state:state,
          detail:r.status===404?
            t('הפונקציה עדיין לא פרוסה בשרת (404). הקוד להורדה למטה; לא נשלחה הזמנה.',
              'Function is not deployed yet (404). Code is downloadable below; no order was sent.'):
            r.ok?JSON.stringify(d.capabilities||d):'HTTP '+r.status};
      })
  ];
  return Promise.all(jobs).then(function(rows){
    frProbeState.rows=rows;
    frProbeState.at=new Date().toLocaleString();
    frProbeState.atMs=Date.now();
    frProbeState.running=false;
    frRenderFullRepair(true);
    return frProbeState;
  }).catch(function(e){
    frProbeState.running=false;
    if(out)out.innerHTML='<div class="note">⚠️ '+frEsc(e&&e.message||e)+'</div>';
    return frProbeState;
  });
}
function frProbeHtml(){
  var rows=frProbeState.rows||[];
  return frCard('🩺 '+t('בדיקות חיבור חיות','Live connection probes'),
    '<p class="sub">'+t('בדיקה אחרונה: ','Last probe: ')+
      frEsc(frProbeState.at||t('לא הורצה במפגש זה','not run in this session'))+
      '. '+t('חיפוש נבדק בקואורדינטות בדיקה של תל אביב, לא במיקום שלך.',
        'Search is probed with Tel Aviv test coordinates, not your location.')+'</p>'+
    (rows.length?rows.map(function(r){
      return frKv(r.name+' · HTTP '+r.status,
        frStateLabel(r.state)+'<br><span class="sub">'+frEsc(r.detail)+'</span>');
    }).join(''):'<p class="sub">'+
      t('לחץ בדיקה כדי לאמת עכשיו. תוצאה ישנה לא מוצגת כחיה.',
        'Run the probe to verify now. Old results are not shown as live.')+'</p>')+
    '<div id="frProbeOut"></div>'+
    '<button type="button" class="mini" onclick="frProbeAll()">🩺 '+
      t('הרץ בדיקה חיה','Run live probe')+'</button>');
}
function frRunLocalTests(){
  var rows=[];
  function check(name,ok,detail){
    rows.push({name:name,ok:!!ok,detail:String(detail||'')});
  }
  var c=frCatalogStats(),p=frProviderStats();
  check(t('15 מרכזים נשמרו','15 centers preserved'),c.centers===15,c.centers+'/15');
  check(t('621 רשומות שירות','621 service records'),c.records>=621,c.records);
  check(t('34 קטגוריות','34 categories'),c.categories>=34,c.categories);
  check(t('פעולה לכל שירות','Action for every service'),
    c.actionReady===c.records,c.actionReady+'/'+c.records);
  check(t('כפילויות אוחדו בלי מחיקה','Duplicates unified without deletion'),
    c.uniqueNames+c.duplicateRecords===c.records,
    c.uniqueNames+' + '+c.duplicateRecords+' = '+c.records);
  check(t('מתאמי ספקים','Provider adapters'),p.total>=17,p.total);
  check(t('ארבע חנויות בינלאומיות','Four international stores'),
    typeof ISC_STORES!=='undefined'&&ISC_STORES.length>=4,
    typeof ISC_STORES!=='undefined'?ISC_STORES.length:0);
  check(t('15 סטטוסי הזמנה','15 order statuses'),
    typeof OE_STATUSES!=='undefined'&&OE_STATUSES.length===15,
    typeof OE_STATUSES!=='undefined'?OE_STATUSES.length:0);
  check(t('אין שדות כרטיס','No card fields'),
    !document.querySelector('input[autocomplete="cc-number"],input[name*="card" i]'),'0');
  check(t('Excel לא נטען בהפעלה','Excel not loaded at startup'),
    !Array.prototype.some.call(document.scripts,function(s){
      return /xlsx/i.test(s.src||'');}),
    t('טעינה עצלה בייבוא','lazy on import'));
  check(t('בלי גלילה אופקית עכשיו','No horizontal scroll now'),
    document.documentElement.scrollWidth<=window.innerWidth+1,
    document.documentElement.scrollWidth+'/'+window.innerWidth+'px');
  var he=frAiParse('צריך אינסטלטור דחוף מחר בבאר שבע עד 500');
  var en=frAiParse('I need an urgent plumber tomorrow in Beersheba up to 500');
  check(t('AI עברית','Hebrew AI'),he.urgency&&he.budget==='500',
    he.intent+' · '+he.budget);
  check(t('AI אנגלית','English AI'),en.urgency&&en.budget==='500',
    en.intent+' · '+en.budget);
  check(t('חיפוש גלובלי מוכן','Global search ready'),
    typeof frGlobalSearch==='function'&&typeof frServerBizSearch==='function',
    'GPS/city/address/category/name');
  check(t('מניעת הזמנה כפולה','Duplicate-order prevention'),
    typeof oeFindDup==='function'&&typeof cnValidateOrder==='function',
    'idempotency');
  var waiting=(typeof CN_PROVIDERS!=='undefined'?CN_PROVIDERS:[])
    .filter(function(x){return x.connectionState==='waiting_agreement';})[0];
  var adapterPromise=waiting&&CN_ADAPTERS[waiting.id]?
    CN_ADAPTERS[waiting.id].dispatch({id:'TEST-ONLY'}):
    Promise.resolve({sent:true});
  return adapterPromise.then(function(r){
    check(t('ספק בלי הרשאה לא נשלח','Unauthorized provider is not sent'),
      r&&r.sent===false,r&&r.status);
    frTestState={at:new Date().toLocaleString(),rows:rows};
    frRenderFullRepair(true);
    return rows;
  });
}
function frTestsHtml(){
  var rows=frTestState.rows||[];
  return frCard('🧪 '+t('בדיקות שבוצעו במכשיר זה','Tests run on this device'),
    '<p class="sub">'+t('זמן בדיקה: ','Test time: ')+
      frEsc(frTestState.at||t('לא הורצו עדיין','not run yet'))+'</p>'+
    (rows.length?rows.map(function(r){
      return frKv((r.ok?'✅ ':'❌ ')+r.name,
        (r.ok?'WORKING':'FAILED')+'<br><span class="sub">'+
        frEsc(r.detail)+'</span>');
    }).join(''):'')+
    '<p class="sub">'+t('לא נבדק כאן: iPhone Safari אמיתי, Android Chrome אמיתי, GPS בתנועה, מכשיר שני, סליקת Sandbox והסכמי ספקים. אלה לא מסומנים כעברו.',
      'Not tested here: real iPhone Safari, real Android Chrome, moving GPS, second device, payment sandbox and provider agreements. They are not marked passed.')+'</p>'+
    '<button type="button" class="mini" onclick="frRunLocalTests()">🧪 '+
      t('הרץ בדיקות מקומיות','Run local tests')+'</button>');
}
function frDownload(name,content,type){
  var blob=new Blob([content],{type:type||'text/plain;charset=utf-8'});
  var a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(a.href);},1000);
}
function frSqlText(){
  return [
'-- DO IT full-repair server upgrade (additive; run in Supabase SQL Editor)',
'-- Existing tables are not dropped. Sensitive tables have RLS and no anon grants.',
'-- v11.1: booking tables are READ-OWN only for clients; all writes go',
'-- through the do-it-booking Edge Function (service_role). Source of',
'-- truth: assets/booking/booking.sql + assets/deploy-v11/DEPLOYMENT.md.',
'create extension if not exists pgcrypto;',
'create table if not exists public.booking_orders (',
'  id uuid primary key default gen_random_uuid(),',
'  owner uuid not null references auth.users(id) on delete cascade,',
'  reference text not null,',
'  idempotency_key text not null,',
'  provider_id text,',
'  external_id text,',
'  service text not null,',
'  status text not null default \'pending_send\',',
'  payment_status text not null default \'not_charged\',',
'  cancel_status text, refund_status text,',
'  amount_minor bigint, currency text,',
'  payload jsonb not null default \'{}\'::jsonb,',
'  created_at timestamptz not null default now(),',
'  updated_at timestamptz not null default now(),',
'  unique(owner, idempotency_key), unique(reference)',
');',
'-- Existing-table repair: CREATE TABLE IF NOT EXISTS does not add',
'-- columns to a table that already exists with an older shape',
'-- (legacy orders lacked provider_confirmed; PREFLIGHT failed',
'-- with ERROR 42703). Add missing columns before policies below',
'-- reference them; a missing primary-key id stops clearly.',
'alter table public.booking_orders add column if not exists owner uuid references auth.users(id) on delete cascade, add column if not exists reference text, add column if not exists idempotency_key text, add column if not exists provider_id text, add column if not exists external_id text, add column if not exists service text, add column if not exists status text default \'pending_send\', add column if not exists payment_status text default \'not_charged\', add column if not exists cancel_status text, add column if not exists refund_status text, add column if not exists amount_minor bigint, add column if not exists currency text, add column if not exists payload jsonb default \'{}\'::jsonb, add column if not exists created_at timestamptz default now(), add column if not exists updated_at timestamptz default now();',
'do $$ begin if not exists (select 1 from information_schema.columns where table_schema=\'public\' and table_name=\'booking_orders\' and column_name=\'id\') then raise exception \'STOP: public.booking_orders exists without its id column\'; end if; end $$;',
'create table if not exists public.booking_events (',
'  id bigint generated always as identity primary key,',
'  order_id uuid references public.booking_orders(id) on delete cascade,',
'  owner uuid references auth.users(id) on delete set null,',
'  event text not null, detail jsonb not null default \'{}\'::jsonb,',
'  created_at timestamptz not null default now()',
');',
'create table if not exists public.payment_transactions (',
'  id uuid primary key default gen_random_uuid(),',
'  order_id uuid references public.booking_orders(id) on delete set null,',
'  owner uuid references auth.users(id) on delete set null,',
'  provider text not null, external_id text,',
'  idempotency_key text not null unique,',
'  status text not null default \'pending\',',
'  amount_minor bigint, currency text,',
'  webhook_verified boolean not null default false,',
'  payload jsonb not null default \'{}\'::jsonb,',
'  created_at timestamptz not null default now(),',
'  updated_at timestamptz not null default now()',
');',
'create table if not exists public.provider_connections (',
'  id text primary key, domain text, state text not null,',
'  capabilities jsonb not null default \'{}\'::jsonb,',
'  last_checked_at timestamptz, last_error text,',
'  updated_at timestamptz not null default now()',
');',
'create table if not exists public.security_audit_log (',
'  id bigint generated always as identity primary key,',
'  actor uuid references auth.users(id) on delete set null,',
'  action text not null, entity text, entity_id text,',
'  detail jsonb not null default \'{}\'::jsonb,',
'  created_at timestamptz not null default now()',
');',
'create table if not exists public.rate_limits (',
'  bucket text primary key, window_start timestamptz not null,',
'  hits integer not null default 0',
');',
'do $$ declare t text; begin foreach t in array array[\'booking_events\',\'payment_transactions\',\'provider_connections\',\'security_audit_log\'] loop if not exists (select 1 from information_schema.columns where table_schema=\'public\' and table_name=t and column_name=\'id\') then raise exception \'STOP: public.% exists without its id column\', t; end if; end loop; end $$;',
'alter table public.booking_events add column if not exists order_id uuid references public.booking_orders(id) on delete cascade, add column if not exists owner uuid references auth.users(id) on delete set null, add column if not exists event text, add column if not exists detail jsonb default \'{}\'::jsonb, add column if not exists created_at timestamptz default now();',
'alter table public.payment_transactions add column if not exists order_id uuid references public.booking_orders(id) on delete set null, add column if not exists owner uuid references auth.users(id) on delete set null, add column if not exists provider text, add column if not exists external_id text, add column if not exists idempotency_key text, add column if not exists status text default \'pending\', add column if not exists amount_minor bigint, add column if not exists currency text, add column if not exists webhook_verified boolean default false, add column if not exists payload jsonb default \'{}\'::jsonb, add column if not exists created_at timestamptz default now(), add column if not exists updated_at timestamptz default now();',
'alter table public.provider_connections add column if not exists domain text, add column if not exists state text, add column if not exists capabilities jsonb default \'{}\'::jsonb, add column if not exists last_checked_at timestamptz, add column if not exists last_error text, add column if not exists updated_at timestamptz default now();',
'alter table public.security_audit_log add column if not exists actor uuid references auth.users(id) on delete set null, add column if not exists action text, add column if not exists entity text, add column if not exists entity_id text, add column if not exists detail jsonb default \'{}\'::jsonb, add column if not exists created_at timestamptz default now();',
'alter table public.rate_limits add column if not exists bucket text, add column if not exists window_start timestamptz, add column if not exists hits integer default 0;',
'-- Guarded: profiles may not exist yet, or may lack id/role;',
'-- check information_schema before touching those columns.',
'create or replace function public.do_it_is_admin()',
'returns boolean language plpgsql stable security definer set search_path=public as $$',
'begin',
'  if to_regclass(\'public.profiles\') is null or (select count(*) from information_schema.columns where table_schema=\'public\' and table_name=\'profiles\' and ((column_name=\'id\' and data_type=\'uuid\') or (column_name=\'role\' and data_type in (\'text\',\'character varying\',\'character\')))) < 2 then return false; end if;',
'  return exists (select 1 from public.profiles p where p.id=auth.uid() and p.role=\'admin\');',
'end $$;',
'alter table public.booking_orders enable row level security;',
'alter table public.booking_events enable row level security;',
'alter table public.payment_transactions enable row level security;',
'alter table public.provider_connections enable row level security;',
'alter table public.security_audit_log enable row level security;',
'alter table public.rate_limits enable row level security;',
'drop policy if exists booking_orders_own on public.booking_orders;',
'create policy booking_orders_own on public.booking_orders for select',
'  to authenticated using (auth.uid()=owner);',
'drop policy if exists booking_events_own on public.booking_events;',
'create policy booking_events_own on public.booking_events for select',
'  to authenticated using (auth.uid()=owner);',
'drop policy if exists payment_transactions_own on public.payment_transactions;',
'create policy payment_transactions_own on public.payment_transactions for select',
'  using (auth.uid()=owner or public.do_it_is_admin());',
'drop policy if exists provider_connections_read on public.provider_connections;',
'create policy provider_connections_read on public.provider_connections for select',
'  using (auth.role()=\'authenticated\');',
'drop policy if exists security_audit_admin on public.security_audit_log;',
'create policy security_audit_admin on public.security_audit_log for select',
'  using (public.do_it_is_admin());',
'revoke all on public.booking_orders, public.booking_events,',
'  public.payment_transactions, public.provider_connections,',
'  public.security_audit_log, public.rate_limits from anon, authenticated;',
'grant select on public.booking_orders, public.booking_events to authenticated;',
'grant select on public.payment_transactions, public.provider_connections to authenticated;',
'-- Writes to payments/audit/rate limits/provider state: service_role in Edge Functions only.',
'-- Never put the service_role key in browser code or chat.'
  ].join('\n');
}
function frBookingFunctionText(){
  return [
'// DO IT do-it-booking Edge Function — OLD EMBEDDED COPY, do not deploy.',
'// Deploy only assets/booking/do-it-booking.ts (v11.1) per DEPLOYMENT.md.',
'// Default: dispatch/payment disabled until provider agreements and env flags exist.',
'import { serve } from "https://deno.land/std@0.224.0/http/server.ts";',
'const allowedOrigins=(Deno.env.get("ALLOWED_ORIGINS")||"https://abdbaz100-star.github.io").split(",").map(x=>x.trim()).filter(Boolean);',
'function corsHeaders(req){const origin=req.headers.get("origin")||"";const allowed=allowedOrigins.includes(origin)?origin:"";return {...(allowed?{"Access-Control-Allow-Origin":allowed,Vary:"Origin"}:{}),"Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};}',
'function json(req, body, status = 200) { return new Response(JSON.stringify(body), {status, headers:{...corsHeaders(req),"Content-Type":"application/json"}}); }',
'async function userFromRequest(req) {',
'  const auth = req.headers.get("authorization") || "";',
'  const anon = Deno.env.get("SUPABASE_ANON_KEY");',
'  const url = Deno.env.get("SUPABASE_URL");',
'  if (!auth.startsWith("Bearer ") || !anon || !url) return null;',
'  const r = await fetch(url + "/auth/v1/user", {headers:{apikey:anon,Authorization:auth}});',
'  return r.ok ? await r.json() : null;',
'}',
'async function rest(path, method, body) {',
'  const url = Deno.env.get("SUPABASE_URL");',
'  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");',
'  if (!url || !key) throw new Error("server secrets missing");',
'  const r = await fetch(url + "/rest/v1/" + path, {method, headers:{apikey:key,Authorization:"Bearer "+key,"Content-Type":"application/json",Prefer:"return=representation,resolution=merge-duplicates"}, body: body ? JSON.stringify(body) : undefined});',
'  const data = await r.json().catch(() => null);',
'  if (!r.ok) throw new Error("database HTTP " + r.status);',
'  return data;',
'}',
'async function verifyWebhook(req, raw) {',
'  const secret = Deno.env.get("PAYMENT_WEBHOOK_SECRET");',
'  const sig = req.headers.get("x-do-it-signature") || "";',
'  if (!secret || !sig) return false;',
'  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), {name:"HMAC",hash:"SHA-256"}, false, ["sign"]);',
'  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw));',
'  const hex = [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2,"0")).join("");',
'  return sig === hex;',
'}',
'serve(async (req) => {',
'  const origin=req.headers.get("origin")||""; if(origin&&!allowedOrigins.includes(origin)) return json(req,{success:false,error:"origin_not_allowed"},403);',
'  if (req.method === "OPTIONS") return new Response("ok", {headers:corsHeaders(req)});',
'  if (req.method !== "POST") return json(req,{success:false,error:"method_not_allowed"},405);',
'  const raw = await req.text(); if(new TextEncoder().encode(raw).length>32768) return json(req,{success:false,error:"body_too_large"},413);',
'  let body = {}; try { body = JSON.parse(raw || "{}"); } catch { return json(req,{success:false,error:"invalid_json"},400); }',
'  const action = body.action || "health";',
'  const dispatchEnabled = Deno.env.get("BOOKING_DISPATCH_ENABLED") === "true";',
'  const paymentEnabled = Deno.env.get("PAYMENT_ENABLED") === "true";',
'  if (action === "health") return json(req,{success:true,service:"do-it-booking",capabilities:{dispatch:dispatchEnabled,payment:paymentEnabled,providerConfirmation:false}});',
'  if (action === "payment_webhook") {',
'    if (!(await verifyWebhook(req, raw))) return json(req,{success:false,error:"invalid_signature"},401);',
'    await rest("security_audit_log","POST",{action:"payment_webhook_verified",entity:"payment",detail:{provider:body.provider||null}});',
'    return json(req,{success:true,verified:true});',
'  }',
'  const user = await userFromRequest(req);',
'  if (!user) return json(req,{success:false,error:"authentication_required"},401);',
'  if (action === "create_order") {',
'    if (!body.service || !body.idempotencyKey) return json(req,{success:false,error:"service_and_idempotency_required"},400);',
'    const reference = "DOIT-" + crypto.randomUUID().slice(0,8).toUpperCase();',
'    const rows = await rest("booking_orders?on_conflict=owner,idempotency_key","POST",{owner:user.id,reference,idempotency_key:body.idempotencyKey,provider_id:body.providerId||null,service:body.service,status:"pending_send",payload:body.payload||{}});',
'    const order = Array.isArray(rows) ? rows[0] : rows;',
'    await rest("booking_events","POST",{order_id:order.id,owner:user.id,event:"created",detail:{reference:order.reference}});',
'    if (!dispatchEnabled) return json(req,{success:true,order,state:"waiting_provider_connection",sent:false,confirmed:false},202);',
'    return json(req,{success:false,error:"provider_adapter_not_implemented",order,sent:false,confirmed:false},501);',
'  }',
'  if (action === "create_payment") {',
'    if (!paymentEnabled) return json(req,{success:false,state:"waiting_payment_provider",charged:false},501);',
'    return json(req,{success:false,error:"payment_adapter_not_implemented",charged:false},501);',
'  }',
'  return json(req,{success:false,error:"unknown_action"},400);',
'});'
  ].join('\n');
}
function frDeployText(){
  return [
'DO IT — deployment guide (full repair 2026-12-29)',
'',
'GitHub Pages:',
'1. Upload index.html and the whole assets/ folder, including assets/bizdb-seed.json.',
'2. Wait for deployment, then hard-refresh Safari/Chrome.',
'3. Test GPS permission, search, centers, orders and shopping on the phone.',
'',
'Supabase:',
'1. Run do-it-full-repair.sql once in SQL Editor.',
'2. Deploy do-it-booking.ts as Edge Function named do-it-booking.',
'3. Keep Verify JWT enabled. Put SUPABASE_SERVICE_ROLE_KEY and provider keys in Edge Function secrets only.',
'4. Keep BOOKING_DISPATCH_ENABLED=false and PAYMENT_ENABLED=false until agreements, adapters and sandbox tests pass.',
'5. Add PAYMENT_WEBHOOK_SECRET only from the authorized payment processor.',
'',
'Provider activation:',
'- Booking/flights/restaurants/events/car/health: signed agreement + API permissions + sandbox test.',
'- Amazon/AliExpress: approved partner account + server keys; in-app checkout needs separate commercial permission.',
'- Temu/SHEIN: commercial agreement and official API permission.',
'- Payments: merchant account, KYC, processor checkout, signed webhooks, refund test.',
'- Traffic: authorized provider with Israel/world coverage and key in server secrets.',
'',
'Never put service_role or provider secret keys in index.html, GitHub or chat.'
  ].join('\n');
}
function frReportText(){
  var c=frCatalogStats(),p=frProviderStats(),b=frBizStats();
  return [
'DO IT — Full repair report '+new Date().toLocaleString(),
'',
'Changed files: index.html; assets/bizdb-seed.json (byCountry metadata correction).',
'Backup: backup-before-full-repair-2026-12-29.html and bizdb backup outside the app.',
'',
'Catalog: '+c.records+' records, '+c.uniqueNames+' unique names, '+c.categories+
' categories, '+c.centers+'/15 centers, '+c.original+'/435 original, '+
c.additions+' additions, '+c.missingOriginal+' original names still missing.',
'Duplicates unified to canonical actions without deleting records: '+
c.duplicateGroups+' groups.',
'Business seed: file '+(b.seed.fileCount||'not loaded in this session')+
', on device after dedupe '+b.loaded+'. Local seed is Israel/region; live search is worldwide.',
'Providers: '+p.total+' adapters; tested '+p.tested+', partial '+p.partial+
', manual '+p.manual+', waiting key '+p.waitingKey+
', waiting agreement '+p.waitingAgreement+'. Active dispatch/confirm/payment: '+
p.dispatch+'/'+p.confirm+'/'+p.payment+'.',
'Shopping: Amazon/AliExpress waiting key/partner approval; Temu/SHEIN waiting agreement. No invented products or prices.',
'Booking/payment: internal requests ready; do-it-booking must be deployed; payment processor and provider confirmations wait for agreements.',
'AI: local Hebrew/Arabic/English classification ready; external AI only via secure server.',
'Navigation: GPS/route/ETA estimate; live traffic waiting for authorized provider.',
'',
'Build-time live probe (2026-12-29): do-it-search HTTP 200; do-it-ai HTTP 200; do-it-booking HTTP 404 not deployed; businesses/categories/services readable; personal tables permission-protected for anon.',
'Current session probe: '+(frProbeState.at||'not run')+'.',
'Local tests: '+(frTestState.at||'not run')+'.',
'Not tested: real iPhone Safari, real Android Chrome, moving GPS, second device, payment sandbox, provider agreements.',
'',
'Human actions: send 3 missing service names; approve/deploy SQL and Edge Function; choose payment processor; sign provider/store/traffic agreements; test on phone after GitHub Pages upload.'
  ].join('\n');
}
function frDownloadSql(){frDownload('do-it-full-repair.sql',frSqlText(),'text/sql;charset=utf-8');}
function frDownloadBookingFunction(){frDownload('do-it-booking.ts',frBookingFunctionText(),'text/typescript;charset=utf-8');}
function frDownloadDeploy(){frDownload('do-it-deployment.txt',frDeployText());}
function frDownloadReport(){frDownload('do-it-full-repair-report.txt',frReportText());}
function frReportHtml(){
  return frCard('📋 '+t('דוח סיום — מה תוקן ומה עדיין ממתין',
      'Final report — fixed vs still waiting'),
    '<h4>'+t('תוקן / הושלם','Fixed / completed')+'</h4>'+
    ['ספירת שירותים אמיתית: 621 רשומות, 618 שמות ייחודיים, 34 קטגוריות, 15 מרכזים.',
     '3 כפילויות מקור אוחדו לפעולה קנונית בלי למחוק רשומות.',
     'כל שירות מוביל לפעולה: חיפוש, ניווט, קניות, AI או בקשת הזמנה.',
     'תוקנה ספירת ישראל במאגר העסקים: 10,701; סך המדינות 12,649.',
     'חיפוש עסקים לפי GPS, עיר, כתובת, קטגוריה ושם, עם מקורות, מיזוג כפילויות, מטמון והגבלת בקשות.',
     'מצב ספק מדויק ויכולות חיפוש/זמינות/הצעה/שליחה/אישור/שינוי/ביטול/החזר/זמן אמת.',
     'השוואת חנויות נערמת במובייל בלי גלילה אופקית ובלי מחירים מומצאים.',
     'AI מקומי בעברית/ערבית/אנגלית עם כוונה, מועד, תקציב, כמות, דחיפות ושאלות חסר.',
     'Excel נטען רק בייבוא; בדיקות חיות ומקומיות, SQL, קוד do-it-booking והוראות פריסה להורדה.']
     .map(function(x){return '<div class="kv"><span>✅ '+frEsc(x)+'</span></div>';}).join('')+
    '<h4>'+t('עדיין ממתין — לא מוצג כפעיל','Still waiting — not shown active')+'</h4>'+
    ['3 שמות שירות מקוריים מקטגוריה 16 — רק מהמקור שלך.',
     'פריסת do-it-booking והרצת SQL ב-Supabase באישורך.',
     'הסכמי Booking, טיסות, מסעדות, אירועים, רכב, בריאות ומשלוחים.',
     'הרשאות Amazon/AliExpress והסכמי Temu/SHEIN.',
     'ספק סליקה, KYC, Webhooks חתומים ובדיקת Sandbox.',
     'ספק תנועה חי מורשה.',
     'בדיקת iPhone Safari, Android Chrome, GPS בתנועה ומכשיר שני.']
     .map(function(x){return '<div class="kv"><span>⏳ '+frEsc(x)+'</span></div>';}).join('')+
    '<p class="sub">'+t('קבצים ששונו: index.html ו-assets/bizdb-seed.json. גיבוי נשמר לפני השינוי מחוץ לאפליקציה.',
      'Changed files: index.html and assets/bizdb-seed.json. A backup was saved before the change outside the app.')+'</p>'+
    '<div class="bizActions">'+
    '<button type="button" class="mini" onclick="frDownloadReport()">⬇️ '+
      t('הורד דוח','Download report')+'</button>'+
    '<button type="button" onclick="frDownloadSql()">⬇️ SQL</button>'+
    '<button type="button" onclick="frDownloadBookingFunction()">⬇️ do-it-booking</button>'+
    '<button type="button" onclick="frDownloadDeploy()">⬇️ '+
      t('פריסה','Deployment')+'</button></div>');
}
var frRenderedLang='';
function frRenderFullRepair(force){
  var view=$('view-fullrepair');
  if(!view){
    view=document.createElement('div');
    view.className='view';view.id='view-fullrepair';
    var anchor=$('view-checkout4')||$('view-stage4')||$('view-hubs');
    if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(view,anchor.nextSibling);
    else document.body.appendChild(view);
  }
  if(!force&&view.innerHTML&&frRenderedLang===lang)return;
  frRenderedLang=lang;
  view.innerHTML=
   '<section><h2>🛠️ '+t('תיקון מלא והשלמת חוסרים','Full repair & completion')+'</h2>'+
   '<p class="sub">'+t('כל 15 המרכזים, השירותים, העסקים, החיפוש, ההזמנות והניווט נשמרו. כאן רואים ספירה אמיתית, מצב חיבורים מדויק, בדיקות ומה עדיין דורש הסכם, מפתח או אישור אנושי.',
     'All 15 centers, services, businesses, search, orders and navigation are preserved. This screen shows true counts, exact connection states, tests and what still needs an agreement, key or human approval.')+'</p>'+
   '<div class="bizActions">'+
   '<button type="button" class="mini" onclick="frProbeAll()">🩺 '+
     t('בדיקת חיבורים חיה','Live probe')+'</button>'+
   '<button type="button" onclick="frRunLocalTests()">🧪 '+
     t('בדיקות מקומיות','Local tests')+'</button>'+
   '<button type="button" onclick="loadBizDbSeed();setTimeout(function(){frRenderFullRepair(true);},800)">🗄️ '+
     t('טען מאגר עסקים','Load business seed')+'</button></div></section>'+
   '<div id="frCatalogCard">'+frCatalogHtml()+'</div>'+
   frGlobalHtml()+frProvidersHtml()+frShoppingHtml()+frOrdersHtml()+
   frAiHtml()+frNavHtml()+frSecurityHtml()+frProbeHtml()+frTestsHtml()+
   frReportHtml();
}
function openFullRepair(){
  frRenderFullRepair(true);go('fullrepair');window.scrollTo(0,0);
}
function frEntryHtml(){
  return '<div class="card"><h3 style="margin-top:0">🛠️ '+
   t('תיקון מלא והשלמת חוסרים','Full repair & completion')+'</h3>'+
   '<p class="sub" style="margin-top:0">'+
   t('קטלוג, עסקים בעולם, ספקים, הזמנות, תשלומים, AI, ניווט, אבטחה ובדיקות — במצב אמיתי.',
     'Catalog, worldwide businesses, providers, orders, payments, AI, navigation, security and tests — in their real state.')+
   '</p><button class="mini" onclick="openFullRepair()">🛠️ '+
   t('פתח תיקון מלא','Open full repair')+'</button></div>';
}
function frInsertEntries(){
  [['view-hubs','frEntryHubs'],['view-admin','frEntryAdmin'],
   ['view-profile','frEntryProfile'],['view-orders','frEntryOrders'],
   ['view-stage4','frEntryStage4'],['view-checkout4','frEntryCheckout'],
   ['view-connections','frEntryConnections'],['view-master','frEntryMaster']]
  .forEach(function(pair){
    var host=$(pair[0]);if(!host||$(pair[1]))return;
    var card=document.createElement('section');
    card.id=pair[1];card.innerHTML=frEntryHtml();
    host.insertBefore(card,host.firstChild);
  });
}
var _frRenderAll=renderAll;
renderAll=function(){
  _frRenderAll();
  frCanonicalizeServices();frUpgradeProviders();
  frInsertEntries();
  if(curView==='fullrepair')frRenderFullRepair(false);
};
frRenderFullRepair(true);
frInsertEntries();
