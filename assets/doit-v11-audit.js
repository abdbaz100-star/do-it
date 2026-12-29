/* ===== V11 DEPLOYMENT + TESTS 29.12.2026 =====
   Additive only. Live read-only probes on 2026-12-29 found:
   - old do-it-search deployed: health/search work, but CORS is *,
     lat=999 is accepted, and capabilities is not implemented there.
   - do-it-commerce and do-it-booking: HTTP 404 (not deployed).
   This version prepares the ordered deployment package and adds
   capabilities to the hardened search source. It does NOT deploy,
   run SQL, set Secrets, create orders, or enable payments. */
var V11_FILES=[
 'assets/deploy-v11/manifest.json',
 'assets/deploy-v11/DEPLOYMENT.md',
 'assets/deploy-v11/PREFLIGHT.sql',
 'assets/deploy-v11/VERIFY.sql',
 'assets/deploy-v11/TEST-MATRIX.md',
 'assets/audit-v11-2026-12-29/REPORT-V11.md',
 'assets/search/do-it-search-index.ts',
 'assets/search/search-security.sql',
 'assets/commerce/do-it-commerce.ts',
 'assets/commerce/commerce.sql',
 'assets/booking/do-it-booking.ts',
 'assets/booking/booking.sql'
];
function v11Rows(){
  var rows=[];
  function add(cat,name,state,detail){rows.push({cat:cat,name:name,state:state,detail:detail||''});}
  var hubIds=(typeof HUBS!=='undefined')?HUBS.map(function(h){return h.id;}):[];
  var fc=(typeof v8FlightCheck==='function')?v8FlightCheck():{ok:false,detail:'v8 check missing'};
  add('pass',t('חיפוש חי: health HTTP 200 וחיפוש hotel בדובאי החזיר 20 תוצאות אמיתיות; Geoapify ו־Foursquare תקינים, Overpass נכשל',
      'Live search: health HTTP 200 and Dubai hotel search returned 20 real results; Geoapify and Foursquare OK, Overpass failed'),
    'WORKING','do-it-search · 29.12.2026');
  add('pass',t('בקשה בלי הרשאה נדחתה HTTP 401; do-it-ai health HTTP 200',
      'Unauthenticated request rejected with HTTP 401; do-it-ai health HTTP 200'),
    'WORKING','do-it-search · do-it-ai');
  add('pass',t('15 מרכזים קיימים; טופס טיסות מנקה חיפוש חדש ושומר טופס פעיל; קטלוג 621 עם 3 חסרים כפער פתוח',
      '15 centers present; flight form clears a new search and keeps an active form; catalog 621 with 3 missing as an open gap'),
    (hubIds.length===15&&fc.ok&&typeof SVC!=='undefined'&&SVC.length===621)?'WORKING':'FAILED',
    hubIds.length+' centers · '+(typeof SVC!=='undefined'?SVC.length:0)+' services · '+fc.detail);
  add('fail',t('השרת הפרוס עדיין ישן: CORS מחזיר * גם למקור חסום, lat=999 מתקבל HTTP 200, ו־capabilities אינו ממומש בו',
      'Deployed server is still old: CORS returns * for a blocked origin, lat=999 gets HTTP 200, and capabilities is not implemented there'),
    'FAILED','assets/search/do-it-search-index.ts is prepared, not deployed');
  add('fail',t('do-it-commerce ו־do-it-booking מחזירים HTTP 404 ב־health וב־capabilities — אינם פרוסים',
      'do-it-commerce and do-it-booking return HTTP 404 for health and capabilities — not deployed'),
    'FAILED','do-it-commerce · do-it-booking');
  add('fail',t('Timeout נצפה בניסיון health ראשון מעל 15 שניות; ניסיון חוזר הצליח במהירות — נדרש מעקב אחרי פריסה',
      'A first health attempt timed out after 15 seconds; a retry succeeded quickly — monitor after deployment'),
    'FAILED','do-it-search health');
  add('ready',t('חבילת פריסה מסודרת מוכנה: manifest, PREFLIGHT קריאה־בלבד, SQL לפי סדר, VERIFY, שערי עצירה וחזרה לאחור',
      'Ordered deployment package ready: manifest, read-only PREFLIGHT, SQL in order, VERIFY, stop gates and rollback'),
    'PENDING','assets/deploy-v11/');
  add('ready',t('ביקורת SQL: אין DROP TABLE/TRUNCATE/מחיקת הזמנות; RLS ובעלות מוגדרים; מחיקה יחידה היא ניקוי Rate Limit ישן',
      'SQL review: no DROP TABLE/TRUNCATE/order deletion; RLS and ownership defined; only deletion is old rate-limit cleanup'),
    'PENDING','search-security.sql → commerce.sql → booking.sql');
  add('ready',t('capabilities נוסף לקוד החיפוש המחוזק לצד health/search, עם גבולות שאילתה/תוצאות/רדיוס ו־Rate Limit',
      'capabilities added to the hardened search code beside health/search, with query/result/radius limits and rate limiting'),
    'PENDING','assets/search/do-it-search-index.ts · validateSearch/handler');
  add('pending',t('פריסה אמיתית ממתינה לאישור, גיבוי, בדיקת Secrets והרצת SQL — לא בוצעה מהדף',
      'Real deployment waits for approval, backup, Secrets check and SQL — not performed from this page'),
    'PENDING','PAYMENT_ENABLED=false · SUPPLIER_PAYMENT_ENABLED=false · BOOKING_DISPATCH_ENABLED=false');
  add('pending',t('בדיקות כתיבה ממתינות לפריסה ולמשתמשי בדיקה: הזמנה פנימית, Idempotency, בעלות בין משתמשים, שינוי/ביטול/מעקב/יומן',
      'Write tests wait for deployment and test users: internal order, idempotency, cross-user ownership, change/cancel/tracking/log'),
    'PENDING','TEST-MATRIX.md');
  add('pending',t('Stripe Sandbox ממתין למפתחות בדיקה ו־Webhook Secret; הצלחה/כשל/ביטול/החזר טרם נבדקו; Live כבוי',
      'Stripe Sandbox waits for test keys and webhook secret; success/failure/cancel/refund not tested yet; Live off'),
    'PENDING','do-it-commerce · stripe_webhook');
  add('pending',t('חנויות וספקים ממתינים להסכמים/מפתחות; אין שליחה לספק ואין אישור בלי ראיה אמיתית',
      'Stores and providers wait for agreements/keys; no provider dispatch and no confirmation without real evidence'),
    'PENDING','Amazon · AliExpress · Temu · SHEIN');
  add('device',t('בדיקת iPhone Safari ו־Android בכל 15 המרכזים טרם בוצעה לגרסה 11',
      'iPhone Safari and Android checks across all 15 centers are not done for version 11 yet'),
    'PENDING',t('דורש העלאה ורענון במכשיר','Needs upload and refresh on device'));
  return rows;
}
function v11AuditHtml(){
  var rows=v11Rows();
  var icon={WORKING:'✓',PENDING:'…',FAILED:'×'};
  var cats=[['pass',t('נבדק חי והצליח','Live-tested and passed')],
    ['fail',t('נבדק חי ונכשל','Live-tested and failed')],
    ['ready',t('מוכן בקוד/בחבילה, לא פרוס','Ready in code/package, not deployed')],
    ['pending',t('ממתין לאישור/מפתח/הסכם','Waiting for approval/key/agreement')],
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
  return '<div class="card" id="doitV11AuditCard" style="margin-top:16px"><h3 style="margin-top:0">'+
   t('גרסה 11 — הפעלה ובדיקות','Version 11 — activation and tests')+'</h3>'+
   '<p class="sub" style="margin-top:0">'+t(
     'החבילה מוכנה, הפריסה לא בוצעה. החיפוש החי עובד אבל בגרסה ישנה ולא מאובטחת מספיק; המסחר וההזמנות מחזירים 404. תשלומים ושליחה לספק כבויים. שום חיבור, הזמנה או תשלום לא מסומנים כהצלחה בלי ראיה מהשרת או מהספק.',
     'The package is ready; deployment was not performed. Live search works on an old, insufficiently hardened version; commerce and booking return 404. Payments and provider dispatch are off. No connection, order or payment is marked successful without server/provider evidence.')+'</p>'+
   '<div class="bizActions"><button type="button" onclick="v11LiveProbe()">'+
   t('בדיקה חיה בטוחה עכשיו','Safe live probe now')+'</button></div>'+
   '<div id="v11ProbeBox"></div>'+
   '<h4 style="margin:12px 0 6px">'+t('בדיקת קבצי החבילה','Package file check')+'</h4>'+
   '<div id="v11FileChecks"><div class="kv"><span style="flex:1">… '+
   t('בודק קבצים…','Checking files…')+'</span></div></div>'+
   body+
   '<h4 style="margin:14px 0 6px">'+t('דוח וחבילת פריסה','Report and deployment package')+'</h4>'+
   '<div class="bizActions">'+
   V11_FILES.map(function(f){
     return '<a href="'+f+'" download>'+esc(f.split('/').pop())+'</a>';}).join('')+
   '</div></div>';
}
function v11RunFileChecks(){
  var box=document.getElementById('v11FileChecks');
  if(!box||box.dataset.done)return;box.dataset.done='1';
  Promise.all(V11_FILES.map(function(f){
    return fetch(f,{method:'GET',cache:'no-store'}).then(function(r){
      return {f:f,ok:r.ok,status:r.status};
    }).catch(function(e){return {f:f,ok:false,status:String(e&&e.message||e)};});
  })).then(function(res){
    var okN=res.filter(function(r){return r.ok;}).length;
    box.innerHTML='<div class="kv"><span style="flex:1"><b>'+okN+'/'+res.length+' '+
      t('קבצים נטענים','files load')+'</b></span><b>'+(okN===res.length?'WORKING':'FAILED')+'</b></div>'+
      res.map(function(r){
        return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+
          (r.ok?'✓':'×')+' <span dir="ltr">'+esc(r.f)+'</span></span><b>'+esc(String(r.status))+'</b></div>';
      }).join('');
  });
}
function v11LiveProbe(){
  var box=document.getElementById('v11ProbeBox');
  if(!box)return;
  box.innerHTML='<div class="kv"><span style="flex:1">… '+t('בודק שרתים בקריאה בלבד…','Probing servers read-only…')+'</span></div>';
  var base=(typeof SUPABASE_SEARCH_URL==='string')?
    SUPABASE_SEARCH_URL.replace(/\/do-it-search$/,''):'';
  var headers={'Content-Type':'application/json'};
  if(typeof SUPABASE_ANON_KEY==='string'){
    headers['Authorization']='Bearer '+SUPABASE_ANON_KEY;
    headers['apikey']=SUPABASE_ANON_KEY;
  }
  function probe(name,path,body,useAuth){
    var started=Date.now();
    return fetch(base+path,{method:'POST',
      headers:useAuth===false?{'Content-Type':'application/json'}:headers,
      body:JSON.stringify(body)})
      .then(function(r){return r.text().then(function(txt){
        return {name:name,status:r.status,ms:Date.now()-started,body:txt.slice(0,220)};});})
      .catch(function(e){return {name:name,status:'network/CORS',ms:Date.now()-started,
        body:String(e&&e.message||e)};});
  }
  var tests=[
    ['do-it-search health','/do-it-search',{action:'health'},true],
    ['do-it-search capabilities','/do-it-search',{action:'capabilities'},true],
    ['do-it-search invalid lat=999','/do-it-search',
      {action:'search',query:'hotel',lat:999,lon:55.2708,radius_m:5000,limit:3},true],
    ['do-it-search no auth','/do-it-search',{action:'health'},false],
    ['do-it-commerce health','/do-it-commerce',{action:'health'},true],
    ['do-it-commerce capabilities','/do-it-commerce',{action:'capabilities'},true],
    ['do-it-booking health','/do-it-booking',{action:'health'},true],
    ['do-it-booking capabilities','/do-it-booking',{action:'capabilities'},true]
  ];
  var out=[];
  tests.reduce(function(chain,test){
    return chain.then(function(){
      return probe(test[0],test[1],test[2],test[3]).then(function(r){out.push(r);});
    });
  },Promise.resolve()).then(function(){
    box.innerHTML=out.map(function(r){
      return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+
        '<b dir="ltr">'+esc(r.name)+'</b> · HTTP '+esc(String(r.status))+' · '+r.ms+'ms'+
        '<br><span class="sub" dir="ltr">'+esc(r.body)+'</span></span></div>';
    }).join('')+'<p class="sub">'+t(
      'הבדיקה אינה יוצרת הזמנה, אינה מחייבת ואינה בודקת Rate Limit בהצפה.',
      'This probe creates no order, charges nothing, and does not flood-test rate limiting.')+'</p>';
  });
}
(function(){
  if(typeof renderMasterReport==='function'){
    var prevReport=renderMasterReport;
    renderMasterReport=function(){
      prevReport();
      var box=document.getElementById('masterReport');
      if(box&&!document.getElementById('doitV11AuditCard')){
        box.insertAdjacentHTML('beforeend',v11AuditHtml());
        v11RunFileChecks();
      }
    };
  }
})();
