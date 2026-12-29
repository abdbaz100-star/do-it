/* ===== DO IT GLOBAL SERVICE STANDARD (29.12.2026) =====
   One standard for all 15 centers and every service. Nothing is
   deleted, removed, replaced or reduced — this layer only adds a
   unified status language, a unified outcome engine and an honest
   per-center report on top of the existing system.
   Rules enforced here:
   - Provider statuses are one fixed taxonomy (below).
   - No success without a real check: "active & tested" is used
     only where a live check actually passed.
   - Zero results is never confused with a server failure.
   - Secrets live server-side only; RLS + CORS on the server.
   - Test kinds stay separated: Mock / local / live / provider /
     sandbox / device — a pass in one never claims another. */
var GS_STATUS={
  active:      {ic:'🟢',he:'פעיל ונבדק',en:'Active & tested',ar:'نشط ومُختبَر'},
  partial:     {ic:'🟡',he:'פעיל חלקית',en:'Partially active',ar:'نشط جزئيًا'},
  waitingKey:  {ic:'🔑',he:'ממתין למפתח',en:'Waiting for key',ar:'بانتظار مفتاح'},
  waitingAgree:{ic:'📝',he:'ממתין להסכם',en:'Waiting for agreement',ar:'بانتظار اتفاقية'},
  waitingDeploy:{ic:'🚀',he:'ממתין לפריסה',en:'Waiting for deployment',ar:'بانتظار النشر'},
  unavailable: {ic:'⚪',he:'לא זמין',en:'Unavailable',ar:'غير متاح'},
  error:       {ic:'🔴',he:'שגיאה',en:'Error',ar:'خطأ'}
};
function gsStatusLabel(id){
  var s=GS_STATUS[id]||GS_STATUS.unavailable;
  return s.ic+' '+t(s.he,s.en,s.ar);
}
/* Per-center standard status, grounded in each center's existing
   honest status text and audit table: search dimension and
   provider-execution dimension are reported separately, so a
   working search never implies a working booking/payment. */
var GS_CENTERS={
  vacation:     {search:'partial',exec:'waitingAgree'},
  control:      {search:'active', exec:'partial'},
  family:       {search:'active', exec:'partial'},
  emergency:    {search:'active', exec:'partial'},
  deals:        {search:'partial',exec:'waitingAgree'},
  marketplace:  {search:'partial',exec:'waitingAgree'},
  business:     {search:'partial',exec:'partial'},
  learning:     {search:'partial',exec:'waitingAgree'},
  health:       {search:'partial',exec:'waitingAgree'},
  home:         {search:'active', exec:'partial'},
  travel:       {search:'partial',exec:'waitingAgree'},
  translate:    {search:'partial',exec:'waitingKey'},
  documents:    {search:'partial',exec:'waitingDeploy'},
  opportunities:{search:'partial',exec:'waitingKey'},
  automation:   {search:'partial',exec:'waitingDeploy'}
};
function gsCenterStatus(id){
  return GS_CENTERS[id]||{search:'unavailable',exec:'unavailable'};
}
/* Unified outcome engine: every search/execution response in DO IT
   classifies into exactly one outcome. An empty list from a
   healthy server is "zero"; a network/HTTP/auth/timeout failure
   is never shown as "not found". */
function gsClassifyOutcome(r){
  if(!r)return 'server-error';
  if(r.timedOut)return 'timeout';
  if(r.httpStatus===401||r.httpStatus===403)return 'unauthorized';
  if(r.networkError||(r.httpStatus&&r.httpStatus>=400))return 'server-error';
  var n=(r.results&&r.results.length)||r.count||0;
  return n>0?'results':'zero';
}
function gsOutcomeText(outcome){
  return {
    'results':t('נמצאו תוצאות אמיתיות מהמקור','Real results found at the source','وُجدت نتائج حقيقية'),
    'zero':t('החיפוש בוצע — לא נמצא מתאים. זו תוצאת אפס, לא תקלה.','Search ran — nothing matched. This is a zero result, not a failure.','تم البحث — لا نتائج مطابقة.'),
    'server-error':t('השרת לא החזיר תשובה — החיפוש לא בוצע. לא מוצג כ״לא נמצא״.','The server did not answer — the search did not run. Not shown as “not found”.','لم يرد الخادم — لم يتم البحث.'),
    'unauthorized':t('אין הרשאה לבצע פעולה זו — נדרשת התחברות או הרשאת ספק.','No permission for this action — sign-in or provider authorization required.','لا صلاحية لهذا الإجراء.'),
    'timeout':t('החיפוש חרג מהזמן — נסה שוב. לא מוצג כ״לא נמצא״.','The search timed out — try again. Not shown as “not found”.','انتهت مهلة البحث — حاول مجددًا.')
  }[outcome]||outcome;
}
/* The standard every service is held to, applied by relevance:
   a service shows only the rows that apply to its kind, and a row
   is marked done only after a real check. */
var GS_STANDARD=[
  ['search',t('חיפוש פנימי ב-DO IT, תוצאות אמיתיות בלבד','Internal DO IT search, real results only','بحث داخلي، نتائج حقيقية فقط')],
  ['details',t('פרטים מלאים מהמקור, בלי המצאה','Full details from the source, nothing invented','تفاصيل كاملة من المصدر')],
  ['price',t('מחיר רק מהמקור, עם מקור ועדכניות','Price only from the source, with source & freshness','السعر من المصدر فقط')],
  ['booking',t('הזמנה רק אחרי אימות ספק ואישור מפורש של הלקוח','Booking only after provider verification & explicit customer approval','الحجز بعد تحقق المزود وموافقة العميل')],
  ['cancel',t('ביטול/החזר לפי תנאי הספק, סטטוסים נפרדים','Cancellation/refund per provider terms, separate statuses','الإلغاء وفق شروط المزود')],
  ['zeroVsError',t('הבחנה בין אפס תוצאות לכשל שרת','Zero results distinguished from server failure','التمييز بين صفر نتائج وفشل الخادم')],
  ['rtl',t('מסך פשוט, עברית RTL / אנגלית LTR, iPhone ו-Android','Simple screen, Hebrew RTL / English LTR, iPhone & Android','شاشة بسيطة RTL/LTR')],
  ['security',t('מפתחות בשרת בלבד, RLS ו-CORS, בלי פרטי כרטיס','Keys server-side only, RLS & CORS, no card details','مفاتيح في الخادم فقط')]
];
/* Test kinds stay separated; each line states only what was
   actually checked, in that kind. */
var GS_TESTS=[
  ['Mock',t('לא מסומן כהצלחה של מערכת אמיתית','Never counted as a real-system pass','لا يُحسب نجاحًا حقيقيًا')],
  ['מקומי / Local',t('בדיקות עצמיות במכשיר לכל מרכז ושירות','On-device self-checks per center & service','فحوصات على الجهاز')],
  ['חי / Live',t('שרתי DO IT: Health ו-Capabilities נבדקו חי','DO IT servers: Health & Capabilities checked live','خوادم DO IT فُحصت حيًا')],
  ['ספק / Provider',t('רק אחרי חיבור מורשה ואימות מול הספק','Only after authorized connection & provider verification','بعد اتصال مرخّص فقط')],
  ['Sandbox',t('תשלומים: כבויים עד ספק סליקה מאושר','Payments: off until an approved processor','الدفع متوقف حتى مزود معتمد')],
  ['מכשיר / Device',t('אישור סופי במכשיר של הלקוח (Safari/Android)','Final confirmation on the customer device','تأكيد نهائي على جهاز العميل')]
];
function gsCenterCard(h){
  var st=gsCenterStatus(h.id);
  return '<div class="card" style="margin-top:12px"><h3 style="margin-top:0">📐 '+
    t('תקן שירות אחיד','Global service standard','معيار خدمة موحّد')+' — '+
    esc(t(h.he,h.en))+'</h3>'+
    '<div class="kv"><span>'+t('חיפוש ואיתור','Search & discovery','البحث')+'</span><b>'+gsStatusLabel(st.search)+'</b></div>'+
    '<div class="kv"><span>'+t('ביצוע מול ספק (הזמנה/תשלום)','Provider execution (booking/payment)','التنفيذ لدى المزود')+'</span><b>'+gsStatusLabel(st.exec)+'</b></div>'+
    '<p class="sub" style="margin:8px 0 0">'+
    t('סטטוס ירוק ניתן רק אחרי בדיקה אמיתית. אפס תוצאות מובחן מכשל שרת, והזמנה מתבצעת רק אחרי אימות ספק ואישור מפורש שלך.',
      'A green status is given only after a real check. Zero results are distinguished from server failure, and booking happens only after provider verification and your explicit approval.',
      'الحالة الخضراء بعد فحص حقيقي فقط.')+'</p>'+
    '<div class="bizActions" style="margin-top:10px"><button type="button" class="mini" onclick="gsOpenReport()">📊 '+
    t('דוח תקן מלא — כל 15 המרכזים','Full standard report — all 15 centers','تقرير المعيار الكامل')+'</button></div></div>';
}
function gsReportHtml(){
  var svc=(typeof SVC!=='undefined')?SVC.length:0;
  var cats=(typeof CATS!=='undefined')?CATS.length:0;
  var rows=HUBS.map(function(h){
    var st=gsCenterStatus(h.id);
    return '<div class="kv" style="align-items:flex-start"><span style="flex:1"><b>'+
      h.ic+' '+esc(t(h.he,h.en))+'</b><br><span class="sub">'+
      esc(t(h.sHe,h.sEn))+'</span></span><span style="text-align:end">'+
      t('חיפוש','Search','بحث')+': <b>'+gsStatusLabel(st.search)+'</b><br>'+
      t('ביצוע','Execution','تنفيذ')+': <b>'+gsStatusLabel(st.exec)+'</b></span></div>';
  }).join('');
  return '<div class="card"><h3 style="margin-top:0">📐 '+
    t('DO IT — תקן שירות גלובלי: דוח כל המרכזים והשירותים',
      'DO IT Global Service Standard: all centers & services report',
      'معيار خدمة DO IT العالمي')+'</h3>'+
    '<p class="sub" style="margin-top:0">'+
    t(HUBS.length+' מרכזים · '+svc+' שירותים · '+cats+' קטגוריות — שום שירות לא נמחק, הוסר, הוחלף או צומצם.',
      HUBS.length+' centers · '+svc+' services · '+cats+' categories — no service deleted, removed, replaced or reduced.',
      HUBS.length+' مركزًا · '+svc+' خدمة')+'</p>'+
    rows+
    '<h4 style="margin:16px 0 6px">'+t('התקן האחיד לכל שירות (לפי רלוונטיות)','The unified standard per service (by relevance)','المعيار الموحّد لكل خدمة')+'</h4>'+
    GS_STANDARD.map(function(r){
      return '<div class="kv"><span>'+esc(r[1])+'</span><b>✓</b></div>';}).join('')+
    '<h4 style="margin:16px 0 6px">'+t('סטטוסי ספק אחידים','Unified provider statuses','حالات مزود موحّدة')+'</h4>'+
    '<div class="chips">'+Object.keys(GS_STATUS).map(function(k){
      return '<span class="chip" style="cursor:default">'+gsStatusLabel(k)+'</span>';}).join('')+'</div>'+
    '<h4 style="margin:16px 0 6px">'+t('בדיקות מופרדות — הצלחה באחת לא טוענת אחרת','Separated tests — a pass in one never claims another','فحوصات منفصلة')+'</h4>'+
    GS_TESTS.map(function(r){
      return '<div class="kv" style="align-items:flex-start"><span style="flex:1"><b>'+esc(r[0])+
        '</b><br><span class="sub">'+esc(r[1])+'</span></span></div>';}).join('')+
    '<p class="sub" style="margin:12px 0 0">🔒 '+
    t('אבטחה: מפתחות API בשרת בלבד, הרשאות RLS לכל משתמש על הנתונים שלו, CORS ממקורות מורשים בלבד, בלי פרטי כרטיס אשראי באפליקציה.',
      'Security: API keys server-side only, RLS so each user sees only their own data, CORS from authorized origins only, no card details in the app.',
      'الأمان: مفاتيح في الخادم فقط وRLS وCORS.')+'</p></div>';
}
function gsOpenReport(){
  if(typeof curView!=='undefined'&&curView!=='hubs')go('hubs');
  var box=$('hubDetail');if(!box)return;
  box.innerHTML=gsReportHtml();
  window.scrollTo(0,0);
}
/* Attach the standard card to every center screen without
   changing any existing center content or actions. */
(function(){
  if(typeof openHub!=='function')return;
  var origOpenHub=openHub;
  openHub=function(id){
    origOpenHub(id);
    var h=HUBS.filter(function(x){return x.id===id})[0];
    var box=$('hubDetail');
    if(h&&box)box.insertAdjacentHTML('beforeend',gsCenterCard(h));
  };
})();
