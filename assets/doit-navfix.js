/* ===== DO IT NAV FIX (29.12.2026) — full check & upgrade =====
   Transitions between screens/forms, verified and repaired:
   1. Typed form data survives leaving and coming back — every
      field with an id is snapshotted before a screen change and
      restored into re-rendered forms (only into empty fields, so
      an explicit new value is never overwritten).
   2. Scroll position is remembered per screen and restored on
      Back, so returning lands where the user left off.
   3. Back closes the topmost layer first: shop-info / Global
      Info panels, then an open service, then the department
      workspace, then the previous screen — one step at a time.
   4. The back stack is de-duplicated (no consecutive repeats,
      no entry pointing at the screen already shown).
   5. Vacation center order fixed: title, form, search, list
      (the heading used to render under the form).
   Nothing deleted: every center, service and function stays. */
(function(){
  var savedFields={},savedScroll={},tidyBusy=false;

  function screenKey(){
    var splash=document.body.classList.contains('splash-open');
    var dept='';
    try{
      if(typeof worldState!=='undefined'&&worldState.dept)
        dept='w:'+worldState.dept+(worldState.svcN?'/'+worldState.svcN:'');
      else if(typeof moveState!=='undefined'&&moveState.dept)
        dept='m:'+moveState.dept+(moveState.svcN?'/'+moveState.svcN:'');
      else if(typeof worldState!=='undefined'&&worldState.tab&&
        worldState.tab!=='home')dept='tab:'+worldState.tab;
    }catch(e){}
    return (splash?'splash':(typeof curView!=='undefined'?curView:'?'))+
      (typeof shellHost!=='undefined'&&shellHost?'|'+shellHost:'')+
      (dept?'|'+dept:'');
  }
  function snapshot(){
    try{savedScroll[screenKey()]=window.scrollY||0;}catch(e){}
    document.querySelectorAll('input[id],select[id],textarea[id]')
      .forEach(function(el){
        if(el.type==='file'||el.type==='password')return;
        savedFields[el.id]={
          v:el.value,c:!!el.checked,
          check:(el.type==='checkbox'||el.type==='radio')};
      });
  }
  function restore(){
    Object.keys(savedFields).forEach(function(id){
      var el=document.getElementById(id);
      if(!el||el===document.activeElement)return;
      var s=savedFields[id];
      if(s.check){if(el.checked!==s.c)el.checked=s.c;return;}
      /* only refill a field a re-render left empty — never
         overwrite a value the app or user just set */
      if((el.value===''||el.value==null)&&s.v)el.value=s.v;
    });
  }
  function pruneHistory(){
    try{
      if(typeof pageHistory==='undefined')return;
      for(var i=pageHistory.length-1;i>0;i--){
        var a=pageHistory[i],b=pageHistory[i-1];
        if(a&&b&&a.view===b.view&&!a.plan&&!b.plan)
          pageHistory.splice(i,1);
      }
      var top=pageHistory[pageHistory.length-1];
      if(top&&!top.plan&&typeof curView!=='undefined'&&
        top.view===curView&&
        !document.body.classList.contains('splash-open'))
        pageHistory.pop();
    }catch(e){}
  }
  function tidy(){
    if(tidyBusy)return;tidyBusy=true;
    try{
      /* vacation: heading above the form, not under it */
      var box=document.getElementById('w8-vacation');
      if(box){
        var head=box.querySelector(':scope > .w8Head');
        var panel=document.getElementById('svPanel');
        if(head&&panel&&head.compareDocumentPosition(panel)&
          Node.DOCUMENT_POSITION_PRECEDING)
          box.insertBefore(head,panel);
      }
      /* one vacation summary only (form summary wins) */
      var dup=document.getElementById('svResSummary');
      if(dup&&document.getElementById('svLiveSummary'))dup.remove();
      /* accessible names for fields wrapped in a label */
      document.querySelectorAll(
        '.view label > input:not([aria-label]),'+
        '.view label > select:not([aria-label]),'+
        '.view label > textarea:not([aria-label])')
        .forEach(function(el){
          var lab=el.closest('label');
          var txt=lab?lab.childNodes[0]:null;
          var name=txt&&txt.nodeType===3?txt.textContent.trim():'';
          if(name)el.setAttribute('aria-label',name);
        });
      restore();
    }catch(e){}
    tidyBusy=false;
  }
  function afterNav(restoreScroll){
    requestAnimationFrame(function(){
      tidy();pruneHistory();
      if(restoreScroll){
        var y=savedScroll[screenKey()];
        if(typeof y==='number'&&y>0)
          window.scrollTo({top:y,behavior:'auto'});
      }
    });
    setTimeout(function(){tidy();pruneHistory();},90);
  }
  function wrap(name,opts){
    if(typeof window[name]!=='function')return;
    var orig=window[name];
    window[name]=function(){
      snapshot();
      var r=orig.apply(this,arguments);
      afterNav(!!(opts&&opts.scroll));
      return r;
    };
  }
  /* forward moves keep their scroll-to-top; Back restores scroll */
  wrap('go');wrap('goHome');wrap('world8Open');
  wrap('w8OpenDept');wrap('w8OpenSvc');wrap('w8OpenTab');
  wrap('worldOpen');wrap('moveOpen');wrap('openOrders');

  if(typeof window.goBack==='function'){
    var origBack=window.goBack;
    window.goBack=function(){
      snapshot();
      /* topmost panels first */
      var gi=document.getElementById('giPanel');
      if(gi&&gi.classList.contains('open')&&
        typeof closeGlobalInfo==='function'){
        closeGlobalInfo();afterNav(false);return;
      }
      var info=document.getElementById('shopInfoSheet');
      if(info&&!info.hidden&&typeof shopCloseInfo==='function'){
        shopCloseInfo();afterNav(false);return;
      }
      var modal=document.getElementById('modal');
      var menu=document.getElementById('langMenu');
      var ai=(typeof aiPanelOpen!=='undefined'&&aiPanelOpen);
      if((modal&&modal.classList.contains('on'))||
        (menu&&menu.classList.contains('open'))||ai){
        origBack();afterNav(false);return;
      }
      /* an open service returns to its department list first,
         keeping the department, its search and the center */
      try{
        if(typeof shellHost!=='undefined'&&shellHost){
          if(typeof worldState!=='undefined'&&worldState.svcN){
            worldState.svcN=null;
            if(typeof renderWorld==='function')renderWorld();
            if(typeof renderNav==='function')renderNav();
            afterNav(true);return;
          }
          if(typeof moveState!=='undefined'&&moveState.svcN){
            moveState.svcN=null;
            if(typeof renderWorld==='function')renderWorld();
            if(typeof renderNav==='function')renderNav();
            afterNav(true);return;
          }
        }
      }catch(e){}
      origBack();
      afterNav(true);
    };
  }
  /* center/department searches remember what was typed, so a
     re-render on return does not blank them */
  document.addEventListener('input',function(e){
    var el=e.target;
    if(!el||!el.id)return;
    if(el.id.indexOf('w8Q-')===0&&typeof w8Q!=='undefined')
      w8Q[el.id.slice(4)]=el.value;
    if(el.id==='worldDeptQ'&&typeof worldState!=='undefined')
      worldState.deptQ=el.value;
    if(el.id==='moveDeptQ'&&typeof moveState!=='undefined')
      moveState.deptQ=el.value;
  },true);
  /* keep the tidy state after any re-render (debounced) */
  var moTimer=null;
  try{
    new MutationObserver(function(){
      if(moTimer)return;
      moTimer=setTimeout(function(){moTimer=null;tidy();},160);
    }).observe(document.body,{childList:true,subtree:true});
  }catch(e){}
  /* self-check for the audit report (real DOM state, no claims) */
  window.doitCompactCheck=function(){
    var tiles=document.querySelectorAll('#splash .hpTile').length;
    var navs=document.querySelectorAll('.bnav').length;
    var heads=document.querySelectorAll('#w8-vacation > .w8Head').length;
    var panel=document.getElementById('svPanel');
    var head=document.querySelector('#w8-vacation > .w8Head');
    return [
      {name:'8 home centers',ok:tiles===8,detail:tiles+'/8'},
      {name:'one bottom navigation',ok:navs===1,detail:String(navs)},
      {name:'vacation heading above form',
        ok:!panel||!head||!!(head.compareDocumentPosition(panel)&
          Node.DOCUMENT_POSITION_FOLLOWING),
        detail:panel?'form present':'form not rendered yet'},
      {name:'one vacation summary',
        ok:document.querySelectorAll('#svLiveSummary,#svResSummary')
          .length<=1,
        detail:String(document.querySelectorAll(
          '#svLiveSummary,#svResSummary').length)},
      {name:'back stack de-duplicated',
        ok:(function(){
          if(typeof pageHistory==='undefined')return false;
          for(var i=1;i<pageHistory.length;i++)
            if(pageHistory[i].view===pageHistory[i-1].view&&
              !pageHistory[i].plan)return false;
          return true;})(),
        detail:(typeof pageHistory!=='undefined'
          ?pageHistory.length:0)+' entries'}
    ];
  };
  tidy();
})();
