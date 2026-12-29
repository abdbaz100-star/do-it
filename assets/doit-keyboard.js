/* iPhone keyboard guard (29.12.2026): when a vacation/flight form
   field is focused, the floating back/AI buttons step aside and the
   active field is scrolled clear of the keyboard and the Safari
   bottom bar. Pure presentation — no form value or function changes. */
(function(){
  var SEL='.grid.g2.vacForm input,.grid.g2.vacForm select,.grid.g2.vacForm textarea,#view-market input:not([type=file]),#view-market select';
  function isField(el){return !!(el&&el.matches&&el.matches(SEL));}
  function keepVisible(el){
    if(!el||!document.body.contains(el))return;
    var vv=window.visualViewport;
    var limit=vv?vv.height:window.innerHeight;
    var r=el.getBoundingClientRect();
    if(r.bottom>limit-84||r.top<76){
      var reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      try{el.scrollIntoView({block:'center',behavior:reduce?'auto':'smooth'});}
      catch(e){el.scrollIntoView();}
    }
  }
  document.addEventListener('focusin',function(e){
    if(!isField(e.target))return;
    document.body.classList.add('kb-open');
    var el=e.target,type=(el.getAttribute('type')||'').toLowerCase();
    if(type!=='date'&&el.tagName!=='SELECT')
      setTimeout(function(){if(document.activeElement===el)keepVisible(el);},340);
    /* No keyboard actually opened (desktop, hardware keyboard):
       the floating back/AI buttons must not stay hidden. */
    setTimeout(function(){
      var vv=window.visualViewport;
      if(!vv||vv.height>=window.innerHeight*0.92)
        document.body.classList.remove('kb-open');
    },650);
  },true);
  document.addEventListener('focusout',function(e){
    if(!isField(e.target))return;
    setTimeout(function(){
      if(!isField(document.activeElement))document.body.classList.remove('kb-open');
    },140);
  },true);
  if(window.visualViewport){
    window.visualViewport.addEventListener('resize',function(){
      var vv=window.visualViewport;
      var kb=vv.height<window.innerHeight*0.78;
      if(kb){
        document.body.classList.add('kb-open');
        if(isField(document.activeElement))keepVisible(document.activeElement);
      }else{
        /* keyboard closed (even if the field keeps focus, as on
           iPhone swipe-down): floating buttons come back */
        document.body.classList.remove('kb-open');
      }
    });
  }
})();
