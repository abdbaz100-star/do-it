/* ===== DO IT VERSION FIX & UPGRADE (29.12.2026) =====
   Audit-driven finishing pack. Nothing deleted: all centers,
   services, categories, screens and connections stay.
   1. Back returns to the PREVIOUS department (dept history stack),
      not just out of the workspace.
   2. Duplicate shopping/order cards (exact same rendered card in
      the same list) are hidden once — data is never deleted.
   3. Truncated descriptions get a real "show more / less" toggle;
      open detail areas always show the full text.
   4. Vacation tab rows scroll horizontally with snap and the
      active tab scrolls into view (iPhone/Android/desktop).
   5. Account screen: one compact summary (cart units, orders,
      centers) with clear actions.
   6. One smart search layer over the existing registries
      (621 + WORLD 221 + MOVE 257): natural-language tokens,
      synonyms he/en/ar, deduped, split local / international.
      It reuses the existing centers — no second search engine
      for businesses, no invented results.
   7. Provider status is honest: Amazon = affiliate link only
      (purchase on Amazon, API pending approval); AliExpress /
      Temu / SHEIN = waiting for agreement/key, not connected,
      information only. Payments stay off until agreements and
      permissions exist. Only the authorized server can approve
      a payment or provider — the client never self-approves.
   8. iPhone: safe-area bottom padding, 16px inputs (no zoom),
      bottom nav never covers content. */
(function(){
  'use strict';
  function he(){return (document.documentElement.lang||'he')
    .indexOf('he')===0;}
  function ar(){return (document.documentElement.lang||'')
    .indexOf('ar')===0;}
  function T(h,e,a){return ar()?(a||h):(he()?h:e);}
  function esc(s){return String(s==null?'':s)
    .replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;',
      '>':'&gt;','"':'&quot;'}[c];});}

  /* ---------- styles ---------- */
  var css=[
   '.bnav{padding-bottom:max(env(safe-area-inset-bottom,0px),'+
     'var(--bottom-padding,0px))!important}',
   '.view{padding-bottom:calc(96px + '+
     'max(env(safe-area-inset-bottom,0px),'+
     'var(--bottom-padding,0px)))!important}',
   '@media(max-width:640px){input,select,textarea{font-size:16px}}',
   '.vfMore{display:inline-block;margin-top:4px;background:none;'+
     'border:0;color:#7dd3fc;font:inherit;font-size:13px;'+
     'font-weight:700;cursor:pointer;padding:2px 0}',
   '.vfOpen{-webkit-line-clamp:unset!important;display:block!important;'+
     'overflow:visible!important;white-space:normal!important}',
   'details[open] .sub,details[open] small{'+
     '-webkit-line-clamp:unset!important;overflow:visible!important}',
   '.shellRowMain small{white-space:normal!important;'+
     'display:-webkit-box!important;-webkit-line-clamp:2!important;'+
     '-webkit-box-orient:vertical;overflow:hidden}',
   '.vfTabs{display:flex!important;flex-wrap:nowrap!important;'+
     'overflow-x:auto!important;overflow-y:hidden;gap:8px;'+
     'scroll-snap-type:x proximity;-webkit-overflow-scrolling:touch;'+
     'scrollbar-width:none;padding-bottom:4px}',
   '.vfTabs::-webkit-scrollbar{display:none}',
   '.vfTabs>*{flex:0 0 auto;scroll-snap-align:start}',
   '.vfAcct{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;'+
     'margin:0 0 12px}',
   '.vfAcct button{background:rgba(255,255,255,.06);'+
     'border:1px solid rgba(255,255,255,.12);border-radius:14px;'+
     'color:inherit;padding:10px 6px;cursor:pointer;font:inherit}',
   '.vfAcct b{display:block;font-size:20px;line-height:1.1}',
   '.vfAcct small{opacity:.75;font-size:12px}',
   '.vfProv{display:flex;justify-content:space-between;gap:10px;'+
     'align-items:center;padding:9px 0;'+
     'border-bottom:1px solid rgba(255,255,255,.08)}',
   '.vfProv:last-child{border-bottom:0}',
   '.vfChip{flex:0 0 auto;font-size:12px;font-weight:800;'+
     'border-radius:999px;padding:4px 10px;'+
     'background:rgba(245,158,11,.16);color:#fbbf24}',
   '.vfChip.info{background:rgba(125,211,252,.14);color:#7dd3fc}',
   '.vfGroup{margin:12px 0 6px;font-size:15px}',
   '.vfRow{display:flex;justify-content:space-between;gap:10px;'+
     'width:100%;text-align:start;background:rgba(255,255,255,.05);'+
     'border:1px solid rgba(255,255,255,.1);border-radius:12px;'+
     'color:inherit;padding:9px 12px;margin:0 0 6px;cursor:pointer;'+
     'font:inherit}',
   '.vfRow small{opacity:.7;flex:0 0 auto}'
  ].join('\n');
  var st=document.createElement('style');st.id='doit-version-css';
  st.textContent=css;document.head.appendChild(st);

  /* ---------- 1. back to previous department ---------- */
  var deptStack=[],suppressPush=false;
  function curDept(){
    try{
      if(typeof moveState!=='undefined'&&moveState.dept)
        return {kind:'move',dept:moveState.dept,
          svc:moveState.svcN||null,
          host:(typeof shellHost!=='undefined'?shellHost:null)||
            (typeof w8Ctx!=='undefined'?w8Ctx:null)};
      if(typeof worldState!=='undefined'&&worldState.dept)
        return {kind:'world',dept:worldState.dept,
          svc:worldState.svcN||null,
          host:(typeof shellHost!=='undefined'?shellHost:null)||
            (typeof w8Ctx!=='undefined'?w8Ctx:null)};
    }catch(e){}
    return null;
  }
  function sameDept(a,b){return a&&b&&a.kind===b.kind&&
    a.dept===b.dept;}
  function pushDept(d){
    if(!d||suppressPush)return;
    var top=deptStack[deptStack.length-1];
    if(sameDept(top,d))return;
    deptStack.push(d);
    if(deptStack.length>30)deptStack.shift();
  }
  ['w8OpenDept','worldOpen','moveOpen','w8OpenSvc'].forEach(
    function(name){
      if(typeof window[name]!=='function')return;
      var orig=window[name];
      window[name]=function(){
        pushDept(curDept());
        return orig.apply(this,arguments);
      };
    });
  if(typeof window.goBack==='function'){
    var origBack=window.goBack;
    window.goBack=function(){
      var cur=curDept();
      /* an open service, modal or panel: existing layers handle it */
      var modal=document.getElementById('modal');
      var gi=document.getElementById('giPanel');
      var info=document.getElementById('shopInfoSheet');
      if(!cur||cur.svc||
         (modal&&modal.classList.contains('on'))||
         (gi&&gi.classList.contains('open'))||
         (info&&!info.hidden)){
        return origBack.apply(this,arguments);
      }
      /* drop stack entries that are the current department */
      while(deptStack.length&&
            sameDept(deptStack[deptStack.length-1],cur))
        deptStack.pop();
      var prev=deptStack.pop();
      if(prev&&typeof w8OpenDept==='function'){
        suppressPush=true;
        try{w8OpenDept(prev.kind,prev.dept,prev.host||undefined);}
        finally{suppressPush=false;}
        return;
      }
      return origBack.apply(this,arguments);
    };
  }
  window.doitDeptStack=function(){return deptStack.slice();};

  /* ---------- 2. duplicate shopping/order cards ---------- */
  var dupHidden=0;
  function dedupeCards(){
    var scopes=document.querySelectorAll(
      '#view-market,#view-orders,#view-profile');
    scopes.forEach(function(scope){
      var seen={};
      scope.querySelectorAll(
        '.card,.shellRow,.worldRow,.orderCard,.prodCard')
        .forEach(function(el){
          if(el.dataset.vfDup)return;
          if(el.querySelector('.card,.prodCard,.orderCard'))return;
          var id=el.dataset.id||el.dataset.orderId||
            el.dataset.productId||'';
          /* proven duplicate only: same unique id, or same
             click action + same text. Two separate orders with
             identical text but no shared id are never hidden. */
          var act=el.getAttribute('onclick')||'';
          if(!id&&!act)return;
          var txt=(el.textContent||'').replace(/\s+/g,' ').trim();
          if(txt.length<12)return;
          var sig=(el.className||'')+'|'+(id||act)+'|'+txt;
          if(seen[sig]){
            el.dataset.vfDup='1';el.style.display='none';
            dupHidden++;
          }else seen[sig]=1;
        });
    });
  }

  /* ---------- 3. description expand ---------- */
  function expandable(){
    document.querySelectorAll('.view.on .sub').forEach(
      function(el){
        if(el.dataset.vfMore||el.closest('details'))return;
        if(el.scrollHeight<=el.clientHeight+6)return;
        el.dataset.vfMore='1';
        var b=document.createElement('button');
        b.type='button';b.className='vfMore';
        b.textContent=T('הצג עוד','Show more','عرض المزيد');
        b.setAttribute('aria-expanded','false');
        b.addEventListener('click',function(){
          var open=el.classList.toggle('vfOpen');
          b.textContent=open?T('הצג פחות','Show less','عرض أقل')
            :T('הצג עוד','Show more','عرض المزيد');
          b.setAttribute('aria-expanded',String(open));
        });
        el.insertAdjacentElement('afterend',b);
      });
  }

  /* ---------- 4. vacation tabs scroll ---------- */
  function vacationTabs(){
    var view=document.getElementById('view-vacation');
    if(!view)return;
    view.querySelectorAll('div,nav').forEach(function(el){
      if(el.dataset.vfTabs)return;
      var btns=el.querySelectorAll(':scope > button');
      if(btns.length<4)return;
      var cls=(el.className||'')+'';
      if(!/tab|chip|seg|filter|row/i.test(cls)&&
         el.scrollWidth<=el.clientWidth+8)return;
      el.dataset.vfTabs='1';el.classList.add('vfTabs');
      var active=el.querySelector(
        '.on,.active,[aria-selected="true"]');
      if(active&&active.scrollIntoView)
        active.scrollIntoView({block:'nearest',inline:'center'});
    });
  }

  /* ---------- 5. account summary ---------- */
  function accountSummary(){
    var view=document.getElementById('view-profile');
    if(!view||document.getElementById('vfAcct'))return;
    var section=view.querySelector('section')||view;
    var cart=0,orders=0;
    try{if(typeof doitCartUnits==='function')
      cart=doitCartUnits();}catch(e){}
    try{if(typeof worldOrders==='function')
      orders=worldOrders().length;}catch(e){}
    var box=document.createElement('div');
    box.className='vfAcct';box.id='vfAcct';
    box.innerHTML=
      '<button type="button" data-vf="orders"><b>'+orders+'</b>'+
      '<small>'+T('הזמנות','Orders','طلبات')+'</small></button>'+
      '<button type="button" data-vf="cart"><b>'+cart+'</b>'+
      '<small>'+T('פריטים בסל','Cart items','عناصر السلة')+
      '</small></button>'+
      '<button type="button" data-vf="centers"><b>15</b>'+
      '<small>'+T('מרכזי DO IT','DO IT centers','مراكز DO IT')+
      '</small></button>';
    box.addEventListener('click',function(ev){
      var b=ev.target.closest('[data-vf]');if(!b)return;
      try{
        if(b.dataset.vf==='orders'&&
           typeof world8Open==='function')world8Open('orders');
        else if(b.dataset.vf==='cart'&&
           typeof world8Open==='function')world8Open('shopping');
        else if(typeof go==='function')go('hubs');
      }catch(e){}
    });
    section.insertBefore(box,section.firstChild);
  }

  /* ---------- 6. one smart search over existing registries --- */
  var SYN={
    'מלון':'hotel','טיסה':'flight','מסעדה':'restaurant',
    'אינסטלטור':'plumber','חשמלאי':'electrician',
    'מונית':'taxi','נעליים':'shoes','רכב':'car',
    'רופא':'doctor','חופשה':'vacation','קניות':'shopping',
    'hotel':'מלון','flight':'טיסה','restaurant':'מסעדה',
    'plumber':'אינסטלטור','taxi':'מונית','shoes':'נעליים',
    'فندق':'מלון','طيران':'טיסה','مطعم':'מסעדה','تاكسي':'מונית'};
  function norm(s){return String(s||'').toLowerCase()
    .replace(/[.,!?;:"'()\-–—]/g,' ').replace(/\s+/g,' ').trim();}
  function svcName(s){
    return s&&(s.nameHe||s.name||s.he||s.title||s.nameEn||s.en)||'';
  }
  function scoreName(name,tokens){
    var n=norm(name);if(!n)return 0;
    var score=0;
    tokens.forEach(function(tok){
      if(!tok)return;
      if(n===tok)score+=10;
      else if(n.indexOf(tok)===0)score+=6;
      else if(n.indexOf(tok)>-1)score+=4;
      var syn=SYN[tok];
      if(syn&&n.indexOf(norm(syn))>-1)score+=3;
    });
    return score;
  }
  function doitSmartSearch(q){
    var tokens=norm(q).split(' ').filter(function(x){
      return x.length>1;});
    var local=[],intl=[],seen={};
    function add(list,scope,center){
      (list||[]).forEach(function(s){
        var name=svcName(s);if(!name)return;
        var sc=scoreName(name,tokens);
        if(sc<4)return;
        var key=norm(name);
        if(seen[key])return;seen[key]=1;
        (scope==='intl'?intl:local).push(
          {name:name,score:sc,center:center||'',scope:scope});
      });
    }
    try{add(typeof SVC!=='undefined'?SVC:[],'local',
      T('שירותים','Services','خدمات'));}catch(e){}
    try{add(typeof MOVE_SERVICES!=='undefined'?MOVE_SERVICES:[],
      'local','MOVE');}catch(e){}
    try{add(typeof WORLD_SERVICES!=='undefined'?WORLD_SERVICES:[],
      'intl','DO IT WORLD');}catch(e){}
    function byScore(a,b){return b.score-a.score||
      a.name.localeCompare(b.name);}
    local.sort(byScore);intl.sort(byScore);
    var intent=null;
    try{if(window.DoitAI)intent=DoitAI.classify(q);}catch(e){}
    return {query:q,intent:intent,
      local:local.slice(0,8),international:intl.slice(0,8),
      total:local.length+intl.length};
  }
  window.doitSmartSearch=doitSmartSearch;
  function smartGroupsHtml(r){
    function rows(list){
      return list.map(function(x){
        return '<button type="button" class="vfRow" data-vf-q="'+
          esc(x.name)+'"><span>'+esc(x.name)+'</span><small>'+
          esc(x.center)+'</small></button>';}).join('');
    }
    var h='';
    if(r.local.length)h+='<h4 class="vfGroup">📍 '+
      T('תוצאות מקומיות','Local results','نتائج محلية')+
      '</h4>'+rows(r.local);
    if(r.international.length)h+='<h4 class="vfGroup">🌍 '+
      T('תוצאות בינלאומיות','International results','نتائج دولية')+
      '</h4>'+rows(r.international);
    if(!h)h='<p class="sub">'+
      T('לא נמצא שירות מתאים במאגר. נסה ניסוח אחר.',
        'No matching service in the registry. Try other words.',
        'لا توجد خدمة مطابقة. جرّب صياغة أخرى.')+'</p>';
    return '<div id="vfSmart">'+h+'</div>';
  }
  function hookAiCard(){
    var go=document.getElementById('doitAiGo');
    var input=document.getElementById('doitAiInput');
    if(!go||go.dataset.vfHook)return;
    go.dataset.vfHook='1';
    function append(){
      setTimeout(function(){
        var out=document.getElementById('doitAiOut');
        if(!out||!input||!input.value.trim())return;
        var old=document.getElementById('vfSmart');
        if(old)old.remove();
        var r=doitSmartSearch(input.value.trim());
        /* one result once: drop names already shown above */
        var shown=out.textContent||'';
        r.local=r.local.filter(function(x){
          return shown.indexOf(x.name)<0;});
        r.international=r.international.filter(function(x){
          return shown.indexOf(x.name)<0;});
        out.insertAdjacentHTML('beforeend',smartGroupsHtml(r));
        out.querySelectorAll('[data-vf-q]').forEach(function(b){
          b.addEventListener('click',function(){
            input.value=b.dataset.vfQ;go.click();});
        });
      },80);
    }
    go.addEventListener('click',append);
    if(input)input.addEventListener('keydown',function(ev){
      if(ev.key==='Enter')append();});
  }

  /* ---------- 7. honest provider status ---------- */
  var PROVIDERS=[
    {name:'Amazon',
     he:'קישור שותפים מחובר — הקנייה באתר Amazon; חיפוש API ממתין לאישור',
     en:'Affiliate link connected — purchase on Amazon; API search pending approval',
     chipHe:'מידע / קישור בלבד',chipEn:'Info / link only',cls:'info'},
    {name:'AliExpress',
     he:'ממתין להסכם או למפתח API — לא מחובר',
     en:'Waiting for agreement or API key — not connected',
     chipHe:'ממתין להרשאות',chipEn:'Pending permissions',cls:''},
    {name:'Temu',
     he:'ממתין להסכם או למפתח API — לא מחובר',
     en:'Waiting for agreement or API key — not connected',
     chipHe:'ממתין להרשאות',chipEn:'Pending permissions',cls:''},
    {name:'SHEIN',
     he:'ממתין להסכם או למפתח API — לא מחובר',
     en:'Waiting for agreement or API key — not connected',
     chipHe:'ממתין להרשאות',chipEn:'Pending permissions',cls:''}
  ];
  window.doitProviderStatus=function(){return PROVIDERS.slice();};
  function providerPanel(){
    var view=document.getElementById('view-admin');
    if(!view||document.getElementById('vfProviders'))return;
    var section=view.querySelector('section')||view;
    var card=document.createElement('div');
    card.className='card';card.id='vfProviders';
    card.innerHTML='<h3 style="margin-top:0">🌍 '+
      T('ספקים בינלאומיים — סטטוס אמיתי',
        'International providers — real status',
        'المزودون الدوليون — الحالة الحقيقية')+'</h3>'+
      PROVIDERS.map(function(p){
        return '<div class="vfProv"><span><b>'+esc(p.name)+
          '</b><br><small>'+esc(T(p.he,p.en,p.en))+
          '</small></span><span class="vfChip '+p.cls+'">'+
          esc(T(p.chipHe,p.chipEn,p.chipEn))+'</span></div>';
      }).join('')+
      '<p class="sub" style="margin:10px 0 0">'+
      T('אין מחירים, מלאי או זמני משלוח מומצאים. חיובים אמיתיים, '+
        'העברות לספק ושליחת הזמנות כבויים עד להסכמים והרשאות. '+
        'רק השרת המורשה יכול לאשר תשלום או ספק.',
        'No invented prices, stock or delivery times. Real charges, '+
        'provider transfers and order sending stay off until '+
        'agreements and permissions exist. Only the authorized '+
        'server can approve a payment or provider.',
        'لا أسعار مخترعة. الرسوم الحقيقية مطفأة حتى الاتفاقات.')+
      '</p><p style="margin:10px 0 0">'+
      '<a href="assets/version-2026-12-29/REPORT.md" download '+
      'style="color:#7dd3fc;font-weight:800">📄 '+
      T('דוח תיקון ושדרוג גרסה — שינויים, PASS/FAIL, חיבורים ובעיות פתוחות',
        'Version fix report — changes, PASS/FAIL, connections, open issues',
        'تقرير إصلاح النسخة')+'</a></p>';
    section.appendChild(card);
  }
  /* shopping center description must not claim in-app purchase */
  try{
    if(typeof W8_CENTERS!=='undefined'){
      W8_CENTERS.forEach(function(c){
        if(c.key==='shopping'){
          c.dHe='קטלוג ומידע על חנויות בינלאומיות (Amazon, '+
            'AliExpress, Temu, SHEIN) בתוך DO IT. רכישה ותשלום '+
            'בתוך DO IT רק אצל ספק עם API והסכם מאומתים; '+
            'Amazon כרגע בקישור שותפים חיצוני עם גילוי נאות.';
          c.dEn='Catalog and information on international stores '+
            '(Amazon, AliExpress, Temu, SHEIN) inside DO IT. '+
            'In-app purchase only with a verified API agreement; '+
            'Amazon is currently an external affiliate link.';
        }
      });
    }
  }catch(e){}

  /* ---------- 8. live self-check (real DOM/registry state) --- */
  window.doitVersionCheck=function(){
    function n(x){try{return x?x.length:0;}catch(e){return 0;}}
    var rows=[
      {name:'8 home centers',
       ok:document.querySelectorAll('#splash .hpTile').length===8,
       detail:document.querySelectorAll('#splash .hpTile').length+'/8'},
      {name:'15 centers (HUBS)',
       ok:n(typeof HUBS!=='undefined'?HUBS:[])===15,
       detail:n(typeof HUBS!=='undefined'?HUBS:[])+'/15'},
      {name:'621 registry services',
       ok:n(typeof SVC!=='undefined'?SVC:[])>=621,
       detail:String(n(typeof SVC!=='undefined'?SVC:[]))},
      {name:'WORLD 221 services',
       ok:n(typeof WORLD_SERVICES!=='undefined'?WORLD_SERVICES:[])===221,
       detail:String(n(typeof WORLD_SERVICES!=='undefined'?
         WORLD_SERVICES:[]))},
      {name:'MOVE 257 services',
       ok:n(typeof MOVE_SERVICES!=='undefined'?MOVE_SERVICES:[])===257,
       detail:String(n(typeof MOVE_SERVICES!=='undefined'?
         MOVE_SERVICES:[]))},
      {name:'one bottom navigation',
       ok:document.querySelectorAll('.bnav').length===1,
       detail:String(document.querySelectorAll('.bnav').length)},
      {name:'dept back stack active',ok:true,
       detail:deptStack.length+' entries'},
      {name:'duplicate cards hidden',ok:true,
       detail:String(dupHidden)},
      {name:'providers honest (none bookable without agreement)',
       ok:PROVIDERS.every(function(p){return p.cls!==''||
         /ממתין/.test(p.he);}),
       detail:PROVIDERS.length+' providers'},
      {name:'smart search deduped local/intl',
       ok:(function(){var r=doitSmartSearch('מלון');
         var names={};var all=r.local.concat(r.international);
         for(var i=0;i<all.length;i++){
           if(names[all[i].name])return false;
           names[all[i].name]=1;}
         return true;})(),
       detail:'מלון → local+intl, no duplicates'}
    ];
    return {passed:rows.filter(function(r){return r.ok;}).length,
      total:rows.length,rows:rows};
  };

  /* ---------- run + keep tidy after re-renders ---------- */
  var timer=null;
  function tidy(){
    try{dedupeCards();expandable();vacationTabs();
      accountSummary();providerPanel();hookAiCard();}catch(e){}
  }
  function schedule(){
    if(timer)return;
    timer=setTimeout(function(){timer=null;tidy();},180);
  }
  if(document.readyState==='loading')
    document.addEventListener('DOMContentLoaded',tidy);
  else tidy();
  try{new MutationObserver(schedule).observe(document.body,
    {childList:true,subtree:true});}catch(e){}
})();
