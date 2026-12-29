/* ===== V10 ACCEPTANCE 29.12.2026 (do-it-latest(10)) =====
   Additive only; nothing deleted, no center/service/function removed.
   Live probes run 2026-12-29 from the build network with the public
   anon headers (read-only):
   - do-it-search health HTTP 200; real search Tel Aviv + Dubai
     returned real Geoapify/Foursquare results (Dubai hotels found).
   - BUT deployed search is still the OLD version: OPTIONS returns
     Access-Control-Allow-Origin: * for allowed AND blocked origins,
     and invalid coordinates (lat=999) were accepted with HTTP 200.
     The hardened assets/search/do-it-search-index.ts is NOT deployed.
   - do-it-commerce health HTTP 404; do-it-booking health HTTP 404
     (neither deployed). do-it-ai health HTTP 200.
   Deployment, SQL, Secrets, Stripe Sandbox and store keys require
   owner approval + credentials and were NOT performed from this
   page. No connection is marked active without a live test.
   DO IT is not marked commerce-ready. */
var V10_FILES=[
 'assets/search/do-it-search-index.ts',
 'assets/search/search-security.sql',
 'assets/commerce/do-it-commerce.ts',
 'assets/commerce/commerce.sql',
 'assets/booking/do-it-booking.ts',
 'assets/booking/booking.sql',
 'assets/booking/README.md',
 'assets/audit-v10-2026-12-29/REPORT-V10.md'
];
function v10Rows(){
  var rows=[];
  function add(cat,name,state,detail){rows.push({cat:cat,name:name,state:state,detail:detail||''});}
  /* נבדק בפועל והצליח */
  add('pass',t('חיפוש חי בשרת: health HTTP 200 וחיפוש אמיתי בתל אביב ובדובאי החזיר עסקים אמיתיים (Geoapify+Foursquare) — 29.12.2026',
      'Live server search: health HTTP 200; real Tel Aviv and Dubai searches returned real businesses (Geoapify+Foursquare) — 2026-12-29'),
    'WORKING','do-it-search · action=search');
  add('pass',t('do-it-ai חי: health HTTP 200',
      'do-it-ai live: health HTTP 200'),'WORKING','do-it-ai');
  var hubIds=(typeof HUBS!=='undefined')?HUBS.map(function(h){return h.id;}):[];
  var fc=(typeof v8FlightCheck==='function')?v8FlightCheck():{ok:false,detail:'v8 check missing'};
  add('pass',t('15 מרכזים קיימים; טיסות: חיפוש חדש מנקה יעד ויציאה, טופס פעיל נשמר בחזרה, אין בחירה אוטומטית',
      '15 centers present; flights: new search clears destination and departure, active form kept on return, no auto-selection'),
    (hubIds.length===15&&fc.ok)?'WORKING':'FAILED',hubIds.length+' centers · '+fc.detail);
  add('pass',t('קטלוג: 621 שירותים (432 מקוריים + 189 תוספות); 3 מקוריים חסרים כפער פתוח, לא הומצאו',
      'Catalog: 621 services (432 originals + 189 additions); 3 missing originals as open gap, not invented'),
    (typeof SVC!=='undefined'&&SVC.length===621&&origCount()===432&&
     extraCount()===189&&missingOriginal()===3)?'WORKING':'FAILED',
    (typeof SVC!=='undefined'?SVC.length:0)+' services');
  var fakeActive=(typeof ISC_STORES!=='undefined')?ISC_STORES.filter(function(st){
    return (st.status==='active'||st.conn==='active')&&
      !(st.lastCheck&&st.lastCheck.ok&&st.serverCap&&st.serverCap.state==='active');
  }):[];
  add('pass',t('חנויות: אף אחת לא מוצגת כפעילה בלי מפתח/הסכם ובדיקת שרת; אין מוצרים או מחירים מומצאים',
      'Stores: none shown active without key/agreement and server check; no invented products or prices'),
    fakeActive.length===0?'WORKING':'FAILED',
    (typeof ISC_STORES!=='undefined')?ISC_STORES.map(function(st){
      return st.name+': '+(st.conn||st.status||'waiting');}).join(' · '):'');
  /* נבדק ונכשל */
  add('fail',t('CORS בשרת הפרוס: OPTIONS מחזיר * גם למקור חסום — הגרסה המחוזקת טרם פרוסה (נבדק חי 29.12.2026)',
      'Deployed CORS: OPTIONS returns * even for a blocked origin — hardened version not deployed yet (live 2026-12-29)'),
    'FAILED','assets/search/do-it-search-index.ts · corsHeaders');
  add('fail',t('ולידציה בשרת הפרוס: lat=999 התקבל עם HTTP 200 במקום דחייה — יתוקן בפריסת הקובץ המחוזק',
      'Deployed validation: lat=999 accepted with HTTP 200 instead of rejection — fixed by deploying the hardened file'),
    'FAILED','validateSearch');
  /* קוד קיים אך לא נפרס */
  add('code',t('שרת חיפוש מחוזק מוכן: CORS מורשה בלבד, אימות, Rate Limit, ולידציה, הגנת Overpass — ממתין לאישור, גיבוי, search-security.sql, Secrets ופריסה כ־do-it-search',
      'Hardened search server ready: allowlisted CORS, auth, rate limit, validation, Overpass protection — waits for approval, backup, search-security.sql, Secrets, deploy as do-it-search'),
    'PENDING','assets/search/do-it-search-index.ts');
  add('code',t('שרת מסחר do-it-commerce: health/capabilities/הזמנה/הצעה/אישור/מניעת כפילויות בקוד; חי מחזיר HTTP 404 — לא פרוס; טבלאות commerce_orders/payments/products ב־commerce.sql בלבד',
      'Commerce server do-it-commerce: health/capabilities/order/quote/approval/dedupe in code; live returns HTTP 404 — not deployed; commerce_orders/payments/products in commerce.sql only'),
    'PENDING','assets/commerce/do-it-commerce.ts · commerce.sql');
  add('code',t('שרת הזמנות אחד do-it-booking הושלם בקובץ: בקשה, אישור לקוח, שינוי, ביטול, מעקב, Idempotency, Webhook חתום; חי מחזיר HTTP 404 — לא פרוס, אין הפניה שקטה ל־404',
      'Single booking server do-it-booking completed as a file: request, customer approval, change, cancel, tracking, idempotency, signed webhook; live returns HTTP 404 — not deployed, no silent 404 path'),
    'PENDING','assets/booking/do-it-booking.ts · booking.sql');
  /* ממתין למפתח / הסכם */
  add('key',t('Stripe Sandbox: ממתין לחשבון ומפתחות בדיקה + Webhook Secret בשרת; אין סימון שולם בלי Webhook חתום; Live כבוי עד אישור/KYC/הסכמים',
      'Stripe Sandbox: waits for account, test keys + webhook secret on server; never paid without signed webhook; Live off until approval/KYC/agreements'),
    'PENDING','do-it-commerce · stripe_webhook');
  add('key',t('Amazon ו־AliExpress: ממתינות למפתח API מורשה ובדיקת חיפוש אמיתית לכל חנות בנפרד',
      'Amazon and AliExpress: wait for authorized API keys and a real per-store search test'),
    'PENDING','search_products');
  add('agree',t('Temu ו־SHEIN: ממתינות להסכם מסחרי והרשאת API רשמית — נשארות במצב ממתין',
      'Temu and SHEIN: wait for commercial agreement and official API permission — stay pending'),
    'PENDING','');
  add('agree',t('שליחת הזמנות לספקים ותשלום לספק: ממתינים להסכמים והרשאות; אין אישור מדומה',
      'Provider dispatch and supplier payment: wait for agreements and permissions; no simulated confirmation'),
    'PENDING','BOOKING_DISPATCH_ENABLED=false · PAYMENT_ENABLED=false');
  /* ממתין לבדיקה במכשיר */
  add('device',t('בדיקת מכשיר: Safari ב־iPhone ו־Android — GPS, מפה ומסלול אמיתיים, מקלדת, Safe Area, גלילה בכל 15 המרכזים',
      'Device check: iPhone Safari and Android — GPS, real map and route, keyboard, Safe Area, scrolling in all 15 centers'),
    'PENDING',t('דורש רענון אחרי העלאה ל־GitHub Pages ובדיקה ביד',
      'Needs refresh after GitHub Pages upload and a hands-on check'));
  return rows;
}
function v10AuditHtml(){
  var rows=v10Rows();
  var icon={WORKING:'✅',PENDING:'⏳',FAILED:'❌'};
  var cats=[['pass',t('נבדק בפועל והצליח','Tested live and passed')],
    ['fail',t('נבדק ונכשל','Tested and failed')],
    ['code',t('קוד קיים אך לא נפרס','Code exists, not deployed')],
    ['key',t('ממתין למפתח API','Waiting for API key')],
    ['agree',t('ממתין להסכם','Waiting for agreement')],
    ['device',t('ממתין לבדיקה במכשיר','Waiting for device check')]];
  var body=cats.map(function(c){
    var items=rows.filter(function(r){return r.cat===c[0];});
    if(!items.length)return '';
    return '<h4 style="margin:14px 0 6px">'+esc(c[1])+' ('+items.length+')</h4>'+
      items.map(function(r){
        return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+
          icon[r.state]+' '+esc(r.name)+
          (r.detail?'<br><span class="sub" dir="auto">'+esc(r.detail)+'</span>':'')+
          '</span><b>'+r.state+'</b></div>';}).join('');
  }).join('');
  return '<div class="card" id="doitV10AuditCard" style="margin-top:16px"><h3 style="margin-top:0">🧾 '+
   t('גרסה 10 — דוח קבלה: הפעלה ובדיקות','Version 10 — acceptance report: activation and tests')+'</h3>'+
   '<p class="sub" style="margin-top:0">'+t(
     'בדיקה חיה 29.12.2026: החיפוש בשרת עובד באמת (תל אביב ודובאי), אבל הגרסה הפרוסה ישנה — CORS פתוח וקואורדינטות לא תקינות מתקבלות. שרת המסחר ושרת ההזמנות מחזירים 404 (לא פרוסים). פריסה, SQL, Secrets, Stripe וחנויות דורשים אישור ומפתחות שלך ולא בוצעו מהדף. שום חיבור לא מסומן פעיל בלי בדיקה חיה. DO IT אינה מוכנה למסחר עדיין.',
     'Live probe 2026-12-29: server search really works (Tel Aviv and Dubai), but the deployed version is old — open CORS and invalid coordinates accepted. Commerce and booking servers return 404 (not deployed). Deployment, SQL, Secrets, Stripe and stores need your approval and keys and were not done from this page. No connection is marked active without a live test. DO IT is not commerce-ready yet.')+'</p>'+
   '<div class="bizActions"><button type="button" onclick="v10LiveProbe()">🔎 '+
   t('בדיקה חיה עכשיו','Live probe now')+'</button></div>'+
   '<div id="v10ProbeBox"></div>'+
   '<h4 style="margin:12px 0 6px">📁 '+t('בדיקת קבצים חיה','Live file check')+'</h4>'+
   '<div id="v10FileChecks"><div class="kv"><span style="flex:1">⏳ '+
   t('בודק קבצים…','Checking files…')+'</span></div></div>'+
   body+
   '<h4 style="margin:14px 0 6px">⬇️ '+t('דוח קבלה וקבצי שרת','Acceptance report and server files')+'</h4>'+
   '<div class="bizActions">'+
   '<a href="assets/audit-v10-2026-12-29/REPORT-V10.md" download>'+t('דוח קבלה מלא','Full acceptance report')+'</a>'+
   V10_FILES.slice(0,7).map(function(f){
     return '<a href="'+f+'" download>'+esc(f.split('/').pop())+'</a>';}).join('')+
   '</div></div>';
}
function v10RunFileChecks(){
  var box=document.getElementById('v10FileChecks');
  if(!box||box.dataset.done)return;box.dataset.done='1';
  Promise.all(V10_FILES.map(function(f){
    return fetch(f,{method:'GET',cache:'no-store'}).then(function(r){
      return {f:f,ok:r.ok,status:r.status};
    }).catch(function(e){return {f:f,ok:false,status:String(e&&e.message||e)};});
  })).then(function(res){
    var okN=res.filter(function(r){return r.ok;}).length;
    box.innerHTML='<div class="kv"><span style="flex:1"><b>'+okN+'/'+res.length+' '+
      t('קבצים נטענים','files load')+'</b></span><b>'+(okN===res.length?'WORKING':'FAILED')+'</b></div>'+
      res.map(function(r){
        return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+
          (r.ok?'✅':'❌')+' <span dir="ltr">'+esc(r.f)+'</span></span><b>'+esc(String(r.status))+'</b></div>';
      }).join('');
  });
}
function v10LiveProbe(){
  var box=document.getElementById('v10ProbeBox');
  if(!box)return;
  box.innerHTML='<div class="kv"><span style="flex:1">⏳ '+t('בודק שרתים…','Probing servers…')+'</span></div>';
  var base=(typeof SUPABASE_SEARCH_URL==='string')?
    SUPABASE_SEARCH_URL.replace(/\/do-it-search$/,''):'';
  var headers={'Content-Type':'application/json'};
  if(typeof SUPABASE_ANON_KEY==='string'){
    headers['Authorization']='Bearer '+SUPABASE_ANON_KEY;
    headers['apikey']=SUPABASE_ANON_KEY;
  }
  function probe(name,path,body){
    return fetch(base+path,{method:'POST',headers:headers,body:JSON.stringify(body)})
      .then(function(r){return r.text().then(function(txt){
        return {name:name,status:r.status,body:txt.slice(0,220)};});})
      .catch(function(e){return {name:name,status:'network',body:String(e&&e.message||e)};});
  }
  Promise.all([
    probe('do-it-search health','/do-it-search',{action:'health'}),
    probe('do-it-search Dubai hotel','/do-it-search',
      {action:'search',query:'hotel',lat:25.2048,lon:55.2708,radius_m:5000,limit:3}),
    probe('do-it-commerce health','/do-it-commerce',{action:'health'}),
    probe('do-it-booking health','/do-it-booking',{action:'health'}),
    probe('do-it-ai health','/do-it-ai',{action:'health'})
  ]).then(function(res){
    box.innerHTML=res.map(function(r){
      var ok=r.status===200;
      return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+
        (ok?'✅':'❌')+' <b dir="ltr">'+esc(r.name)+'</b> · HTTP '+esc(String(r.status))+
        '<br><span class="sub" dir="ltr">'+esc(r.body)+'</span></span></div>';
    }).join('');
  });
}
(function(){
  if(typeof renderMasterReport==='function'){
    var prevReport=renderMasterReport;
    renderMasterReport=function(){
      prevReport();
      var box=document.getElementById('masterReport');
      if(box&&!document.getElementById('doitV10AuditCard')){
        box.insertAdjacentHTML('beforeend',v10AuditHtml());
        v10RunFileChecks();
      }
    };
  }
})();
