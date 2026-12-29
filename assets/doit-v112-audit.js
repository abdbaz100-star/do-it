/* ===== V11.2 GAP CLOSURE 29.12.2026 =====
   Additive only. Legacy public.orders hardening in code + local
   tests; deployment was NOT performed from this page. Mock/local
   results are never presented as live server proof. Catalog (621)
   and all 15 centers untouched. */
var V112_FILES=[
 'assets/audit-v112-2026-12-29/REPORT-V11.2.md',
 'assets/deploy-v11/DEPLOYMENT.md',
 'assets/deploy-v11/PREFLIGHT.sql',
 'assets/deploy-v11/orders-security.sql',
 'assets/deploy-v11/VERIFY.sql',
 'assets/deploy-v11/TEST-MATRIX.md',
 'assets/deploy-v11/security-tests.mjs',
 'assets/deploy-v11/manifest.json',
 'assets/booking/do-it-booking.ts'
];
function v112Rows(){
  var rows=[];
  function add(cat,name,state,detail){rows.push({cat:cat,name:name,state:state,detail:detail||''});}
  add('fixed',t('טבלת orders הישנה: הסנכרון עבר לשרת do-it-booking (sync_legacy_orders); הלקוח לא כותב ישירות, לא קובע סטטוס מאושר ולא אישור ספק',
      'Legacy orders table: sync moved to the do-it-booking server (sync_legacy_orders); the client never writes directly and cannot set confirmed status or provider approval'),
    'PENDING','assets/booking/do-it-booking.ts · muSyncOrders');
  add('fixed',t('orders-security.sql: קריאה־בעלים בלבד, ביטול כל הרשאות הכתיבה ל־anon/authenticated וטריגר חוסם; גם ה־SQL המוטמע עודכן',
      'orders-security.sql: owner-read only, all anon/authenticated write grants revoked, guard trigger; embedded SQL updated the same way'),
    'PENDING','assets/deploy-v11/orders-security.sql');
  add('fixed',t('PREFLIGHT/VERIFY הורחבו לבדיקות orders: הרשאות INSERT/UPDATE, מדיניות כתיבה, קריאה מוגבלת־בעלים וטריגר',
      'PREFLIGHT/VERIFY extended with orders checks: INSERT/UPDATE grants, write policies, owner-scoped reads, guard trigger'),
    'PENDING','assets/deploy-v11/PREFLIGHT.sql · VERIFY.sql');
  add('fixed',t('בדיקות מקומיות (mock) עברו 46/46: CORS, lat=999, Rate Limit, משתמש־1/2, Idempotency, Webhook וסנכרון orders מאובטח',
      'Local mock tests passed 46/46: CORS, lat=999, rate limit, user 1/2, idempotency, webhook and secure orders sync'),
    'WORKING','bun assets/deploy-v11/security-tests.mjs · 29.12.2026 · mock, not deployment proof');
  add('fail',t('הפריסה החיה לא בוצעה: שרת החיפוש הפרוס עדיין ישן ולא מאובטח, המסחר וההזמנות אינם פרוסים — שום חיבור לא מסומן כפעיל',
      'Live deployment not performed: deployed search is still the old insecure version, commerce and booking are not deployed — no connection is marked active'),
    'FAILED',t('בדיקה חיה קודמת 29.12.2026; ממתין לגיבוי מאומת ואישור','Previous live probe 29.12.2026; waiting for verified backup and approval'));
  add('pending',t('סדר פריסה מבוקר: גיבוי מאומת, PREFLIGHT, SQL אחד בכל פעם (כולל orders-security), VERIFY מלא PASS, ואז שלוש הפונקציות',
      'Controlled deployment order: verified backup, PREFLIGHT, one SQL at a time (incl. orders-security), full VERIFY PASS, then the three functions'),
    'PENDING','assets/deploy-v11/DEPLOYMENT.md');
  add('pending',t('Stripe Sandbox ממתין לאישור נפרד; Live, תשלום לספק ושליחת הזמנות כבויים; אין חיוב ואין שליחה לספק',
      'Stripe Sandbox waits for separate approval; Live, supplier payment and dispatch are off; no charge and no provider dispatch'),
    'PENDING','PAYMENT_ENABLED=false · SUPPLIER_PAYMENT_ENABLED=false · BOOKING_DISPATCH_ENABLED=false');
  add('pending',t('קטלוג 621 השירותים נשמר (149 תוספות + 40 הרחבה); 3 השמות המקוריים החסרים נשארים פער פתוח ולא הומצאו',
      'Catalog of 621 services preserved (149 additions + 40 expansion); the 3 missing original names stay an open gap and were not invented'),
    'PENDING',t('ממתין לרשימה המקורית','Waiting for the original list'));
  add('device',t('בדיקת iPhone Safari ו־Android בכל 15 המרכזים טרם בוצעה לגרסה 11.2',
      'iPhone Safari and Android checks across all 15 centers are not done for version 11.2 yet'),
    'PENDING',t('דורש העלאה ורענון במכשיר','Needs upload and refresh on device'));
  return rows;
}
function v112AuditHtml(){
  var rows=v112Rows();
  var icon={WORKING:'✓',PENDING:'…',FAILED:'×'};
  var cats=[['fixed',t('תוקן בקוד ונבדק מקומית (mock), לא פרוס','Fixed in code and locally tested (mock), not deployed')],
    ['fail',t('לא בוצע חי','Not done live')],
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
  return '<div class="card" id="doitV112AuditCard" style="margin-top:16px"><h3 style="margin-top:0">'+
   t('גרסה 11.2 — סגירת פער orders ופריסה מבוקרת','Version 11.2 — legacy orders gap closure and controlled deployment')+'</h3>'+
   '<p class="sub" style="margin-top:0">'+t(
     'כתיבה ישירה לטבלת orders הישנה נסגרה בקוד והסנכרון עבר לשרת מורשה; בדיקות מקומיות עברו 46/46. הפריסה לשרת לא בוצעה — בדיקת mock אינה הוכחת חיבור פעיל. תשלומים ושליחה לספק כבויים.',
     'Direct writes to the legacy orders table are closed in code and sync moved to the authorized server; local tests passed 46/46. Server deployment was not performed — a mock test is not proof of an active connection. Payments and provider dispatch are off.')+'</p>'+
   body+
   '<h4 style="margin:14px 0 6px">'+t('דוח וקבצי פריסה','Report and deployment files')+'</h4>'+
   '<div class="bizActions">'+
   V112_FILES.map(function(f){
     return '<a href="'+f+'" download>'+esc(f.split('/').pop())+'</a>';}).join('')+
   '</div></div>';
}
(function(){
  if(typeof renderMasterReport==='function'){
    var prevReport=renderMasterReport;
    renderMasterReport=function(){
      prevReport();
      var box=document.getElementById('masterReport');
      if(box&&!document.getElementById('doitV112AuditCard')){
        box.insertAdjacentHTML('beforeend',v112AuditHtml());
      }
    };
  }
})();
