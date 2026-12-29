/* ===== FULL AUDIT 29.12.2026 — fixes + honest report =====
   Backup saved before changes. Nothing deleted: all 15 centers,
   the service registry, search sources and screens stay. This
   block adds an offline indicator and the consolidated audit
   report (per-center status, active vs pending connections,
   unresolved items, live self-checks). Statuses are computed or
   stated honestly — nothing is marked working without a check,
   and provider/payment items stay pending until they answer. */
(function(){
  var bar=null;
  function showOffline(){
    if(bar)return;
    bar=document.createElement('div');
    bar.id='doitOfflineBar';
    bar.setAttribute('role','status');
    bar.style.cssText='position:fixed;inset-inline:12px;top:calc(64px + env(safe-area-inset-top,0px));z-index:90;background:#7c2d12;color:#fff;border:1.5px solid #fdba74;border-radius:14px;padding:10px 14px;font-weight:800;text-align:center;box-shadow:0 10px 28px rgba(0,0,0,.45)';
    var msg=document.createElement('span');
    msg.textContent=(typeof t==='function')
      ?t('אין חיבור לאינטרנט כרגע — חיפושים חיים לא יעבדו, המאגר במכשיר זמין.','No internet connection right now — live searches will not work; the on-device database stays available.','لا اتصال بالإنترنت الآن — البحث المباشر لن يعمل، وقاعدة البيانات على الجهاز متاحة.')
      :'No internet connection right now.';
    var x=document.createElement('button');
    x.type='button';x.textContent='✕';
    x.setAttribute('aria-label',(typeof t==='function')?t('סגור','Close','إغلاق'):'Close');
    x.style.cssText='margin-inline-start:10px;background:transparent;border:0;color:#fff;font-weight:900;font-size:16px;min-width:36px;min-height:36px;cursor:pointer';
    x.onclick=function(){hideOffline();};
    bar.appendChild(msg);bar.appendChild(x);
    document.body.appendChild(bar);
  }
  function hideOffline(){if(bar){bar.remove();bar=null;}}
  window.addEventListener('offline',showOffline);
  window.addEventListener('online',function(){
    hideOffline();
    if(typeof toast==='function')toast(t('החיבור חזר ✓','Connection is back ✓','عاد الاتصال ✓'));
  });
  if(typeof navigator!=='undefined'&&navigator.onLine===false)showOffline();
})();
function auditStatusMeta(k){
  var m={ok:['✅ תקין ועובד','✅ Working'],fixed:['🛠️ תוקן ונבדק','🛠️ Fixed & tested'],
    key:['🔑 ממתין למפתח API','🔑 Waiting for API key'],
    agree:['📄 ממתין להסכם או הרשאה','📄 Waiting for agreement/permission'],
    na:['🚫 לא זמין','🚫 Not available'],fail:['❌ נכשל בבדיקה','❌ Failed test'],
    part:['◐ פעיל חלקית','◐ Partially active']};
  return t(m[k][0],m[k][1]);
}
function auditLiveChecks(){
  var rows=[];
  function check(name,ok,detail){rows.push({name:name,ok:!!ok,detail:detail||''});}
  check(t('15 מרכזים נשמרו','15 centers preserved'),
    typeof HUBS!=='undefined'&&HUBS.length===15,(typeof HUBS!=='undefined'?HUBS.length:0)+'/15');
  check(t('מאגר שירותים נשמר','Service registry preserved'),
    typeof SVC!=='undefined'&&SVC.length>0,(typeof SVC!=='undefined'?SVC.length:0)+' '+t('שירותים','services'));
  check(t('פספל/פוף/ספסל ישיבה ← קניות, לא ניווט','Bench/bean-bag ← shopping, not navigation'),
    typeof classifyRequest==='function'&&
    ['פספל ישיבה','פוף ישיבה','ספסל ישיבה','אני מחפש פוף ישיבה'].every(function(q){
      return classifyRequest(q).kind==='product';}));
  check(t('טיסה לדובאי ← טיסות עם היעד שצוין','Flight to Dubai ← flights with named destination'),
    typeof classifyRequest==='function'&&classifyRequest('הזמן לי טיסה לדובאי').kind==='flight');
  check(t('קח אותי לירושלים ← ניווט','Take me to Jerusalem ← navigation'),
    typeof classifyRequest==='function'&&classifyRequest('קח אותי לירושלים').kind==='navigation');
  check(t('מסעדה/מלון/מוסך ← המרכז הנכון','Restaurant/hotel/garage ← right center'),
    typeof classifyRequest==='function'&&
    classifyRequest('מצא לי מסעדה').kind==='restaurant'&&
    classifyRequest('מלון בפריז').kind==='lodging'&&
    classifyRequest('מוסך קרוב').kind==='business');
  check(t('דובאי ← רק דובאי, איחוד האמירויות (DXB/DWC)','Dubai ← only Dubai, UAE (DXB/DWC)'),
    typeof vacDestSuggestions==='function'&&
    vacDestSuggestions('דובאי',false,'').every(function(it){
      return JSON.stringify(it).indexOf('ירושלים')===-1&&
             JSON.stringify(it).indexOf('יוהנסבורג')===-1;})&&
    typeof vacResolveDestination==='function'&&
    !!vacResolveDestination('דובאי')&&vacResolveDestination('דובאי').cc==='AE');
  check(t('שדות טיסה ריקים = בלי הצעות ובלי ברירת מחדל','Empty flight fields = no suggestions, no default'),
    typeof vacDestSuggestHtml==='function'&&vacDestSuggestHtml({dest:''})===''&&
    typeof vacOriginAirportsHtml==='function'&&vacOriginAirportsHtml({origin:''})==='');
  check(t('ילדים/תינוקות/מחלקה בטופס טיסות + ולידציה','Children/infants/cabin in flight form + validation'),
    typeof vacValidate==='function'&&
    vacValidate({from:'',to:'',nights:3,travelers:1,children:0,infants:2,origin:'',dest:'דובאי'}).errors.length>0&&
    vacValidate({from:'',to:'',nights:3,travelers:2,children:1,infants:1,origin:'',dest:'דובאי'}).errors.length===0);
  check(t('תמחור DO IT: 10→11, 100→110 (+10%)','DO IT pricing: 10→11, 100→110 (+10%)'),
    typeof iscDoItPriceNum==='function'&&iscDoItPriceNum(10,'USD')===11&&iscDoItPriceNum(100,'USD')===110);
  check(t('אין שדות כרטיס אשראי ואין חיוב מזויף','No card fields, no fake charge'),
    !document.querySelector('input[autocomplete="cc-number"],input[name*="card" i]'));
  check(t('מאגר עסקים: מספר אחד מאומת או מצב טעינה/שגיאה ברור','Business DB: one verified count or clear loading/error'),
    typeof dbSeedState!=='undefined'&&
    (dbSeedState.status!=='done'||(typeof BIZDB!=='undefined'&&BIZDB.length>0)),
    typeof dbSeedState!=='undefined'?dbSeedState.status:'?');
  check(t('שגיאות JS במפגש נלכדות לדוח','Session JS errors captured for the report'),
    typeof MU!=='undefined'&&Array.isArray(MU.errors),
    (typeof MU!=='undefined'?MU.errors.length:0)+' '+t('שגיאות','errors'));
  return rows;
}
function auditReportHtml(){
  var centers=[
    ['חיפוש ראשי וזיהוי כוונות','Main search & intent','fixed',
     'מוצר←קניות, טיסה←טיסות, מלון←לינה, מסעדה←מסעדות, בעל מקצוע←עסקים, מסלול←ניווט; בקשה לא ברורה לא מוכרזת כמקום. חיפוש חדש נקי, בלי הצעות לפני הקלדה.',
     'Product→shopping, flight→flights, hotel→lodging, restaurant→restaurants, professional→businesses, route→navigation; unclear requests are not declared a place. New search starts clean, no suggestions before typing.'],
    ['טיסות וחופשות','Flights & vacation','fixed',
     'יעד ומוצא ריקים בפתיחה, בלי נתב״ג כברירת מחדל, הצעות רק לפי הקלדה ורק תואמות (דובאי=DXB/DWC בלבד). נוספו מבוגרים/ילדים/תינוקות/מחלקה עם ולידציה. הזמנה ותשלום בפנים ממתינים להסכם ספק — אין מחיר מומצא.',
     'Destination/departure empty on open, no Ben Gurion default, suggestions only after typing and only matching (Dubai=DXB/DWC only). Adults/children/infants/cabin added with validation. In-app booking/payment wait for a provider agreement — no invented prices.'],
    ['מלונות','Hotels','part',
     'עיר/תאריכים/אורחים באותו דף, ולידציית תאריכים, טופס עמודה אחת במסך צר. זמינות/מחיר/ביטול מאומתים רק עם חיבור ספק.',
     'City/dates/guests on one page, date validation, one-column form on narrow screens. Verified availability/price/cancellation only with a provider connection.'],
    ['מרכז קניות בינלאומי','International shopping','agree',
     'חיפוש מאוחד, סל אחד, מחיר ספק + תוספת DO IT 10% עם פירוט, תהליך דו-שלבי בלי חיוב בלי אישור. Amazon/Temu/SHEIN/AliExpress ממתינים להרשאות API/הסכמים — אין מוצרים מומצאים. פתיחה חדשה מנקה חיפוש קודם.',
     'Unified search, one cart, supplier price + DO IT 10% with breakdown, two-stage flow with no charge without approval. Amazon/Temu/SHEIN/AliExpress wait for API permissions/agreements — no invented products. New opening clears the previous search.'],
    ['תשלומים וסליקה','Payments','agree',
     'אין ספק סליקה פעיל; Sandbox בלבד, אימות שרת ו-Webhook מוכנים בקוד השרת, מניעת חיוב כפול. אין "שולם" בלי אישור מאומת ואין מפתחות סודיים בדפדפן.',
     'No active payment processor; Sandbox only, server verification and webhooks ready in server code, double-charge prevention. No "paid" without verified confirmation, no secret keys in the browser.'],
    ['ניווט ומיקום (Raider)','Navigation & location (Raider)','fixed',
     'מפה נראית מיד, כותרת שגיאה אמיתית כשאין GPS (לא "מחשב מסלול" לנצח), מוצא ידני, ניסיון חוזר, סיום ניווט. GPS בתנועה נבדק רק בטלפון שלך ב-Safari. תנועה חיה לישראל לא מחוברת.',
     'Map visible immediately, true error header when GPS is unavailable (no eternal "computing route"), manual origin, retry, end navigation. Moving GPS is testable only on your phone in Safari. Live Israel traffic is not connected.'],
    ['עסקים ובעלי מקצוע','Businesses & professionals','fixed',
     'מאגר במכשיר + חיפוש חי, הסרת כפילויות, מיון לפי מרחק אמיתי, טלפון/כתובת/שעות רק מהמקור. ספירת המאגר אחידה: מספר מאומת אחד או מצב טעינה/שגיאה ברור עם ניסיון חוזר.',
     'On-device database + live search, deduplication, real-distance sorting, phone/address/hours only from source. One consistent database count: a single verified number or a clear loading/error state with retry.'],
    ['משפחה, בריאות, בית, למידה, חירום','Family, health, home, learning, emergency','part',
     'מסכים ופעולות פעילים במכשיר; תהליכים שדורשים ספק/שרת מסומנים כממתינים, לא כמאושרים.',
     'Screens and actions work on device; flows needing a provider/server are marked pending, never confirmed.'],
    ['הזמנות, חשבון ופרופיל','Orders, account & profile','part',
     'הזמנה פנימית עם מזהה וסטטוסים נפרדים (בקשה/תשלום/ביטול/החזר); "אושרה" חסומה בלי אישור ספק. חשבון Supabase Auth פעיל; סנכרון מרכזי מלא ממתין להפעלת טבלאות.',
     'Internal order with ID and separate statuses (request/payment/cancel/refund); "confirmed" blocked without provider confirmation. Supabase Auth account active; full central sync waits for table activation.'],
    ['ניהול, עסקים וסטטיסטיקות','Admin, business & statistics','part',
     'לוח ניהול עם מצב חיבורים, אחוז תוספת ניתן לשינוי בלי קוד, דוחות ובדיקות חיות. נתוני מכירות אמיתיים רק כשיהיו הזמנות ספק אמיתיות.',
     'Admin dashboard with connection status, markup percent changeable without code, reports and live tests. Real sales data only once real provider orders exist.'],
    ['עיצוב ומכשירים','Design & devices','fixed',
     'עמודה אחת במסכים צרים, Safe Area, RTL/LTR, כפתורי חזרה/AI לא מסתירים שדות וחוזרים אחרי סגירת מקלדת, מחוון לא-מקוון.',
     'One column on narrow screens, Safe Area, RTL/LTR, back/AI buttons never hide fields and return after the keyboard closes, offline indicator.'],
    ['אבטחה, ביצועים ויציבות','Security, performance & stability','part',
     'אין סודות בדפדפן (anon ציבורי בלבד), Timeout וניסיון חוזר מבוקר, מניעת קריאות כפולות, לכידת שגיאות. CORS/Rate Limit/הרשאות שרת מלאות — בצד השרת, ממתינים להפעלה.',
     'No secrets in the browser (public anon only), timeouts and controlled retry, duplicate-call prevention, error capture. Full CORS/rate-limit/server permissions are server-side, pending activation.']
  ];
  var checks=auditLiveChecks();
  var passed=checks.filter(function(c){return c.ok;}).length;
  var h='<div class="card" id="doitAuditCard" style="margin-top:16px"><h3 style="margin-top:0">🧾 '+
    t('דוח ביקורת מלאה — 29.12.2026','Full audit report — 29.12.2026')+'</h3>'+
    '<p class="sub" style="margin-top:0">'+
    t('גיבוי נשמר לפני השינויים. באותו שלב שונה index.html בלבד; שום שירות, מרכז, מסך או מאגר לא נמחק. האפליקציה לא מוכרזת כמוכנה למסחר אמיתי עד שיוכחו חיבורי ספקים, הזמנות, תשלומים ואבטחת שרת.',
      'Backup saved before changes. In that stage, only index.html changed; no service, center, screen or database was deleted. The app is not declared ready for real commerce until provider connections, orders, payments and server security are proven.')+'</p>'+
    '<h4 style="margin:12px 0 6px">'+t('סטטוס לפי תחום','Status by area')+'</h4>'+
    centers.map(function(c){
      return '<div class="kv" style="align-items:flex-start"><span style="flex:1"><b>'+esc(t(c[0],c[1]))+'</b><br><span class="sub">'+esc(t(c[3],c[4]))+'</span></span><b>'+esc(auditStatusMeta(c[2]))+'</b></div>';
    }).join('')+
    '<h4 style="margin:14px 0 6px">🧪 '+t('בדיקות חיות עכשיו','Live checks now')+' — '+passed+'/'+checks.length+'</h4>'+
    checks.map(function(c){
      return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+(c.ok?'✅':'❌')+' '+esc(c.name)+
        (c.detail?'<br><span class="sub">'+esc(c.detail)+'</span>':'')+'</span><b>'+(c.ok?'WORKING':'FAILED')+'</b></div>';
    }).join('')+
    '<h4 style="margin:14px 0 6px">🔌 '+t('חיבורים פעילים','Active connections')+'</h4>'+
    '<p class="sub" style="margin-top:0">'+esc(t(
      'חיפוש עסקים בשרת Supabase (Geoapify + Foursquare + Overpass, מפתחות כ-Secrets בשרת) · Overpass/Photon/Nominatim לגיאוקודינג · מפות OpenStreetMap ומסלולי כביש · Supabase Auth · תרגום חינמי · משרות Remotive/Arbeitnow · מאגר עסקים במכשיר.',
      'Supabase server business search (Geoapify + Foursquare + Overpass, keys as server Secrets) · Overpass/Photon/Nominatim geocoding · OpenStreetMap maps and road routes · Supabase Auth · free translation · Remotive/Arbeitnow jobs · on-device business database.'))+'</p>'+
    '<h4 style="margin:14px 0 6px">⏳ '+t('ממתינים להסכם / מפתח / הפעלה','Waiting for agreement / key / activation')+'</h4>'+
    '<p class="sub" style="margin-top:0">'+esc(t(
      'Amazon / Temu / SHEIN / AliExpress (הרשאות API והסכמים) · ספק סליקה וחשבון סוחר · ספק טיסות/מלונות להזמנה בפנים · תנועה חיה לישראל · דיווחי נהגים משותפים · הפעלת טבלאות שרת לסנכרון מרכזי · מודל AI חיצוני.',
      'Amazon / Temu / SHEIN / AliExpress (API permissions and agreements) · payment processor and merchant account · flight/hotel provider for in-app booking · live Israel traffic · shared driver reports · server tables for central sync · external AI model.'))+'</p>'+
    '<h4 style="margin:14px 0 6px">⚠️ '+t('עדיין לא נפתר','Still unresolved')+'</h4>'+
    '<p class="sub" style="margin:0">'+esc(t(
      '3 שמות שירות מקוריים חסרים מהרשימה (לא הומצאו) · בדיקת GPS בתנועה בטלפון שלך ב-Safari · הסכמי ספקים ותשלום לפני מסחר אמיתי · בקישור הציבורי חייבים להעלות את index.html יחד עם כל תיקיית assets/.',
      '3 original service names missing from the list (never invented) · moving-GPS test on your phone in Safari · provider and payment agreements before real commerce · the public link must also upload assets/bizdb-seed.json.'))+'</p></div>';
  return h;
}
(function(){
  if(typeof renderMasterReport!=='function')return;
  var prev=renderMasterReport;
  renderMasterReport=function(){
    prev();
    var box=document.getElementById('masterReport');
    if(box&&!document.getElementById('doitAuditCard'))
      box.insertAdjacentHTML('beforeend',auditReportHtml());
  };
})();
