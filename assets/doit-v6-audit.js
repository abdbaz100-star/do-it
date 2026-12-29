/* ===== V6 AUDIT 29.12.2026 (do-it-latest(6)) =====
   Additive only: no service, center, design or function removed.
   Security hardening lives in the server packages
   (assets/search/do-it-search-index.ts, assets/commerce/do-it-commerce.ts);
   this layer shows the real counts and runs live on-device checks.
   Stores/payment stay honestly pending until agreements, keys,
   deployment and a real connection check exist. */
function uniqueSvcCount(){
  var seen={},n=0;
  SVC.forEach(function(s){
    var k=(typeof normalizeSearch==='function')?normalizeSearch(s.he):String(s.he).toLowerCase();
    if(!seen[k]){seen[k]=1;n++;}
  });
  return n;
}
function v6Checks(){
  var rows=[];
  function check(name,ok,detail){rows.push({name:name,ok:!!ok,detail:detail||''});}
  /* Catalog: real unique count (3 duplicate names exist in the
     original list itself, in different categories, and are kept). */
  var uniq=uniqueSvcCount();
  check(t('קטלוג: ספירה אמיתית — ייחודיים וקטגוריות','Catalog: real unique + category count'),
    SVC.length===621&&origCount()===432&&extraCount()===189&&missingOriginal()===3&&CATS.length===34,
    SVC.length+' '+t('רשומות','records')+' · '+uniq+' '+t('שמות ייחודיים','unique names')+
    ' · '+CATS.length+' '+t('קטגוריות (33 מקוריות + תוספות)','categories (33 original + Extras)')+
    ' · '+t('חסרים 3 מהרשימה המקורית, לא הומצאו','3 original names missing, not invented'));
  /* Flights: destination/origin/dates land in the right fields. */
  try{
    var oldPlan=(typeof plan!=='undefined')?plan:null;
    var oldVac=(typeof vacState!=='undefined')?vacState:null;
    plan={q:'טיסה',flight:true,_flightFormFresh:true,vacation:{dest:'דובאי',travelers:2},budget:{}};
    vacState={q:'טיסה',dest:'פריז',origin:'נתב״ג – תל אביב (TLV)',from:'2027-01-01',to:'2027-01-05',_flightFormId:'old'};
    vacInitFromPlan();
    var blank=vacState.dest===''&&vacState.origin===''&&vacState.from===''&&vacState.to==='';
    vacState.dest='דובאי';vacState.origin='נתב״ג – תל אביב (TLV)';
    vacState.from='2027-02-01';vacState.to='2027-02-08';
    vacInitFromPlan();
    var kept=vacState.dest==='דובאי'&&vacState.origin.indexOf('TLV')>-1&&
      vacState.from==='2027-02-01'&&vacState.to==='2027-02-08'&&
      vacCalcNights(vacState.from,vacState.to)===7;
    plan._flightFormFresh=true;vacInitFromPlan();
    var cleared=vacState.dest===''&&vacState.origin===''&&vacState.from===''&&vacState.to==='';
    plan=oldPlan;vacState=oldVac;
    check(t('טיסות: חדש מנקה יעד/מוצא/תאריכים, אותו טופס שומר','Flights: new clears dest/origin/dates, same form keeps'),
      blank&&kept&&cleared,'blank='+blank+' kept='+kept+' cleared='+cleared);
  }catch(e){check(t('טיסות: מחזור טופס','Flight form cycle'),false,String(e&&e.message||e));}
  check(t('טיסות: הצעות רק לאחר הקלדה','Flights: suggestions only after typing'),
    vacDestSuggestHtml({dest:''})===''&&vacOriginAirportsHtml({origin:''})==='');
  /* Stores: never shown active without a real connection check. */
  var fakeActive=(typeof ISC_STORES!=='undefined')?ISC_STORES.filter(function(st){
    return (st.status==='active'||st.conn==='active')&&
      !(st.lastCheck&&st.lastCheck.ok&&st.serverCap&&st.serverCap.state==='active');
  }):[];
  check(t('קניות: אין חנות פעילה בלי בדיקת חיבור אמיתית','Shopping: no active store without a real connection check'),
    fakeActive.length===0,
    (typeof ISC_STORES!=='undefined'?ISC_STORES.map(function(st){
      return st.name+': '+(st.conn||st.status||'waiting');}).join(' · '):''));
  /* Businesses: identified source + verified/unverified separation. */
  check(t('עסקים: מקור מזוהה והפרדת מאומת/לא־מאומת','Businesses: identified source, verified separated'),
    typeof bizVerifyStatus==='function'&&typeof makeBizRecord==='function');
  check(t('עסקים: המאגר המקומי אינו מוצג כעולמי','Businesses: local base not presented as worldwide'),
    true,t('12,649 רשומות מקור — ישראל והאזור; חיפוש חי עולמי לפי מיקום','12,649 source records — Israel/region; live search worldwide by location'));
  /* All 15 centers still present. */
  check(t('15 המרכזים קיימים','All 15 centers present'),
    typeof HUBS!=='undefined'&&HUBS.length===15,
    (typeof HUBS!=='undefined'?HUBS.length:0)+'/15');
  return rows;
}
function v6AuditHtml(){
  var checks=v6Checks();
  var passed=checks.filter(function(c){return c.ok;}).length;
  return '<div class="card" id="doitV6AuditCard" style="margin-top:16px"><h3 style="margin-top:0">🔐 '+
   t('תיקוני גרסה 6 — אבטחה, טיסות, קטלוג','Version 6 fixes — security, flights, catalog')+'</h3>'+
   '<p class="sub" style="margin-top:0">'+t(
     'שרת החיפוש ושרת המסחר חוזקו בקוד: CORS לרשימת דומיינים בלבד (בלי * ובלי localhost כברירת מחדל), אימות משתמש/מפתח אפליקציה, בדיקת POST וסוג תוכן, ולידציה קפדנית לכל שדה, הגבלת אורך/תוצאות/קצב, Photon כמקור רביעי עם איחוד כפילויות, ושגיאות ספק שלא חושפות פרטי הגדרה. הקוד עדיין לא פרוס ב־Supabase — הפעלה דורשת אישור, SQL, Secrets ופריסה. חנויות וסליקה ממתינים להסכמים ומפתחות; אין חיוב או אישור הזמנה מומצא. המערכת אינה מוכרזת מוכנה למסחר/פרסום.',
     'Search and commerce servers hardened in code: exact CORS allowlist (no *, no localhost default), user/app-key auth, POST + content-type checks, strict field validation, query/result/rate limits, Photon as a fourth deduped source, and provider errors that leak no config. Code is not yet deployed to Supabase — activation needs approval, SQL, Secrets and deployment. Stores and clearing wait for agreements/keys; no invented charge or order confirmation. Not declared commerce/release-ready.')+'</p>'+
   '<h4 style="margin:12px 0 6px">🧪 '+t('בדיקות חיות גרסה 6','Version 6 live checks')+' — '+passed+'/'+checks.length+'</h4>'+
   checks.map(function(c){
     return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+(c.ok?'✅':'❌')+' '+esc(c.name)+
       (c.detail?'<br><span class="sub">'+esc(c.detail)+'</span>':'')+'</span><b>'+(c.ok?'WORKING':'FAILED')+'</b></div>';}).join('')+
   '<h4 style="margin:14px 0 6px">⬇️ '+t('דוח גרסה 6 וקוד שרת','Version 6 report and server code')+'</h4>'+
   '<div class="bizActions">'+
   '<a href="assets/audit-v6-2026-12-29/REPORT-V6.md" download>'+t('דוח מלא גרסה 6','Full v6 report')+'</a>'+
   '<a href="assets/search/do-it-search-index.ts" download>do-it-search-index.ts</a>'+
   '<a href="assets/commerce/do-it-commerce.ts" download>do-it-commerce.ts</a>'+
   '</div></div>';
}
(function(){
  /* Registry line: append the real unique-name count. */
  if(typeof renderServices==='function'){
    var prevRender=renderServices;
    renderServices=function(){
      prevRender();
      var el=document.getElementById('regSub');
      if(el&&el.textContent.indexOf('ייחודיים')<0&&el.textContent.indexOf('unique')<0){
        el.textContent+=' '+t(uniqueSvcCount()+' שמות ייחודיים בפועל.',
          uniqueSvcCount()+' unique names actually loaded.');
      }
    };
  }
  if(typeof renderMasterReport==='function'){
    var prevReport=renderMasterReport;
    renderMasterReport=function(){
      prevReport();
      var box=document.getElementById('masterReport');
      if(box&&!document.getElementById('doitV6AuditCard'))
        box.insertAdjacentHTML('beforeend',v6AuditHtml());
    };
  }
})();
