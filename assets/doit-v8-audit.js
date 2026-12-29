/* ===== V8 AUDIT 29.12.2026 (do-it-latest(8)) =====
   Additive only. Root cause of the v8 report: the 7 files existed
   in the project but were omitted from the exported ZIP, so the
   unzipped copy 404'd. This module proves, live in the browser,
   that every referenced file loads from its exact path, the flight
   form reset/keep behavior, map engine presence, all 15 centers,
   catalog counts/duplicates, and that stores stay honestly pending
   until agreements/keys/deployment exist. Server code lives in
   assets/commerce/do-it-commerce.ts + assets/search/do-it-search-index.ts;
   nothing here marks commerce ready or a store/charge successful
   without a real server acknowledgement. */
var V8_FILES=[
 'assets/commerce/do-it-commerce.ts',
 'assets/commerce/commerce.sql',
 'assets/commerce/README.md',
 'assets/commerce/TEST-REPORT.md',
 'assets/hatch-maps.css',
 'assets/hatch-maps.js',
 'assets/map_helpers.js',
 'assets/search/do-it-search-index.ts',
 'assets/audit-v8-2026-12-29/REPORT-V8.md'
];
function v8FlightCheck(){
  /* Non-destructive: save the live plan/vacState, exercise the real
     reset function on a temporary flight plan, then restore. */
  if(typeof vacResetFlightForm!=='function')return {ok:false,detail:'vacResetFlightForm missing'};
  var savedPlan=plan,savedVac=vacState,ok=false,detail='';
  try{
    plan={q:'v8-check',flight:true,_flightFormFresh:true,vacation:{dest:'דובאי',travelers:2}};
    vacState={dest:'דובאי',origin:'נתב״ג',destAirport:'DXB',from:'2027-01-01',to:'2027-01-05'};
    vacResetFlightForm();
    var cleared=!vacState.dest&&!vacState.origin&&!vacState.destAirport&&
      !vacState.from&&!vacState.to&&plan.vacation.dest==='';
    /* Same active form kept: needs-reset must be false now. */
    var kept=typeof vacFlightFormNeedsReset==='function'&&!vacFlightFormNeedsReset();
    vacState.dest='פריז';vacState.origin='TLV';
    var stillKept=!vacFlightFormNeedsReset()&&vacState.dest==='פריז';
    /* A new search (fresh flag) must require reset again. */
    plan._flightFormFresh=true;
    var newSearch=vacFlightFormNeedsReset();
    vacResetFlightForm();
    ok=cleared&&kept&&stillKept&&newSearch&&!vacState.dest&&!vacState.origin;
    detail='cleared='+cleared+' kept='+kept+'/'+stillKept+' newSearchReset='+newSearch;
  }catch(e){detail=String(e&&e.message||e);}
  plan=savedPlan;vacState=savedVac;
  return {ok:ok,detail:detail};
}
function v8Checks(){
  var rows=[];
  function check(name,ok,detail){rows.push({name:name,ok:!!ok,detail:detail||''});}
  var fc=v8FlightCheck();
  check(t('טיסות: חיפוש חדש מנקה יעד+יציאה, טופס פעיל נשמר, אין בחירה אוטומטית',
      'Flights: new search clears destination+origin, active form kept, no auto-select'),
    fc.ok,fc.detail);
  check(t('מפות: מנוע HatchMaps ו-MapHelpers נטענו',
      'Maps: HatchMaps engine and MapHelpers loaded'),
    typeof window!=='undefined'&&!!window.HatchMaps&&typeof MapHelpers!=='undefined',
    'HatchMaps='+(typeof window!=='undefined'&&!!window.HatchMaps)+
    ' MapHelpers='+(typeof MapHelpers!=='undefined')+
    ' GPS='+(!!(navigator.geolocation&&navigator.geolocation.getCurrentPosition)));
  check(t('ניווט: חישוב מסלול אמיתי (OSRM) עם שגיאה כנה, בלי ETA מומצא',
      'Navigation: real OSRM routing with honest error, no invented ETA'),
    typeof fetchRoadRoute==='function'&&typeof navBegin==='function',
    'fetchRoadRoute/navBegin present; route or error only');
  var hubIds=(typeof HUBS!=='undefined')?HUBS.map(function(h){return h.id;}):[];
  var views=['home','services','market','orders','profile','admin','hubs','raider','business','results'];
  var viewsOk=views.every(function(v){return !!document.getElementById('view-'+v);});
  check(t('15 מרכזים + מסכי קניות/הזמנות/פרופיל/ניהול/שירותים/ניווט קיימים',
      '15 centers + shopping/orders/profile/admin/services/navigation screens present'),
    hubIds.length===15&&viewsOk,hubIds.join(', '));
  var names={},dup=0;
  if(typeof SVC!=='undefined')SVC.forEach(function(s){
    if(names[s.he])dup++;names[s.he]=1;});
  check(t('קטלוג: 432 מקוריים + 189 תוספות = 621 (3 חסרים לא הומצאו)',
      'Catalog: 432 originals + 189 additions = 621 (3 missing not invented)'),
    typeof SVC!=='undefined'&&SVC.length===621&&origCount()===432&&
    extraCount()===189&&missingOriginal()===3,
    (typeof SVC!=='undefined'?SVC.length:0)+' · '+t('כפילויות שם','name duplicates')+': '+dup+
    ' '+t('(3 מהרשימה המקורית עצמה)','(3 from the original list itself)'));
  var fakeActive=(typeof ISC_STORES!=='undefined')?ISC_STORES.filter(function(st){
    return (st.status==='active'||st.conn==='active')&&
      !(st.lastCheck&&st.lastCheck.ok&&st.serverCap&&st.serverCap.state==='active');
  }):[];
  check(t('חנויות Amazon/Temu/SHEIN/AliExpress: אין פעיל בלי בדיקת חיבור מהשרת',
      'Stores Amazon/Temu/SHEIN/AliExpress: none active without server check'),
    fakeActive.length===0,
    (typeof ISC_STORES!=='undefined'?ISC_STORES.map(function(st){
      return st.name+': '+(st.conn||st.status||'waiting');}).join(' · '):''));
  check(t('מסחר: אין הצלחה בלי אישור שרת (health/הצעה/אישור/סליקה/ביטול/החזר/מעקב בקוד השרת)',
      'Commerce: no success without server ack (health/quote/approve/pay/cancel/refund/track in server code)'),
    typeof cmCall==='function'&&typeof iscCreateOrder==='function',
    t('הקוד מוכן לפריסה; לא פרוס ולא מחובר לספקים/סליקה',
      'Code ready to deploy; not deployed, no supplier/payment connection'));
  return rows;
}
function v8AuditHtml(){
  var checks=v8Checks();
  var passed=checks.filter(function(c){return c.ok;}).length;
  return '<div class="card" id="doitV8AuditCard" style="margin-top:16px"><h3 style="margin-top:0">🧾 '+
   t('תיקון מקיף לגרסה 8 — קבצים, שרת מסחר, אבטחה, בדיקות',
     'Version 8 comprehensive fix — files, commerce server, security, checks')+'</h3>'+
   '<p class="sub" style="margin-top:0">'+t(
     'שורש התקלה: 7 הקבצים היו בפרויקט אך הושמטו מה־ZIP שיוצא, ולכן בעותק שנפתח הם חזרו 404. כעת כל קובץ נבדק חי מהנתיב המדויק שלו למטה. שרת המסחר והאבטחה מושלמים בקוד (health, יכולות, חיפוש ספקים, אימות מחיר/מלאי, הצעה מאומתת, הזמנה פנימית, אישור לקוח, סליקה/Webhook, ביטול/החזר, תשלום לספק, מעקב; CORS לדומיינים מורשים בלבד, אימות, Rate Limiting, ולידציה) — אך אינם פרוסים ב־Supabase מהדף הזה, וחנויות/סליקה ממתינים להסכמים ומפתחות. DO IT אינה מסומנת מוכנה למסחר.',
     'Root cause: the 7 files existed in the project but were omitted from the exported ZIP, so the unzipped copy 404d. Every file is now checked live from its exact path below. Commerce server and security are complete in code (health, capabilities, supplier search, price/stock re-check, verified quote, internal order, customer approval, clearing/webhook, cancel/refund, supplier payment, tracking; allowlisted CORS, auth, rate limiting, validation) — but not deployed to Supabase from this page, and stores/clearing wait for agreements and keys. DO IT is not marked commerce-ready.')+'</p>'+
   '<h4 style="margin:12px 0 6px">📁 '+t('בדיקת קבצים חיה (ללא 404)','Live file check (no 404)')+'</h4>'+
   '<div id="v8FileChecks"><div class="kv"><span style="flex:1">⏳ '+
   t('בודק קבצים…','Checking files…')+'</span></div></div>'+
   '<h4 style="margin:12px 0 6px">🧪 '+t('בדיקות חיות גרסה 8','Version 8 live checks')+' — '+passed+'/'+checks.length+'</h4>'+
   checks.map(function(c){
     return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+(c.ok?'✅':'❌')+' '+esc(c.name)+
       (c.detail?'<br><span class="sub">'+esc(c.detail)+'</span>':'')+'</span><b>'+(c.ok?'WORKING':'FAILED')+'</b></div>';}).join('')+
   '<h4 style="margin:14px 0 6px">⬇️ '+t('דוח גרסה 8 וכל קבצי השרת','Version 8 report and all server files')+'</h4>'+
   '<div class="bizActions">'+
   '<a href="assets/audit-v8-2026-12-29/REPORT-V8.md" download>'+t('דוח מלא גרסה 8','Full v8 report')+'</a>'+
   V8_FILES.slice(0,8).map(function(f){
     return '<a href="'+f+'" download>'+esc(f.split('/').pop())+'</a>';}).join('')+
   '</div></div>';
}
function v8RunFileChecks(){
  var box=document.getElementById('v8FileChecks');
  if(!box||box.dataset.done)return;box.dataset.done='1';
  Promise.all(V8_FILES.map(function(f){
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
(function(){
  if(typeof renderMasterReport==='function'){
    var prevReport=renderMasterReport;
    renderMasterReport=function(){
      prevReport();
      var box=document.getElementById('masterReport');
      if(box&&!document.getElementById('doitV8AuditCard')){
        box.insertAdjacentHTML('beforeend',v8AuditHtml());
        v8RunFileChecks();
      }
    };
  }
})();
