/* ===== DO IT GLOBAL SERVICE STANDARD (29.12.2026) =====
   One standard for all 15 centers and every service. Nothing is
   deleted, removed, replaced or reduced — this layer only adds a
   unified status language, a unified outcome engine and an honest
   per-center report on top of the existing system.

   Evidence rule (Group 1 correction):
   - There is no static "active", "partial" or fixed check mark.
   - Every center dimension and every standard clause starts as
     "not tested" in this session.
   - A known blocker may be shown as "waiting", but that is not
     evidence that a test ran.
   - Green ("active & tested") is derived only from a documented
     passed live/provider/device evidence record with time+source.
   - A passed local/sandbox check can show at most "partial".
   - Mock evidence never upgrades a status.
   - The latest failed evidence wins over an older pass. */
var GS_STATUS={
  active:      {ic:'🟢',he:'פעיל ונבדק',en:'Active & tested',ar:'نشط ومُختبَر'},
  partial:     {ic:'🟡',he:'פעיל חלקית',en:'Partially active',ar:'نشط جزئيًا'},
  waitingKey:  {ic:'🔑',he:'ממתין למפתח',en:'Waiting for key',ar:'بانتظار مفتاح'},
  waitingAgree:{ic:'📝',he:'ממתין להסכם',en:'Waiting for agreement',ar:'بانتظار اتفاقية'},
  waitingDeploy:{ic:'🚀',he:'ממתין לפריסה',en:'Waiting for deployment',ar:'بانتظار النشر'},
  unavailable: {ic:'⚪',he:'לא נבדק',en:'Not tested',ar:'لم يُختبَر'},
  error:       {ic:'🔴',he:'נכשל בבדיקה',en:'Failed test',ar:'فشل الفحص'}
};
var GS_EVIDENCE_STATUS={
  passed:   {ic:'✅',he:'נבדק ועבר',en:'Tested & passed',ar:'تم فحصه ونجح'},
  waiting:  {ic:'⏳',he:'ממתין',en:'Waiting',ar:'بانتظار'},
  failed:   {ic:'❌',he:'נכשל',en:'Failed',ar:'فشل'},
  notTested:{ic:'⚪',he:'לא נבדק',en:'Not tested',ar:'لم يُختبَر'}
};
function gsStatusLabel(id){
  var s=GS_STATUS[id]||GS_STATUS.unavailable;
  return s.ic+' '+t(s.he,s.en,s.ar);
}
function gsEvidenceStatusLabel(id){
  var s=GS_EVIDENCE_STATUS[id]||GS_EVIDENCE_STATUS.notTested;
  return s.ic+' '+t(s.he,s.en,s.ar);
}

/* Session evidence only. It deliberately starts empty on every
   load: yesterday's report, a comment in code, or a value in this
   file is not treated as a current test. Other DO IT probes can
   add records through gsRecordEvidence(). */
var GS_EVIDENCE=[];
var GS_EVIDENCE_SEQ=0;
function gsRecordEvidence(ev){
  if(!ev||!ev.scope||!ev.result)return null;
  var kinds=['mock','local','live','provider','sandbox','device'];
  var results=['passed','waiting','failed'];
  if(kinds.indexOf(ev.kind)===-1||results.indexOf(ev.result)===-1)return null;
  var rec={
    id:++GS_EVIDENCE_SEQ,
    scope:String(ev.scope),
    centerId:ev.centerId?String(ev.centerId):'',
    dimension:ev.dimension?String(ev.dimension):'',
    clauseId:ev.clauseId?String(ev.clauseId):'',
    kind:ev.kind,
    result:ev.result,
    at:ev.at?String(ev.at):new Date().toISOString(),
    source:ev.source?String(ev.source):'',
    detail:ev.detail?String(ev.detail):'',
    dedupeKey:ev.dedupeKey?String(ev.dedupeKey):''
  };
  if(rec.dedupeKey&&GS_EVIDENCE.some(function(x){return x.dedupeKey===rec.dedupeKey;}))
    return null;
  GS_EVIDENCE.push(rec);
  return rec;
}
function gsLatestEvidence(filter){
  var rows=GS_EVIDENCE.filter(function(ev){
    return (!filter.scope||ev.scope===filter.scope)&&
      (!filter.centerId||ev.centerId===filter.centerId)&&
      (!filter.dimension||ev.dimension===filter.dimension)&&
      (!filter.clauseId||ev.clauseId===filter.clauseId);
  });
  return rows.length?rows[rows.length-1]:null;
}
function gsEvidenceText(ev){
  if(!ev)return t('אין ראית בדיקה במפגש זה','No test evidence in this session','لا دليل فحص في هذه الجلسة');
  var kind={
    mock:t('Mock','Mock','Mock'),local:t('מקומי','Local','محلي'),
    live:t('חי','Live','حي'),provider:t('ספק','Provider','مزود'),
    sandbox:t('Sandbox','Sandbox','Sandbox'),device:t('מכשיר','Device','جهاز')
  }[ev.kind]||ev.kind;
  return kind+' · '+ev.at+(ev.source?' · '+ev.source:'')+
    (ev.detail?' · '+ev.detail:'');
}

/* Known execution blockers only. These explain why a dimension is
   waiting; they never claim that search/execution was tested and
   they can never produce green. Search has no static status. */
var GS_CENTER_WAITING={
  vacation:'waitingAgree',deals:'waitingAgree',marketplace:'waitingAgree',
  learning:'waitingAgree',health:'waitingAgree',travel:'waitingAgree',
  translate:'waitingKey',opportunities:'waitingKey',
  documents:'waitingDeploy',automation:'waitingDeploy'
};
function gsDimensionStatus(centerId,dimension){
  var ev=gsLatestEvidence({scope:'center',centerId:centerId,dimension:dimension});
  if(ev){
    if(ev.result==='failed')
      return {status:'error',evidenceStatus:'failed',evidence:ev};
    if(ev.result==='waiting')
      return {status:GS_CENTER_WAITING[centerId]||'unavailable',
        evidenceStatus:'waiting',evidence:ev};
    if(ev.result==='passed'){
      var documented=!!(ev.at&&ev.source);
      if(documented&&['live','provider','device'].indexOf(ev.kind)>-1)
        return {status:'active',evidenceStatus:'passed',evidence:ev};
      if(['local','sandbox'].indexOf(ev.kind)>-1)
        return {status:'partial',evidenceStatus:'passed',evidence:ev};
      /* Mock, or an undocumented pass, does not upgrade status. */
      return {status:'unavailable',evidenceStatus:'notTested',evidence:ev};
    }
  }
  if(dimension==='exec'&&GS_CENTER_WAITING[centerId])
    return {status:GS_CENTER_WAITING[centerId],evidenceStatus:'waiting',evidence:null};
  return {status:'unavailable',evidenceStatus:'notTested',evidence:null};
}
function gsCenterStatus(id){
  var search=gsDimensionStatus(id,'search');
  var exec=gsDimensionStatus(id,'exec');
  var screen=gsDimensionStatus(id,'screen');
  return {
    search:search.status,exec:exec.status,screen:screen.status,
    searchEvidenceStatus:search.evidenceStatus,
    execEvidenceStatus:exec.evidenceStatus,
    screenEvidenceStatus:screen.evidenceStatus,
    searchEvidence:search.evidence,execEvidence:exec.evidence,
    screenEvidence:screen.evidence
  };
}
function gsDimensionHtml(label,dim){
  return '<div class="kv" style="align-items:flex-start"><span>'+label+
    '</span><span style="text-align:end"><b>'+gsStatusLabel(dim.status)+'</b><br>'+
    '<span class="sub">'+gsEvidenceStatusLabel(dim.evidenceStatus)+' · '+
    esc(gsEvidenceText(dim.evidence))+'</span></span></div>';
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

/* The standard every service is held to, applied by relevance.
   Definitions only: the status beside each clause is derived
   from evidence, never written here as passed. */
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
function gsClauseStatus(clauseId){
  var ev=gsLatestEvidence({scope:'standard',clauseId:clauseId});
  if(!ev)return {status:'notTested',evidence:null};
  if(ev.result==='passed'&&ev.kind==='mock')
    return {status:'notTested',evidence:ev};
  return {status:ev.result,evidence:ev};
}

/* Test kinds stay separated; these rows define what each kind can
   prove. They do not claim that a test of that kind has run. */
var GS_TESTS=[
  ['Mock',t('בודק לוגיקה בלבד; לא מסומן כהצלחה של מערכת אמיתית','Logic only; never counted as a real-system pass','منطق فقط')],
  ['מקומי / Local',t('בדיקה במכשיר/בדפדפן במפגש זה; לכל היותר סטטוס חלקי','On-device/browser check in this session; at most partial','فحص محلي')],
  ['חי / Live',t('תשובת שרת אמיתית עם זמן ומקור; נדרשת לירוק','Real server response with time & source; required for green','رد خادم حقيقي')],
  ['ספק / Provider',t('אישור/תוצאה מספק מורשה, לא רק Health','Authorized provider result/confirmation, not Health alone','نتيجة مزود مرخّص')],
  ['Sandbox',t('תשלום/הזמנת בדיקה בלבד; לא הוכחת Live','Test payment/order only; not Live proof','اختبار فقط')],
  ['מכשיר / Device',t('בדיקה מתועדת ב-iPhone/Android אמיתי','Documented check on a real iPhone/Android','فحص على جهاز حقيقي')]
];

/* Import only evidence that other probes actually produced in
   this session. Health alone never proves provider execution. */
function gsCollectSessionEvidence(){
  if(typeof frProbeState!=='undefined'&&frProbeState&&frProbeState.search){
    var s=frProbeState.search;
    gsRecordEvidence({
      scope:'standard',clauseId:'search',kind:'live',
      result:s.status===200?'passed':'failed',
      at:s.at||frProbeState.at||new Date().toISOString(),
      source:'do-it-search session probe',
      detail:'HTTP '+s.status+(s.count!=null?' · '+s.count+' results':''),
      dedupeKey:'fr-search:'+(s.at||frProbeState.at||'')+':'+s.status
    });
    gsRecordEvidence({
      scope:'standard',clauseId:'security',kind:'live',
      result:s.status===200?'waiting':'failed',
      at:s.at||frProbeState.at||new Date().toISOString(),
      source:'do-it-search session probe',
      detail:s.status===200
        ?'Search answered; blocked-origin CORS and RLS still need their own checks'
        :'HTTP '+s.status+'; search is not marked secure/active',
      dedupeKey:'fr-security:'+(s.at||frProbeState.at||'')+':'+s.status
    });
  }
  if(typeof CM!=='undefined'&&CM&&CM.lastProbe){
    gsRecordEvidence({
      scope:'center',centerId:'marketplace',dimension:'exec',kind:'live',
      result:CM.lastProbe.ok?'waiting':'failed',
      at:CM.lastProbe.at,source:'do-it-commerce health probe',
      detail:'HTTP '+CM.lastProbe.status+' · '+(CM.lastProbe.message||'')+
        (CM.lastProbe.ok?' · Health alone does not prove store/payment execution':''),
      dedupeKey:'cm-health:'+CM.lastProbe.at+':'+CM.lastProbe.status
    });
  }
}

/* Real local checks. They prove only the local facts named in
   each record; provider/live/device clauses stay waiting or
   not tested until evidence of that kind exists. */
function gsRunLocalChecks(){
  var at=new Date().toISOString();
  var svc=(typeof SVC!=='undefined')?SVC.length:0;
  var cats=(typeof CATS!=='undefined')?CATS.length:0;
  var hubs=(typeof HUBS!=='undefined')?HUBS.length:0;
  var catalogOk=svc>=621&&cats>=34&&hubs===15;
  gsRecordEvidence({scope:'standard',clauseId:'search',kind:'local',
    result:catalogOk?'waiting':'failed',at:at,source:'gsRunLocalChecks',
    detail:catalogOk
      ?svc+' services · '+cats+' categories · '+hubs+' centers loaded; live/provider search not proven by this local check'
      :'Catalog/center count check failed: '+svc+'/'+cats+'/'+hubs});

  var outcomeOk=
    gsClassifyOutcome({results:[{}]})==='results'&&
    gsClassifyOutcome({results:[]})==='zero'&&
    gsClassifyOutcome({httpStatus:401})==='unauthorized'&&
    gsClassifyOutcome({httpStatus:500})==='server-error'&&
    gsClassifyOutcome({timedOut:true})==='timeout'&&
    gsClassifyOutcome({networkError:true})==='server-error';
  gsRecordEvidence({scope:'standard',clauseId:'zeroVsError',kind:'local',
    result:outcomeOk?'passed':'failed',at:at,source:'gsClassifyOutcome local cases',
    detail:outcomeOk?'results/zero/401/500/timeout/network classified separately'
      :'Outcome classifier case failed'});

  var rtlOk=typeof t==='function'&&
    (typeof document==='undefined'||!!document.querySelector('meta[name="viewport"]'));
  gsRecordEvidence({scope:'standard',clauseId:'rtl',kind:'local',
    result:rtlOk?'waiting':'failed',at:at,source:'gsRunLocalChecks',
    detail:rtlOk?'Language function/viewport present locally; real iPhone/Android check still pending'
      :'Language/viewport local check failed'});

  var noCardFields=typeof document==='undefined'||
    !document.querySelector('input[autocomplete="cc-number"],input[name*="card" i]');
  gsRecordEvidence({scope:'standard',clauseId:'security',kind:'local',
    result:noCardFields?'waiting':'failed',at:at,source:'gsRunLocalChecks',
    detail:noCardFields
      ?'No card-number field found locally; live CORS, auth and RLS require live evidence'
      :'Card-number field found locally'});

  ['price','booking','cancel'].forEach(function(clauseId){
    gsRecordEvidence({scope:'standard',clauseId:clauseId,kind:'local',
      result:'waiting',at:at,source:'gsRunLocalChecks',
      detail:'No authorized provider evidence in this session; no price/order/cancellation is claimed'});
  });

  if(typeof HUBS!=='undefined'){
    HUBS.forEach(function(h){
      var ok=!!(h&&h.id&&h.he&&h.en&&h.sHe&&h.sEn);
      gsRecordEvidence({scope:'center',centerId:h.id,dimension:'screen',
        kind:'local',result:ok?'passed':'failed',at:at,
        source:'gsRunLocalChecks',
        detail:ok?'Center definition and honest status text present locally; search/execution not proven'
          :'Center definition/status text missing locally'});
    });
  }
  gsCollectSessionEvidence();
  return GS_EVIDENCE.slice();
}
function gsRunLocalChecksAndRender(){
  gsRunLocalChecks();
  var box=(typeof $==='function')?$('hubDetail'):null;
  if(box)box.innerHTML=gsReportHtml();
}

function gsCenterCard(h){
  gsCollectSessionEvidence();
  var search=gsDimensionStatus(h.id,'search');
  var exec=gsDimensionStatus(h.id,'exec');
  var screen=gsDimensionStatus(h.id,'screen');
  return '<div class="card" style="margin-top:12px"><h3 style="margin-top:0">📐 '+
    t('תקן שירות אחיד','Global service standard','معيار خدمة موحّد')+' — '+
    esc(t(h.he,h.en))+'</h3>'+
    gsDimensionHtml(t('מסך המרכז','Center screen','شاشة المركز'),screen)+
    gsDimensionHtml(t('חיפוש ואיתור','Search & discovery','البحث'),search)+
    gsDimensionHtml(t('ביצוע מול ספק (הזמנה/תשלום)','Provider execution (booking/payment)','التنفيذ لدى المزود'),exec)+
    '<p class="sub" style="margin:8px 0 0">'+
    t('ירוק ניתן רק אחרי ראית בדיקה חיה/ספק/מכשיר מתועדת עם זמן ומקור. בדיקה מקומית נותנת לכל היותר חלקי, וערך סטטי בקוד אינו ראיה.',
      'Green requires documented live/provider/device evidence with time and source. A local check gives at most partial, and a static code value is not evidence.',
      'الأخضر بعد دليل حي موثّق فقط.')+'</p>'+
    '<div class="bizActions" style="margin-top:10px"><button type="button" class="mini" onclick="gsOpenReport()">📊 '+
    t('דוח תקן מלא — כל 15 המרכזים','Full standard report — all 15 centers','تقرير المعيار الكامل')+'</button></div></div>';
}

function gsReportHtml(){
  gsCollectSessionEvidence();
  var svc=(typeof SVC!=='undefined')?SVC.length:0;
  var cats=(typeof CATS!=='undefined')?CATS.length:0;
  var hubs=(typeof HUBS!=='undefined')?HUBS:[];
  var originals=(typeof origCount==='function')?origCount():null;
  var additions=(typeof extraCount==='function')?extraCount():null;
  var missing=(typeof missingOriginal==='function')?missingOriginal():null;
  var catalogLine=hubs.length+' '+
    t('מרכזים','centers','مركزًا')+' · '+svc+' '+
    t('שירותים','services','خدمة')+' · '+cats+' '+
    t('קטגוריות','categories','فئة');
  if(originals!=null&&additions!=null){
    catalogLine+=' · '+originals+' '+
      t('מהרשימה המקורית','from the original list','من القائمة الأصلية')+
      ' + '+additions+' '+t('תוספות','additions','إضافات');
  }
  if(missing!=null){
    catalogLine+=' · '+missing+' '+
      t('שמות מקוריים חסרים כפער פתוח (לא הומצאו)','original names missing as an open gap (not invented)','أسماء أصلية مفقودة');
  }
  var rows=hubs.map(function(h){
    var search=gsDimensionStatus(h.id,'search');
    var exec=gsDimensionStatus(h.id,'exec');
    var screen=gsDimensionStatus(h.id,'screen');
    return '<div class="kv" style="align-items:flex-start"><span style="flex:1"><b>'+
      h.ic+' '+esc(t(h.he,h.en))+'</b><br><span class="sub">'+
      esc(t(h.sHe,h.sEn))+'</span></span><span style="text-align:end">'+
      t('מסך','Screen','شاشة')+': <b>'+gsStatusLabel(screen.status)+'</b> '+
      '<span class="sub">('+gsEvidenceStatusLabel(screen.evidenceStatus)+')</span><br>'+
      t('חיפוש','Search','بحث')+': <b>'+gsStatusLabel(search.status)+'</b> '+
      '<span class="sub">('+gsEvidenceStatusLabel(search.evidenceStatus)+')</span><br>'+
      t('ביצוע','Execution','تنفيذ')+': <b>'+gsStatusLabel(exec.status)+'</b> '+
      '<span class="sub">('+gsEvidenceStatusLabel(exec.evidenceStatus)+')</span><br>'+
      '<span class="sub">'+
      esc(t('ראיה אחרונה — חיפוש: ','Latest evidence — search: ','آخر دليل — بحث: ')+
        gsEvidenceText(search.evidence))+'<br>'+
      esc(t('ראיה אחרונה — ביצוע: ','Latest evidence — execution: ','آخر دليل — تنفيذ: ')+
        gsEvidenceText(exec.evidence))+'</span></span></div>';
  }).join('');
  var clauseRows=GS_STANDARD.map(function(r){
    var st=gsClauseStatus(r[0]);
    return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+
      esc(r[1])+'<br><span class="sub">'+esc(gsEvidenceText(st.evidence))+
      '</span></span><b>'+gsEvidenceStatusLabel(st.status)+'</b></div>';
  }).join('');
  return '<div class="card"><h3 style="margin-top:0">📐 '+
    t('DO IT — תקן שירות גלובלי: דוח כל המרכזים והשירותים',
      'DO IT Global Service Standard: all centers & services report',
      'معيار خدمة DO IT العالمي')+'</h3>'+
    '<p class="sub" style="margin-top:0">'+esc(catalogLine)+' — '+
    t('שום שירות לא נמחק, הוסר, הוחלף או צומצם בתיקון זה.',
      'No service was deleted, removed, replaced or reduced in this fix.',
      'لم تُحذف أي خدمة.')+'</p>'+
    '<p class="sub">'+
    t('כל סטטוס מחושב מראיות במפגש זה. אין ✓ קבוע ואין ירוק מערך סטטי: ירוק רק אחרי בדיקה חיה/ספק/מכשיר מתועדת עם זמן ומקור; מקומי לכל היותר חלקי; Mock לא מעלה סטטוס.',
      'Every status is derived from evidence in this session. No fixed check mark and no green from a static value: green only after documented live/provider/device evidence with time and source; local is at most partial; Mock never upgrades status.',
      'كل حالة من دليل في هذه الجلسة.')+'</p>'+
    '<div class="bizActions" style="margin:10px 0"><button type="button" class="mini" onclick="gsRunLocalChecksAndRender()">🧪 '+
    t('הרץ בדיקות מקומיות ותעד ראיות','Run local checks & record evidence','تشغيل فحوصات محلية')+'</button></div>'+
    rows+
    '<h4 style="margin:16px 0 6px">'+t('התקן האחיד לכל שירות (לפי רלוונטיות)','The unified standard per service (by relevance)','المعيار الموحّد لكل خدمة')+'</h4>'+
    clauseRows+
    '<h4 style="margin:16px 0 6px">'+t('סטטוסי ספק אחידים','Unified provider statuses','حالات مزود موحّدة')+'</h4>'+
    '<div class="chips">'+Object.keys(GS_STATUS).map(function(k){
      return '<span class="chip" style="cursor:default">'+gsStatusLabel(k)+'</span>';}).join('')+'</div>'+
    '<h4 style="margin:16px 0 6px">'+t('בדיקות מופרדות — הצלחה באחת לא טוענת אחרת','Separated tests — a pass in one never claims another','فحوصات منفصلة')+'</h4>'+
    GS_TESTS.map(function(r){
      return '<div class="kv" style="align-items:flex-start"><span style="flex:1"><b>'+esc(r[0])+
        '</b><br><span class="sub">'+esc(r[1])+'</span></span></div>';}).join('')+
    '<p class="sub" style="margin:12px 0 0">🔒 '+
    t('אבטחה היא סעיף נבדק, לא טענה קבועה: CORS, הרשאות ו-RLS מסומנים כעברו רק אחרי ראיה חיה מתועדת. עד אז הסטטוס למעלה הוא ממתין/נכשל/לא נבדק לפי הראיה האחרונה.',
      'Security is a tested clause, not a fixed claim: CORS, authorization and RLS are marked passed only after documented live evidence. Until then the status above is waiting/failed/not tested per the latest evidence.',
      'الأمان بند يُفحص ولا يُدّعى.')+'</p></div>';
}
function gsOpenReport(){
  if(typeof curView!=='undefined'&&curView!=='hubs')go('hubs');
  var box=$('hubDetail');if(!box)return;
  gsRunLocalChecks();
  box.innerHTML=gsReportHtml();
  window.scrollTo(0,0);
}
/* Attach the standard card to every center screen without
   changing any existing center content or actions. Opening a
   center records only a local screen check; it does not claim
   that search or provider execution was tested. */
(function(){
  if(typeof openHub!=='function')return;
  var origOpenHub=openHub;
  openHub=function(id){
    origOpenHub(id);
    var h=HUBS.filter(function(x){return x.id===id})[0];
    var box=$('hubDetail');
    if(h&&box){
      var ok=box.innerHTML.length>0;
      gsRecordEvidence({scope:'center',centerId:id,dimension:'screen',
        kind:'local',result:ok?'passed':'failed',
        at:new Date().toISOString(),source:'openHub local render',
        detail:ok?'Center screen rendered locally; search/execution not proven'
          :'Center screen did not render locally'});
      box.insertAdjacentHTML('beforeend',gsCenterCard(h));
    }
  };
})();
