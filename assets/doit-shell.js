/* ===== DO IT SHELL — structural reorganization (29.12.2026) =====
   A real navigation restructure, not a reskin. Nothing is deleted:
   every service, function, connection and status stays. What
   changes is how the user reaches them.

   BEFORE: 17 screens — two competing homes (the opening screen and
   a second long "home" page), a separate DO IT WORLD page, a
   separate MOVE page, 15-hub directory, assistant, business,
   admin and bizdb all competing as top-level destinations; eight
   navigation areas (splash bar, bottom bar, 11-button top menu,
   floating back, floating AI, WORLD tabs, back-to-center bar,
   per-screen back buttons); a card for every service/department.

   AFTER: one home (logo, one search, SOS, the eight existing
   centers, recent requests when they exist). Each of the eight
   centers has ONE main screen. A department or service opens in
   one uniform workspace INSIDE its center — the WORLD/MOVE engine
   renders there instead of navigating to its own page. Services,
   departments, features and hubs are compact grouped lists, not
   cards. One bottom navigation everywhere (חזרה · בית · Ai) plus
   a breadcrumb showing בית › מרכז › מחלקה. Personal tools, the
   15-hub directory, business registration and the whole
   management area (admin, business DB, reports, security) live
   under החשבון שלי and no longer compete with the centers.
   Duplicate cards/sections (second hero, second SOS, stats,
   promo cards, hub chips, WORLD/MOVE home pages, tab bar) are
   removed as duplicates only — their capabilities stay reachable
   through the centers/account. Provider statuses are untouched:
   nothing is shown as connected that was not connected before. */
var shellRemoved=[];          /* duplicate cards/sections removed */
var shellHost=null;           /* center key hosting the workspace */
var SHELL_CENTER_VIEW={food:'food',health:'health',vacation:'vacation',
  raider:'raider',pros:'services',shopping:'market',orders:'orders',
  account:'profile'};
var SHELL_VIEW_CENTER={food:'food',health:'health',vacation:'vacation',
  raider:'raider',services:'pros',market:'shopping',orders:'orders',
  profile:'account'};
var SHELL_VIEW_LABEL={
  results:['תוצאות חיפוש','Search results','نتائج البحث'],
  assistant:['הכלים שלי','My tools','أدواتي'],
  hubs:['מרכזי DO IT — 15 תחומים','DO IT centers — 15 areas','مراكز DO IT'],
  business:['לעסקים וספקים','For businesses & providers','للأعمال والمزودين'],
  admin:['אזור ניהול','Management area','منطقة الإدارة'],
  bizdb:['מאגר עסקים','Business database','قاعدة بيانات الأعمال'],
  world:['DO IT WORLD','DO IT WORLD','DO IT WORLD']};
function shellEl(id){return document.getElementById(id);}
function shellRemove(el,why){
  if(!el)return;
  shellRemoved.push(why);
  el.remove();
}
function shellCenterName(key){
  var c=(typeof w8Center==='function')?w8Center(key):null;
  return c?w8Name(c):key;
}
function shellDeptCenter(kind,id){
  var found=null;
  if(typeof W8_CENTERS!=='undefined')
    W8_CENTERS.forEach(function(c){
      if((c[kind]||[]).indexOf(id)>-1)found=c.key;
    });
  return found;
}

/* ---------- one bottom navigation + breadcrumb ---------- */
function shellCrumbHtml(){
  var parts=[{label:t('בית','Home','الرئيسية'),act:'goHome()'}];
  var onSplash=document.body.classList.contains('splash-open');
  if(!onSplash){
    var key=SHELL_VIEW_CENTER[curView];
    if(key)parts.push({label:shellCenterName(key),
      act:"world8Open('"+key+"')"});
    else if(SHELL_VIEW_LABEL[curView]){
      if(curView==='assistant'||curView==='hubs'||
         curView==='business'||curView==='admin'||curView==='bizdb')
        parts.push({label:shellCenterName('account'),
          act:"world8Open('account')"});
      parts.push({label:t(SHELL_VIEW_LABEL[curView][0],
        SHELL_VIEW_LABEL[curView][1],SHELL_VIEW_LABEL[curView][2])});
    }
    if(shellHost){
      var d=null;
      if(typeof moveState!=='undefined'&&moveState.dept&&
         typeof moveDept==='function')d=moveDept(moveState.dept);
      if(!d&&typeof worldState!=='undefined'&&worldState.dept&&
         typeof worldDept==='function')d=worldDept(worldState.dept);
      if(d)parts.push({label:d.ic+' '+worldDeptName(d)});
      else if(typeof worldState!=='undefined'&&worldState.tab==='smart')
        parts.push({label:'🧳 '+t('תכנון נסיעה חכם','Smart Travel planner',
          'مخطط سفر ذكي')});
      else if(typeof worldState!=='undefined'&&worldState.tab==='cart')
        parts.push({label:'🧺 '+t('הסל העולמי','Global cart',
          'السلة العالمية')});
      else if(typeof worldState!=='undefined'&&worldState.tab==='move')
        parts.push({label:'🧭 MOVE TRAVEL'});
    }
  }
  return parts.map(function(p,i){
    var last=i===parts.length-1;
    if(last||!p.act)
      return '<span class="crumbHere" aria-current="page">'+
        esc(p.label)+'</span>';
    return '<button type="button" class="crumbBtn" onclick="'+p.act+'">'+
      esc(p.label)+'</button>';
  }).join('<span class="crumbSep" aria-hidden="true">›</span>');
}
function shellRenderCrumb(){
  var bar=shellEl('shellCrumb');
  if(!bar)return;
  var onSplash=document.body.classList.contains('splash-open');
  bar.style.display=onSplash?'none':'';
  if(!onSplash)bar.innerHTML=shellCrumbHtml();
}
var _shellRenderNav=(typeof renderNav==='function')?renderNav:null;
renderNav=function(){
  /* The 11-button top menu is gone: destinations are the eight
     centers on Home and the account menu. Header keeps only
     language, notifications and account. */
  var top=shellEl('topnav');if(top)top.innerHTML='';
  var onSplash=document.body.classList.contains('splash-open');
  var b=shellEl('bnav');
  if(b)b.innerHTML=
    (onSplash?'':'<button type="button" onclick="goBack()" aria-label="'+
      t('חזרה למסך הקודם','Back to previous screen','عودة')+
      '"><span class="bi">↩</span>'+t('חזרה','Back','عودة')+'</button>')+
    '<button type="button" class="'+(onSplash?'on':'')+
      '" onclick="goHome()" aria-label="'+
      t('חזרה למסך הבית','Back to home screen','العودة إلى الرئيسية')+
      '"><span class="bi">🏠</span>'+t('בית','Home','الرئيسية')+'</button>'+
    '<button type="button" class="aiCenter" onclick="aiCenterTap()" '+
      'aria-label="DO IT AI">Ai</button>';
  shellRenderCrumb();
};
var _shellRenderBackBtn=(typeof renderBackBtn==='function')?renderBackBtn:null;
renderBackBtn=function(){
  var fab=shellEl('backFab');
  if(fab){fab.classList.remove('show');fab.style.display='none';}
  shellRenderCrumb();
};
if(typeof renderAiFab==='function'){
  renderAiFab=function(){
    var fab=shellEl('aiFab');
    if(fab)fab.style.display='none';
  };
}
aiCenterTap=function(){
  if(curView==='results'&&typeof openAiPanel==='function'&&
     typeof lastShownBiz!=='undefined'&&lastShownBiz&&lastShownBiz.length){
    openAiPanel();return;
  }
  if(document.body.classList.contains('splash-open')){
    var a=shellEl('splashAsk');
    if(a){a.focus();a.scrollIntoView({behavior:'smooth',block:'center'});}
    return;
  }
  if(typeof toggleAiPanel==='function')toggleAiPanel();
};

/* ---------- uniform workspace inside the center ---------- */
function shellWorkEl(key){
  var view=shellEl('view-'+SHELL_CENTER_VIEW[key]);
  if(!view)return null;
  var work=shellEl('work-'+key);
  if(!work){
    work=document.createElement('div');
    work.id='work-'+key;work.className='shellWork';work.hidden=true;
    view.appendChild(work);
  }
  return work;
}
function shellOpenWorkspace(key){
  var root=shellEl('worldRoot');
  var work=shellWorkEl(key);
  if(!root||!work)return false;
  work.appendChild(root);
  work.hidden=false;
  var view=shellEl('view-'+SHELL_CENTER_VIEW[key]);
  if(view)view.classList.add('shellWorkOpen');
  shellHost=key;
  document.body.classList.add('on-workspace');
  shellRenderCrumb();
  return true;
}
function shellCloseWorkspace(){
  if(!shellHost)return;
  var view=shellEl('view-'+SHELL_CENTER_VIEW[shellHost]);
  if(view)view.classList.remove('shellWorkOpen');
  var work=shellEl('work-'+shellHost);
  if(work)work.hidden=true;
  shellHost=null;
  document.body.classList.remove('on-workspace');
  shellRenderCrumb();
  window.scrollTo({top:0,behavior:'smooth'});
}
function shellHostForWorld(){
  /* QA fix 29.12.2026: an open department always belongs to
     exactly one center and wins over a stale w8Ctx — searching
     "toll roads" from another center used to open the previous
     department (global cart) inside My account. */
  var tab=(typeof worldState!=='undefined')?worldState.tab:'';
  var order=tab==='move'?['move','world']:['world','move'];
  for(var oi=0;oi<2;oi++){
    var st=order[oi]==='move'
      ?(typeof moveState!=='undefined'?moveState:null)
      :(typeof worldState!=='undefined'?worldState:null);
    if(st&&st.dept){
      var kk=shellDeptCenter(order[oi],st.dept);if(kk)return kk;
    }
  }
  if(typeof w8Ctx!=='undefined'&&w8Ctx&&SHELL_CENTER_VIEW[w8Ctx])
    return w8Ctx;
  if(SHELL_VIEW_CENTER[curView])return SHELL_VIEW_CENTER[curView];
  if(typeof worldState!=='undefined'&&worldState.tab==='smart')
    return 'vacation';
  if(typeof worldState!=='undefined'&&worldState.tab==='cart')
    return 'account';
  if(typeof worldState!=='undefined'&&worldState.tab==='orders')
    return 'orders';
  return 'vacation';
}

/* ---------- navigation interception ---------- */
var _shellGo=go;
go=function(v){
  if(v==='home'){goHome();return;}
  if(v==='world'){
    var key=shellHostForWorld();
    if(typeof w8Ctx!=='undefined')w8Ctx=key;
    _shellGo(SHELL_CENTER_VIEW[key]);
    shellOpenWorkspace(key);
    renderNav();
    return;
  }
  shellCloseWorkspace();
  _shellGo(v);
  renderNav();
};
var _shellGoBack=goBack;
goBack=function(){
  var modal=shellEl('modal');
  var menu=shellEl('langMenu');
  var panelOpen=(typeof aiPanelOpen!=='undefined'&&aiPanelOpen);
  if((modal&&modal.classList.contains('on'))||
     (menu&&menu.classList.contains('open'))||panelOpen){
    _shellGoBack();return;
  }
  if(shellHost){shellCloseWorkspace();renderNav();return;}
  _shellGoBack();
  renderNav();
};
var _shellGoHome=goHome;
goHome=function(){
  shellCloseWorkspace();
  _shellGoHome();
  renderNav();
};
var _shellCloseSplash=closeSplash;
closeSplash=function(){
  var r=_shellCloseSplash.apply(this,arguments);
  renderNav();
  return r;
};
/* WORLD tab bar duplicated the centers (departments / planner /
   cart / orders) — removed. Each destination is its center. */
worldTabsHtml=function(){return '';};
var _shellWorldGoTab=worldGoTab;
worldGoTab=function(tab){
  if(tab==='home'){shellCloseWorkspace();renderNav();return;}
  if(tab==='orders'){world8Open('orders');return;}
  if(tab==='cart'){w8Ctx='account';}
  if(tab==='smart'){w8Ctx='vacation';}
  worldState.tab=tab;worldState.dept=null;worldState.svcN=null;
  var key=shellHostForWorld();
  _shellGo(SHELL_CENTER_VIEW[key]);
  shellOpenWorkspace(key);
  renderWorld();
  renderNav();
  window.scrollTo({top:0,behavior:'smooth'});
};
if(typeof moveOpen==='function'){
  var _shellMoveOpen=moveOpen;
  moveOpen=function(deptId){
    /* QA fix 29.12.2026: honor the requested department exactly
       like the original moveOpen — dropping deptId left the
       previous department open (search "toll roads"/"כבישי אגרה"
       opened the global cart instead of mv-toll in Raider). */
    worldState.tab='move';worldState.dept=null;worldState.svcN=null;
    moveState.dept=deptId||null;moveState.svcN=null;moveState.deptQ='';
    if(deptId){
      var k=shellDeptCenter('move',deptId);
      if(k)w8Ctx=k;
    }
    if(typeof closeSplash==='function')closeSplash();
    var key=shellHostForWorld();
    _shellGo(SHELL_CENTER_VIEW[key]);
    shellOpenWorkspace(key);
    renderWorld();
    renderNav();
    window.scrollTo({top:0,behavior:'smooth'});
  };
}
if(typeof worldOpen==='function'){
  var _shellWorldOpen=worldOpen;
  worldOpen=function(deptId){
    worldState.tab='home';worldState.dept=deptId||null;
    worldState.svcN=null;
    if(deptId){
      var k=shellDeptCenter('world',deptId)||
            shellDeptCenter('move',deptId);
      if(k)w8Ctx=k;
    }
    if(typeof closeSplash==='function')closeSplash();
    go('world');renderWorld();
  };
}
/* after every WORLD/MOVE render: no back-to-center bar (breadcrumb
   + bottom back replace it), lists stay lists, crumb stays true */
var _shellRenderWorld=renderWorld;
renderWorld=function(){
  var r=_shellRenderWorld.apply(this,arguments);
  var bar=shellEl('w8Bar');
  if(bar)bar.remove();
  shellRenderCrumb();
  return r;
};

/* ---------- compact list rows instead of cards ---------- */
function shellRow(onclick,ic,name,small,extra){
  return '<button type="button" class="shellRow" onclick="'+onclick+'">'+
    (ic?'<span class="shellRowIc" aria-hidden="true">'+ic+'</span>':'')+
    '<span class="shellRowMain"><b>'+name+'</b>'+
    (small?'<small>'+small+'</small>':'')+'</span>'+
    (extra||'')+'<span class="shellRowGo" aria-hidden="true">‹</span></button>';
}
if(typeof w8DeptCard==='function'){
  w8DeptCard=function(x,key){
    var d=x.d;
    return shellRow("w8OpenDept('"+x.kind+"','"+d.id+"','"+key+"')",
      d.ic,worldEsc(worldDeptName(d)),
      worldEsc(t(d.dHe,d.dEn)),
      '<span class="shellRowMeta">'+d.services.length+' '+
        t('שירותים','services','خدمات')+'</span>');
  };
}
worldSvcChipHtml=function(s){
  var d=(typeof worldDept==='function')?worldDept(s.dept):null;
  if(s&&s.move&&typeof moveSvcChipHtml==='function')
    return moveSvcChipHtml(s);
  return shellRow('worldOpenSvc('+s.n+')','',
    worldEsc(worldSvcName(s)),
    (d?d.ic+' '+worldEsc(worldDeptName(d))+' · ':'')+
      t('שירות','Service','خدمة')+' '+s.n,
    worldState.svcN===s.n?'<span class="shellRowMeta">✓</span>':'');
};
if(typeof moveSvcChipHtml==='function'){
  moveSvcChipHtml=function(s){
    var d=moveDept(s.dept);
    return shellRow('moveOpenSvc('+s.n+')','',
      worldEsc(worldSvcName(s)),
      d?d.ic+' '+worldEsc(worldDeptName(d)):'',
      moveState.svcN===s.n?'<span class="shellRowMeta">✓</span>':'');
  };
}
/* registry: grouped compact list; counters/report side effects of
   the original renderServices are preserved exactly */
var _shellRenderServices=renderServices;
renderServices=function(){
  var keepCard=(typeof serviceCardHtml==='function')?serviceCardHtml:null;
  if(keepCard)serviceCardHtml=function(){return '';};
  try{_shellRenderServices.apply(this,arguments);}
  finally{if(keepCard)serviceCardHtml=keepCard;}
  var grid=shellEl('svcGrid');if(!grid)return;
  var q=(shellEl('svcSearch').value||'').trim().toLowerCase();
  var st=shellEl('svcStatus').value;
  var list=SVC.map(function(s){return{s:s,score:q?scoreService(s,q):0};})
    .filter(function(x){var s=x.s;
      return (!activeCat||s.cat===activeCat)&&(!st||s.status===st)&&
        (!q||x.score>0||s.id.toLowerCase()===q);})
    .sort(function(a,b){return b.score-a.score||
      statusRank(a.s.status)-statusRank(b.s.status);})
    .map(function(x){return x.s;});
  if(!list.length)return; /* original empty state stays */
  function row(s){
    var cat=CATS.filter(function(x){return x.id===s.cat;})[0];
    var statusLabel=s.status==='in'?t('זמין ב-DO IT','In DO IT','متاح'):
      s.status==='ext'?t('ספק חיצוני','External provider','مزود خارجي'):
      t('בקרוב','Coming soon','قريبًا');
    return '<div class="shellRow shellSvcRow">'+
      '<span class="shellRowIc" aria-hidden="true">'+
        (cat?esc(cat.ic):'✦')+'</span>'+
      '<button type="button" class="shellRowMain shellSvcMain" '+
        'onclick="askServiceById(\''+esc(s.id)+'\')"><b>'+
        esc(t(s.he,s.en))+'</b><small>'+esc(catName(s.cat))+' · '+
        esc(statusLabel)+'</small></button>'+
      '<button type="button" class="shellRowAct" '+
        'onclick="openServiceBookingById(\''+esc(s.id)+'\')" '+
        'aria-label="'+t('בקשת הזמנה','Booking request','طلب حجز')+
        '">📩</button>'+
      '<button type="button" class="shellRowAct" '+
        'onclick="toggleFav(\''+esc(s.id)+'\')" aria-label="'+
        t('מועדף','Favorite','مفضل')+'">'+(favs[s.id]?'★':'☆')+
      '</button></div>';
  }
  grid.className='shellList';
  if(q||activeCat){
    grid.innerHTML=list.map(row).join('');
    return;
  }
  var byCat={};
  list.forEach(function(s){(byCat[s.cat]=byCat[s.cat]||[]).push(s);});
  grid.innerHTML=CATS.filter(function(c){return byCat[c.id];})
    .map(function(c){
      return '<details class="shellGroup"><summary>'+
        '<span aria-hidden="true">'+esc(c.ic)+'</span> '+
        esc(t(c.he,c.en))+'<span class="shellRowMeta">'+
        byCat[c.id].length+' '+t('שירותים','services','خدمات')+
        '</span></summary><div class="shellList">'+
        byCat[c.id].map(row).join('')+'</div></details>';
    }).join('');
};
/* category chips (34) -> one category menu */
var _shellRenderCats=renderCats;
renderCats=function(){
  _shellRenderCats.apply(this,arguments);
  var grid=shellEl('catGrid');
  if(grid){
    grid.className='shellList';
    grid.innerHTML=CATS.map(function(c){
      var n=SVC.filter(function(s){return s.cat===c.id;}).length;
      return shellRow("openCat('"+esc(c.id)+"')",esc(c.ic),
        esc(t(c.he,c.en)),
        n?n+' '+t('שירותים נטענו','services loaded','خدمات'):
          t('ממתינה לייבוא שירותים','Awaiting service import','بانتظار'),
        '');
    }).join('');
  }
  var chips=shellEl('catChips');
  if(chips){
    chips.style.display='none';
    var sel=shellEl('shellCatSel');
    if(!sel){
      sel=document.createElement('select');
      sel.id='shellCatSel';sel.className='shellCatSel';
      sel.setAttribute('aria-label',t('קטגוריה','Category','فئة'));
      sel.onchange=function(){setCat(this.value);};
      chips.parentNode.insertBefore(sel,chips);
    }
    sel.innerHTML='<option value="">'+
      t('כל הקטגוריות','All categories','كل الفئات')+'</option>'+
      CATS.map(function(c){
        return '<option value="'+esc(c.id)+'">'+esc(c.ic)+' '+
          esc(t(c.he,c.en))+'</option>';
      }).join('');
    sel.value=activeCat||'';
  }
};
var _shellRenderRaider=renderRaider;
renderRaider=function(){
  _shellRenderRaider.apply(this,arguments);
  var g=shellEl('raiderGrid');
  if(g){
    g.className='shellList';
    g.innerHTML=RAIDER.map(function(r,i){
      return shellRow('raiderDetail('+i+')','✦',esc(r[0]),
        esc(t(r[1],EN_DICT[r[1]]||r[1])),
        '<span class="shellRowMeta">'+
          esc(t(r[3],EN_DICT[r[3]]||r[3]))+'</span>');
    }).join('');
  }
  var road=shellEl('roadGrid');
  if(road){
    road.className='shellList';
    road.innerHTML=ROAD.map(function(r,i){
      return shellRow('askRoad('+i+')',esc(r[0]),
        esc(t(r[1],r[2])),'','');
    }).join('');
  }
};
var _shellRenderHubs=renderHubs;
renderHubs=function(){
  _shellRenderHubs.apply(this,arguments);
  var grid=shellEl('hubGrid');
  if(grid){
    grid.className='shellList';
    grid.innerHTML=HUBS.map(function(h){
      return shellRow("openHub('"+h.id+"')",h.ic,
        esc(t(h.he,h.en)),esc(t(h.dHe,h.dEn)),'');
    }).join('');
  }
};
/* Duplicate departments: WORLD and MOVE both carry flights,
   hotels, restaurants etc. Inside a center each topic appears
   ONCE; the merged entry opens one workspace listing every
   service from both sources — nothing deleted, no duplicate
   entry. */
var SHELL_MERGE={'mv-flights':'flights','mv-hotels':'hotels',
  'mv-sports':'sports','mv-concerts':'concerts',
  'mv-attractions':'attractions','mv-cruises':'cruises',
  'mv-restaurants':'restaurants','mv-car':'car'};
var shellMergedSeen={};
function shellMergedDept(key,worldId,moveId){
  w8Ctx=key;
  if(typeof closeSplash==='function')closeSplash();
  _shellGo(SHELL_CENTER_VIEW[key]);
  shellOpenWorkspace(key);
  var wd=worldDept(worldId),md=moveDept(moveId);
  var root=shellEl('worldRoot');
  if(!root||!wd||!md)return;
  worldState.dept=worldId;moveState.dept=moveId;
  var total=wd.services.length+md.services.length;
  root.innerHTML=
    '<h2 style="margin:0">'+wd.ic+' '+worldEsc(worldDeptName(wd))+
    ' <span dir="ltr" style="font-size:15px;color:var(--muted)">'+
    worldEsc(wd.en)+'</span></h2>'+
    '<p class="sub" style="margin:6px 0 0">'+
    worldEsc(t(wd.dHe,wd.dEn))+'</p>'+
    '<p style="margin:10px 0 0"><span class="worldPill info">'+total+' '+
    t('שירותים','services','خدمات')+'</span> '+
    '<span class="worldPill">'+worldEsc(worldDeptStatus(wd))+
    '</span></p>'+
    '<div class="worldSvcGrid">'+
    wd.services.map(worldSvcChipHtml).join('')+
    md.services.map(moveSvcChipHtml).join('')+'</div>'+
    ((worldId==='hotels'||moveId==='mv-hotels')?
      '<div class="hcMount"></div>':'');
  if(typeof hcRenderAll==='function')hcRenderAll();
  shellRenderCrumb();
  renderNav();
  window.scrollTo({top:0,behavior:'smooth'});
}
function shellMergeDeptRows(key){
  var box=shellEl('w8-'+key);
  if(!box)return;
  var grid=box.querySelector('.worldDeptGrid');
  if(!grid)return;
  var groups={};
  grid.querySelectorAll('.shellRow').forEach(function(row){
    var m=(row.getAttribute('onclick')||'')
      .match(/w8OpenDept\('(\w+)','([\w-]+)','(\w+)'\)/);
    if(!m)return;
    var target=SHELL_MERGE[m[2]]||m[2];
    (groups[target]=groups[target]||[]).push(
      {row:row,kind:m[1],id:m[2]});
  });
  Object.keys(groups).forEach(function(target){
    var g=groups[target];
    if(g.length<2)return;
    var world=g.filter(function(x){return x.kind==='world';})[0];
    var move=g.filter(function(x){return x.kind==='move';})[0];
    if(!world||!move)return;
    var keep=world.row;
    var total=0;
    g.forEach(function(x){
      var d=x.kind==='move'?moveDept(x.id):worldDept(x.id);
      if(d)total+=d.services.length;
    });
    keep.setAttribute('onclick',
      "shellMergedDept('"+key+"','"+world.id+"','"+move.id+"')");
    var meta=keep.querySelector('.shellRowMeta');
    if(meta)meta.textContent=total+' '+
      t('שירותים','services','خدمات');
    move.row.remove();
    var seenKey=key+':'+target;
    if(!shellMergedSeen[seenKey]){
      shellMergedSeen[seenKey]=1;
      shellRemoved.push('duplicate department merged: '+target);
    }
  });
  /* Acceptance fix 29.12.2026: the count pill must match the rows
     actually shown after WORLD/MOVE merging (it said 17 in
     Vacation while 11 merged rows were displayed, 2 in Fast food
     while 1 was shown). Services total stays the full sum. */
  var pill=box.querySelector('.worldPill.info');
  if(pill)pill.textContent=grid.querySelectorAll('.shellRow').length+' '+
    t('תתי-מחלקות','sub-departments','أقسام فرعية');
}
/* vacation center: the smart-vacation form is the one search;
   the duplicate quick-action row steps aside */
/* ---------- finishing dedupe (29.12.2026): entry cards once ----------
   Seven management modules each injected the same entry card into
   3–8 screens (37 cards: full repair alone sat in orders, account,
   hubs, stage/checkout/connections/master and admin). The action
   stays fully accessible in ONE central place — the management
   area (view-admin, reached via החשבון שלי). No function, screen
   or service is deleted; only the duplicate display cards go.
   Renderers that re-inject on render are wrapped below, so a
   removed duplicate never comes back on the next renderAll. */
var SHELL_ENTRY_FAMILIES=['fr','cn','md','s3','s3b','s4','s4x'];
var shellDedupedSeen={};
function shellDedupeEntries(){
  var admin=shellEl('view-admin');
  if(!admin)return 0;
  var removedNow=0;
  SHELL_ENTRY_FAMILIES.forEach(function(fam){
    var cards=[].slice.call(
      document.querySelectorAll('[id^="'+fam+'Entry"]'));
    if(!cards.length)return;
    var keep=cards.filter(function(c){return admin.contains(c);})[0];
    if(!keep){keep=cards[0];admin.appendChild(keep);}
    cards.forEach(function(c){
      if(c===keep)return;
      if(!shellDedupedSeen[c.id]){
        shellDedupedSeen[c.id]=1;
        shellRemoved.push('duplicate entry card: '+c.id+
          ' (kept once in management)');
      }
      c.remove();removedNow++;
    });
  });
  return removedNow;
}
['renderCn','renderMd','renderS3','renderS3b','renderS4','renderS4x',
 'frInsertEntries'].forEach(function(name){
  if(typeof window[name]!=='function')return;
  var orig=window[name];
  window[name]=function(){
    var r=orig.apply(this,arguments);
    shellDedupeEntries();
    return r;
  };
});

/* ---------- compact shopping (29.12.2026) ----------
   One title and one product search (the center's own), then two
   compact groups — international (the WORLD shopping department
   with all its services + the four stores as one-line status
   rows) and local (nearby shops through the same search, the
   shopping list/info). The duplicate WORLD heading, second
   service search, provider paragraph, orders button and the
   separate waiting tag are gone as duplicates; every service,
   store status, cart and info capability stays. */
function shellShopLocal(){
  var q=shellEl('prodSearch');
  var v=q?q.value.trim():'';
  var ask=shellEl('ask');
  if(ask)ask.value=v||t('חנות','shop','متجر');
  if(typeof doIt==='function')doIt();
}
function shellCompactShopping(){
  var box=shellEl('w8-shopping');
  if(!box)return;
  var c=w8Center('shopping');
  var depts=c?w8Depts(c):[];
  var stores=(typeof ISC_STORES!=='undefined')?ISC_STORES:[];
  /* Compact provider list: the four stores by name with their
     real status each, inside .worldKeepNames — the marked area
     where the owner's WORLD spec lists them by name (services
     162–165), so the hide-supplier-names scrubber leaves them.
     No store is shown connected without a successful API check;
     Amazon shows its affiliate link as connected and its in-app
     API as waiting, exactly as they are. */
  function storeMeta(st){
    if(st.id==='amazon')
      return t('● קישור מחובר · API ממתין','● Link connected · API waiting',
        '● الرابط متصل · API بانتظار');
    return (typeof shopShortStatus==='function')
      ?shopShortStatus(st).label:'';
  }
  box.innerHTML=
    '<h3 class="shellMenuLabel">🌍 '+
      t('בינלאומי','International','دولي')+'</h3>'+
    '<div class="shellList">'+
      depts.map(function(x){return w8DeptCard(x,'shopping');}).join('')+
    '</div>'+
    '<div class="shellList worldKeepNames">'+
      stores.map(function(st){
        return '<div class="shellRow shellStoreRow">'+
          '<span class="shellRowIc" aria-hidden="true">'+st.ic+'</span>'+
          '<span class="shellRowMain"><b dir="ltr">'+esc(st.name)+
          '</b></span><span class="shellRowMeta">'+
          esc(storeMeta(st))+'</span></div>';
      }).join('')+
      /* eBay added at the owner's request (29.12.2026) as a fifth
         store, honestly waiting: no agreement, API permission or
         connection test yet, so no products/prices from it. */
      '<div class="shellRow shellStoreRow">'+
        '<span class="shellRowIc" aria-hidden="true">🏷️</span>'+
        '<span class="shellRowMain"><b dir="ltr">eBay</b></span>'+
        '<span class="shellRowMeta">⏳ '+
        t('ממתין להסכם / API','Waiting for agreement / API',
          'بانتظار اتفاق / API')+'</span></div>'+
    '</div>'+
    '<h3 class="shellMenuLabel">📍 '+t('מקומי','Local','محلي')+'</h3>'+
    '<div class="shellList">'+
      shellRow('shellShopLocal()','📍',
        t('חנויות ועסקים בקרבתך','Shops & businesses near you',
          'متاجر وأعمال بالقرب منك'),
        t('תוצאות מקומיות לפי מרחק, באותו חיפוש',
          'Local results by distance, in the same search',
          'نتائج محلية حسب المسافة، في نفس البحث'),'')+
      shellRow('shopOpenInfo()','📝',
        t('רשימת הקניות שלי ועוד','My shopping list & more',
          'قائمة التسوق والمزيد'),
        t('רשימה, מידע והזמנה מיוחדת','List, info & special order',
          'قائمة ومعلومات وطلب خاص'),'')+
    '</div>';
  if(!shellDedupedSeen['shopping-compact']){
    shellDedupedSeen['shopping-compact']=1;
    shellRemoved.push('shopping duplicate WORLD heading + second search');
  }
}
/* Finishing fix: opening a WORLD department/service clears a stale
   MOVE department (and vice versa) so the workspace always opens
   inside its own center. */
if(typeof w8OpenDept==='function'){
  var _shellW8OpenDept=w8OpenDept;
  w8OpenDept=function(kind,dept,center){
    if(kind==='move'&&typeof worldState!=='undefined')
      worldState.dept=null;
    if(kind!=='move'&&typeof moveState!=='undefined')
      moveState.dept=null;
    return _shellW8OpenDept.apply(this,arguments);
  };
}
if(typeof worldOpenSvc==='function'){
  var _shellWorldOpenSvc=worldOpenSvc;
  worldOpenSvc=function(){
    if(typeof moveState!=='undefined')moveState.dept=null;
    return _shellWorldOpenSvc.apply(this,arguments);
  };
}
if(typeof moveOpenSvc==='function'){
  var _shellMoveOpenSvc=moveOpenSvc;
  moveOpenSvc=function(){
    if(typeof worldState!=='undefined')worldState.dept=null;
    return _shellMoveOpenSvc.apply(this,arguments);
  };
}

/* ---------- uniform vacation component (finishing) ----------
   One shared component for every vacation result group (flights,
   hotels, transfers, activities, packages, cart, planner, mine):
   a compact row that expands on tap only. One summary, one tab
   row, one primary search. Nothing removed — content moves into
   the expandable body. */
function shellUniRow(item){
  if(!item||item.getAttribute('data-shell-uni'))return;
  item.setAttribute('data-shell-uni','1');
  var smalls=[].slice.call(item.querySelectorAll(':scope > small'));
  if(!smalls.length)return;
  var det=document.createElement('details');
  det.className='shellUniDetails';
  var sum=document.createElement('summary');
  sum.textContent=t('פרטים','Details','تفاصيل');
  det.appendChild(sum);
  smalls.forEach(function(sm){det.appendChild(sm);});
  item.appendChild(det);
}
function shellCompactVacation(){
  var res=shellEl('svResults');
  /* one summary only: the live form summary stays, the duplicate
     results summary goes */
  var dup=shellEl('svResSummary');
  if(dup){
    if(!shellMergedSeen['vacation-summary']){
      shellMergedSeen['vacation-summary']=1;
      shellRemoved.push('vacation duplicate summary');
    }
    dup.remove();
  }
  /* one collapsible summary, closed by default (short form
     29.12.2026): tap "סיכום החופשה" to open; it still updates
     live from the form fields */
  var live=shellEl('svLiveSummary');
  if(live&&!live.closest('details')){
    var sd=document.createElement('details');
    sd.className='shellSumDetails';
    var ss=document.createElement('summary');
    ss.textContent=t('סיכום החופשה','Vacation summary','ملخص الإجازة');
    live.parentNode.insertBefore(sd,live);
    sd.appendChild(ss);sd.appendChild(live);
  }
  /* one primary search: planner becomes a small secondary chip */
  document.querySelectorAll(
    '#svPanel .worldActions button[onclick*="svOpenPlanner"]')
    .forEach(function(b){b.className='worldChip';});
  if(!res)return;
  /* six tabs only: cart/total and my-vacation stay as sections
     below (orders live in My orders), not duplicate tabs */
  res.querySelectorAll('.svNav button').forEach(function(b){
    var oc=b.getAttribute('onclick')||'';
    if(oc.indexOf('svBuild')>-1||oc.indexOf('svMine')>-1)b.remove();
  });
  /* tab row opens the uniform component, then scrolls to it */
  res.querySelectorAll('.svNav button').forEach(function(b){
    var m=/getElementById\('([^']+)'\)/.exec(
      b.getAttribute('onclick')||'');
    if(m)b.setAttribute('onclick',
      "shellOpenUni('"+m[1]+"')");
  });
  var first=true;
  ['svFlights','svHotels','svTransfers','svActivities',
   'svPackages','svBuild','svPlanner','svMine'].forEach(function(id){
    var sec=shellEl(id);
    if(!sec||sec.tagName==='DETAILS')return;
    var det=document.createElement('details');
    det.id=id;
    det.className='worldPanel shellUni';
    if(first||(window.__shellUniOpen&&window.__shellUniOpen[id]))
      det.open=true;
    first=false;
    det.addEventListener('toggle',function(){
      window.__shellUniOpen=window.__shellUniOpen||{};
      window.__shellUniOpen[det.id]=det.open;
    });
    var h=sec.querySelector(':scope > h3');
    var sum=document.createElement('summary');
    sum.className='shellUniSum';
    sum.innerHTML=h?h.innerHTML:id;
    det.appendChild(sum);
    [].slice.call(sec.childNodes).forEach(function(n){
      if(n!==h)det.appendChild(n);
    });
    sec.parentNode.replaceChild(det,sec);
  });
  /* uniform expandable rows inside the groups */
  res.querySelectorAll(
    '#svTransfers .worldSvc,#svPackages .worldDept')
    .forEach(shellUniRow);
  /* activities: title stays a tap target opening its department,
     description expands on tap */
  res.querySelectorAll('#svActivities .worldDept').forEach(function(b){
    if(b.getAttribute('data-shell-uni'))return;
    var row=document.createElement('div');
    row.className='worldDept shellUniRow';
    row.setAttribute('data-shell-uni','1');
    var btn=document.createElement('button');
    btn.type='button';btn.className='shellUniBtn';
    btn.setAttribute('onclick',b.getAttribute('onclick')||'');
    var ic=b.querySelector('.wdIc'),tt=b.querySelector('b'),
        cnt=b.querySelector('.wdCount');
    btn.innerHTML=(ic?ic.outerHTML:'')+(tt?tt.outerHTML:'')+
      (cnt?' <span class="wdCount">'+cnt.textContent+'</span>':'');
    row.appendChild(btn);
    var sm=b.querySelector('small');
    if(sm){
      var det=document.createElement('details');
      det.className='shellUniDetails';
      var sum=document.createElement('summary');
      sum.textContent=t('פרטים','Details','تفاصيل');
      det.appendChild(sum);det.appendChild(sm);
      row.appendChild(det);
    }
    b.parentNode.replaceChild(row,b);
  });
}
function shellOpenUni(id){
  var el=shellEl(id);
  if(!el)return;
  if(el.tagName==='DETAILS')el.open=true;
  el.scrollIntoView({behavior:'smooth',block:'start'});
}

var _shellW8Render=w8Render;
w8Render=function(key){
  var r=_shellW8Render.apply(this,arguments);
  /* Global Information Engine serves every center: one compact
     row at the end of the center, same engine as on Home. */
  var giBox=shellEl('w8-'+key);
  if(giBox&&!giBox.querySelector('.giCenterBtn')){
    giBox.insertAdjacentHTML('beforeend',
      '<button type="button" class="shellRow giCenterBtn" '+
      'onclick="openGlobalInfo()" style="margin-top:10px;border:1px solid var(--line);border-radius:14px;background:var(--card)">'+
      '<span class="shellRowIc" aria-hidden="true">🌍</span>'+
      '<span class="shellRowMain"><b>'+
      t('מנוע מידע עולמי','Global Information Engine','محرك المعلومات العالمي')+
      '</b><small>'+t('מקומות, מזג אוויר, שעה מקומית ומידע מכל העולם',
        'Places, weather, local time and knowledge worldwide',
        'أماكن وطقس ووقت محلي ومعلومات من كل العالم')+
      '</small></span><span class="shellRowGo" aria-hidden="true">‹</span></button>');
  }
  if(key==='shopping'){shellCompactShopping();return r;}
  shellMergeDeptRows(key);
  if(key==='vacation'){
    shellCompactVacation();
    var box=shellEl('w8-vacation');
    if(box){
      var acts=box.querySelectorAll(':scope > .worldActions');
      acts.forEach(function(a){
        if(a.querySelector('[onclick*="w8Quick"]')){
          if(!shellMergedSeen['vacation-quick']){
            shellMergedSeen['vacation-quick']=1;
            shellRemoved.push('vacation duplicate quick actions');
          }
          a.remove();
        }
      });
    }
  }
  return r;
};
var _shellRenderRecent=(typeof renderRecent==='function')?renderRecent:null;
if(_shellRenderRecent){
  renderRecent=function(){
    _shellRenderRecent.apply(this,arguments);
    var wrap=shellEl('shellRecent');
    if(wrap)wrap.style.display=
      (typeof recents!=='undefined'&&recents.length)?'':'none';
  };
}

/* ---------- account menu: tools + management, separated ---------- */
function shellAccountMenuHtml(){
  function row(act,ic,he,en,smallHe,smallEn){
    return '<button type="button" class="shellRow" onclick="'+act+'">'+
      '<span class="shellRowIc" aria-hidden="true">'+ic+'</span>'+
      '<span class="shellRowMain"><b data-he="'+he+'" data-en="'+en+'">'+
      t(he,en)+'</b><small data-he="'+smallHe+'" data-en="'+smallEn+'">'+
      t(smallHe,smallEn)+'</small></span>'+
      '<span class="shellRowGo" aria-hidden="true">‹</span></button>';
  }
  return '<section id="shellAccountMenu"><h2 data-he="האזור שלי" '+
    'data-en="My area">'+t('האזור שלי','My area')+'</h2>'+
    '<div class="shellList">'+
    row("go('assistant')",'🧭','הכלים שלי','My tools',
      'משימות, תזכורות, משפחה, צילום תקלה','Tasks, reminders, family, photo help')+
    row("go('hubs')",'🗂️','מרכזי DO IT — 15 תחומים','DO IT centers — 15 areas',
      'כל תחומי DO IT במקום אחד','Every DO IT area in one place')+
    row("go('business')",'🏢','לעסקים וספקים','For businesses & providers',
      'הרשמת עסק ופרופיל ספק','Business registration & provider profile')+
    '</div><h3 class="shellMenuLabel" data-he="ניהול" data-en="Management">'+
    t('ניהול','Management')+'</h3><div class="shellList">'+
    row("go('admin')",'🛠️','אזור ניהול','Management area',
      'מאגר שירותים, דוחות, ספקים ואבטחה','Registry, reports, providers, security')+
    row("go('bizdb')",'🗄️','מאגר עסקים','Business database',
      'סריקה, ייבוא, אימות ואיכות נתונים','Scan, import, verification, data quality')+
    '<a class="shellRow" href="assets/acceptance-2026-12-29/REPORT.md" '+
    'download style="text-decoration:none">'+
    '<span class="shellRowIc" aria-hidden="true">✅</span>'+
    '<span class="shellRowMain"><b>'+
    t('דוח בדיקת קבלה מלאה','Full acceptance test report','تقرير اختبار القبول')+
    '</b><small>'+t('29.12.2026 · עבר / נכשל / לא נבדק / ממתין להרשאות + צילומי בית ושמונת המרכזים',
      '29.12.2026 · passed / failed / untested / waiting for permissions + home & 8-center screenshots',
      '29.12.2026')+'</small></span>'+
    '<span class="shellRowGo" aria-hidden="true">‹</span></a>'+
    '</div></section>';
}

/* ---------- structure report (admin) + self test ---------- */
function shellCounts(){
  return {
    tiles:document.querySelectorAll('#splash .hpTile').length,
    svc:(typeof SVC!=='undefined')?SVC.length:0,
    cats:(typeof CATS!=='undefined')?CATS.length:0,
    world:(typeof WORLD_SERVICES!=='undefined')?WORLD_SERVICES.length:0,
    move:(typeof MOVE_SERVICES!=='undefined')?MOVE_SERVICES.length:0,
    hubs:(typeof HUBS!=='undefined')?HUBS.length:0,
    raider:(typeof RAIDER!=='undefined')?RAIDER.length:0
  };
}
function shellReportHtml(){
  var c=shellCounts();
  function kv(k,v){return '<div class="kv"><span>'+k+'</span><b>'+v+
    '</b></div>';}
  return '<section id="shellReport"><h2>🧭 '+
    t('דוח מבנה — ארגון מחדש','Structure report — reorganization',
      'تقرير البنية')+'</h2><div class="card">'+
    kv(t('מסכי בית','Home screens','شاشات رئيسية'),'2 → 1')+
    kv(t('מסכים ראשיים ללקוח','Customer main screens','شاشات رئيسية'),
      '17 → 10 ('+t('בית + 8 מרכזים + תוצאות','home + 8 centers + results',
      'رئيسية + 8 مراكز + نتائج')+')')+
    kv(t('אזורי ניווט','Navigation areas','مناطق تنقل'),
      '8 → 2 ('+t('סרגל תחתון אחד + מיקום','one bottom bar + breadcrumb',
      'شريط سفلي واحد + موقع')+')')+
    kv(t('כרטיסים ואזורים כפולים שהוסרו',
      'Duplicate cards/sections removed','بطاقات مكررة أُزيلت'),
      shellRemoved.length)+
    kv(t('מרכזים במסך הבית','Home centers','مراكز رئيسية'),
      c.tiles+' / 8')+
    kv(t('שירותים במאגר שנשמרו','Registry services preserved',
      'خدمات محفوظة'),c.svc+' · '+c.cats+' '+
      t('קטגוריות','categories','فئات'))+
    kv('DO IT WORLD',c.world+' '+t('שירותים','services','خدمات'))+
    kv('MOVE',c.move+' '+t('שירותים','services','خدمات'))+
    kv(t('תחומי DO IT (15)','DO IT areas (15)','مجالات DO IT'),c.hubs)+
    kv(t('תכונות Raider','Raider features','ميزات Raider'),c.raider)+
    '<p class="sub" style="margin:12px 0 0">'+
    t('כל שירות נפתח באזור עבודה אחיד בתוך המרכז שלו. כלי ניהול, דוחות ואבטחה נמצאים באזור הניהול דרך החשבון שלי. שום שירות, חיבור או סטטוס ספק לא שונה.',
      'Every service opens in one uniform workspace inside its center. Management, reports and security live in the management area via My account. No service, connection or provider status was changed.',
      'كل خدمة تفتح في مساحة عمل موحدة داخل مركزها. الإدارة والتقارير والأمان في منطقة الإدارة عبر حسابي.')+
    '</p><div class="worldActions"><button type="button" class="bigbtn" '+
    'onclick="shellSelfTest()">▶ '+
    t('הרץ בדיקת ניווט מלאה','Run full navigation test','فحص تنقل كامل')+
    '</button></div><div id="shellTestOut" aria-live="polite"></div>'+
    /* Browser QA of the shell, actually run 29.12.2026 (mobile
       390px + desktop): one home, all 8 centers, departments and
       services inside their center, hotels/flights in Vacation,
       shopping, orders, account, management, back/home/AI,
       breadcrumbs, order buttons, scrolling, JS errors. */
    '<h3 style="margin:16px 0 6px">🧪 '+
    t('דוח בדיקת shell בדפדפן — 29.12.2026',
      'Shell browser QA report — 29.12.2026','تقرير فحص المتصفح')+
    '</h3>'+
    kv(t('מסך בית יחיד + 8 מרכזים','One home + 8 centers','رئيسية واحدة'),
      '✅')+
    kv(t('מעבר לכל 8 המרכזים','All 8 centers opened','كل المراكز'),'✅ 8/8')+
    kv(t('מחלקות ושירותים WORLD/MOVE בתוך המרכז',
      'WORLD/MOVE departments & services inside their center',
      'أقسام وخدمات'),'✅')+
    kv(t('מלונות וטיסות בתוך חופשה','Hotels & flights in Vacation',
      'فنادق وطيران'),'✅')+
    kv(t('חזרה / בית / AI + פירורי לחם','Back / Home / AI + breadcrumb',
      'عودة / رئيسية'),'✅')+
    kv(t('חשבון, ניהול וכפתורי הזמנה','Account, management, order buttons',
      'حساب وإدارة'),'✅')+
    kv(t('גלילה ומסך צר (390px) + מחשב','Scroll, narrow screen + desktop',
      'تمرير وشاشة ضيقة'),'✅')+
    kv(t('שגיאות JavaScript בזמן שימוש','JavaScript errors in use',
      'أخطاء JavaScript'),'✅ 0')+
    kv(t('shellTest מובנית','Built-in shellTest','فحص مدمج'),'✅ 30/30')+
    kv(t('תקלות שנמצאו ותוקנו','Faults found & fixed','أعطال أُصلحت'),
      '3')+
    '<p class="sub" style="margin:10px 0 0">'+
    t('תוקן: חיפוש "כבישי אגרה" פתח מחלקה קודמת במרכז שגוי (moveOpen התעלם ממזהה המחלקה); כרטיס ההעדפות בחשבון נחתך במסך צר; תוצאות shellTest הוסתרו במסך הניהול.',
      'Fixed: searching "toll roads" opened a stale department in the wrong center (moveOpen dropped the department id); the account preferences card was clipped on narrow screens; shellTest results were hidden in the admin screen.',
      'أُصلح: بحث الطرق ذات الرسوم، قص بطاقة الحساب، إخفاء نتائج الفحص.')+
    '</p>'+
    /* Finishing pass 29.12.2026: duplicate entry cards (full
       repair and six more management modules) now live once, in
       this management area; one bottom nav in the DOM; compact
       shopping. The button below actually opens every center,
       department and WORLD/MOVE service and runs search, order,
       cancel, cart, back and home — counts come from the run. */
    '<h3 style="margin:16px 0 6px">🏁 '+
    t('גימור כפילויות + קניות קומפקטי — 29.12.2026',
      'Duplicate finishing + compact shopping — 29.12.2026',
      'إنهاء التكرارات + تسوق مدمج')+'</h3>'+
    kv(t('כרטיס "תיקון מלא"','"Full repair" entry card','بطاقة الإصلاح'),
      t('אחד, כאן בניהול','one, here in management','واحدة، هنا'))+
    kv(t('כרטיסי כניסה כפולים שהוסרו','Duplicate entry cards removed',
      'بطاقات مكررة أُزيلت'),
      Object.keys(shellDedupedSeen).filter(function(k){
        return /Entry/.test(k);}).length)+
    kv(t('ניווט תחתון','Bottom navigation','تنقل سفلي'),
      t('אחד','one','واحد'))+
    kv(t('קניות','Shopping','تسوق'),
      t('כותרת וחיפוש אחד, מקומי/בינלאומי, ספקים וסל קומפקטיים',
        'one title & search, local/international, compact providers & cart',
        'عنوان وبحث واحد'))+
    kv(t('חופשה','Vacation','إجازة'),
      t('תוצאות ופעילויות קומפקטיות, רכיב אחיד, תאריכים מסונכרנים',
        'compact results & activities, uniform component, synced dates',
        'نتائج مدمجة وتواريخ متزامنة'))+
    kv(t('תצוגה','Display','العرض'),
      t('כלל אחיד: רשימות, כרטיסים וכפתורים באותו גודל בכל המערכת',
        'one rule: lists, cards and buttons the same size everywhere',
        'قاعدة موحدة في كل النظام'))+
    '<div class="worldActions"><button type="button" class="bigbtn" '+
    'onclick="shellFinishTest()">▶ '+
    t('הרץ בדיקת גימור מלאה','Run full finishing test','فحص إنهاء كامل')+
    '</button></div><div id="shellFinishOut" aria-live="polite"></div>'+
    '</div></section>';
}
function shellSelfTest(){
  var rows=[];
  function check(name,ok,detail){
    rows.push({name:name,ok:!!ok,detail:String(detail||'')});
  }
  var c=shellCounts();
  check('8 home centers',c.tiles===8,c.tiles+'/8');
  check('registry preserved',c.svc>0,c.svc+' services');
  check('WORLD preserved',c.world===221,c.world+'/221');
  check('MOVE preserved',c.move===257,c.move+'/257');
  check('one bottom nav',!!shellEl('bnav')&&
    document.querySelectorAll('.bnav').length===1&&
    !document.querySelector('.hpNav'),'');
  check('top menu removed',!shellEl('topnav'),'');
  check('floating back/AI removed',
    !shellEl('backFab')&&!shellEl('aiFab'),'');
  check('full repair entry once, in management',
    document.querySelectorAll('[id^="frEntry"]').length===1&&
    shellEl('view-admin').contains(shellEl('frEntryAdmin')),
    document.querySelectorAll('[id^="frEntry"]').length+' card');
  Object.keys(SHELL_CENTER_VIEW).forEach(function(key){
    world8Open(key);
    var view=shellEl('view-'+SHELL_CENTER_VIEW[key]);
    check('center '+key,view&&view.classList.contains('on')&&
      !shellHost,'view-'+SHELL_CENTER_VIEW[key]);
  });
  /* one department workspace per center that has departments */
  W8_CENTERS.forEach(function(center){
    var depts=w8Depts(center);
    if(!depts.length)return;
    var x=depts[0];
    w8OpenDept(x.kind,x.d.id,center.key);
    var view=shellEl('view-'+SHELL_CENTER_VIEW[center.key]);
    var root=shellEl('worldRoot');
    check('workspace in '+center.key,
      shellHost===center.key&&view.contains(root)&&
      view.classList.contains('shellWorkOpen'),x.d.id);
    goBack();
    check('back to '+center.key+' list',!shellHost&&
      view.classList.contains('on'),'');
  });
  go('home');
  check('go(home) lands on the one home',
    document.body.classList.contains('splash-open'),'');
  var passed=rows.filter(function(r){return r.ok;}).length;
  var out=shellEl('shellTestOut');
  if(out)out.innerHTML='<p style="margin:12px 0 6px"><b>'+
    t('בדיקות ניווט','Navigation tests','فحوصات تنقل')+': '+passed+'/'+
    rows.length+' '+t('עברו','passed','نجحت')+'</b></p>'+
    rows.map(function(r){
      return '<div class="kv"><span>'+(r.ok?'✅':'❌')+' '+esc(r.name)+
        '</span><b>'+esc(r.detail)+'</b></div>';
    }).join('');
  window.__shellTest={passed:passed,total:rows.length,rows:rows};
  /* QA fix 29.12.2026: the test ends on Home (that is one of the
     checks), which hid the results in the admin screen. Return
     to the management area so the report is actually visible. */
  go('admin');
  var rep=shellEl('shellReport');
  if(rep)rep.scrollIntoView({behavior:'smooth',block:'start'});
  return window.__shellTest;
}

/* ---------- finishing test: actual actions, counted ----------
   Opens every center, every WORLD/MOVE department and every
   WORLD/MOVE service in its own center (not just the first
   department), then runs search, order, cancel, cart, shopping
   and back/home for real. The test order/cart are restored to
   their pre-test state afterwards, so no request is left behind.
   Output: services/actions actually checked + open faults only. */
function shellFinishTest(){
  var out=shellEl('shellFinishOut');
  var faults=[],actions=0,services=0,depts=0,centers=0,screens=0;
  function fault(msg){if(faults.length<30)faults.push(msg);}
  function act(name,fn){
    actions++;
    try{return fn();}catch(e){fault(name+': '+e.message);return null;}
  }
  function visible(el){
    if(!el)return false;
    var s=getComputedStyle(el),r=el.getBoundingClientRect();
    return s.display!=='none'&&s.visibility!=='hidden'&&
      r.width>0&&r.height>0;
  }
  if(out)out.innerHTML='<p class="sub" style="margin:12px 0 0">⏳ '+
    t('בודק בפועל…','Checking for real…','جارٍ الفحص…')+'</p>';

  /* duplicates / structure, from the loaded DOM */
  act('one home',function(){
    if(document.querySelectorAll('#splash .hpTile').length!==8)
      fault('home tiles != 8');
    var vh=shellEl('view-home');
    if(vh&&visible(vh)&&document.body.classList.contains('splash-open'))
      fault('second home visible');
  });
  act('one bottom nav',function(){
    var navs=[].slice.call(document.querySelectorAll('.bnav,.hpNav'))
      .filter(visible);
    if(navs.length!==1)fault('visible bottom navs: '+navs.length);
    if(shellEl('backFab')||shellEl('aiFab'))
      fault('floating duplicate buttons remain');
  });
  SHELL_ENTRY_FAMILIES.forEach(function(fam){
    act('entry '+fam,function(){
      var cards=document.querySelectorAll('[id^="'+fam+'Entry"]');
      if(cards.length!==1)
        fault(fam+' entry cards: '+cards.length);
      else if(!shellEl('view-admin').contains(cards[0]))
        fault(fam+' entry not in management');
    });
  });
  act('shopping compact',function(){
    world8Open('shopping');
    var view=shellEl('view-market');
    var h2=view.querySelectorAll('h2');
    if(h2.length!==1)fault('shopping titles: '+h2.length);
    if(!shellEl('prodSearch')||shellEl('w8Q-shopping'))
      fault('shopping search not single');
    if(view.querySelectorAll('.shellStoreRow').length!==5)
      fault('shopping provider rows != 5');
    ['Amazon','Temu','SHEIN','AliExpress','eBay'].forEach(function(n){
      if(view.textContent.indexOf(n)<0)
        fault('shopping provider missing: '+n);
    });
    if(!shellEl('shopCartBtn'))fault('shopping cart button missing');
    if(!shellEl('amzBtn')||!shellEl('amzDisclosure'))
      fault('Amazon link/disclosure missing');
    var seen={},dup=0;
    view.querySelectorAll('button[onclick]').forEach(function(b){
      var k=b.getAttribute('onclick')+'|'+b.textContent.trim();
      if(seen[k])dup++;seen[k]=1;
    });
    if(dup)fault('shopping duplicate buttons: '+dup);
  });

  /* every center + management screens: opens, non-empty */
  Object.keys(SHELL_CENTER_VIEW).forEach(function(key){
    act('center '+key,function(){
      world8Open(key);centers++;
      var view=shellEl('view-'+SHELL_CENTER_VIEW[key]);
      if(!view||!view.classList.contains('on'))
        fault('center '+key+' did not open');
      else if((view.innerText||'').trim().length<40)
        fault('center '+key+' empty');
      var crumb=shellEl('shellCrumb');
      if(!crumb||crumb.textContent.indexOf(shellCenterName(key))<0)
        fault('breadcrumb missing '+key);
    });
  });
  ['assistant','hubs','business','admin','bizdb'].forEach(function(v){
    act('screen '+v,function(){
      go(v);screens++;
      var view=shellEl('view-'+v);
      if(!view||!view.classList.contains('on')||
         (view.innerText||'').trim().length<40)
        fault('screen '+v+' empty/not open');
    });
  });
  /* registry: every loaded service rendered with an action */
  act('registry rows',function(){
    world8Open('pros');
    var rows=document.querySelectorAll('#svcGrid .shellSvcRow');
    if(rows.length!==SVC.length)
      fault('registry rows '+rows.length+'/'+SVC.length);
    services+=rows.length;
  });

  /* every department + every service, in chunks so the page
     stays responsive; each service panel must show its own
     name, a form and order/cart actions. */
  var jobs=[];
  W8_CENTERS.forEach(function(c){
    w8Depts(c).forEach(function(x){
      jobs.push({kind:x.kind,dept:x.d,center:c.key,svc:null});
      x.d.services.forEach(function(s){
        jobs.push({kind:x.kind,dept:x.d,center:c.key,svc:s});
      });
    });
  });
  var i=0;
  function chunk(){
    var end=Math.min(jobs.length,i+40);
    for(;i<end;i++){
      (function(job){
        if(!job.svc){
          act('dept '+job.dept.id,function(){
            w8OpenDept(job.kind,job.dept.id,job.center);depts++;
            var root=shellEl('worldRoot');
            if(shellHost!==job.center)
              fault('dept '+job.dept.id+' host '+shellHost);
            if(!root||root.textContent.indexOf(
                 worldDeptName(job.dept))<0)
              fault('dept '+job.dept.id+' title missing');
          });
        }else{
          act('svc '+job.kind+' '+job.svc.n,function(){
            if(job.kind==='move')moveOpenSvc(job.svc.n);
            else worldOpenSvc(job.svc.n);
            services++;
            var panel=shellEl(job.kind==='move'
              ?'moveSvcPanel':'worldSvcPanel');
            if(!panel){
              fault('service '+job.kind+' '+job.svc.n+' no panel');
              return;
            }
            if(panel.textContent.indexOf(
                 worldSvcName(job.svc))<0)
              fault('service '+job.kind+' '+job.svc.n+' title mismatch');
            if(panel.querySelectorAll('input').length<2)
              fault('service '+job.kind+' '+job.svc.n+' no form');
            var req=panel.querySelector(
              'button[onclick*="RequestSvc('+job.svc.n+')"]');
            var cart=panel.querySelector(
              'button[onclick*="AddSvcToCart('+job.svc.n+')"]');
            if(!req||!cart)
              fault('service '+job.kind+' '+job.svc.n+' actions missing');
            if(shellHost!==job.center)
              fault('service '+job.kind+' '+job.svc.n+
                ' wrong center '+shellHost);
          });
        }
      })(jobs[i]);
    }
    if(out)out.innerHTML='<p class="sub" style="margin:12px 0 0">⏳ '+
      t('בודק בפועל…','Checking for real…','جارٍ الفحص…')+' '+
      i+'/'+jobs.length+'</p>';
    if(i<jobs.length){setTimeout(chunk,0);return;}
    finish();
  }
  function finish(){
    /* search actions */
    act('center search',function(){
      world8Open('vacation');
      var el=shellEl('w8Q-vacation');
      el.value=t('מלון','hotel','فندق');
      w8SearchSubmit({preventDefault:function(){}},'vacation');
      var res=shellEl('w8Res-vacation');
      if(!res||!res.querySelectorAll('button').length)
        fault('vacation center search: no results');
    });
    act('global search toll roads',function(){
      var ask=shellEl('ask');ask.value='כבישי אגרה';
      doIt();
      if(shellHost!=='raider'||moveState.dept!=='mv-toll')
        fault('toll search host/dept: '+shellHost+'/'+moveState.dept);
    });
    act('shopping search',function(){
      world8Open('shopping');
      shellEl('prodSearch').value=t('אוזניות','headphones','سماعات');
      shopSearch();
      var rb=shellEl('iscResultsBox');
      if(!rb||!(rb.textContent||'').trim())
        fault('shopping search: no state/results');
    });
    act('shopping cart+info',function(){
      world8Open('shopping');
      shopGoCart();
      var wrap=shellEl('shopCartWrap');
      if(!wrap||wrap.hidden)fault('cart did not open');
      shopGoCart();
      if(wrap&&!wrap.hidden)fault('cart did not close');
      shopOpenInfo();
      if(shellEl('shopInfoSheet').hidden)fault('info did not open');
      shopCloseInfo();
    });
    /* order + cancel + cart, restored afterwards */
    act('order/cancel/cart',function(){
      var ordersBefore=(typeof exLoad==='function')?exLoad():[];
      var cartBefore=(typeof lsGet==='function')
        ?lsGet(WORLD_CART_KEY):null;
      w8OpenDept('world','hotels','vacation');
      var svc=worldDept('hotels').services[0];
      worldOpenSvc(svc.n);
      var panel=shellEl('worldSvcPanel');
      var notes=shellEl('worldF_notes');
      if(notes)notes.value='בדיקת גימור '+Date.now();
      panel.querySelector(
        'button[onclick*="worldAddSvcToCart"]').click();
      var cartNow=worldLoad(WORLD_CART_KEY,[]);
      if(!cartNow.length)fault('add to cart failed');
      panel=shellEl('worldSvcPanel')||panel;
      worldOpenSvc(svc.n);
      notes=shellEl('worldF_notes');
      if(notes)notes.value='בדיקת גימור '+Date.now();
      shellEl('worldSvcPanel').querySelector(
        'button[onclick*="worldRequestSvc"]').click();
      var after=exLoad();
      var mine=after.filter(function(o){
        return !ordersBefore.some(function(b){return b.id===o.id;});
      })[0];
      if(!mine)fault('order request not created');
      else{
        world8Open('orders');
        if(shellEl('view-orders').textContent.indexOf(mine.id)<0&&
           shellEl('view-orders').textContent.indexOf(
             worldSvcName(svc))<0)
          fault('order not shown in My orders');
        worldCancelOrder(mine.id);
        var cancelled=exLoad().filter(function(o){
          return o.id===mine.id;})[0];
        if(!cancelled||!/cancel/.test(
             String(cancelled.orderStatus)+' '+
             String(cancelled.cancelStatus||'')))
          fault('cancel not recorded');
      }
      exSave(ordersBefore);
      if(cartBefore==null){
        try{localStorage.removeItem(WORLD_CART_KEY);}catch(e){}
      }else lsSet(WORLD_CART_KEY,cartBefore);
    });
    act('vacation dates',function(){
      if(typeof svShift==='function'&&svShift('2026-12-30',1)!=='2026-12-31')
        fault('vacation date shift loses a day');
      if(typeof svState!=='undefined'){
        var keep={dest:svState.dest,from:svState.from,to:svState.to,
          searched:svState.searched};
        w8Render('vacation');
        var d=shellEl('svDest'),f=shellEl('svFrom'),to=shellEl('svTo');
        if(!d||!f||!to)fault('vacation date fields missing');
        else{
          d.value='London';f.value='2027-03-10';to.value='2027-03-09';
          svDatesChanged();
          if(!(svState.to>svState.from))
            fault('return not after departure: '+svState.from+'/'+svState.to);
          if(svNights()!==1)fault('nights wrong: '+svNights());
          var sum=shellEl('svLiveSummary');
          if(!sum||sum.textContent.indexOf(svState.from)<0||
             sum.textContent.indexOf(svState.to)<0)
            fault('date summary does not match form');
          if(typeof hcState!=='undefined'&&
             (hcState.checkin!==svState.from||hcState.checkout!==svState.to))
            fault('hotel dates not synced');
        }
        svState.dest=keep.dest;svState.from=keep.from;
        svState.to=keep.to;svState.searched=keep.searched;
        svSave();svPushToProviders();w8Render('vacation');
      }
    });
    act('compact vacation results',function(){
      if(typeof svState!=='undefined'){
        var keep2={dest:svState.dest,from:svState.from,to:svState.to,
          searched:svState.searched};
        svState.dest='London';svState.from='2027-03-10';
        svState.to='2027-03-13';svState.searched=true;
        w8Render('vacation');
        ['svFlights','svHotels','svTransfers','svActivities',
         'svPackages','svBuild','svPlanner','svMine'].forEach(function(id){
          var el=shellEl(id);
          if(!el)fault('vacation section missing '+id);
          else if(el.className.indexOf('worldPanel')<0)
            fault('vacation section not uniform '+id);
        });
        var acts=document.querySelectorAll('#svActivities .worldDept');
        if(acts.length!==4)fault('activities rows '+acts.length+' != 4');
        svState.dest=keep2.dest;svState.from=keep2.from;
        svState.to=keep2.to;svState.searched=keep2.searched;
        svSave();w8Render('vacation');
      }
    });
    /* back + home */
    act('back',function(){
      w8OpenDept('world','hotels','vacation');
      goBack();
      if(shellHost)fault('back did not leave workspace');
      if(!shellEl('view-vacation').classList.contains('on'))
        fault('back did not return to vacation');
    });
    act('home',function(){
      goHome();
      if(!document.body.classList.contains('splash-open'))
        fault('home did not open');
    });
    act('narrow no sideways scroll',function(){
      if(document.documentElement.scrollWidth>
         document.documentElement.clientWidth+1)
        fault('sideways overflow: '+
          document.documentElement.scrollWidth+'/'+
          document.documentElement.clientWidth);
    });
    window.__shellFinish={services:services,actions:actions,
      centers:centers,depts:depts,screens:screens,faults:faults};
    if(typeof closeSplash==='function')closeSplash();
    go('admin');
    var rep=shellEl('shellReport');
    if(rep)rep.scrollIntoView({behavior:'smooth',block:'start'});
    var out2=shellEl('shellFinishOut');
    if(out2)out2.innerHTML=
      '<p style="margin:12px 0 6px"><b>🏁 '+
      t('בדיקת גימור','Finishing test','فحص الإنهاء')+': '+
      services+' '+t('שירותים נבדקו','services checked','خدمات')+
      ' · '+actions+' '+t('פעולות נבדקו','actions checked','إجراءات')+
      ' · '+centers+' '+t('מרכזים','centers','مراكز')+
      ' · '+depts+' '+t('מחלקות','departments','أقسام')+
      '</b></p>'+
      (faults.length
        ?'<p class="sub" style="margin:0">⚠️ '+
          t('תקלות פתוחות','Open faults','أعطال مفتوحة')+' ('+
          faults.length+'):<br>'+faults.map(esc).join('<br>')+'</p>'
        :'<p class="sub" style="margin:0">✅ '+
          t('אין תקלות פתוחות בבדיקה זו.',
            'No open faults in this test.','لا أعطال مفتوحة.')+'</p>');
  }
  setTimeout(chunk,0);
}

/* ---------- one-time DOM restructure ---------- */
function shellInit(){
  /* breadcrumb bar at the top of the content column */
  var main=document.querySelector('main.wrap');
  if(main&&!shellEl('shellCrumb')){
    var crumb=document.createElement('nav');
    crumb.id='shellCrumb';crumb.className='shellCrumb';
    crumb.setAttribute('aria-label',
      t('מיקום במערכת','Your location in DO IT','موقعك'));
    main.insertBefore(crumb,main.firstChild);
  }
  /* logo goes home */
  var logo=document.querySelector('header.top .logo');
  if(logo){logo.style.cursor='pointer';logo.onclick=function(){goHome();};}

  /* finishing: literally one bottom navigation in the DOM — the
     retired splash bar, top menu and floating back/AI buttons are
     removed, not just hidden. Their actions live on the one
     bottom bar (חזרה · בית · Ai). */
  document.querySelectorAll('.hpNav').forEach(function(n){
    shellRemove(n,'duplicate splash bottom nav');});
  var topNav=shellEl('topnav');
  if(topNav)shellRemove(topNav,'duplicate top menu');
  ['backFab','aiFab'].forEach(function(id){
    var fab=shellEl(id);
    if(fab)shellRemove(fab,'duplicate floating button: '+id);
  });
  /* compact Amazon card: name + status + the affiliate link and
     its disclosure in one small card (the link/disclosure nodes
     were missing from the loaded DOM, so the card showed a status
     with no action). Status stays honest: link connected, the
     in-app API still waiting. */
  var amz=shellEl('amzCard');
  if(amz&&!shellEl('amzBtn')){
    amz.classList.add('shellAmzCompact');
    var href=(typeof amazonAffiliateUrl==='function')
      ?amazonAffiliateUrl(''):'https://www.amazon.com/?tag=doitabdullah2-20';
    amz.insertAdjacentHTML('beforeend',
      '<p class="amzText" id="amzText"></p>'+
      '<a class="amzBtn" id="amzBtn" href="'+esc(href)+
      '" target="_blank" rel="noopener sponsored">'+
      '<span id="amzBtnText"></span> <span aria-hidden="true">↗</span></a>'+
      '<p class="amzDisclosure" id="amzDisclosure"></p>');
    if(typeof amazonRenderTexts==='function')amazonRenderTexts();
    /* the affiliate script is not loaded by index.html, so its
       text filler never runs — fill the same honest texts here */
    var amzText=shellEl('amzText'),amzBtnText=shellEl('amzBtnText'),
        amzDisc=shellEl('amzDisclosure'),amzBtn=shellEl('amzBtn');
    if(amzText&&!amzText.textContent)amzText.textContent=t(
      'חפש וקנה ישירות ב-Amazon דרך הקישור של DO IT. אם כתבת מוצר למעלה, החיפוש ייפתח עליו.',
      'Search and buy directly on Amazon through the DO IT link. If you typed a product above, the search opens on it.',
      'ابحث واشترِ مباشرة في Amazon عبر رابط DO IT.');
    if(amzBtnText&&!amzBtnText.textContent)amzBtnText.textContent=t(
      'חפש וקנה ב-Amazon','Search & buy on Amazon',
      'ابحث واشترِ في Amazon');
    if(amzDisc&&!amzDisc.textContent)amzDisc.textContent=t(
      'גילוי נאות: כשותף Amazon, DO IT עשויה להרוויח מעמלות על רכישות מזכות דרך קישור זה. הקנייה, התשלום והמשלוח מתבצעים באתר Amazon. חיפוש מוצרים בתוך DO IT דרך ה-API של Amazon עדיין ממתין לאישור Amazon.',
      'Disclosure: As an Amazon Associate, DO IT may earn from qualifying purchases made through this link. Buying, payment and shipping happen on Amazon itself. In-app product search through the Amazon API still waits for Amazon approval.',
      'إفصاح: بصفتها شريك Amazon، قد تربح DO IT عمولات على المشتريات المؤهلة عبر هذا الرابط.');
    if(amzBtn)amzBtn.setAttribute('aria-label',t(
      'חפש וקנה ב-Amazon','Search & buy on Amazon',
      'ابحث واشترِ في Amazon'));
    document.addEventListener('input',function(e){
      if(!e.target||e.target.id!=='prodSearch')return;
      var btn=shellEl('amzBtn');if(!btn)return;
      var q=e.target.value.trim();
      btn.href=q?'https://www.amazon.com/s?k='+
        encodeURIComponent(q)+'&tag=doitabdullah2-20'
        :'https://www.amazon.com/?tag=doitabdullah2-20';
    });
  }
  shellDedupeEntries();

  /* --- dismantle the second home (view-home) --- */
  var home=shellEl('view-home');
  if(home){
    /* location controls -> account center */
    var loc=shellEl('locbar');
    var profile=shellEl('view-profile');
    if(loc&&profile){
      var locSec=document.createElement('section');
      locSec.innerHTML='<h2>📍 '+t('המיקום שלי','My location','موقعي')+
        '</h2>';
      locSec.appendChild(loc);
      profile.appendChild(locSec);
    }
    /* recent requests -> the one home, only when they exist */
    var recent=shellEl('recent');
    var tiles=document.querySelector('#splash .hpTiles');
    if(recent&&tiles){
      var wrap=document.createElement('div');
      wrap.id='shellRecent';wrap.style.display='none';
      wrap.innerHTML='<div class="hpLabel" style="display:block">'+
        t('בקשות אחרונות','Recent requests','طلبات أخيرة')+'</div>';
      wrap.appendChild(recent);
      tiles.parentNode.insertBefore(wrap,tiles.nextSibling);
    }
    /* categories -> professionals center, collapsed */
    var catGrid=shellEl('catGrid');
    var services=shellEl('view-services');
    if(catGrid&&services){
      var det=document.createElement('details');
      det.className='shellGroup shellCats';
      var sum=document.createElement('summary');
      sum.textContent='🗂️ '+t('כל הקטגוריות','All categories',
        'كل الفئات');
      det.appendChild(sum);
      var sub=shellEl('catSub');if(sub)det.appendChild(sub);
      det.appendChild(catGrid);
      services.appendChild(det);
    }
    /* live tracking -> orders center (its real home) */
    var live=shellEl('liveTrack');
    var orders=shellEl('view-orders');
    if(live&&orders)orders.insertBefore(live,orders.firstChild);
    /* stats -> management area */
    var stats=home.querySelector('.stats');
    var admin=shellEl('view-admin');
    if(stats&&admin){
      var statSec=document.createElement('section');
      statSec.appendChild(stats);
      admin.appendChild(statSec);
    }
    /* hub chips duplicate the hubs directory */
    var homeHubs=shellEl('homeHubs');
    var hubs=shellEl('view-hubs');
    if(homeHubs&&hubs){
      homeHubs.style.display='none';
      hubs.appendChild(homeHubs);
      shellRemoved.push('home hub chips (15)');
    }
    /* promo cards: Brain -> admin; Raider/Marketplace/BizDB cards
       duplicate centers/admin and are removed as duplicates */
    home.querySelectorAll('.grid.g3 .card').forEach(function(card){
      var btn=card.querySelector('button[onclick]');
      var act=btn?btn.getAttribute('onclick'):'';
      if(act.indexOf("go('admin')")>-1&&admin){
        var sec=document.createElement('section');
        sec.appendChild(card);admin.appendChild(sec);
      }else{
        shellRemove(card,'home promo card: '+act);
      }
    });
    /* hero (second search + second SOS + suggestions) retires;
       #ask stays in the DOM for the search engine's own use */
    var hero=home.querySelector('.hero');
    if(hero){
      var askbox=hero.querySelector('.askbox');
      if(askbox){
        askbox.style.display='none';
        home.appendChild(askbox);
      }
      /* #suggest is written by renderSuggest on every renderAll —
         it stays in the DOM (hidden) so nothing breaks */
      var suggest=shellEl('suggest');
      if(suggest&&askbox)askbox.appendChild(suggest);
      shellRemove(hero,'second home hero/search/SOS');
    }
    home.querySelectorAll('section').forEach(function(sec){
      if(!sec.querySelector('#ask'))shellRemove(sec,'second home section');
    });
    home.style.display='none';
  }

  /* --- professionals: center first, registry second --- */
  var servicesView=shellEl('view-services');
  if(servicesView){
    var prosSec=shellEl('w8-pros');
    if(prosSec&&prosSec.parentNode)
      servicesView.insertBefore(prosSec.parentNode,
        servicesView.firstChild);
    var report=shellEl('registryReport');
    if(report){
      var rdet=document.createElement('details');
      rdet.className='shellGroup';
      rdet.innerHTML='<summary>📊 '+
        t('דוח מאגר','Registry report','تقرير السجل')+'</summary>';
      report.parentNode.insertBefore(rdet,report);
      rdet.appendChild(report);
    }
  }
  /* --- Raider: route, transport services, road, features --- */
  var raider=shellEl('view-raider');
  if(raider){
    var w8r=shellEl('w8-raider');
    var heroR=raider.querySelector('.raiderHero');
    if(w8r&&heroR&&w8r.parentNode)
      raider.insertBefore(w8r.parentNode,heroR.nextSibling);
  }
  /* --- assistant: duplicate entry cards removed --- */
  var assistant=shellEl('view-assistant');
  if(assistant){
    assistant.querySelectorAll('.card').forEach(function(card){
      var btn=card.querySelector('button[onclick]');
      var act=btn?btn.getAttribute('onclick'):'';
      if(act.indexOf("go('hubs')")>-1||
         act.indexOf('openOrders()')>-1||
         act.indexOf("go('business')")>-1)
        shellRemove(card,'assistant duplicate card: '+act);
    });
  }
  /* --- account: menu + remove duplicate admin button --- */
  var profileView=shellEl('view-profile');
  if(profileView){
    profileView.querySelectorAll('button[onclick]').forEach(function(b){
      if((b.getAttribute('onclick')||'').indexOf("go('admin')")>-1)
        shellRemove(b,'profile duplicate admin button');
    });
    var menu=document.createElement('div');
    menu.innerHTML=shellAccountMenuHtml();
    profileView.appendChild(menu.firstChild);
  }
  /* --- management report at the top of admin --- */
  var adminView=shellEl('view-admin');
  if(adminView&&!shellEl('shellReport')){
    var rep=document.createElement('div');
    rep.innerHTML=shellReportHtml();
    adminView.insertBefore(rep.firstChild,adminView.firstChild);
  }
  /* shopping's own back button duplicates the one back */
  var shopBack=shellEl('shopBackBtn');
  if(shopBack)shellRemove(shopBack,'shopping duplicate back button');

  if(typeof renderAll==='function')renderAll();
  if(typeof w8RenderAll==='function')w8RenderAll();
  renderNav();
}
var _shellRenderAll=(typeof renderAll==='function')?renderAll:null;
if(_shellRenderAll){
  renderAll=function(){
    var r=_shellRenderAll.apply(this,arguments);
    shellDedupeEntries();
    var rep=shellEl('shellReport');
    if(rep){
      var keep=shellEl('shellTestOut');
      var keepHtml=keep?keep.innerHTML:'';
      var keepF=shellEl('shellFinishOut');
      var keepFHtml=keepF?keepF.innerHTML:'';
      var tmp=document.createElement('div');
      tmp.innerHTML=shellReportHtml();
      rep.replaceWith(tmp.firstChild);
      var out=shellEl('shellTestOut');
      if(out&&keepHtml)out.innerHTML=keepHtml;
      var outF=shellEl('shellFinishOut');
      if(outF&&keepFHtml)outF.innerHTML=keepFHtml;
    }
    renderNav();
    return r;
  };
}
shellInit();
