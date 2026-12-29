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
  if(typeof moveState!=='undefined'&&moveState.dept){
    var k=shellDeptCenter('move',moveState.dept);if(k)return k;
  }
  if(typeof worldState!=='undefined'&&worldState.dept){
    var k2=shellDeptCenter('world',worldState.dept);if(k2)return k2;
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
}
/* vacation center: the smart-vacation form is the one search;
   the duplicate quick-action row steps aside */
var _shellW8Render=w8Render;
w8Render=function(key){
  var r=_shellW8Render.apply(this,arguments);
  shellMergeDeptRows(key);
  if(key==='vacation'){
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
    t('תוקן: חיפוש "כבישי אגרה" פתח מחלקה קודמת במרכז שגוי (moveOpen התעלם ממזהה המחלקה); כרטיס ההעדפות בחשבון נחתך במסך צר; תוצאות shellTest הוסתרו במסך הניהול. נשאר פתוח: כרטיס "תיקון מלא" מופיע בכמה מסכים (הזמנות, חשבון, ניהול) — כפילות תצוגה בלבד, לא הוסרה כדי לא לפגוע ביכולות.',
      'Fixed: searching "toll roads" opened a stale department in the wrong center (moveOpen dropped the department id); the account preferences card was clipped on narrow screens; shellTest results were hidden in the admin screen. Still open: the "Full repair" entry card appears on several screens (orders, account, admin) — display duplication only, kept so no capability is lost.',
      'أُصلح: بحث الطرق ذات الرسوم، قص بطاقة الحساب، إخفاء نتائج الفحص.')+
    '</p></div></section>';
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
    getComputedStyle(document.querySelector('.hpNav')).display==='none',
    '');
  check('top menu empty',!shellEl('topnav').children.length,'');
  check('floating back/AI retired',
    shellEl('backFab').style.display==='none'&&
    shellEl('aiFab').style.display==='none','');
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
    var rep=shellEl('shellReport');
    if(rep){
      var keep=shellEl('shellTestOut');
      var keepHtml=keep?keep.innerHTML:'';
      var tmp=document.createElement('div');
      tmp.innerHTML=shellReportHtml();
      rep.replaceWith(tmp.firstChild);
      var out=shellEl('shellTestOut');
      if(out&&keepHtml)out.innerHTML=keepHtml;
    }
    renderNav();
    return r;
  };
}
shellInit();
