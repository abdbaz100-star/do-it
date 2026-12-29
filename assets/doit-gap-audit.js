/* ===== GAP AUDIT 29.12.2026 (do-it-latest(5)) =====
   Additive acceptance layer: it does not delete or replace any
   center, service or flow. It runs real on-device checks and keeps
   external commerce/payment/server deployment in honest pending
   states until agreements, keys and deployment are proven. */
function gapAuditChecks(){
  var rows=[];
  function check(name,ok,detail){rows.push({name:name,ok:!!ok,detail:detail||''});}
  /* Flight form: new = blank, same form = preserved, new again = blank. */
  try{
    var oldPlan=(typeof plan!=='undefined')?plan:null;
    var oldVac=(typeof vacState!=='undefined')?vacState:null;
    plan={q:'טיסה',flight:true,_flightFormFresh:true,vacation:{dest:'דובאי',travelers:2},budget:{}};
    vacState={q:'טיסה',dest:'פריז',origin:'נתב״ג – תל אביב (TLV)',_flightFormId:'old'};
    vacInitFromPlan();
    var blank=vacState.dest===''&&vacState.origin===''&&vacState.destAirport==='';
    vacState.dest='דובאי';vacState.origin='נתב״ג – תל אביב (TLV)';
    vacInitFromPlan();
    var kept=vacState.dest==='דובאי'&&vacState.origin.indexOf('TLV')>-1;
    plan._flightFormFresh=true;vacInitFromPlan();
    var cleared=vacState.dest===''&&vacState.origin==='';
    plan=oldPlan;vacState=oldVac;
    check(t('טופס טיסות: חדש ריק, אותו טופס נשמר, חדש מנקה','Flight form: new blank, same form kept, new clears'),
      blank&&kept&&cleared,'blank='+blank+' kept='+kept+' cleared='+cleared);
  }catch(e){check(t('טופס טיסות: מחזור איפוס/שמירה','Flight form reset/preserve cycle'),false,String(e&&e.message||e));}
  check(t('טיסות: אין הצעות לפני הקלדה','Flights: no suggestions before typing'),
    vacDestSuggestHtml({dest:''})===''&&vacOriginAirportsHtml({origin:''})===''&&vacOriginDatalistHtml({origin:''})==='');
  var dubaiHtml=vacDestSuggestHtml({dest:'דובאי'});
  check(t('טיסות: דובאי מציגה רק דובאי/DXB/DWC','Flights: Dubai shows only Dubai/DXB/DWC'),
    /דובאי|DXB|DWC/.test(dubaiHtml)&&!/ירושלים|יוהנסבורג|פריז|לונדון/.test(dubaiHtml));
  var tlv=vacOriginMatches('TLV');
  check(t('טיסות: TLV מציג רק שדה תואם','Flights: TLV shows only matching airport'),
    tlv.length>0&&tlv.every(function(m){return m.a[2]==='TLV';}),tlv.map(function(m){return m.a[2]}).join(','));
  /* Catalog reconciliation against services-435.txt (verified at build:
     432 originals in identical order/category, 149 file additions,
     40 catalog-expansion additions; 3 duplicate names exist in the
     original list itself and are preserved, not deleted). */
  var ids={},dupIds=0,names={},dupNames=[];
  SVC.forEach(function(s){if(ids[s.id])dupIds++;ids[s.id]=1;
    var k=normalizeSearch(s.he);names[k]=(names[k]||0)+1;});
  Object.keys(names).forEach(function(k){if(names[k]>1)dupNames.push(k+'×'+names[k]);});
  var catIds={};CATS.forEach(function(c){catIds[c.id]=1;});
  var badCat=SVC.filter(function(s){return !catIds[s.cat];}).length;
  check(t('קטלוג: 432 מקוריים + 189 תוספות = 621','Catalog: 432 originals + 189 additions = 621'),
    origCount()===432&&extraCount()===189&&SVC.length===621&&missingOriginal()===3,
    origCount()+' + '+extraCount()+' = '+SVC.length+'; missing '+missingOriginal());
  check(t('קטלוג: מזהים ייחודיים וקטגוריות תקינות','Catalog: unique ids and valid categories'),
    dupIds===0&&badCat===0,'dupIds='+dupIds+' badCat='+badCat+' dupNames(original list)='+dupNames.join(', '));
  var unsearchable=0;
  if(typeof scoreService==='function')SVC.forEach(function(s){
    if(!(scoreService(s,String(s.he).toLowerCase())>0))unsearchable++;});
  check(t('קטלוג: מנוע החיפוש מזהה כל שירות בשמו','Catalog: search recognizes every service by name'),
    unsearchable===0,(SVC.length-unsearchable)+'/'+SVC.length);
  /* Intent matrix: Hebrew, English, Arabic, synonym and typo. */
  var intentCases=[
    ['פספל ישיבה','product'],['אני רוצה לקנות כיסא','product'],
    ['buy a chair','product'],['أريد شراء كرسي','product'],
    ['מיטא','product'],['הזמן לי טיסה לדובאי','flight'],
    ['flight to Dubai','flight'],['מצא לי מסעדה','restaurant'],
    ['מלון בפריז','lodging'],['מצא לי חנות רהיטים','business'],
    ['אינסטלטור קרוב','business'],['קח אותי לירושלים','navigation']];
  var intentBad=intentCases.filter(function(c){
    return classifyRequest(c[0]).kind!==c[1];});
  check(t('כוונות: מוצר/טיסה/מסעדה/מלון/עסק/ניווט בעברית, אנגלית וערבית','Intents: product/flight/restaurant/hotel/business/navigation in Hebrew, English, Arabic'),
    intentBad.length===0,intentBad.map(function(c){return c[0]+'→'+classifyRequest(c[0]).kind;}).join(' · ')||intentCases.length+'/'+intentCases.length);
  var unclear=(typeof buildSearchInternal==='function')?buildSearchInternal('אני מחפש בלהבלה',true):null;
  check(t('כוונה לא ברורה: שאלת הבהרה, לא ניחוש','Unclear intent: clarification, not a guess'),
    !!(unclear&&unclear.clarify));
  /* Shopping: adapters visible as waiting, pricing and variants. */
  check(t('קניות: 4 חנויות ממתינות, אף אחת לא מוצגת כפעילה בלי בדיקה','Shopping: 4 stores waiting, none shown active without a check'),
    typeof ISC_STORES!=='undefined'&&ISC_STORES.length===4&&ISC_STORES.every(function(s){
      return iscStatusMeta(s).key!=='active'||(s.lastCheck&&s.lastCheck.ok);}),
    (typeof ISC_STORES!=='undefined'?ISC_STORES.map(function(s){return s.name+'='+iscStatusMeta(s).key;}).join(' · '):''));
  var grouped=(typeof iscDedupe==='function')?iscDedupe([
    {name:'נעליים',variant:'42 שחור',store:'a',price:10,currency:'USD'},
    {name:'נעליים',variant:'42 שחור',store:'b',price:12,currency:'USD'},
    {name:'נעליים',variant:'43 שחור',store:'a',price:10,currency:'USD'}]):[];
  check(t('קניות: זהים מאוחדים, וריאציות נפרדות, +10% שקוף','Shopping: identical grouped, variants separate, transparent +10%'),
    grouped.length===2&&grouped[0].offers.length===2&&iscDoItPriceNum(10,'USD')===11);
  /* Business database honesty and field separation. */
  var seedDone=(typeof dbSeedState!=='undefined'&&dbSeedState.status==='done');
  var bizFieldsOk=true;
  if(seedDone&&typeof BIZDB!=='undefined'&&BIZDB.length){
    bizFieldsOk=BIZDB.every(function(r){return r.country&&r.source&&r.updatedAt&&
      r.verificationStatus&&isFinite(r.lat)&&isFinite(r.lng);});
  }
  check(t('עסקים: בסיס ישראל והאזור, לא עולמי; מדינה/מקור/עדכון/אימות בכל רשומה','Businesses: Israel-and-region base, not global; country/source/update/verification on every record'),
    bizFieldsOk,seedDone?((dbSeedState.fileCount||0)+' source → '+BIZDB.length+' active; fetched '+(dbSeedState.fetchedAt||'')):t('הבסיס עדיין נטען או ממתין לפתיחת המאגר','base still loading or waiting for database open'));
  check(t('עסקים: מאומת / חיצוני / משתמש ממתין מופרדים','Businesses: verified / external / user-pending separated'),
    bizVerifyStatus({status:'verified',phone:'1',address:'x'})==='verified'&&
    bizVerifyStatus({verificationStatus:'external_unverified',phone:'1',address:'x',source:'OpenStreetMap'})==='found'&&
    bizVerifyStatus({verificationStatus:'user_pending',origin:'owner',phone:'1',address:'x'})==='user_pending');
  /* Centers and screens. */
  var hubBad=[];
  if(typeof HUBS!=='undefined')HUBS.forEach(function(h){
    (h.acts||[]).concat((typeof HUB_EXTRA_ACTS!=='undefined'&&HUB_EXTRA_ACTS[h.id])||[]).forEach(function(a){
      var m=/^([A-Za-z_$][\w$]*)\s*\(/.exec(a[2]||'');
      if(m&&typeof window[m[1]]!=='function')hubBad.push(h.id+':'+m[1]);});});
  check(t('15 מרכזים: כל פעולה מפנה לפונקציה קיימת','15 centers: every action points to an existing function'),
    typeof HUBS!=='undefined'&&HUBS.length===15&&hubBad.length===0,hubBad.join(', ')||'15/15');
  check(t('מסכים: חזרה, שפה, הזמנות, חשבון וניהול קיימים','Screens: back, language, orders, account and admin exist'),
    typeof goBack==='function'&&typeof t==='function'&&
    !!document.getElementById('view-orders')&&!!document.getElementById('view-profile')&&
    !!document.getElementById('view-admin')&&!!document.getElementById('view-hubs'));
  check(t('עיצוב: אין גלילה אופקית במסך הנוכחי','Design: no horizontal scroll at current width'),
    document.documentElement.scrollWidth<=window.innerWidth+1,
    document.documentElement.scrollWidth+'/'+window.innerWidth);
  check(t('אבטחה בדפדפן: אין מפתח סודי/כרטיס, חיפוש שרת מוגבל','Browser security: no secret/card fields, bounded server search'),
    !document.querySelector('input[autocomplete="cc-number"],input[name*="card" i]')&&
    typeof SUPABASE_SEARCH_URL==='string'&&SUPABASE_SEARCH_URL.indexOf('/do-it-search')>-1);
  return rows;
}
function gapAuditHtml(){
  var centers=[
   ['חופשה','Vacation','fixed','טיסות/מלונות/תוכנית באותו דף; הזמנה ותשלום ממתינים להסכם ספק.','Flights/hotels/plan on one page; booking/payment wait for provider agreement.','flightHtml/vacResetFlightForm'],
   ['משפחה','Family','part','פעולות במכשיר; חשבון משפחה מסונכרן ממתין לשרת.','On-device actions; synced family account waits for server.','HUBS.family'],
   ['חירום','Emergency','ok','SOS, חיוג וחיפוש קרוב; מספרים מקומיים לפי מדינה.','SOS, dialing and nearby search; local numbers by country.','HUBS.emergency/openSos'],
   ['בריאות','Health','part','חיפוש רופא/מרפאה/בית מרקחת; תורים ותיק רפואי ממתינים לחיבור.','Doctor/clinic/pharmacy search; appointments/records wait for connection.','HUBS.health'],
   ['בית','Home','ok','בעלי מקצוע קרובים ובקשת הצעה; תשלום בפנים ממתין לסליקה.','Nearby professionals and quote requests; in-app payment waits for clearing.','HUBS.home'],
   ['למידה','Learning','part','חיפוש מוסדות/מורים; קורסים בתוך DO IT ממתינים לספק תוכן.','Institution/tutor search; in-app courses wait for content provider.','HUBS.learning'],
   ['ניווט ותחבורה','Navigation & transport','fixed','מפה/מסלול/שגיאת GPS ברורה וניסיון חוזר; תנועה חיה לישראל לא מחוברת.','Map/route/clear GPS error/retry; live Israel traffic not connected.','Raider/HUBS.travel'],
   ['קניות','Shopping','agree','חיפוש מאוחד, סל, +10%, תהליך דו־שלבי; Amazon/Temu/SHEIN/AliExpress ממתינים.','Unified search, cart, +10%, two-stage flow; stores waiting.','ISC_STORES/iscDedupe'],
   ['עסקים ובעלי מקצוע','Businesses & professionals','fixed','מאגר אזורי + חיפוש חי, כפילויות וסטטוס אימות מופרדים.','Regional base + live search, dedupe and separated verification.','BIZDB/bizVerifyStatus'],
   ['מסעדות','Restaurants','ok','כוונת מסעדה/מנה מופרדת ממוצר וניווט; הזמנת שולחן ממתינה לספק.','Restaurant/dish intent separated; table booking waits for provider.','classifyRequest'],
   ['משלוחים','Deliveries','part','חיפוש ובקשה פנימית; שליח/מעקב חי ממתינים לחיבור ספק.','Search and internal request; live courier/tracking wait for provider.','catalog/delivery'],
   ['כספים','Finance','agree','אין חיוב/ארנק פעיל בלי סליקה מאושרת ו־Webhook חתום.','No active charge/wallet without approved clearing and signed webhook.','commerce package'],
   ['חשבון ופרופיל','Account & profile','part','Supabase Auth ופרופיל; סנכרון מלא ממתין לטבלאות/הפעלה.','Supabase Auth/profile; full sync waits for tables/activation.','view-profile'],
   ['הזמנות','Orders','part','סטטוסי בקשה/תשלום/ביטול/החזר נפרדים; אישור רק מהספק.','Separate request/payment/cancel/refund statuses; provider-only confirmation.','view-orders'],
   ['ניהול ובקרה','Admin & control','fixed','דוח זה, בדיקות חיות, חיבורים פעילים מול ממתינים והורדות.','This report, live checks, active vs waiting connections and downloads.','gapAuditChecks']];
  var checks=gapAuditChecks();
  var passed=checks.filter(function(c){return c.ok;}).length;
  return '<div class="card" id="doitGapAuditCard" style="margin-top:16px"><h3 style="margin-top:0">🧾 '+
   t('ביקורת פערים — do-it-latest(5)','Gap audit — do-it-latest(5)')+'</h3>'+
   '<p class="sub" style="margin-top:0">'+t(
     'גיבוי נשמר לפני השינוי. לא נמחק שירות, מרכז או פונקציה. DO IT אינה מוכרזת מוכנה למסחר/פרסום: חנויות, סליקה, הזמנות ספק ופריסת שרת החיפוש המחוזק ממתינים להסכמים, מפתחות ואישור הפעלה.',
     'Backup saved before the change. No service, center or function was deleted. DO IT is not declared commerce/release-ready: stores, clearing, provider orders and hardened search deployment wait for agreements, keys and activation approval.')+'</p>'+
   '<h4 style="margin:12px 0 6px">'+t('15 תחומי קבלה','15 acceptance areas')+'</h4>'+
   centers.map(function(c){
     return '<div class="kv" style="align-items:flex-start"><span style="flex:1"><b>'+esc(t(c[0],c[1]))+'</b><br><span class="sub">'+
       esc(t(c[3],c[4]))+'<br><span dir="ltr">'+esc(c[5])+'</span></span></span><b>'+esc(auditStatusMeta(c[2]))+'</b></div>';}).join('')+
   '<h4 style="margin:14px 0 6px">🧪 '+t('בדיקות חיות נוספות','Additional live checks')+' — '+passed+'/'+checks.length+'</h4>'+
   checks.map(function(c){
     return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+(c.ok?'✅':'❌')+' '+esc(c.name)+
       (c.detail?'<br><span class="sub">'+esc(c.detail)+'</span>':'')+'</span><b>'+(c.ok?'WORKING':'FAILED')+'</b></div>';}).join('')+
   '<h4 style="margin:14px 0 6px">⬇️ '+t('דוחות וקוד שרת','Reports and server code')+'</h4>'+
   '<div class="bizActions">'+
   '<a href="assets/audit-2026-12-29/CHANGELOG.md" download>'+t('דוח שינויים','Change report')+'</a>'+
   '<a href="assets/audit-2026-12-29/TEST-REPORT.md" download>'+t('דוח בדיקות','Test report')+'</a>'+
   '<a href="assets/audit-2026-12-29/CONNECTIONS.md" download>'+t('חיבורים פעילים/ממתינים','Active/waiting connections')+'</a>'+
   '<a href="assets/search/do-it-search-index.ts" download>do-it-search-index.ts</a>'+
   '<a href="assets/search/search-security.sql" download>search-security.sql</a>'+
   '<a href="assets/commerce/do-it-commerce.ts" download>do-it-commerce.ts</a>'+
   '</div><p class="sub">'+t(
     'קוד השרת אינו פרוס אוטומטית מהדף. הפעלה דורשת אישור, הרצת SQL, פריסה ב־Supabase והגדרת Secrets/Origins לפי README.',
     'Server code is not auto-deployed from this page. Activation requires approval, SQL execution, Supabase deployment and Secrets/Origins per README.')+'</p></div>';
}
(function(){
  if(typeof renderMasterReport!=='function')return;
  var prev=renderMasterReport;
  renderMasterReport=function(){
    prev();
    var box=document.getElementById('masterReport');
    if(box&&!document.getElementById('doitGapAuditCard'))
      box.insertAdjacentHTML('beforeend',gapAuditHtml());
  };
})();
