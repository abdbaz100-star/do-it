/* ===== V9 AUDIT 29.12.2026 (do-it-latest(9)) =====
   Additive only; nothing deleted. Single source of truth for the
   search server: assets/search/do-it-search-index.ts (hardened).
   The duplicate supabase-functions/do-it-search-index.ts from the
   exported ZIP is NOT part of this project and must never be
   deployed. Live probes 29.12.2026 (build network): deployed
   do-it-search still answers OPTIONS with Access-Control-Allow-
   Origin: * for allowed AND blocked origins (old version live);
   do-it-commerce returns HTTP 404 NOT_FOUND (not deployed).
   Deployment, SQL, Secrets and Stripe Sandbox require owner
   approval + credentials and were NOT performed from this page.
   DO IT is not marked commerce-ready. */
var V9_SEARCH_SOURCE='assets/search/do-it-search-index.ts';
var V9_FILES=[
 'assets/search/do-it-search-index.ts',
 'assets/search/search-security.sql',
 'assets/search/README.md',
 'assets/commerce/do-it-commerce.ts',
 'assets/commerce/commerce.sql',
 'assets/audit-v9-2026-12-29/REPORT-V9.md'
];
function v9Checks(){
  var rows=[];
  function check(name,state,detail){rows.push({name:name,state:state,detail:detail||''});}
  check(t('מקור אמת יחיד לשרת החיפוש: assets/search/do-it-search-index.ts (הכפילות supabase-functions/ אינה בפרויקט ואסורה לפריסה)',
      'Single search-server source: assets/search/do-it-search-index.ts (supabase-functions/ duplicate is not in the project; never deploy it)'),
    'WORKING',t('CORS לדומיינים מורשים בלבד, אימות, Rate Limit, ולידציה, הגנת Overpass — בקוד המחוזק',
      'Allowlisted CORS, auth, rate limit, validation, Overpass protection — in the hardened code'));
  check(t('חיפוש פרוס ב־Supabase: עדיין הגרסה הישנה — OPTIONS מחזיר CORS פתוח (*) גם למקור חסום (נבדק חי 29.12.2026)',
      'Deployed search: still the old version — OPTIONS returns open CORS (*) even for a blocked origin (live probe 29.12.2026)'),
    'PENDING',t('נדרש: אישור בעלים + גיבוי + search-security.sql + Secrets + פריסת הקובץ המחוזק + בדיקות OPTIONS/מקור/הרשאה/Rate Limit/חיפוש אמיתי',
      'Requires owner approval + backup + search-security.sql + Secrets + hardened deploy + OPTIONS/origin/auth/rate-limit/real-search tests'));
  check(t('שרת מסחר do-it-commerce: לא פרוס — HTTP 404 NOT_FOUND (נבדק חי 29.12.2026); טבלאות commerce_orders/payments/products קיימות ב־commerce.sql בלבד',
      'Commerce server do-it-commerce: not deployed — HTTP 404 NOT_FOUND (live probe 29.12.2026); commerce_orders/payments/products exist in commerce.sql only'),
    'PENDING',t('נדרש: אישור + גיבוי + commerce.sql + פריסה + health/capabilities + RLS + הזמנה ללא חיוב + הצעה/אישור + מניעת כפילויות',
      'Requires approval + backup + commerce.sql + deploy + health/capabilities + RLS + no-charge order + quote/approval + duplicate prevention'));
  check(t('Stripe Sandbox: לא הופעל — אין מפתחות בדיקה/Webhook; אין סימון שולם בלי אימות Webhook חתום; Live אסור בלי אישור/KYC/הסכמים',
      'Stripe Sandbox: not run — no test keys/webhook; never marked paid before signed-webhook verification; no Live without approval/KYC/agreements'),
    'PENDING','PaymentIntent/הצלחה/כישלון/ביטול/החזר — טרם נבדקו');
  var storeDetail=(typeof ISC_STORES!=='undefined')?ISC_STORES.map(function(st){
    return st.name+': '+(st.conn||st.status||'waiting');}).join(' · '):'';
  var fakeActive=(typeof ISC_STORES!=='undefined')?ISC_STORES.filter(function(st){
    return (st.status==='active'||st.conn==='active')&&
      !(st.lastCheck&&st.lastCheck.ok&&st.serverCap&&st.serverCap.state==='active');
  }):[];
  check(t('חנויות: אף אחת לא פעילה בלי מפתחות/הסכמים ובדיקת שרת (Amazon/AliExpress ממתינות למפתח, Temu/SHEIN להסכם)',
      'Stores: none active without keys/agreements and a server check (Amazon/AliExpress wait for keys, Temu/SHEIN for agreements)'),
    fakeActive.length===0?'WORKING':'FAILED',storeDetail);
  check(t('קטלוג: 621 שירותים נשמרו (432 מקוריים + 189 תוספות); 3 מקוריים חסרים מוצגים כפער פתוח ולא הומצאו',
      'Catalog: 621 services kept (432 originals + 189 additions); 3 missing originals shown as an open gap, not invented'),
    (typeof SVC!=='undefined'&&SVC.length===621&&origCount()===432&&
     extraCount()===189&&missingOriginal()===3)?'WORKING':'FAILED',
    (typeof SVC!=='undefined'?SVC.length:0)+' services');
  var hubIds=(typeof HUBS!=='undefined')?HUBS.map(function(h){return h.id;}):[];
  var fc=(typeof v8FlightCheck==='function')?v8FlightCheck():{ok:false,detail:'v8 check missing'};
  check(t('15 מרכזים קיימים; טופס טיסות: חיפוש חדש מנקה, טופס פעיל נשמר בחזרה',
      '15 centers present; flight form: new search clears, active form kept on return'),
    (hubIds.length===15&&fc.ok)?'WORKING':'FAILED',hubIds.length+' centers · '+fc.detail);
  check(t('RTL/LTR ו־Safe Area: כיוון מסמך ו־viewport נבדקו; Safari/Android פיזיים — אישור מכשיר עדיין נדרש',
      'RTL/LTR and Safe Area: document direction and viewport checked; physical Safari/Android still need device confirmation'),
    (document.documentElement.dir&&document.querySelector('meta[name="viewport"]'))?'WORKING':'FAILED',
    'dir='+document.documentElement.dir+' lang='+document.documentElement.lang);
  return rows;
}
function v9AuditHtml(){
  var checks=v9Checks();
  var icon={WORKING:'✅',PENDING:'⏳',FAILED:'❌'};
  return '<div class="card" id="doitV9AuditCard" style="margin-top:16px"><h3 style="margin-top:0">🧾 '+
   t('גרסה 9 — אבטחה, פריסה וחיבורים: אסמכתאות בדיקה חיה',
     'Version 9 — security, deployment and connections: live-probe evidence')+'</h3>'+
   '<p class="sub" style="margin-top:0">'+t(
     'מקור אמת יחיד לשרת החיפוש: assets/search/do-it-search-index.ts המחוזק; הכפילות supabase-functions/ אינה בפרויקט ואסור לפרוס אותה. בדיקה חיה 29.12.2026: החיפוש הפרוס עדיין מחזיר CORS פתוח (*) גם למקור חסום, ושרת המסחר מחזיר 404 (לא פרוס). פריסה, SQL, Secrets ו־Stripe Sandbox דורשים אישור בעלים ומפתחות ולא בוצעו מהדף הזה. DO IT אינה מוכנה למסחר.',
     'Single search-server source: the hardened assets/search/do-it-search-index.ts; the supabase-functions/ duplicate is not in the project and must never be deployed. Live probe 29.12.2026: deployed search still returns open CORS (*) for a blocked origin, and the commerce server returns 404 (not deployed). Deployment, SQL, Secrets and Stripe Sandbox need owner approval and keys and were not done from this page. DO IT is not commerce-ready.')+'</p>'+
   '<h4 style="margin:12px 0 6px">📁 '+t('בדיקת קבצים חיה','Live file check')+'</h4>'+
   '<div id="v9FileChecks"><div class="kv"><span style="flex:1">⏳ '+
   t('בודק קבצים…','Checking files…')+'</span></div></div>'+
   '<h4 style="margin:12px 0 6px">🧪 '+t('מצב גרסה 9','Version 9 status')+'</h4>'+
   checks.map(function(c){
     return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+icon[c.state]+' '+esc(c.name)+
       (c.detail?'<br><span class="sub">'+esc(c.detail)+'</span>':'')+'</span><b>'+c.state+'</b></div>';}).join('')+
   '<h4 style="margin:14px 0 6px">⬇️ '+t('דוח גרסה 9 וקבצי שרת','Version 9 report and server files')+'</h4>'+
   '<div class="bizActions">'+
   '<a href="assets/audit-v9-2026-12-29/REPORT-V9.md" download>'+t('דוח מלא גרסה 9','Full v9 report')+'</a>'+
   V9_FILES.slice(0,5).map(function(f){
     return '<a href="'+f+'" download>'+esc(f.split('/').pop())+'</a>';}).join('')+
   '</div></div>';
}
function v9RunFileChecks(){
  var box=document.getElementById('v9FileChecks');
  if(!box||box.dataset.done)return;box.dataset.done='1';
  Promise.all(V9_FILES.map(function(f){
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
      if(box&&!document.getElementById('doitV9AuditCard')){
        box.insertAdjacentHTML('beforeend',v9AuditHtml());
        v9RunFileChecks();
      }
    };
  }
})();
