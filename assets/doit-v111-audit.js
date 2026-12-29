/* ===== V11.1 SECURITY FIXES 29.12.2026 =====
   Additive only. Code-level fixes + local handler tests; deployment
   was NOT performed from this page and nothing here marks search,
   commerce, booking or payments as live/secure. Live read-only probe
   29.12.2026: deployed do-it-search is still the old version
   (CORS *, lat=999 -> 200, capabilities not implemented, no-auth
   401); do-it-commerce and do-it-booking return HTTP 404. */
var V111_FILES=[
 'assets/audit-v111-2026-12-29/REPORT-V11.1.md',
 'assets/deploy-v11/DEPLOYMENT.md',
 'assets/deploy-v11/PREFLIGHT.sql',
 'assets/deploy-v11/VERIFY.sql',
 'assets/deploy-v11/TEST-MATRIX.md',
 'assets/deploy-v11/security-tests.mjs',
 'assets/deploy-v11/manifest.json',
 'assets/booking/booking.sql',
 'assets/booking/do-it-booking.ts',
 'assets/commerce/do-it-commerce.ts',
 'assets/search/do-it-search-index.ts'
];
function v111Rows(){
  var rows=[];
  function add(cat,name,state,detail){rows.push({cat:cat,name:name,state:state,detail:detail||''});}
  add('fixed',t('נסגרה כתיבה ישירה להזמנות: booking_orders/booking_events הם קריאה־בלבד לבעלים; כל כתיבה רק דרך שרת do-it-booking מורשה',
      'Direct order writes closed: booking_orders/booking_events are owner read-only; all writes only via the authorized do-it-booking server'),
    'PENDING','assets/booking/booking.sql · select-only RLS + revoke');
  add('fixed',t('VERIFY/PREFLIGHT הורחבו: בדיקות כתיבה־ישירה, מדיניות כתיבה אסורה, קריאה מוגבלת־בעלים וביקורת הרשאות קיימות',
      'VERIFY/PREFLIGHT extended: direct-write checks, no-write-policy, owner-scoped reads, existing-grant audit'),
    'PENDING','assets/deploy-v11/VERIFY.sql · PREFLIGHT.sql');
  add('fixed',t('מתג־כיבוי תשלומים מוחלט: Secret=false תמיד מנצח שורת DB; מפתח Live נדחה עד אישור נפרד',
      'Absolute payment kill-switch: Secret=false always beats the DB row; live key refused until separate approval'),
    'PENDING','do-it-commerce · ALLOW_LIVE_PAYMENTS=false');
  add('fixed',t('בדיקות אבטחה מקומיות על ה־handlers האמיתיים עברו 38/38: CORS, הרשאה, lat=999, Rate Limit, משתמש־1/2, Idempotency, Webhook',
      'Local security tests on the real handlers passed 38/38: CORS, auth, lat=999, rate limit, user 1/2, idempotency, webhook'),
    'WORKING','bun assets/deploy-v11/security-tests.mjs · 29.12.2026 · mock, not deployment proof');
  add('fail',t('השרת הפרוס עדיין ישן: CORS *, lat=999 מחזיר 200, capabilities לא ממומש — החיפוש אינו מסומן כמאובטח',
      'Deployed server still old: CORS *, lat=999 returns 200, capabilities not implemented — search is not marked secure'),
    'FAILED','do-it-search live probe · 29.12.2026');
  add('fail',t('do-it-commerce ו־do-it-booking מחזירים HTTP 404 — אינם פרוסים; לא בוצע חיוב ולא שליחה לספק',
      'do-it-commerce and do-it-booking return HTTP 404 — not deployed; no charge and no provider dispatch'),
    'FAILED','live probe · 29.12.2026');
  add('pending',t('פריסה מבוקרת ממתינה לאישור, גיבוי מאומת, PREFLIGHT, SQL אחד בכל פעם ו־VERIFY מלא PASS',
      'Controlled deployment waits for approval, verified backup, PREFLIGHT, one SQL at a time and full VERIFY PASS'),
    'PENDING','assets/deploy-v11/DEPLOYMENT.md');
  add('pending',t('Stripe Sandbox ממתין לאישור נפרד ולמפתחות בדיקה; Live, תשלום לספק ושליחת הזמנות כבויים',
      'Stripe Sandbox waits for separate approval and test keys; Live, supplier payment and dispatch are off'),
    'PENDING','PAYMENT_ENABLED=false · SUPPLIER_PAYMENT_ENABLED=false · BOOKING_DISPATCH_ENABLED=false');
  add('device',t('בדיקת iPhone Safari ו־Android בכל 15 המרכזים טרם בוצעה לגרסה 11.1',
      'iPhone Safari and Android checks across all 15 centers are not done for version 11.1 yet'),
    'PENDING',t('דורש העלאה ורענון במכשיר','Needs upload and refresh on device'));
  return rows;
}
function v111AuditHtml(){
  var rows=v111Rows();
  var icon={WORKING:'✓',PENDING:'…',FAILED:'×'};
  var cats=[['fixed',t('תוקן בקוד ונבדק מקומית, לא פרוס','Fixed in code and locally tested, not deployed')],
    ['fail',t('נבדק חי ונכשל','Live-tested and failed')],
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
  return '<div class="card" id="doitV111AuditCard" style="margin-top:16px"><h3 style="margin-top:0">'+
   t('גרסה 11.1 — אבטחת הזמנות ופריסה מבוקרת','Version 11.1 — booking security and controlled deployment')+'</h3>'+
   '<p class="sub" style="margin-top:0">'+t(
     'פרצת כתיבה ישירה להזמנות נסגרה בקוד ובדיקות מקומיות עברו 38/38, אבל הפריסה לשרת לא בוצעה: החיפוש החי עדיין בגרסה ישנה ולא מאובטחת, והמסחר וההזמנות מחזירים 404. תשלומים ושליחה לספק כבויים.',
     'The direct order-write hole is closed in code and local tests passed 38/38, but server deployment was not performed: live search is still the old insecure version, and commerce/booking return 404. Payments and provider dispatch are off.')+'</p>'+
   body+
   '<h4 style="margin:14px 0 6px">'+t('דוח וקבצי פריסה','Report and deployment files')+'</h4>'+
   '<div class="bizActions">'+
   V111_FILES.map(function(f){
     return '<a href="'+f+'" download>'+esc(f.split('/').pop())+'</a>';}).join('')+
   '</div></div>';
}
(function(){
  if(typeof renderMasterReport==='function'){
    var prevReport=renderMasterReport;
    renderMasterReport=function(){
      prevReport();
      var box=document.getElementById('masterReport');
      if(box&&!document.getElementById('doitV111AuditCard')){
        box.insertAdjacentHTML('beforeend',v111AuditHtml());
      }
    };
  }
})();
