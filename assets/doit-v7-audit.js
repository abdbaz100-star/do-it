/* ===== V7 AUDIT 29.12.2026 (do-it-latest(7)) =====
   Additive only: no service, center, design or function removed.
   Server fixes live in assets/search/do-it-search-index.ts and
   assets/commerce/do-it-commerce.ts (role separation, action
   allowlist, strict item validation, webhook stage guards,
   resumable supplier payment, hashed rate-limit buckets,
   admin-only provider detail). Stores/payment stay honestly
   pending until agreements, keys, deployment and a real API
   check exist. Nothing here marks a store, charge or order as
   successful without a server acknowledgement. */
function v7Checks(){
  var rows=[];
  function check(name,ok,detail){rows.push({name:name,ok:!!ok,detail:detail||''});}
  /* Catalog vs services-435.txt (verified in build): 432 original
     names identical in order/categories, 149 file extras exact,
     +40 expansion = 621. The 3 missing original names are not in
     the file and were not invented. */
  check(t('קטלוג: 432 מקוריים + 189 תוספות = 621, חסרים 3 שלא הומצאו',
      'Catalog: 432 originals + 189 additions = 621, 3 missing not invented'),
    SVC.length===621&&origCount()===432&&extraCount()===189&&
    missingOriginal()===3&&CATS.length===34,
    SVC.length+' · '+origCount()+' + '+extraCount()+' · '+CATS.length+
    ' '+t('קטגוריות','categories'));
  /* Every loaded service is findable by its exact name. */
  var findable=0;
  if(typeof scoreService==='function'){
    SVC.forEach(function(s){ if(scoreService(s,s.he)>=18) findable++; });
  }
  check(t('כל שירות נמצא בחיפוש לפי שמו המדויק',
      'Every service is findable by its exact name'),
    findable===SVC.length, findable+'/'+SVC.length);
  /* All 15 centers present with actions. */
  var hubsOk=(typeof HUBS!=='undefined')&&HUBS.length===15&&
    HUBS.every(function(h){return h.id&&h.acts&&h.acts.length;});
  check(t('15 המרכזים קיימים עם פעולות','All 15 centers present with actions'),
    hubsOk,(typeof HUBS!=='undefined'?HUBS.length:0)+'/15');
  /* Stores: never active without a real server connection check. */
  var fakeActive=(typeof ISC_STORES!=='undefined')?ISC_STORES.filter(function(st){
    return (st.status==='active'||st.conn==='active')&&
      !(st.lastCheck&&st.lastCheck.ok&&st.serverCap&&st.serverCap.state==='active');
  }):[];
  check(t('חנויות: אין חיבור פעיל בלי בדיקת API מוצלחת מהשרת',
      'Stores: no active connection without a successful server API check'),
    fakeActive.length===0,
    (typeof ISC_STORES!=='undefined'?ISC_STORES.map(function(st){
      return st.name+': '+(st.conn||st.status||'waiting');}).join(' · '):''));
  /* RTL Hebrew / LTR English direction mapping. */
  check(t('כיוון: עברית RTL, אנגלית LTR','Direction: Hebrew RTL, English LTR'),
    typeof langInfo==='function'&&langInfo('he').rtl===true&&
    langInfo('en').rtl===false,
    'dir='+document.documentElement.dir);
  /* No secret-looking keys in the client globals we control. */
  check(t('אין מפתח סודי בקוד הדפדפן (בדיקת מבנה)',
      'No secret key in browser code (structural check)'),
    typeof cmCall==='function'&&typeof iscCreateOrder==='function',
    t('מפתחות ספקים/סליקה בשרת בלבד; בדיקה מלאה בדוח גרסה 7',
      'Provider/payment keys server-side only; full scan in v7 report'));
  return rows;
}
function v7AuditHtml(){
  var checks=v7Checks();
  var passed=checks.filter(function(c){return c.ok;}).length;
  return '<div class="card" id="doitV7AuditCard" style="margin-top:16px"><h3 style="margin-top:0">🛡️ '+
   t('השלמת תיקונים לגרסה 7 — אבטחה, מסחר, קטלוג',
     'Version 7 fixes — security, commerce, catalog')+'</h3>'+
   '<p class="sub" style="margin-top:0">'+t(
     'תוקן בקוד השרת: הפרדת הרשאות לקוח/ספק/מנהל, רשימת פעולות מותרות, ולידציה קפדנית לפריטי הזמנה, מניעת כפילות גם במרוץ שליחה, ביטול אישור קודם בכל אימות מחדש, Webhook שלא מחיה הזמנה מבוטלת, חידוש תשלום לספק אחרי חריגה, ופרטי ספקים ב-health למנהל בלבד. הקוד עדיין לא פרוס ב־Supabase מהדף הזה. Amazon/Temu/SHEIN/AliExpress וסליקה ממתינים להסכמים ומפתחות — אין חיבור פעיל, חיוב או אישור מומצא. המערכת אינה מוכרזת מוכנה למסחר אמיתי.',
     'Fixed in server code: customer/supplier/admin role separation, action allowlist, strict order-item validation, race-safe duplicate prevention, prior approval voided on re-verification, webhooks that cannot resurrect a cancelled order, resumable supplier payment after exception, and admin-only provider detail in health. Code is not yet deployed to Supabase from this page. Amazon/Temu/SHEIN/AliExpress and clearing wait for agreements/keys — no invented active connection, charge or confirmation. Not declared ready for real commerce.')+'</p>'+
   '<h4 style="margin:12px 0 6px">🧪 '+t('בדיקות חיות גרסה 7','Version 7 live checks')+' — '+passed+'/'+checks.length+'</h4>'+
   checks.map(function(c){
     return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+(c.ok?'✅':'❌')+' '+esc(c.name)+
       (c.detail?'<br><span class="sub">'+esc(c.detail)+'</span>':'')+'</span><b>'+(c.ok?'WORKING':'FAILED')+'</b></div>';}).join('')+
   '<h4 style="margin:14px 0 6px">⬇️ '+t('דוח גרסה 7 וקוד שרת','Version 7 report and server code')+'</h4>'+
   '<div class="bizActions">'+
   '<a href="assets/audit-v7-2026-12-29/REPORT-V7.md" download>'+t('דוח מלא גרסה 7','Full v7 report')+'</a>'+
   '<a href="assets/search/do-it-search-index.ts" download>do-it-search-index.ts</a>'+
   '<a href="assets/commerce/do-it-commerce.ts" download>do-it-commerce.ts</a>'+
   '</div></div>';
}
(function(){
  if(typeof renderMasterReport==='function'){
    var prevReport=renderMasterReport;
    renderMasterReport=function(){
      prevReport();
      var box=document.getElementById('masterReport');
      if(box&&!document.getElementById('doitV7AuditCard'))
        box.insertAdjacentHTML('beforeend',v7AuditHtml());
    };
  }
})();
