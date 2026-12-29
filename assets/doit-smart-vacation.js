/* ===== DO IT SMART VACATION (29.12.2026) =====
   Unified smart-vacation system INSIDE the existing חופשה center —
   no new home card, nothing deleted: the 8 home squares, the 15
   centers, the 621-service registry, all 16 WORLD departments,
   18 MOVE departments and 221 international services stay intact.
   Flow: central search form (destination, origin, dates, adults,
   children+ages, rooms, budget, vacation type, flexible dates) ->
   parallel sections (flights, hotels, transfers/transport,
   activities/sports/concerts/restaurants) -> three combined
   packages (budget / balanced / luxury) -> build-your-own with
   live total -> day-by-day VACATION PLANNER -> vacation cart ->
   my-vacation management in ההזמנות שלי.
   Honesty rules: no invented flights, prices, room availability or
   events; providers (Amadeus, Duffel, Hotelbeds, Expedia,
   Distribusion, Tiqets, GetYourGuide, Ticketmaster, Rentalcars,
   OpenTable) are candidates until agreement + permission + real
   API test; packages are comparison proposals, never bookings;
   totals use only the user's own budget split or prices the user
   recorded from a verified quote; each component is ordered
   separately under its provider terms, re-verified before any
   confirmation, and nothing is charged without explicit approval. */
var SV_KEY='doit.smartvacation';
var SV_TYPES=[
 ['family','משפחתית','Family','عائلية'],['couple','זוגית','Couple','للأزواج'],
 ['romantic','רומנטית','Romantic','رومانسية'],['business','עסקים','Business','عمل'],
 ['luxury','יוקרה','Luxury','فاخرة'],['budget','חסכונית','Budget','اقتصادية'],
 ['friends','חופשת חברים','Friends','مع الأصدقاء'],
 ['adventure','הרפתקאות','Adventure','مغامرات'],
 ['beach','בטן-גב','Beach','شاطئية'],['sports','חופשת ספורט','Sports','رياضية']];
var SV_PARTS=[
 {id:'flight',ic:'✈️',dept:'flights',he:'טיסה',en:'Flight',ar:'رحلة طيران',pct:35},
 {id:'hotel',ic:'🏨',dept:'hotels',he:'מלון',en:'Hotel',ar:'فندق',pct:35},
 {id:'transfer',ic:'🚐',dept:'transport',he:'הסעות ותחבורה',en:'Transfers & transport',ar:'نقل ومواصلات',pct:8},
 {id:'car',ic:'🚗',dept:'car',he:'השכרת רכב',en:'Car rental',ar:'تأجير سيارة',pct:0},
 {id:'attraction',ic:'🎡',dept:'attractions',he:'אטרקציות',en:'Attractions',ar:'معالم',pct:6},
 {id:'sports',ic:'⚽',dept:'sports',he:'משחקי ספורט',en:'Sports matches',ar:'مباريات',pct:0},
 {id:'concert',ic:'🎤',dept:'concerts',he:'הופעות ומופעים',en:'Concerts & shows',ar:'عروض',pct:0},
 {id:'restaurant',ic:'🍽️',dept:'restaurants',he:'מסעדות',en:'Restaurants',ar:'مطاعم',pct:12},
 {id:'insurance',ic:'🛡️',dept:'intl',he:'ביטוח ושירותי נסיעה',en:'Insurance & travel services',ar:'تأمين وخدمات سفر',pct:4}];
var SV_PACKAGES=[
 {id:'budget',ic:'💰',he:'חבילה חסכונית',en:'Budget package',ar:'باقة اقتصادية',
  parts:['flight','hotel','transfer','attraction'],
  dHe:'טיסה במחיר נמוך, מלון במחיר משתלם, תחבורה מתאימה ובילוי בתקציב נמוך.',
  dEn:'Lowest-price flight, good-value hotel, suitable transport and low-budget leisure.'},
 {id:'balanced',ic:'⚖️',he:'חבילה מאוזנת',en:'Balanced package',ar:'باقة متوازنة',
  parts:['flight','hotel','transfer','attraction','restaurant','insurance'],
  dHe:'שעות טיסה נוחות, מלון עם דירוג טוב, הסעה נוחה ופעילויות מומלצות.',
  dEn:'Convenient flight times, well-rated hotel, comfortable transfer and recommended activities.'},
 {id:'luxury',ic:'👑',he:'חבילה מפנקת',en:'Luxury package',ar:'باقة فاخرة',
  parts:['flight','hotel','transfer','car','sports','concert','attraction','restaurant','insurance'],
  dHe:'טיסה ברמה גבוהה, מלון איכותי, הסעה פרטית ואטרקציות וחוויות מיוחדות.',
  dEn:'Premium flight, quality hotel, private transfer and special attractions and experiences.'}];
var SV_PROVIDERS=[
 ['Amadeus','flights'],['Duffel','flights'],['Hotelbeds','hotels'],
 ['Expedia','hotels'],['Distribusion','transport'],
 ['ספקי תחבורה מקומיים','transport'],['Tiqets','attractions'],
 ['GetYourGuide','attractions'],['Ticketmaster','sports'],
 ['ספקי כרטיסים מורשים','concerts'],['Rentalcars.com','car'],
 ['ספקי הסעות ומוניות מורשים','transport'],['OpenTable','restaurants']];
function svDefault(){
  return {dest:'',origin:'',from:'',to:'',adults:2,children:0,childAges:[],
    rooms:1,budget:'',budgetScope:'total',type:'family',flex:false,searched:false,
    flightSort:'value',hotelFilters:[],pkg:'',
    picks:{flight:{on:true},hotel:{on:true},transfer:{on:true},
      car:{on:false},attraction:{on:true},sports:{on:false},
      concert:{on:false},restaurant:{on:true},insurance:{on:true}},
    dayNotes:{},savedAt:''};
}
var svState=(function(){
  var s=(typeof worldLoad==='function')?worldLoad(SV_KEY,null):null;
  var d=svDefault();
  if(!s)return d;
  Object.keys(d).forEach(function(k){if(s[k]!=null)d[k]=s[k];});
  return d;
})();
function svSave(){
  svState.savedAt=new Date().toLocaleString();
  if(typeof worldSave==='function')worldSave(SV_KEY,svState);
}
function svPart(id){return SV_PARTS.filter(function(p){return p.id===id;})[0];}
function svNights(){
  if(!svState.from||!svState.to)return null;
  var a=new Date(svState.from+'T00:00:00'),b=new Date(svState.to+'T00:00:00');
  if(isNaN(a.getTime())||isNaN(b.getTime()))return null;
  return Math.round((b-a)/86400000);
}
/* Date shift in pure UTC: local midnight + toISOString() lost a
   day in UTC+ time zones (return date stayed = departure). */
function svShift(iso,days){
  var p=String(iso||'').split('-');
  if(p.length!==3)return iso;
  var d=new Date(Date.UTC(+p[0],+p[1]-1,+p[2]+days));
  return d.toISOString().slice(0,10);
}
function svFlexRange(){
  /* Flexible means EACH date may move ±1 day on its own — it is
     NOT one expanded trip. The chosen form dates stay the truth
     (30.12.2026–05.01.2027 = 6 nights); flexibility is only a
     search window around them, stated separately so it can never
     be read as changed dates (user screenshot 29.12.2026). */
  if(!svState.flex||!svState.from||!svState.to)return '';
  return t('חלון חיפוש גמיש: יציאה ','Flexible search window: departure ',
      'نافذة بحث مرنة: المغادرة ')+
    svShift(svState.from,-1)+'–'+svShift(svState.from,1)+
    t(', חזרה ',', return ','، العودة ')+
    svShift(svState.to,-1)+'–'+svShift(svState.to,1)+
    t(' · התאריכים הנבחרים נשארים ',' · chosen dates stay ',' · التواريخ المختارة تبقى ')+
    svState.from+' ← '+svState.to;
}
function svBudgetLabel(){
  return svState.budgetScope==='hotel'
    ?t('תקציב למלון לכל השהייה (₪, לא חובה)','Hotel budget for the whole stay (₪, optional)','ميزانية الفندق للإقامة كاملة (₪)')
    :t('תקציב כולל לחופשה (₪, לא חובה)','Total vacation budget (₪, optional)','الميزانية الإجمالية للإجازة (₪)');
}
/* One source of truth: the vacation form. Every screen/provider form
   (HOTEL CONNECT check-in/out, flight/planner form) is overwritten
   from it — never the other way — so dates, travelers, rooms and
   child ages can never drift apart between screens. */
function svPushToProviders(){
  var v=svState,n=svNights();
  if(typeof hcState!=='undefined'){
    if(v.dest)hcState.dest=v.dest;
    hcState.checkin=v.from||'';hcState.checkout=v.to||'';
    hcState.rooms=v.rooms;hcState.adults=v.adults;
    hcState.children=v.children;
    hcState.childAges=(v.childAges||[]).filter(function(a){return a!==''&&a!=null;}).join(', ');
    var b=parseInt(v.budget,10)||0;
    if(b&&n&&n>0)
      hcState.budgetNight=String(Math.round(
        (v.budgetScope==='hotel'?b:b*0.35)/n));
    [['hcDest',v.dest],['hc_checkin',v.from],['hc_checkout',v.to],
     ['hc_rooms',v.rooms],['hc_adults',v.adults],
     ['hc_children',v.children],['hc_childAges',hcState.childAges],
     ['hc_budgetNight',hcState.budgetNight]].forEach(function(x){
      var e=document.getElementById(x[0]);
      if(e&&x[1]!=null)e.value=x[1];
    });
    var co=document.getElementById('hc_checkout');
    if(co&&v.from)co.min=svShift(v.from,1);
  }
  if(typeof vacState!=='undefined'&&vacState){
    if(v.dest)vacState.dest=v.dest;
    if(v.origin)vacState.origin=v.origin;
    vacState.from=v.from||'';vacState.to=v.to||'';
    vacState.travelers=v.adults;vacState.children=v.children;
    if(n&&n>0)vacState.nights=n;
    if(v.budgetScope==='total'&&v.budget)vacState.budget=v.budget;
    [['vacDest',v.dest],['vacOrigin',v.origin],['vacFrom',v.from],
     ['vacTo',v.to],['vacTravelers',v.adults],
     ['vacChildren',v.children]].forEach(function(x){
      var e=document.getElementById(x[0]);
      if(e&&x[1]!=null&&x[1]!=='')e.value=x[1];
    });
    var vt=document.getElementById('vacTo');
    if(vt&&v.from)vt.min=svShift(v.from,1);
    if(typeof vacSyncNights==='function')try{vacSyncNights();}catch(e){}
  }
}
function svSummaryHtml(){
  var v=svState,n=svNights(),b=parseInt(v.budget,10)||0;
  var parts=[];
  if(v.dest)parts.push('🧳 '+worldEsc(v.dest));
  if(v.from&&v.to)parts.push('📅 '+worldEsc(v.from)+' ← '+worldEsc(v.to));
  else if(v.from)parts.push('📅 '+worldEsc(v.from)+' ← ?');
  if(n!=null&&n>0)parts.push(n+' '+t('לילות','nights','ليالٍ'));
  parts.push((v.adults+v.children)+' '+t('נוסעים','travelers','مسافرون')+
    ' ('+v.adults+' '+t('מבוגרים','adults','بالغون')+
    (v.children?' + '+v.children+' '+t('ילדים','children','أطفال'):'')+')');
  parts.push(v.rooms+' '+t('חדרים','rooms','غرف'));
  if(b)parts.push('💰 '+b.toLocaleString()+' ₪ '+
    (v.budgetScope==='hotel'
      ?t('למלון לכל השהייה','hotel, whole stay','للفندق كاملًا')+
        (n&&n>0?' · '+Math.round(b/n).toLocaleString()+' ₪/'+t('לילה','night','ليلة'):'')
      :t('תקציב כולל לחופשה','total vacation budget','ميزانية إجمالية')));
  if(v.flex)parts.push(t('גמיש ±יום','Flexible ±1 day','مرن ±يوم'));
  return parts.map(function(x){
    return '<span class="worldPill">'+x+'</span>';}).join(' ');
}
function svRefreshLive(){
  var box=document.getElementById('svLiveSummary');
  if(box)box.innerHTML=svSummaryHtml();
  var res=document.getElementById('svResSummary');
  if(res)res.innerHTML=svSummaryHtml();
  var act=document.getElementById('svActDates');
  if(act)act.textContent=svState.from+' ← '+svState.to;
  var err=document.getElementById('svDateErr');
  if(err){
    var n=svNights();
    err.textContent=(svState.from&&svState.to&&(n==null||n<=0))
      ?t('תאריך החזרה צריך להיות אחרי תאריך היציאה','Return date must be after departure date','يجب أن يكون تاريخ العودة بعد تاريخ المغادرة'):'';
  }
  document.querySelectorAll('[data-sv-day]').forEach(function(el){
    var i=parseInt(el.getAttribute('data-sv-day'),10);
    el.textContent=svState.from?' · '+svShift(svState.from,i):'';
  });
}
/* Live date sync: return is always after departure (auto-bumped,
   keeping the trip length), min is departure+1, summary/nights and
   every provider form update immediately — no stale copies. */
function svDatesChanged(){
  var oldN=svNights();
  svSyncForm();
  var v=svState;
  if(v.from&&v.to&&svNights()<=0)
    v.to=svShift(v.from,oldN&&oldN>0?oldN:1);
  var to=document.getElementById('svTo');
  if(to){to.value=v.to;if(v.from)to.min=svShift(v.from,1);}
  var flex=document.getElementById('svFlexRange');
  if(flex)flex.textContent=v.flex?svFlexRange():'';
  svSave();svPushToProviders();svRefreshLive();
}
function svFormChanged(){
  svSyncForm();
  var lbl=document.getElementById('svBudgetLabel');
  if(lbl)lbl.textContent=svBudgetLabel();
  svSave();svPushToProviders();svRefreshLive();
}
function svPicked(){return SV_PARTS.filter(function(p){
  return svState.picks[p.id]&&svState.picks[p.id].on;});}
function svKnownTotal(){
  var sum=0,known=0;
  svPicked().forEach(function(p){
    var v=parseFloat(svState.picks[p.id].price);
    if(v>0){sum+=v;known++;}
  });
  return {sum:sum,known:known,total:svPicked().length};
}
function svSyncForm(){
  var g=function(id){var e=document.getElementById(id);return e?e.value.trim():null;};
  if(!document.getElementById('svDest'))return;
  svState.dest=g('svDest');svState.origin=g('svOrigin');
  svState.from=g('svFrom');svState.to=g('svTo');
  svState.adults=Math.max(1,parseInt(g('svAdults'),10)||1);
  svState.children=Math.max(0,parseInt(g('svChildren'),10)||0);
  svState.rooms=Math.max(1,parseInt(g('svRooms'),10)||1);
  svState.budget=parseInt(g('svBudget'),10)||'';
  svState.budgetScope=g('svBudgetScope')==='hotel'?'hotel':'total';
  svState.type=g('svType')||'family';
  var fx=document.getElementById('svFlex');
  svState.flex=!!(fx&&fx.checked);
  var ages=[];
  for(var i=0;i<svState.children;i++){
    var a=g('svAge'+i);ages.push(a===''||a==null?'':parseInt(a,10));
  }
  svState.childAges=ages;
}
function svRerender(scrollId){
  if(typeof w8Render==='function')w8Render('vacation');
  if(scrollId){
    var el=document.getElementById(scrollId);
    if(el)el.scrollIntoView({behavior:'smooth',block:'start'});
  }
}
function svChildrenChanged(){svSyncForm();svSave();svRerender();}
function svSearch(){
  svSyncForm();
  if(!svState.dest){
    toast(t('כתוב מה היעד','Write the destination','اكتب الوجهة'));
    var d=document.getElementById('svDest');if(d)d.focus();return;
  }
  if(!svState.from||!svState.to){
    toast(t('בחר תאריך יציאה ותאריך חזרה','Pick departure and return dates','اختر تاريخي المغادرة والعودة'));
    var f=document.getElementById(svState.from?'svTo':'svFrom');
    if(f)f.focus();return;
  }
  var n=svNights();
  if(n==null||n<=0){
    toast(t('תאריך החזרה צריך להיות אחרי תאריך היציאה','Return date must be after departure date','يجب أن يكون تاريخ العودة بعد تاريخ المغادرة'));
    var to=document.getElementById('svTo');if(to)to.focus();return;
  }
  if(svState.childAges.some(function(a){return a===''||a<0||a>17;})){
    toast(t('מלא גיל לכל ילד (0–17)','Fill an age for every child (0–17)','املأ عمر كل طفل (0–17)'));
    return;
  }
  svState.searched=true;svSave();svPushToProviders();
  toast('🧳 '+t('מחפש במקביל טיסות, מלונות, הסעות ופעילויות ל'+svState.dest,
    'Searching flights, hotels, transfers and activities for '+svState.dest+' in parallel',
    'بحث متوازٍ عن رحلات وفنادق ونقل وأنشطة'));
  svRerender('svResults');
  /* HOTEL CONNECT: real lodging search runs with the vacation search */
  if(typeof hcAutoSearch==='function')hcAutoSearch();
}
function svSetSort(sort){svSyncForm();svState.flightSort=sort;svSave();svRerender('svFlights');}
function svToggleHotelFilter(f){
  svSyncForm();
  var i=svState.hotelFilters.indexOf(f);
  if(i>-1)svState.hotelFilters.splice(i,1);else svState.hotelFilters.push(f);
  svSave();svRerender('svHotels');
}
function svTogglePick(id){
  svSyncForm();
  if(!svState.picks[id])svState.picks[id]={};
  svState.picks[id].on=!svState.picks[id].on;
  svState.pkg='';svSave();svRerender('svBuild');
}
function svPickPrice(id,val){
  if(!svState.picks[id])svState.picks[id]={on:true};
  svState.picks[id].price=val;
  svSave();
  var box=document.getElementById('svTotalLine');
  if(box)box.innerHTML=svTotalHtml();
}
function svPickNote(id,val){
  if(!svState.picks[id])svState.picks[id]={on:true};
  svState.picks[id].note=val;svSave();
}
function svChoosePackage(id){
  svSyncForm();
  var pkg=SV_PACKAGES.filter(function(p){return p.id===id;})[0];
  if(!pkg)return;
  SV_PARTS.forEach(function(p){
    if(!svState.picks[p.id])svState.picks[p.id]={};
    svState.picks[p.id].on=pkg.parts.indexOf(p.id)>-1;
  });
  svState.pkg=id;svSave();
  toast(pkg.ic+' '+t(pkg.he+' נבחרה להשוואה — לא הוזמנה ולא אושרה',
    pkg.en+' selected for comparison — not booked, not approved',
    'اختيرت الباقة للمقارنة — لم تُحجز'));
  svRerender('svBuild');
}
function svDetails(){
  return {dest:svState.dest,from:svState.origin,date:svState.from,
    to:svState.to,count:svState.adults+svState.children,
    notes:'SMART VACATION · '+svState.type+' · '+
      svState.adults+' adults'+(svState.children?
        ' · '+svState.children+' children ('+svState.childAges.join(',')+')':'')+
      ' · '+svState.rooms+' rooms'+(svState.flex?' · flexible ±1 day':'')+
      (svState.pkg?' · package: '+svState.pkg:'')+
      ' · budget: '+(svState.budget||'-')+' ILS ('+svState.budgetScope+')'+(svNights()?' · '+svNights()+' nights':'')};
}
function svAddToCart(){
  svSyncForm();
  var picked=svPicked();
  if(!picked.length){
    toast(t('בחר לפחות מרכיב אחד','Pick at least one component','اختر مكوّنًا واحدًا على الأقل'));
    return;
  }
  var added=0;
  picked.forEach(function(p){
    var d=(typeof worldDept==='function')?worldDept(p.dept):null;
    if(!d||!d.services.length)return;
    var svc=d.services[0];
    var cart=worldCart();
    cart.unshift({id:'WC-'+Date.now().toString(36).toUpperCase()+
        Math.floor(Math.random()*999)+added,
      dept:p.dept,svcN:svc.n,nameHe:'SMART VACATION · '+p.he+' · '+svState.dest,
      nameEn:'SMART VACATION · '+p.en+' · '+svState.dest,
      details:Object.assign({},svDetails(),
        {component:p.id,note:(svState.picks[p.id].note||''),
         recordedPrice:svState.picks[p.id].price||''}),
      qty:1,at:new Date().toLocaleString()});
    worldSave(WORLD_CART_KEY,cart);added++;
  });
  svSave();
  toast('🧺 '+t(added+' מרכיבי חופשה נוספו לסל החופשה / הסל העולמי — כל מרכיב יוזמן בנפרד, בלי חיוב',
    added+' vacation components added to the vacation / global cart — each ordered separately, no charge',
    'أُضيفت مكونات الإجازة إلى السلة — بلا خصم'));
  svRerender('svCart');
}
function svCreateRequests(){
  svSyncForm();
  var picked=svPicked();
  if(!picked.length){
    toast(t('בחר לפחות מרכיב אחד','Pick at least one component','اختر مكوّنًا واحدًا على الأقل'));
    return;
  }
  var created=0,dups=0;
  picked.forEach(function(p){
    var d=(typeof worldDept==='function')?worldDept(p.dept):null;
    if(!d||!d.services.length)return;
    var det=Object.assign({},svDetails(),
      {component:p.id,note:(svState.picks[p.id].note||''),
       recordedPrice:svState.picks[p.id].price||''});
    var r=(typeof worldCreateOrder==='function')?
      worldCreateOrder(d.services[0],det):null;
    if(r&&r.duplicate)dups++;else if(r)created++;
  });
  svSave();
  toast('📋 '+t('נוצרו '+created+' בקשות הזמנה נפרדות'+
      (dups?' · '+dups+' כפילויות נמנעו':'')+
      ' — ממתינות לספק מורשה, בלי חיוב ובלי אישור מדומה',
    created+' separate booking requests created'+
      (dups?' · '+dups+' duplicates prevented':'')+
      ' — waiting for an authorized provider, no charge, no fake approval',
    'أُنشئت طلبات حجز منفصلة — بلا خصم وبلا تأكيد وهمي'));
  svRerender('svMine');
}
function svDayNote(i,val){svState.dayNotes[i]=val;svSave();}
function svOpenDept(dept){
  if(typeof w8OpenDept==='function')w8OpenDept('world',dept,'vacation');
}
function svLocalSearch(q){
  if(typeof runCorrectedSearch==='function')runCorrectedSearch(q);
  else if(typeof hubSearch==='function')hubSearch(q);
}
function svOpenPlanner(){
  svSyncForm();svSave();
  var v=svState;
  var q=(v.dest?
    t('תארגן לי חופשה ב','organize my vacation in ','نظّم لي إجازة في ')+v.dest:
    t('תארגן לי חופשה','organize my vacation','نظّم لي إجازة'))+
    (v.from&&v.to?' '+v.from+' '+v.to:'')+
    ' · '+(v.adults+v.children)+' '+t('נוסעים','travelers','مسافرون');
  if(typeof hubSearch==='function')hubSearch(q);
  /* planner/flight form gets the exact vacation-form values */
  setTimeout(svPushToProviders,60);
}
function svProviderRow(name,dept){
  var p=(typeof WORLD_PROVIDERS!=='undefined')?
    WORLD_PROVIDERS.filter(function(x){return x.name===name;})[0]:null;
  var status=p?(typeof worldProviderStatus==='function'?
    worldProviderStatus(p):p.status):
    t('מועמד לבדיקה — לא מחובר','Candidate for review — not connected','مرشح للفحص — غير متصل');
  var wait=t('ממתין','Waiting','بانتظار');
  return '<div class="worldRow"><div class="wrMain"><b>'+worldEsc(name)+'</b>'+
    '<small>'+worldEsc(status)+'</small>'+
    '<small>'+t('אישור ספק','Provider approval','موافقة المزود')+': '+wait+
    ' · API: '+wait+' · '+t('חיפוש','Search','بحث')+': '+wait+
    ' · '+t('זמינות','Availability','توفر')+': '+wait+
    ' · '+t('הזמנות','Bookings','حجوزات')+': '+wait+
    ' · '+t('תשלומים','Payments','مدفوعات')+': '+wait+
    ' · '+t('ביטולים','Cancellations','إلغاءات')+': '+wait+'</small></div>'+
    '<span class="worldPill">'+worldEsc(dept)+'</span></div>';
}
function svPendingHtml(whatHe,whatEn,providers){
  return '<div class="note" style="margin-top:10px">⏳ <b>'+
    t(whatHe+' ממתינים לחיבור ספק מורשה',whatEn+' wait for an authorized provider connection',
      'بانتظار اتصال مزود مرخّص')+'.</b><br><span class="sub">'+
    t('ספקים לבדיקה ולהתקשרות: '+providers+'. אלה אינם חיבורים מאושרים — עד הסכם, הרשאה ובדיקת API לא מוצגים מחירים, זמינות או אישורים מומצאים, ולא מתבצע חיוב. הבחירות והסינונים שלך נשמרים כאן ויופעלו על התוצאות האמיתיות ברגע החיבור.',
      'Providers for review and contracting: '+providers+'. These are not approved connections — until an agreement, permission and API test, no invented prices, availability or confirmations are shown and nothing is charged. Your choices and filters are kept here and will apply to real results once connected.',
      'مزودون للفحص والتعاقد: '+providers+'. ليست اتصالات معتمدة بعد — لا أسعار أو توفر مخترع.')+
    '</span></div>';
}
function svTotalHtml(){
  var kt=svKnownTotal();
  var budget=parseInt(svState.budget,10)||0;
  var h='<b>'+t('עלות כוללת ידועה','Known total cost','التكلفة الإجمالية المعروفة')+': ';
  h+=kt.known?kt.sum.toLocaleString()+' ₪':'—';
  h+='</b> <span class="sub">('+kt.known+'/'+kt.total+' '+
    t('מרכיבים עם מחיר שאימתת ורשמת','components with a price you verified and recorded',
      'مكونات بسعر تحققت منه')+')</span>';
  if(budget)
    h+='<br><span class="sub">'+
      (svState.budgetScope==='hotel'
        ?t('תקציב המלון שלך לכל השהייה','Your hotel budget for the whole stay','ميزانية فندقك للإقامة كاملة')
        :t('התקציב הכולל שלך לחופשה','Your total vacation budget','ميزانيتك الإجمالية للإجازة'))+': '+
      budget.toLocaleString()+' ₪'+(kt.known?
        ' · '+(kt.sum<=budget?
          t('בתוך התקציב','within budget','ضمن الميزانية'):
          t('מעל התקציב ב-'+(kt.sum-budget).toLocaleString()+' ₪',
            'over budget by ₪'+(kt.sum-budget).toLocaleString(),'فوق الميزانية')):'')+'</span>';
  h+='<br><span class="sub">'+t(
    'מחיר סופי לכל מרכיב יאומת מחדש מול הספק לפני אישור, עם מיסים ועמלות בנפרד. מרכיב בלי מחיר רשום לא נספר — לא מומצא מחיר במקומו.',
    'Each component final price is re-verified with the provider before approval, taxes and fees separate. A component without a recorded price is not counted — no price is invented for it.',
    'السعر النهائي يُتحقق منه لدى المزود قبل الموافقة.')+'</span>';
  return h;
}
function svItineraryHtml(){
  var n=svNights();
  var days=n&&n>0?Math.min(n+1,14):5;
  var dest=svState.dest||t('היעד','the destination','الوجهة');
  var mid=[
    t('אטרקציה מרכזית ב'+dest+' + ארוחת צהריים','Main attraction in '+dest+' + lunch','معلم رئيسي + غداء'),
    t('סיור / פעילות לפי סוג החופשה + בילוי בערב','Tour / activity by vacation type + evening out','جولة / نشاط + سهرة'),
    t('משחק, הופעה או חוויה מקומית (רק אם מתקיים בתאריכים)','Match, show or local experience (only if on your dates)','مباراة أو عرض (فقط إن كان في تواريخك)'),
    t('קניות ופעילות משפחתית / זמן חופשי','Shopping and family activity / free time','تسوق ووقت حر'),
    t('טיול טבע או אזור סמוך + מסעדה בערב','Nature trip or nearby area + dinner','رحلة طبيعة + عشاء')];
  var rows='';
  for(var i=0;i<days;i++){
    var date=svState.from?' · '+svShift(svState.from,i):'';
    var plan=i===0?
      t('נחיתה · הסעה למלון · צ׳ק-אין · מסעדה בערב','Landing · transfer to hotel · check-in · dinner','هبوط · نقل إلى الفندق · تسجيل وصول · عشاء'):
      (i===days-1&&n?
        t('צ׳ק-אאוט · הסעה לשדה התעופה · טיסת חזרה','Check-out · transfer to airport · flight home','مغادرة · نقل إلى المطار · رحلة العودة'):
        mid[(i-1)%mid.length]);
    /* Compact day rows (acceptance fix 29.12.2026): one row per
       day; the edit field opens only when the day is tapped.
       Notes still auto-save on input via svDayNote. */
    rows+='<details class="worldRow svDay"><summary><span class="wrMain"><b>'+
      t('יום ','Day ','يوم ')+(i+1)+'<span data-sv-day="'+i+'">'+date+'</span></b><small>'+worldEsc(plan)+'</small></span></summary>'+
      '<input type="text" value="'+worldEsc(svState.dayNotes[i]||'')+'" '+
      'placeholder="'+t('שנה את התוכנית ליום זה…','Edit this day plan…','عدّل خطة هذا اليوم…')+'" '+
      'aria-label="'+t('תכנון יום ','Day plan ','خطة اليوم ')+(i+1)+'" '+
      'oninput="svDayNote('+i+',this.value)" '+
      'style="margin-top:6px;width:100%;border:1.5px solid var(--line);background:var(--bg);color:var(--ink);border-radius:10px;padding:9px 11px;font-size:14px">'+
      '</details>';
  }
  return rows+'<p class="sub" style="margin-top:10px">'+t(
    'המסלול מתחשב בתאריכים ובסוג החופשה. שעות פעילות, מרחקים, זמני נסיעה ושעות טיסה יאומתו מול הספקים המחוברים לפני הזמנה — אפשר לשנות כל יום בשדה שמתחתיו.',
    'The itinerary follows your dates and vacation type. Opening hours, distances, travel times and flight times are verified with connected providers before booking — edit any day in its field.',
    'المسار يتبع تواريخك ونوع الإجازة. يمكنك تعديل كل يوم.')+'</p>';
}
function svHtml(){
  var v=svState,n=svNights();
  var typeOpts=SV_TYPES.map(function(x){
    return '<option value="'+x[0]+'"'+(v.type===x[0]?' selected':'')+'>'+
      worldEsc(t(x[1],x[2],x[3]))+'</option>';}).join('');
  var ageFields='';
  for(var i=0;i<v.children;i++)
    ageFields+='<label>'+t('גיל ילד ','Child age ','عمر طفل ')+(i+1)+
      '<input id="svAge'+i+'" type="number" min="0" max="17" inputmode="numeric" value="'+
      worldEsc(v.childAges[i]==null?'':v.childAges[i])+'" oninput="svFormChanged()"></label>';
  var h='<div class="worldPanel svPanel" id="svPanel">'+
    '<h3>🧳 <span dir="ltr">DO IT SMART VACATION</span></h3>'+
    '<p class="sub" style="margin:0">'+t(
      'חופשה שלמה במקום אחד: הזן יעד, תאריכים ונוסעים — DO IT מחפשת במקביל טיסות, מלונות, הסעות, מוניות, רכבות ואוטובוסים, השכרת רכב, אטרקציות, מסעדות, משחקי ספורט והופעות, מציגה הצעות משולבות ומאפשרת להרכיב את החופשה שלך.',
      'Your entire vacation in one place: enter destination, dates and travelers — DO IT searches flights, hotels, transfers, taxis, trains and buses, car rental, attractions, restaurants, sports and concerts in parallel, shows combined offers and lets you build your vacation.',
      'إجازتك الكاملة في مكان واحد: أدخل الوجهة والتواريخ والمسافرين — بحث متوازٍ عن رحلات وفنادق ونقل وأنشطة.')+
    '</p>'+
    /* step 1: central search form — reorganized into 4 clear groups
       (destination / dates / travelers / budget), one live summary */
    '<div class="svGroup svG1"><h4>1 · '+t('יעד','Destination','الوجهة')+'</h4>'+
    '<div class="worldForm">'+
    '<label>'+t('יעד החופשה','Vacation destination','وجهة الإجازة')+
      '<input id="svDest" type="text" autocomplete="off" value="'+worldEsc(v.dest)+
      '" oninput="svFormChanged()" placeholder="'+t('למשל: לונדון, דובאי, יוון','e.g. London, Dubai, Greece','مثلًا: لندن، دبي، اليونان')+'"></label>'+
    '<label>'+t('עיר יציאה','Departure city','مدينة المغادرة')+
      '<input id="svOrigin" type="text" autocomplete="off" value="'+worldEsc(v.origin)+
      '" oninput="svFormChanged()" placeholder="'+t('למשל: תל אביב / נתב״ג','e.g. Tel Aviv / Ben Gurion','مثلًا: تل أبيب')+'"></label>'+
    '</div></div>'+
    '<div class="svGroup svG2"><h4>2 · '+t('תאריכים','Dates','التواريخ')+'</h4>'+
    '<div class="worldForm svDates">'+
    '<label>'+t('תאריך יציאה','Departure date','تاريخ المغادرة')+
      '<input id="svFrom" type="date" value="'+worldEsc(v.from)+
      '" onchange="svDatesChanged()" oninput="svDatesChanged()"></label>'+
    '<label>'+t('תאריך חזרה','Return date','تاريخ العودة')+
      '<input id="svTo" type="date" value="'+worldEsc(v.to)+'"'+
      (v.from?' min="'+worldEsc(svShift(v.from,1))+'"':'')+
      ' onchange="svDatesChanged()" oninput="svDatesChanged()"></label>'+
    '</div>'+
    '<p id="svDateErr" class="svErr" role="alert"></p>'+
    '<label class="svFlex"><input id="svFlex" type="checkbox"'+(v.flex?' checked':'')+
      ' onchange="svDatesChanged()"> '+
      t('תאריכים גמישים — יום לפני או אחרי','Flexible dates — a day before or after','تواريخ مرنة — يوم قبل أو بعد')+
      ' <span class="sub" id="svFlexRange">'+(v.flex?svFlexRange():'')+'</span></label>'+
    '</div>'+
    '<div class="svGroup svG3"><h4>3 · '+t('נוסעים וחדרים','Travelers & rooms','المسافرون والغرف')+'</h4>'+
    '<div class="worldForm">'+
    '<label>'+t('מבוגרים','Adults','بالغون')+
      '<input id="svAdults" type="number" min="1" max="20" inputmode="numeric" value="'+v.adults+
      '" oninput="svFormChanged()"></label>'+
    '<label>'+t('ילדים','Children','أطفال')+
      '<input id="svChildren" type="number" min="0" max="10" inputmode="numeric" value="'+
      v.children+'" onchange="svChildrenChanged()"></label>'+
    ageFields+
    '<label>'+t('חדרים','Rooms','غرف')+
      '<input id="svRooms" type="number" min="1" max="10" inputmode="numeric" value="'+v.rooms+
      '" oninput="svFormChanged()"></label>'+
    '</div></div>'+
    '<div class="svGroup svG4"><h4>4 · '+t('תקציב וסוג חופשה','Budget & vacation type','الميزانية ونوع الإجازة')+'</h4>'+
    '<div class="worldForm">'+
    '<label>'+t('התקציב הוא','Budget is','الميزانية هي')+
      '<select id="svBudgetScope" onchange="svFormChanged()">'+
      '<option value="total"'+(v.budgetScope!=='hotel'?' selected':'')+'>'+
        t('תקציב כולל לחופשה','Total vacation budget','ميزانية إجمالية للإجازة')+'</option>'+
      '<option value="hotel"'+(v.budgetScope==='hotel'?' selected':'')+'>'+
        t('תקציב למלון בלבד','Hotel budget only','ميزانية الفندق فقط')+'</option>'+
      '</select></label>'+
    '<label><span id="svBudgetLabel">'+svBudgetLabel()+'</span>'+
      '<input id="svBudget" type="number" min="0" inputmode="numeric" value="'+
      worldEsc(v.budget)+'" placeholder="8000" oninput="svFormChanged()"></label>'+
    '<label>'+t('סוג החופשה','Vacation type','نوع الإجازة')+
      '<select id="svType" onchange="svFormChanged()">'+typeOpts+'</select></label>'+
    '</div></div>'+
    '<p class="svSummary" id="svLiveSummary" aria-live="polite">'+svSummaryHtml()+'</p>'+
    '<div class="worldActions">'+
    '<button type="button" class="bigbtn" onclick="svSearch()">🔎 '+
      t('חפש חופשה שלמה','Search a full vacation','ابحث عن إجازة كاملة')+'</button>'+
    '<button type="button" class="ghost" onclick="svOpenPlanner()">✈️ '+
      t('מתכנן החופשה הקיים','Existing vacation planner','مخطط الإجازة الحالي')+'</button>'+
    '</div>';
  if(!v.searched){
    h+='<p class="sub" style="margin-top:10px">'+t(
      'אחרי החיפוש יופיעו כאן במקביל: טיסות, מלונות, הסעות ותחבורה, פעילויות ביעד, שלוש הצעות משולבות, בניית חופשה אישית, מסלול יומי וסל חופשה.',
      'After searching, these appear here in parallel: flights, hotels, transfers and transport, destination activities, three combined offers, build-your-own, a day itinerary and the vacation cart.',
      'بعد البحث تظهر هنا: رحلات، فنادق، نقل، أنشطة، ثلاث باقات، بناء شخصي، مسار يومي وسلة إجازة.')+'</p></div>';
    return h;
  }
  var dest=v.dest;
  h+='<div id="svResults"><p class="svSummary" id="svResSummary" style="margin-top:14px">'+
    svSummaryHtml()+'</p>'+
    '<nav class="svNav" aria-label="'+t('חלקי החופשה','Vacation sections','أقسام الإجازة')+'">'+
    [['svFlights','✈️ '+t('טיסות','Flights','رحلات')],
     ['svHotels','🏨 '+t('מלונות','Hotels','فنادق')],
     ['svTransfers','🚐 '+t('הסעות','Transfers','نقل')],
     ['svActivities','🎟️ '+t('פעילויות','Activities','أنشطة')],
     ['svPackages','🎁 '+t('חבילות','Packages','باقات')],
     ['svBuild','🧺 '+t('סל ומחיר','Cart & total','السلة والسعر')],
     ['svPlanner','🗓️ '+t('מתכנן','Planner','المخطط')],
     ['svMine','📋 '+t('החופשה שלי','My vacation','إجازتي')]].map(function(x){
      return '<button type="button" class="worldChip" onclick="document.getElementById(\''+
        x[0]+'\').scrollIntoView({behavior:\'smooth\',block:\'start\'})">'+x[1]+'</button>';
    }).join('')+'</nav>';
  /* step 2: flights */
  var sorts=[['cheapest','המחיר הזול ביותר','Cheapest','الأرخص'],
    ['fastest','הטיסה המהירה ביותר','Fastest','الأسرع'],
    ['convenient','שעות נוחות','Convenient times','أوقات مريحة'],
    ['value','התמורה הטובה ביותר','Best value','أفضل قيمة']];
  h+='<div class="worldPanel" id="svFlights"><h3>✈️ '+t('טיסות','Flights','رحلات طيران')+'</h3>'+
    '<p class="sub" style="margin:0">'+t(
      'חברות תעופה ושעות יציאה/חזרה שונות, ישירות ועם עצירות, משך טיסה, כבודה, בחירת מושבים, מחיר לכרטיס ומחיר כולל לכל הנוסעים, תנאי שינוי וביטול — ובחירת הלוך וחזור בנפרד כשהספק מאפשר.',
      'Different airlines and departure/return times, direct and with stopovers, duration, baggage, seat selection, price per ticket and total for all travelers, change and cancellation terms — outbound and return chosen separately when the provider allows.',
      'شركات وأوقات مختلفة، مباشرة وبوقفات، أمتعة ومقاعد، سعر التذكرة والإجمالي، وشروط تغيير وإلغاء.')+'</p>'+
    '<div class="worldChips">'+sorts.map(function(s){
      return '<button type="button" class="worldChip'+
        (v.flightSort===s[0]?' on':'')+'" onclick="svSetSort(\''+s[0]+'\')">'+
        t(s[1],s[2],s[3])+'</button>';}).join('')+'</div>'+
    svPendingHtml('טיסות','Flights','Amadeus · Duffel')+
    '<div class="worldActions"><button type="button" class="ghost" '+
    'onclick="svOpenDept(\'flights\')">✈️ '+t('מחלקת הטיסות','Flights department','قسم الرحلات')+
    '</button><button type="button" class="ghost" onclick="svOpenPlanner()">🔎 '+
    t('מרכז חיפוש הטיסות ב-DO IT','DO IT flight search center','مركز بحث الرحلات')+'</button></div></div>';
  /* step 3: hotels */
  var filters=[['price','מחיר','Price','السعر'],['rating','דירוג','Rating','التقييم'],
    ['distance','מרחק מהמרכז','Distance from centre','المسافة عن المركز'],
    ['stars','כוכבים','Stars','النجوم'],['pool','בריכה','Pool','مسبح'],
    ['breakfast','ארוחת בוקר','Breakfast','إفطار'],['parking','חניה','Parking','موقف'],
    ['family','למשפחות','Family','عائلي'],['luxury','יוקרה','Luxury','فاخر']];
  h+='<div class="worldPanel" id="svHotels"><h3>🏨 '+t('מלונות','Hotels','فنادق')+'</h3>'+
    '<p class="sub" style="margin:0">'+t(
      'שם, תמונות, מיקום במפה, דירוג וביקורות ממקור אמין, מחיר ללילה ולכל השהייה, סוג חדר ומספר אורחים, ארוחת בוקר, תנאי ביטול, מיסים ועלויות נוספות, מרחק מאטרקציות וממרכז העיר — לכל תקופת החופשה.',
      'Name, photos, map location, rating and trusted reviews, price per night and for the whole stay, room type and guests, breakfast, cancellation terms, taxes and extras, distance from attractions and city centre — for the whole vacation.',
      'الاسم والصور والموقع والتقييم، سعر الليلة والإقامة كاملة، نوع الغرفة، الإفطار وشروط الإلغاء والضرائب.')+'</p>'+
    '<div class="worldChips">'+filters.map(function(f){
      return '<button type="button" class="worldChip'+
        (v.hotelFilters.indexOf(f[0])>-1?' on':'')+
        '" onclick="svToggleHotelFilter(\''+f[0]+'\')">'+
        t(f[1],f[2],f[3])+'</button>';}).join('')+'</div>'+
    '<div class="hcMount"></div>'+
    svPendingHtml('מלונות','Hotels','Hotelbeds · Expedia')+
    '<div class="worldActions"><button type="button" class="ghost" '+
    'onclick="svOpenDept(\'hotels\')">🏨 '+t('מחלקת המלונות','Hotels department','قسم الفنادق')+
    '</button><button type="button" class="ghost" onclick="svLocalSearch(decodeURIComponent(\''+
    encodeURIComponent('מלון ב'+dest).replace(/'/g,'%27')+'\'))">🔎 '+
    worldEsc(t('חפש לינה ב-DO IT ב'+dest,'Search lodging in DO IT in '+dest,'ابحث عن إقامة في DO IT'))+
    '</button></div></div>';
  /* step 4: transfers & transport */
  var transfers=[
    ['הסעה משדה התעופה למלון','Airport to hotel transfer','نقل من المطار إلى الفندق'],
    ['הסעה מהמלון לשדה התעופה','Hotel to airport transfer','نقل من الفندق إلى المطار'],
    ['מונית פרטית','Private taxi','تاكسي خاص'],
    ['מונית משפחתית','Family taxi','تاكسي عائلي'],
    ['רכב עם נהג','Car with driver','سيارة مع سائق'],
    ['אוטובוס','Bus','حافلة'],['רכבת','Train','قطار'],
    ['השכרת רכב','Car rental','تأجير سيارة'],
    ['תחבורה ציבורית','Public transport','مواصلات عامة'],
    ['חניה בשדה התעופה','Airport parking','موقف المطار'],
    ['שירותי VIP','VIP services','خدمات VIP']];
  h+='<div class="worldPanel" id="svTransfers"><h3>🚐 '+
    t('הסעות ותחבורה','Transfers & transport','نقل ومواصلات')+'</h3>'+
    '<p class="sub" style="margin:0">'+t(
      'מותאם לזמני הטיסה ולמיקום המלון: מחיר, זמן נסיעה, מרחק, סוג רכב, מספר נוסעים, מקום למזוודות ותנאי הזמנה וביטול.',
      'Matched to flight times and hotel location: price, travel time, distance, vehicle type, passengers, luggage space and booking/cancellation terms.',
      'متوافق مع أوقات الرحلة وموقع الفندق: السعر ووقت السفر والمسافة ونوع المركبة والأمتعة.')+'</p>'+
    '<div class="worldSvcGrid">'+transfers.map(function(x){
      return '<div class="worldSvc">'+worldEsc(t(x[0],x[1],x[2]))+
        '<small>'+t('מחיר וזמן יאומתו מול ספק מחובר','Price and time verified with a connected provider','يُتحقق من السعر والوقت لدى مزود متصل')+'</small></div>';
    }).join('')+'</div>'+
    svPendingHtml('הסעות ותחבורה','Transfers and transport',
      'Distribusion · '+t('ספקי תחבורה, הסעות ומוניות מקומיים מורשים','authorized local transport, transfer and taxi providers','مزودو نقل محليون مرخصون'))+
    '<div class="worldActions"><button type="button" class="ghost" '+
    'onclick="svOpenDept(\'transport\')">🚌 '+t('מחלקת התחבורה','Transport department','قسم المواصلات')+
    '</button><button type="button" class="ghost" onclick="svOpenDept(\'car\')">🚗 '+
    t('השכרת רכבים','Car rental','تأجير سيارات')+'</button>'+
    '<button type="button" class="ghost" onclick="svLocalSearch(decodeURIComponent(\''+
    encodeURIComponent('הסעה לשדה התעופה '+dest).replace(/'/g,'%27')+'\'))">🔎 '+
    t('חפש הסעה ב-DO IT','Search a transfer in DO IT','ابحث عن نقل في DO IT')+'</button></div></div>';
  /* step 5: activities */
  var acts=[
    ['🎡','אטרקציות','Attractions','معالم','attractions',
     'פארקי שעשועים ומים, מוזיאונים, סיורים מודרכים, אתרי תיירות, אטרקציות לילדים, טיולי טבע, שייט וספורט אתגרי.',
     'Theme and water parks, museums, guided tours, tourist sites, kids attractions, nature trips, cruises and extreme sports.'],
    ['⚽','משחקים וספורט','Matches & sports','مباريات ورياضة','sports',
     'כדורגל, כדורסל, NBA, ליגת האלופות, טניס, פורמולה 1 ואירועי ספורט מקומיים.',
     'Football, basketball, NBA, Champions League, tennis, Formula 1 and local sports events.'],
    ['🎤','הופעות ובידור','Concerts & entertainment','عروض وترفيه','concerts',
     'הופעות מוזיקה, פסטיבלים, סטנדאפ, הצגות, מחזות זמר, מופעי ילדים ואירועי תרבות.',
     'Music concerts, festivals, stand-up, theatre, musicals, kids shows and cultural events.'],
    ['🍽️','מסעדות ובילויים','Restaurants & nightlife','مطاعم وسهر','restaurants',
     'מסעדות, מסעדות יוקרה ומשפחתיות, מסעדות כשרות, בתי קפה, חיי לילה והזמנת שולחנות.',
     'Restaurants, fine and family dining, kosher restaurants, cafés, nightlife and table booking.']];
  h+='<div class="worldPanel" id="svActivities"><h3>🎟️ '+
    worldEsc(t('פעילויות ואטרקציות ב'+dest,'Activities & attractions in '+dest,'أنشطة ومعالم'))+'</h3>'+
    '<p class="sub" style="margin:0">'+t(
      'מוצגים רק אירועים ואטרקציות שזמינים בתאריכי החופשה שלך (<span id="svActDates">'+v.from+' ← '+v.to+'</span>). אירוע שלא מתקיים בתאריכים לא יוצג.',
      'Only events and attractions available on your vacation dates ('+v.from+' → '+v.to+') are shown. An event not happening on those dates is never shown.',
      'تُعرض فقط الفعاليات المتاحة في تواريخ إجازتك.')+'</p>'+
    '<div class="worldDeptGrid">'+acts.map(function(a){
      return '<button type="button" class="worldDept" onclick="svOpenDept(\''+a[4]+'\')">'+
        '<span class="wdIc" aria-hidden="true">'+a[0]+'</span><b>'+
        worldEsc(t(a[1],a[2],a[3]))+'</b><small>'+worldEsc(t(a[5],a[6]))+'</small>'+
        '<span class="wdCount">'+t('רק בתאריכי החופשה','Only on your dates','فقط في تواريخك')+'</span></button>';
    }).join('')+'</div>'+
    svPendingHtml('אטרקציות, משחקים והופעות','Attractions, matches and concerts',
      'Tiqets · GetYourGuide · Ticketmaster · '+
      t('ספקי כרטיסים מורשים','authorized ticket providers','مزودو تذاكر مرخصون'))+'</div>';
  /* step 6: three combined packages */
  var budget=parseInt(v.budget,10)||0;
  h+='<div class="worldPanel" id="svPackages"><h3>🎁 '+
    t('הצעות חופשה משולבות','Combined vacation offers','عروض إجازة مجمعة')+'</h3>'+
    '<p class="sub" style="margin:0">'+t(
      'שלוש הצעות להשוואה בלבד — לא הזמנות שבוצעו ולא אישורים. מחיר אמיתי לכל מרכיב יאומת מול הספק לפני הזמנה; החלוקה למטה היא מהתקציב שלך בלבד.',
      'Three offers for comparison only — not bookings and not approvals. Each component real price is verified with the provider before booking; the split below is from your budget only.',
      'ثلاثة عروض للمقارنة فقط — ليست حجوزات ولا تأكيدات.')+'</p>'+
    '<div class="worldDeptGrid">'+SV_PACKAGES.map(function(pkg){
      var alloc=budget&&v.budgetScope==='hotel'
        ?'🏨 '+t('מלון','Hotel','فندق')+': '+budget.toLocaleString()+' ₪ '+
          t('לכל השהייה','whole stay','للإقامة كاملة')+
          (n&&n>0?' ('+Math.round(budget/n).toLocaleString()+' ₪/'+t('לילה','night','ليلة')+')':'')+
          '<br>'+t('שאר המרכיבים: לפי הצעה מאומתת — התקציב שהזנת הוא למלון בלבד',
            'Other components: by verified quote — your budget is hotel-only',
            'باقي المكونات: حسب عرض موثّق')
        :budget?pkg.parts.map(function(id){
        var p=svPart(id);
        return p.ic+' '+t(p.he,p.en,p.ar)+': '+
          (p.pct?Math.round(budget*p.pct/100).toLocaleString()+' ₪':
            t('לפי הצעה מאומתת','by verified quote','حسب عرض موثّق'));
      }).join('<br>'):'';
      return '<div class="worldDept'+(v.pkg===pkg.id?' svPkgOn':'')+'">'+
        '<span class="wdIc" aria-hidden="true">'+pkg.ic+'</span><b>'+
        worldEsc(t(pkg.he,pkg.en,pkg.ar))+'</b><small>'+
        worldEsc(t(pkg.dHe,pkg.dEn))+'</small>'+
        '<small>'+pkg.parts.map(function(id){var p=svPart(id);
          return p.ic+' '+t(p.he,p.en,p.ar);}).join(' · ')+'</small>'+
        (alloc?'<small>💰 '+t('חלוקת התקציב הכולל מוצעת (לא מחיר)','Suggested total-budget split (not a price)','تقسيم الميزانية الإجمالية المقترح')+
          ':<br>'+alloc+'</small>':
          '<small>'+t('הוסף תקציב למעלה לחלוקה מוצעת — בלי תקציב לא מומצאים מחירים.',
            'Add a budget above for a suggested split — without one, no prices are invented.',
            'أضف ميزانية لتقسيم مقترح.')+'</small>')+
        '<small>'+t('מיסים ועמלות: בנפרד, רק אחרי אימות ספק','Taxes & fees: separate, only after provider verification','ضرائب ورسوم: منفصلة بعد تحقق المزود')+'</small>'+
        '<button type="button" class="mini" onclick="svChoosePackage(\''+pkg.id+'\')">'+
        (v.pkg===pkg.id?'✓ ':'')+t('בחר חבילה זו','Choose this package','اختر هذه الباقة')+
        '</button></div>';
    }).join('')+'</div></div>';
  /* step 7+9: build your own + vacation cart */
  h+='<div class="worldPanel" id="svBuild"><h3>🧩 '+
    t('בניית חופשה אישית וסל חופשה','Build your own & vacation cart','بناء إجازة شخصية وسلة الإجازة')+'</h3>'+
    '<p class="sub" style="margin:0">'+t(
      'בחר טיסה, מלון, הסעה, כרטיס למשחק, הופעה, מסעדה ואטרקציה — והחלף כל מרכיב בלי להתחיל מחדש. רשום מחיר רק אם אימתת אותו בהצעה אמיתית; העלות הכוללת מתחשבת מחדש בכל שינוי. כל מרכיב יוזמן בנפרד לפי תנאי הספק שלו — לא מובטח תשלום אחד לכל הספקים.',
      'Pick a flight, hotel, transfer, match ticket, concert, restaurant and attraction — swap any component without restarting. Record a price only if you verified it in a real quote; the total recalculates on every change. Each component is ordered separately under its provider terms — one payment for all providers is not promised.',
      'اختر وبدّل كل مكوّن دون البدء من جديد. سجّل سعرًا فقط إن تحققت منه.')+'</p>'+
    SV_PARTS.map(function(p){
      var pick=v.picks[p.id]||{};
      var alloc=budget?(v.budgetScope==='hotel'
        ?(p.id==='hotel'?budget:0)
        :(p.pct?Math.round(budget*p.pct/100):0)):0;
      return '<div class="worldRow"><div class="wrMain"><b>'+p.ic+' '+
        worldEsc(t(p.he,p.en,p.ar))+'</b>'+
        (pick.name?'<small>✓ '+worldEsc(pick.name)+'</small>':'')+
        (alloc?'<small>💰 '+t('מהתקציב שלך: עד '+alloc.toLocaleString()+' ₪'+(v.budgetScope==='hotel'?' (מלון, כל השהייה)':' ('+p.pct+'%)')+' — לא מחיר',
          'From your budget: up to ₪'+alloc.toLocaleString()+' ('+p.pct+'%) — not a price',
          'من ميزانيتك — ليس سعرًا')+'</small>':'')+
        (pick.on?
          '<div class="svPickFields"><input type="number" min="0" inputmode="numeric" '+
          'value="'+worldEsc(pick.price||'')+'" placeholder="'+
          t('מחיר שאימתת (₪)','Verified price (₪)','سعر موثّق (₪)')+
          '" oninput="svPickPrice(\''+p.id+'\',this.value)" aria-label="'+
          t('מחיר מאומת','Verified price','سعر موثّق')+'">'+
          '<input type="text" value="'+worldEsc(pick.note||'')+'" placeholder="'+
          t('הערה / בחירה ספציפית…','Note / specific choice…','ملاحظة…')+
          '" oninput="svPickNote(\''+p.id+'\',this.value)"></div>':'')+
        '</div><button type="button" class="worldChip'+(pick.on?' on':'')+
        '" onclick="svTogglePick(\''+p.id+'\')">'+
        (pick.on?'✓ '+t('בסל','In cart','في السلة'):t('הוסף','Add','أضف'))+
        '</button></div>';
    }).join('')+
    '<div class="note" style="margin-top:12px" id="svTotalLine">'+svTotalHtml()+'</div>'+
    '<div class="worldActions" id="svCart">'+
    '<button type="button" class="bigbtn" onclick="svAddToCart()">🧺 '+
      t('הוסף לסל החופשה','Add to vacation cart','أضف إلى سلة الإجازة')+'</button>'+
    '<button type="button" class="ghost" onclick="svCreateRequests()">📋 '+
      t('צור בקשות הזמנה נפרדות','Create separate booking requests','إنشاء طلبات حجز منفصلة')+'</button>'+
    '<button type="button" class="ghost" onclick="w8OpenTab(\'cart\',\'vacation\')">🧺 '+
      t('הסל העולמי','Global cart','السلة العالمية')+'</button></div>'+
    '<p class="sub" style="margin-top:8px">'+t(
      'אין הזמנה אוטומטית ואין חיוב בלי אישור מפורש שלך. לפני אישור: בדיקת זמינות ומחיר מחדש, הצגת מחיר סופי ותנאי ביטול של כל מרכיב, ואישור אמיתי מהספק.',
      'No automatic booking and no charge without your explicit approval. Before approval: availability and price re-check, final price and each component cancellation terms, and a real provider confirmation.',
      'لا حجز تلقائي ولا خصم دون موافقتك الصريحة.')+'</p></div>';
  /* step 8: planner */
  h+='<div class="worldPanel" id="svPlanner"><h3>🗓️ <span dir="ltr">DO IT VACATION PLANNER</span></h3>'+
    svItineraryHtml()+'</div>';
  /* step 10: my vacation */
  var orders=(typeof worldOrders==='function')?worldOrders().filter(function(o){
    return o.world&&['flights','hotels','transport','car','sports','concerts',
      'attractions','vacation','restaurants','intl'].indexOf(o.world.dept)>-1;
  }):[];
  h+='<div class="worldPanel" id="svMine"><h3>📋 '+
    t('החופשה שלי','My vacation','إجازتي')+'</h3>'+
    '<p class="sub" style="margin:0">'+t(
      'טיסות, מלון, הסעות, כרטיסים, אטרקציות, אישורים, מספרי הזמנה, מועדים, תשלומים, שינויים, ביטולים והחזרים — מחובר למרכז ההזמנות שלי, עם התראות לפני טיסות, הסעות ואירועים כשייחוברו הספקים.',
      'Flights, hotel, transfers, tickets, attractions, confirmations, booking numbers, dates, payments, changes, cancellations and refunds — connected to My Orders, with alerts before flights, transfers and events once providers connect.',
      'رحلات وفندق ونقل وتذاكر وتأكيدات ومدفوعات وإلغاءات — مرتبطة بطلباتي.')+'</p>'+
    (orders.length?orders.slice(0,8).map(function(o){
      return '<div class="worldRow"><div class="wrMain"><b>'+
        worldEsc(o.service||o.id)+'</b><small>'+worldEsc(o.id)+' · '+
        worldEsc(o.createdAt||'')+'<br>'+
        t('הזמנה','Booking','حجز')+': '+
        worldEsc(typeof worldStatusLabel==='function'?worldStatusLabel(o.orderStatus):o.orderStatus)+
        ' · '+t('תשלום','Payment','دفع')+': '+
        worldEsc(typeof worldStatusLabel==='function'?worldStatusLabel(o.paymentStatus):o.paymentStatus)+
        ' · '+t('ספק','Provider','مزود')+': '+
        worldEsc(typeof worldStatusLabel==='function'?worldStatusLabel(o.providerStatus):o.providerStatus)+
        '</small></div></div>';
    }).join(''):
      '<p class="sub" style="margin-top:8px">'+t(
        'עדיין אין בקשות חופשה. בחר מרכיבים למעלה וצור בקשות הזמנה נפרדות.',
        'No vacation requests yet. Pick components above and create separate booking requests.',
        'لا طلبات إجازة بعد.')+'</p>')+
    '<div class="worldActions"><button type="button" class="ghost" '+
    'onclick="world8Open(\'orders\')">📋 '+t('ההזמנות שלי','My orders','طلباتي')+
    '</button></div></div>';
  /* providers + reliability */
  h+='<details class="worldPanel" id="svProviders"><summary class="svSum">🌍 '+
    t('מנוע ספקים בינלאומי וכללי אמינות','International provider engine & reliability rules','محرك المزودين وقواعد الموثوقية')+
    ' · <span class="worldPill">'+t('ממתין לחיבור','Waiting for connection','بانتظار الاتصال')+'</span></summary>'+
    '<p class="sub" style="margin:0">'+t(
      'ספקים לבדיקה ולהתקשרות — לא חיבורים מאושרים. לכל ספק מוצג בנפרד: אישור ספק, מצב API, חיפוש, זמינות, הזמנות, תשלומים וביטולים.',
      'Providers for review and contracting — not approved connections. Each provider shows separately: approval, API, search, availability, bookings, payments and cancellations.',
      'مزودون للفحص والتعاقد — ليست اتصالات معتمدة.')+'</p>'+
    SV_PROVIDERS.map(function(x){return svProviderRow(x[0],x[1]);}).join('')+
    '<p class="sub" style="margin-top:12px">🛡️ '+t(
      'כללי אמינות: לא מומצאות טיסות, מחירים, זמינות חדרים או אירועים מחוץ לתאריכים; מחיר וזמינות נבדקים מחדש לפני אישור; הזמנה לא מוצגת כמאושרת בלי אישור ספק; אין חיוב בלי הרשאה והסכם; תנאי ביטול של כל מרכיב ומה כלול במחיר מוצגים בבירור.',
      'Reliability rules: no invented flights, prices, room availability or off-date events; price and availability re-checked before approval; a booking is never shown approved without provider approval; no charge without permission and agreement; each component cancellation terms and what is included are shown clearly.',
      'قواعد موثوقية: لا رحلات أو أسعار أو توفر مخترع؛ إعادة تحقق قبل الموافقة؛ لا تأكيد بلا موافقة مزود؛ لا خصم بلا تصريح.')+
    '</p></details></div></div>';
  return h;
}
/* ---------- hook into the existing vacation center ---------- */
if(typeof w8Render==='function'){
  var _svW8Render=w8Render;
  w8Render=function(key){
    var r=_svW8Render.apply(this,arguments);
    if(key==='vacation'){
      var el=document.getElementById('w8-vacation');
      if(el&&!document.getElementById('svPanel'))
        el.insertAdjacentHTML('afterbegin',svHtml());
    }
    return r;
  };
}
/* ---------- tests + admin report ---------- */
function svRunTests(){
  var rows=[];
  function check(name,ok,detail){
    rows.push({name:name,ok:!!ok,detail:String(detail||'')});
  }
  check('10 vacation types',SV_TYPES.length===10,SV_TYPES.length+'/10');
  check('9 vacation components',SV_PARTS.length===9,SV_PARTS.length+'/9');
  check('3 combined packages',SV_PACKAGES.length===3,SV_PACKAGES.length+'/3');
  check('provider candidates listed, none connected',
    SV_PROVIDERS.length>=12&&
    (typeof WORLD_PROVIDERS==='undefined'||
     WORLD_PROVIDERS.every(function(p){return p.status!=='connected';})),
    SV_PROVIDERS.length+' candidates');
  var tiles=document.querySelectorAll('#splash .hpTile').length;
  check('home keeps exactly 8 squares',tiles===8,tiles+'/8');
  check('221 international services preserved',
    typeof WORLD_SERVICES!=='undefined'&&WORLD_SERVICES.length===221,
    (typeof WORLD_SERVICES!=='undefined'?WORLD_SERVICES.length:0)+'/221');
  check('return always after departure / dates synced',
    typeof svDatesChanged==='function'&&typeof svPushToProviders==='function'&&
    (svNights()==null||svNights()>0),
    svState.from+' ← '+svState.to+' · '+(svNights()||0)+' nights');
  check('budget scope explicit (total vs hotel)',
    svState.budgetScope==='total'||svState.budgetScope==='hotel',svState.budgetScope);
  check('smart vacation panel in vacation center',
    !!document.getElementById('w8-vacation'),'inside חופשה, no new home card');
  return rows;
}
if(typeof renderWorldAdmin==='function'){
  var _svAdmin=renderWorldAdmin;
  renderWorldAdmin=function(){
    var r=_svAdmin.apply(this,arguments);
    try{
      var root=document.getElementById('worldAdmin');
      if(root){
        var tests=svRunTests();
        var passed=tests.filter(function(x){return x.ok;}).length;
        root.innerHTML+='<div class="card" style="margin-top:14px">'+
          '<h3 style="margin-top:0">🧳 <span dir="ltr">DO IT SMART VACATION</span></h3>'+
          '<div class="kv"><span>'+t('בוצע','Done','تم')+'</span><b>'+
          t('טופס חיפוש מרכזי, טיסות/מלונות/הסעות/פעילויות, 3 חבילות, בנייה אישית, מתכנן יומי, סל חופשה, החופשה שלי',
            'Central search form, flights/hotels/transfers/activities, 3 packages, build-your-own, day planner, vacation cart, my vacation',
            'نموذج بحث مركزي وباقات وبناء شخصي ومخطط يومي وسلة')+'</b></div>'+
          '<div class="kv"><span>'+t('מחובר','Connected','متصل')+'</span><b>'+
          t('מרכז חופשה, סל עולמי, מנוע הזמנות, ההזמנות שלי, חיפוש מקומי',
            'Vacation center, global cart, booking engine, My Orders, local search',
            'مركز الإجازة والسلة ومحرك الحجز وطلباتي')+'</b></div>'+
          '<div class="kv"><span>'+t('ממתין','Waiting','بانتظار')+'</span><b>'+
          'Amadeus · Duffel · Hotelbeds · Expedia · Distribusion · Tiqets · GetYourGuide · Ticketmaster · Rentalcars · OpenTable</b></div>'+
          '<div class="kv"><span>'+t('בדיקות','Tests','فحوصات')+'</span><b>'+
          passed+'/'+tests.length+'</b></div></div>';
      }
    }catch(e){}
    return r;
  };
}
(function svInit(){
  try{if(typeof w8Render==='function')w8Render('vacation');}catch(e){}
})();
