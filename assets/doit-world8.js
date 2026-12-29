/* ===== DO IT WORLD inside the 8 home cards (29.12.2026) =====
   Owner structure update: every DO IT WORLD / MOVE service lives
   inside the existing eight home centers — no new home cards, the
   eight squares keep their exact structure. DO IT WORLD stays the
   central engine (departments, services, providers, cart, orders,
   admin); the user experience runs through the eight centers:
     בריאות      health + medical/travel insurance
     בעלי מקצוע  home services, roadside help, repairs, education
     Raider      transport, taxis, cars, parking, tolls, charging
     אוכל מהיר   restaurants & food
     החשבון שלי  profile & payments
     ההזמנות שלי every order from every department + global cart
     קניות       international shopping stores
     חופשה       flights, hotels, tickets, attractions, cruises,
                 vacation packages, business/events, intl services
   Every one of the 16 WORLD departments and 18 MOVE departments is
   assigned to exactly one center — nothing deleted, nothing
   duplicated, all 221 international services preserved. */
var W8_CENTERS=[
 {key:'food',ic:'🍔',he:'אוכל מהיר',en:'Fast food',ar:'وجبات سريعة',
  dHe:'מסעדות ואוכל — קרוב אליך ובעולם: הזמנת שולחנות, מסעדות יוקרה ומקומיות, בתי קפה, משלוחים וחוויות קולינריות.',
  dEn:'Restaurants & food — near you and worldwide: table booking, fine and local dining, cafes, delivery and culinary experiences.',
  world:['restaurants'],move:['mv-restaurants'],
  quick:['אוכל מהיר','fast food','وجبات سريعة'],
  quickHe:'🍔 אוכל מהיר קרוב אליי',quickEn:'🍔 Fast food near me'},
 {key:'raider',ic:'🚗',he:'Raider',en:'Raider',ar:'Raider',
  dHe:'תחבורה, מוניות, רכבים וטעינה: ניווט Raider, הסעות, השכרת רכב, חניה חכמה, כבישי אגרה, דלק וטעינת רכבים חשמליים.',
  dEn:'Transport, taxis, cars and charging: Raider navigation, rides, car rental, smart parking, toll roads, fuel and EV charging.',
  world:['transport','car'],
  move:['mv-taxi','mv-car','mv-buses','mv-parking','mv-toll','mv-fuel']},
 {key:'pros',ic:'🔧',he:'בעלי מקצוע',en:'Professionals',ar:'مهنيون',
  dHe:'שירותי דרך, תיקונים וסיוע: שירותי בית, גרירה וחילוץ, חשמלאים ואינסטלטורים — וגם לימודים וקורסים מקצועיים.',
  dEn:'Roadside services, repairs and assistance: home services, towing and rescue, electricians and plumbers — plus education and professional courses.',
  world:['home','education'],move:['mv-roadside']},
 {key:'health',ic:'🏥',he:'בריאות',en:'Health',ar:'صحة',
  dHe:'שירותי בריאות וביטוח רפואי: רופאים ומרפאות, שיניים, ספא וכושר — וביטוחי נסיעות, רכב ורפואה בחו״ל ותקשורת.',
  dEn:'Health services and medical insurance: doctors and clinics, dental, spa and fitness — plus travel, car and overseas medical insurance and connectivity.',
  world:['health'],move:['mv-insurance'],
  quick:['רופא','doctor','طبيب'],
  quickHe:'🏥 רופא קרוב אליי',quickEn:'🏥 Doctor near me'},
 {key:'vacation',ic:'✈️',he:'חופשה',en:'Vacation',ar:'إجازة',
  dHe:'כל שירותי DO IT WORLD לנסיעות, תיירות ובילוי: טיסות, מלונות, כרטיסים למשחקים ולהופעות, אטרקציות, הפלגות, חבילות נופש, אירועים ושירותים בינלאומיים.',
  dEn:'All DO IT WORLD travel, tourism and entertainment: flights, hotels, sports and concert tickets, attractions, cruises, vacation packages, events and international services.',
  world:['flights','hotels','sports','concerts','attractions','cruises',
         'vacation','business','intl'],
  move:['mv-flights','mv-hotels','mv-sports','mv-concerts','mv-airport',
        'mv-cruises','mv-attractions','mv-smart'],
  quick:['תארגן לי חופשה','organize my vacation','نظّم لي إجازة'],
  quickHe:'🧳 תארגן לי חופשה',quickEn:'🧳 Organize my vacation'},
 {key:'shopping',ic:'🛍️',he:'קניות',en:'Shopping',ar:'تسوق',
  dHe:'כל חנויות הקניות הבינלאומיות: Amazon, AliExpress, Temu, SHEIN, אופנה, אלקטרוניקה ומשלוחים בינלאומיים — בתוך DO IT.',
  dEn:'All international shopping stores: Amazon, AliExpress, Temu, SHEIN, fashion, electronics and international shipping — inside DO IT.',
  world:['shopping'],move:[]},
 {key:'orders',ic:'📋',he:'ההזמנות שלי',en:'My orders',ar:'طلباتي',
  dHe:'כל ההזמנות מכל המחלקות במקום אחד: בקשות מקומיות, בקשות WORLD, הסל העולמי וסל הקניות — עם סטטוס נפרד להזמנה, תשלום, ספק, ביטול והחזר.',
  dEn:'Every order from every department in one place: local requests, WORLD requests, the global cart and the shopping cart — with separate booking, payment, provider, cancellation and refund statuses.',
  world:[],move:['mv-cart']},
 {key:'account',ic:'👤',he:'החשבון שלי',en:'My account',ar:'حسابي',
  dHe:'פרופיל ותשלומים: פרטי החשבון, מטבע ושפה, סטטוס תשלומים עולמי והסל העולמי — בלי שמירת פרטי כרטיס ובלי חיוב בלי אישור מפורש.',
  dEn:'Profile & payments: account details, currency and language, global payment status and the global cart — no card details stored, no charge without explicit approval.',
  world:[],move:[]}
];
var w8Ctx=null;      /* center the user came from into the WORLD engine */
var w8Q={};          /* per-center search text */

function w8Center(key){
  return W8_CENTERS.filter(function(c){return c.key===key;})[0]||null;
}
function w8Name(c){return t(c.he,c.en,c.ar);}
function w8DeptIds(c){return (c.world||[]).concat(c.move||[]);}
function w8Depts(c){
  var out=[];
  (c.world||[]).forEach(function(id){
    var d=(typeof worldDept==='function')?worldDept(id):null;
    if(d&&!d.move)out.push({d:d,kind:'world'});
  });
  (c.move||[]).forEach(function(id){
    var d=(typeof moveDept==='function')?moveDept(id):null;
    if(d)out.push({d:d,kind:'move'});
  });
  return out;
}
function w8ServiceCount(c){
  return w8Depts(c).reduce(function(a,x){return a+x.d.services.length;},0);
}
function w8CenterOrders(c){
  if(typeof worldOrders!=='function')return [];
  var ids=w8DeptIds(c);
  return worldOrders().filter(function(o){
    return o.world&&ids.indexOf(o.world.dept)>-1;
  });
}

/* ---------- navigation: the 8 squares open their centers ---------- */
function world8Open(key){
  var c=w8Center(key);if(!c)return;
  w8Ctx=key;
  if(typeof closeSplash==='function')closeSplash();
  w8Render(key);
  if(key==='food'||key==='health'||key==='vacation'){go(key);return;}
  if(key==='raider'){go('raider');return;}
  if(key==='pros'){go('services');return;}
  if(key==='shopping'){
    if(typeof openIsc==='function'){openIsc('');w8Render(key);}
    else go('market');
    return;
  }
  if(key==='orders'){
    if(typeof openOrders==='function')openOrders();else go('orders');
    w8Render(key);return;
  }
  if(key==='account'){go('profile');return;}
}
function w8OpenDept(kind,id,key){
  w8Ctx=key||w8Ctx;
  if(kind==='move'){
    worldState.tab='move';worldState.dept=null;worldState.svcN=null;
    moveState.dept=id;moveState.svcN=null;moveState.deptQ='';
  }else{
    worldState.tab='home';worldState.dept=id;worldState.svcN=null;
    worldState.deptQ='';
  }
  if(typeof closeSplash==='function')closeSplash();
  go('world');renderWorld();
  window.scrollTo({top:0,behavior:'smooth'});
}
function w8OpenSvc(n,key){
  w8Ctx=key||w8Ctx;
  var mv=(typeof moveSvc==='function')?moveSvc(n):null;
  if(mv){
    worldState.tab='move';worldState.dept=null;worldState.svcN=null;
    moveState.dept=mv.dept;moveState.svcN=n;
  }else{
    var s=(typeof worldSvc==='function')?worldSvc(n):null;
    if(!s)return;
    worldState.tab='home';worldState.dept=s.dept;worldState.svcN=n;
  }
  if(typeof closeSplash==='function')closeSplash();
  go('world');renderWorld();
  var p=document.getElementById(mv?'moveSvcPanel':'worldSvcPanel');
  if(p)p.scrollIntoView({behavior:'smooth',block:'start'});
  else window.scrollTo({top:0,behavior:'smooth'});
}
function w8OpenTab(tab,key){
  w8Ctx=key||w8Ctx;
  worldState.tab=tab;worldState.dept=null;worldState.svcN=null;
  if(typeof closeSplash==='function')closeSplash();
  go('world');renderWorld();
  window.scrollTo({top:0,behavior:'smooth'});
}
function w8Quick(key){
  var c=w8Center(key);if(!c||!c.quick)return;
  var ask=document.getElementById('ask');
  if(ask)ask.value=t(c.quick[0],c.quick[1],c.quick[2]);
  if(typeof closeSplash==='function')closeSplash();
  if(typeof doIt==='function')doIt();
}

/* ---------- center section rendering ---------- */
function w8DeptCard(x,key){
  var d=x.d;
  return '<button type="button" class="worldDept" onclick="w8OpenDept(\''+
    x.kind+'\',\''+d.id+'\',\''+key+'\')">'+
    '<span class="wdIc" aria-hidden="true">'+d.ic+'</span>'+
    '<b>'+worldEsc(worldDeptName(d))+'</b>'+
    '<small>'+worldEsc(t(d.dHe,d.dEn))+'</small>'+
    '<span class="wdCount">'+d.services.length+' '+
      t('שירותים','services','خدمات')+' · '+
      (x.kind==='move'?'MOVE':'WORLD')+'</span></button>';
}
function w8ProvidersHtml(c){
  var seen={},list=[];
  w8DeptIds(c).forEach(function(id){
    if(typeof worldDeptProviders!=='function')return;
    worldDeptProviders(id).forEach(function(p){
      if(!seen[p.name]){seen[p.name]=1;list.push(p);}
    });
  });
  if(!list.length)
    return '<p class="sub" style="margin:12px 0 0">🌍 '+
      t('ספקים בינלאומיים למרכז זה ממתינים להסכם, הרשאה ובדיקת API — אף ספק לא מוצג כמחובר לפני אימות.',
        'International providers for this center wait for an agreement, permission and API test — no provider is shown as connected before verification.',
        'المزودون الدوليون لهذا المركز بانتظار اتفاق وفحص API — لا مزود يظهر كمتصل قبل التحقق.')+'</p>';
  return '<p class="sub" style="margin:12px 0 0">🌍 '+
    t('ספקים במרכז (סטטוס אמיתי): ','Center providers (real status): ','مزودو المركز (حالة حقيقية): ')+
    list.map(function(p){
      return '<b>'+worldEsc(p.name)+'</b> — '+
        worldEsc(worldProviderStatus(p));
    }).join(' · ')+'</p>';
}
function w8SearchHtml(c){
  if(!w8Depts(c).length)return '';
  return '<form class="worldSearch" onsubmit="return w8SearchSubmit(event,\''+
    c.key+'\')"><input id="w8Q-'+c.key+'" type="search" value="'+
    worldEsc(w8Q[c.key]||'')+'" placeholder="'+
    t('חיפוש שירות ב'+c.he+'…','Search a service in '+c.en+'…',
      'ابحث عن خدمة…')+'" aria-label="'+
    t('חיפוש במרכז','Center search','بحث في المركز')+'">'+
    '<button type="submit" class="bigbtn" style="flex:0 0 auto">'+
    t('חיפוש','Search','ابحث')+'</button></form>'+
    '<div id="w8Res-'+c.key+'"></div>';
}
function w8SearchSubmit(e,key){
  e.preventDefault();
  var el=document.getElementById('w8Q-'+key);
  var q=el?el.value.trim():'';
  w8Q[key]=q;
  var box=document.getElementById('w8Res-'+key);
  if(!box)return false;
  var c=w8Center(key);
  if(!q){box.innerHTML='';return false;}
  var nq=(typeof worldNorm==='function')?worldNorm(q):q.toLowerCase();
  var hits=[];
  w8Depts(c).forEach(function(x){
    x.d.services.forEach(function(s){
      var hay=(typeof worldNorm==='function')
        ?worldNorm(s.he+' '+s.en+' '+x.d.he+' '+x.d.en)
        :(s.he+' '+s.en).toLowerCase();
      if(hay.indexOf(nq)>-1)hits.push({s:s,d:x.d});
    });
  });
  box.innerHTML='<h3 style="margin:12px 0 0">'+
    t('תוצאות','Results','النتائج')+' · '+hits.length+'</h3>'+
    (hits.length
      ?'<div class="worldSvcGrid">'+hits.slice(0,24).map(function(h){
          return '<button type="button" class="worldSvc" '+
            'onclick="w8OpenSvc('+h.s.n+',\''+key+'\')">'+
            worldEsc(worldSvcName(h.s))+'<small>'+h.d.ic+' '+
            worldEsc(worldDeptName(h.d))+'</small></button>';
        }).join('')+'</div>'
      :'<p class="sub">'+
        t('לא נמצא שירות תואם במרכז זה. נסה ניסוח אחר או בחר מחלקה למטה.',
          'No matching service in this center. Try other wording or pick a department below.',
          'لا خدمة مطابقة في هذا المركز.')+'</p>');
  return false;
}
function w8OrdersLineHtml(c){
  if(c.key==='orders'||c.key==='account')return '';
  var n=w8CenterOrders(c).length;
  return '<div class="worldActions"><button type="button" class="ghost" '+
    'onclick="world8Open(\'orders\')">📋 '+
    t('ההזמנות שלי במרכז זה','My orders in this center','طلباتي في هذا المركز')+
    (n?' ('+n+')':'')+'</button></div>';
}
function w8SectionHtml(c){
  var depts=w8Depts(c);
  var h='<div class="w8Head"><h2 style="margin:0">'+c.ic+' '+
    worldEsc(w8Name(c))+' <span class="w8WorldTag" dir="ltr">🌍 DO IT WORLD</span></h2>'+
    '<p class="sub" style="margin:6px 0 0">'+worldEsc(t(c.dHe,c.dEn))+'</p>';
  if(depts.length)
    h+='<p style="margin:10px 0 0"><span class="worldPill info">'+
      depts.length+' '+t('תתי-מחלקות','sub-departments','أقسام فرعية')+
      '</span> <span class="worldPill">'+w8ServiceCount(c)+' '+
      t('שירותים','services','خدمات')+'</span></p>';
  h+='</div>';
  if(c.quick)
    h+='<div class="worldActions"><button type="button" class="bigbtn" '+
      'onclick="w8Quick(\''+c.key+'\')">'+
      worldEsc(t(c.quickHe,c.quickEn))+'</button>'+
      (c.key==='vacation'
        ?'<button type="button" class="ghost" '+
          'onclick="w8OpenTab(\'smart\',\'vacation\')">🧳 '+
          t('תכנון נסיעה חכם','Smart Travel planner','مخطط سفر ذكي')+
          '</button>'
        :'')+'</div>';
  h+=w8SearchHtml(c);
  if(depts.length)
    h+='<div class="worldDeptGrid">'+depts.map(function(x){
      return w8DeptCard(x,c.key);
    }).join('')+'</div>';
  h+=w8ProvidersHtml(c);
  if(c.key==='orders'){
    h+='<div style="margin-top:14px">'+
      (typeof worldOrdersHtml==='function'?worldOrdersHtml():'')+
      '</div><div style="margin-top:14px">'+
      (typeof worldCartHtml==='function'?worldCartHtml():'')+'</div>';
  }
  if(c.key==='account'){
    var cartN=(typeof worldCartCount==='function')?worldCartCount():0;
    var ordN=(typeof worldOrders==='function')?worldOrders().length:0;
    h+='<div class="worldPanel" style="margin-top:14px"><h3>💳 '+
      t('תשלומים עולמיים','Global payments','مدفوعات عالمية')+'</h3>'+
      '<p class="sub" style="margin:0">'+
      t('סטטוס אמיתי: ספק תשלום בינלאומי עדיין לא מחובר. DO IT לא שומרת פרטי כרטיס, לא מחייבת בלי אישור מפורש, ומחיר סופי יוצג רק אחרי אימות מול ספק מורשה — במטבע שלך, עם מיסים ועמלות בנפרד.',
        'Real status: an international payment provider is not connected yet. DO IT stores no card details, charges nothing without explicit approval, and a final price appears only after verification with an authorized provider — in your currency, taxes and fees shown separately.',
        'الحالة الحقيقية: مزود دفع دولي غير متصل بعد. لا تُحفظ بيانات بطاقة ولا خصم بلا موافقة صريحة.')+
      '</p><div class="kv" style="margin-top:10px"><span>🧺 '+
      t('הסל העולמי','Global cart','السلة العالمية')+'</span><b>'+cartN+
      ' '+t('פריטים','items','عناصر')+'</b></div>'+
      '<div class="kv"><span>📋 '+
      t('בקשות WORLD','WORLD requests','طلبات WORLD')+'</span><b>'+ordN+
      '</b></div><div class="worldActions">'+
      '<button type="button" class="ghost" '+
      'onclick="w8OpenTab(\'cart\',\'account\')">🧺 '+
      t('פתח את הסל העולמי','Open the global cart','افتح السلة العالمية')+
      '</button><button type="button" class="ghost" '+
      'onclick="world8Open(\'orders\')">📋 '+
      t('כל ההזמנות שלי','All my orders','كل طلباتي')+'</button></div></div>';
  }
  h+=w8OrdersLineHtml(c);
  return h;
}
function w8Render(key){
  var c=w8Center(key);if(!c)return;
  var el=document.getElementById('w8-'+key);
  if(el)el.innerHTML=w8SectionHtml(c);
}
function w8RenderAll(){
  W8_CENTERS.forEach(function(c){w8Render(c.key);});
}

/* ---------- back-to-center bar inside the WORLD engine ---------- */
function w8BarHtml(){
  var c=w8Ctx?w8Center(w8Ctx):null;
  if(!c)return '';
  return '<div class="w8Bar" id="w8Bar"><button type="button" class="mini" '+
    'onclick="world8Open(\''+c.key+'\')">← '+
    t('חזרה ל'+c.he,'Back to '+c.en,'عودة إلى '+c.ar)+'</button>'+
    '<span class="sub" style="margin:0">🌍 <span dir="ltr">DO IT WORLD</span> · '+
    worldEsc(w8Name(c))+'</span></div>';
}
function w8AddBar(){
  var root=document.getElementById('worldRoot');
  if(!root||!w8Ctx)return;
  if(document.getElementById('w8Bar'))return;
  root.insertAdjacentHTML('afterbegin',w8BarHtml());
}
if(typeof renderWorld==='function'){
  var _w8RenderWorld=renderWorld;
  renderWorld=function(){
    var r=_w8RenderWorld.apply(this,arguments);
    w8AddBar();
    return r;
  };
}
['worldDeptFilter','moveDeptFilter','moveFilter'].forEach(function(name){
  if(typeof window[name]==='function'){
    var orig=window[name];
    window[name]=function(){
      var r=orig.apply(this,arguments);
      w8AddBar();
      return r;
    };
  }
});
/* Opening WORLD directly (search intent, admin) is not via a center. */
if(typeof worldOpen==='function'){
  var _w8WorldOpen=worldOpen;
  worldOpen=function(){w8Ctx=null;return _w8WorldOpen.apply(this,arguments);};
}
if(typeof moveOpen==='function'){
  var _w8MoveOpen=moveOpen;
  moveOpen=function(){w8Ctx=null;return _w8MoveOpen.apply(this,arguments);};
}
/* Language change re-renders every center section. */
if(typeof renderAll==='function'){
  var _w8RenderAll=renderAll;
  renderAll=function(){
    var r=_w8RenderAll.apply(this,arguments);
    w8RenderAll();
    return r;
  };
}
/* Cart/order changes refresh the orders & account centers too. */
['worldCancelOrder','worldCartQty','worldCartRemove','worldCheckout',
 'worldAddToCart'].forEach(function(name){
  if(typeof window[name]==='function'){
    var orig=window[name];
    window[name]=function(){
      var r=orig.apply(this,arguments);
      w8Render('orders');w8Render('account');
      return r;
    };
  }
});

/* ---------- tests: structure preserved, nothing lost/duplicated ---------- */
function w8RunTests(){
  var rows=[];
  function check(name,ok,detail){
    rows.push({name:name,ok:!!ok,detail:String(detail||'')});
  }
  check('8 centers',W8_CENTERS.length===8,W8_CENTERS.length+'/8');
  var seenW={},dupW=0;
  W8_CENTERS.forEach(function(c){
    (c.world||[]).forEach(function(id){
      if(seenW[id])dupW++;seenW[id]=c.key;
    });
  });
  var allW=(typeof WORLD_DEPTS!=='undefined')?WORLD_DEPTS:[];
  check('all 16 WORLD departments assigned once',
    allW.length===16&&dupW===0&&
    allW.every(function(d){return !!seenW[d.id];}),
    Object.keys(seenW).length+'/16, duplicates '+dupW);
  var seenM={},dupM=0;
  W8_CENTERS.forEach(function(c){
    (c.move||[]).forEach(function(id){
      if(seenM[id])dupM++;seenM[id]=c.key;
    });
  });
  var allM=(typeof MOVE_DEPTS!=='undefined')?MOVE_DEPTS:[];
  check('all 18 MOVE departments assigned once',
    allM.length===18&&dupM===0&&
    allM.every(function(d){return !!seenM[d.id];}),
    Object.keys(seenM).length+'/18, duplicates '+dupM);
  check('221 international services preserved',
    typeof WORLD_SERVICES!=='undefined'&&WORLD_SERVICES.length===221,
    (typeof WORLD_SERVICES!=='undefined'?WORLD_SERVICES.length:0)+'/221');
  var tiles=document.querySelectorAll('#splash .hpTile').length;
  check('home keeps exactly 8 squares',tiles===8,tiles+'/8');
  var banners=document.querySelectorAll('#splash .worldBanner').length;
  check('no extra WORLD card on home',banners===0,banners+' banners');
  /* Home reachability (29.12.2026): the home screen scrolls and the
     tile column clears the fixed bottom nav, so all 8 centers stay
     fully reachable on iPhone Safari; no sideways overflow. */
  var splash=document.getElementById('splash');
  var premium=splash?splash.querySelector('.homePremium'):null;
  var nav=splash?splash.querySelector('.hpNav'):null;
  var scrollable=!!splash&&
    ['auto','scroll'].indexOf(getComputedStyle(splash).overflowY)>-1;
  check('home screen scrolls',scrollable,
    splash?getComputedStyle(splash).overflowY:'no splash');
  var padB=premium?parseFloat(getComputedStyle(premium).paddingBottom)||0:0;
  var navH=nav?nav.offsetHeight:0;
  check('tiles clear the bottom nav',padB>=navH+16,
    'padding '+Math.round(padB)+'px, nav '+navH+'px');
  check('no sideways overflow on home',
    !!splash&&splash.scrollWidth<=splash.clientWidth+1,
    splash?(splash.scrollWidth+'/'+splash.clientWidth):'no splash');
  return rows;
}
if(typeof renderWorldAdmin==='function'){
  var _w8Admin=renderWorldAdmin;
  renderWorldAdmin=function(){
    var r=_w8Admin.apply(this,arguments);
    try{
      var root=document.getElementById('worldAdmin');
      if(root){
        var tests=w8RunTests();
        var passed=tests.filter(function(x){return x.ok;}).length;
        root.innerHTML+='<div class="card" style="margin-top:14px">'+
          '<h3 style="margin-top:0">🌍 '+
          t('DO IT WORLD בתוך 8 הכרטיסים','DO IT WORLD inside the 8 cards',
            'DO IT WORLD داخل البطاقات الثماني')+'</h3>'+
          W8_CENTERS.map(function(c){
            return '<div class="kv"><span>'+c.ic+' '+
              worldEsc(w8Name(c))+'</span><b>'+w8Depts(c).length+' '+
              t('מחלקות','departments','أقسام')+' · '+w8ServiceCount(c)+' '+
              t('שירותים','services','خدمات')+'</b></div>';
          }).join('')+
          '<div class="kv"><span>'+t('בדיקות שילוב','Integration tests','فحوصات الدمج')+
          '</span><b>'+passed+'/'+tests.length+'</b></div></div>';
      }
    }catch(e){}
    return r;
  };
}
(function w8Init(){
  try{w8RenderAll();}catch(e){}
})();
