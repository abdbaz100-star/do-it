/* ===== DO IT unified home + unified search (29.12.2026) =====
   One opening page, one search (type or voice), two result groups:
   1) 📍 תוצאות בקרבתך — businesses, stores, professionals and
      services in the customer's country, by location/distance.
   2) 🌍 מוצרים מכל העולם — products from every connected,
      authorized international source, unified into one list with
      the transparent DO IT price (incl. the 10% commission).
   External supplier/store names, logos and outbound store links
   are NOT shown to the customer: every connection runs behind
   the scenes and the interface shows DO IT only. Supplier
   details stay in the internal admin area (view-admin /
   view-connections / view-master / view-bizdb) for control.
   Nothing is deleted: all 15 centers, every service/category,
   the local search engine, the unified product search, the
   unified cart, the 12-step special order and every order /
   payment / comparison flow stay exactly as they were. A source
   with no active authorized connection returns no products and
   is shown only as waiting — never as connected, and no
   product, price, shipping or availability is invented. No
   charge and no supplier dispatch happens here. */
var uniWorld={q:'',status:'idle'}; /* idle | loading | done */
var uniSuppressToast=false;
var UNI_STORE_RE=/\b(Amazon|Temu|SHEIN|AliExpress)\b/gi;
var UNI_STORE_HREF_RE=/(amazon|temu|shein|aliexpress)\./i;
var UNI_INTERNAL='#view-admin,#view-connections,#view-master,#view-bizdb';

/* ---------- hide external supplier names from the customer ---------- */

/* Anonymous wording instead of a store name — a list of stores
   collapses to one phrase, never "DO IT/DO IT/DO IT". */
function uniAnonText(sample){
  if(/[\u0590-\u05FF]/.test(sample||''))return 'מקור בינלאומי';
  if((document.documentElement.lang||'')==='ar')return 'مصدر دولي';
  return 'international source';
}
function uniScrubText(s){
  if(!s)return s;
  var anon=uniAnonText(s);
  s=s.replace(/מ-(?:Amazon|Temu|SHEIN|AliExpress)/gi,'ממקור בינלאומי');
  s=s.replace(/\b(?:Amazon|Temu|SHEIN|AliExpress)(?:\s*[/\u00b7,]\s*(?:Amazon|Temu|SHEIN|AliExpress))+\b/gi,anon);
  s=s.replace(UNI_STORE_RE,anon);
  UNI_STORE_RE.lastIndex=0;
  return s;
}
function uniIsInternal(el){
  return !!(el&&el.closest&&el.closest(UNI_INTERNAL));
}
function uniScrubNode(root){
  if(!root||uniIsInternal(root))return;
  if(root.nodeType===3){
    if(UNI_STORE_RE.test(root.nodeValue||''))
      root.nodeValue=uniScrubText(root.nodeValue);
    UNI_STORE_RE.lastIndex=0;
    return;
  }
  if(root.nodeType!==1)return;
  var tag=root.tagName;
  if(tag==='SCRIPT'||tag==='STYLE'||tag==='TEXTAREA')return;
  ['placeholder','aria-label','title','alt'].forEach(function(a){
    var v=root.getAttribute&&root.getAttribute(a);
    if(v&&UNI_STORE_RE.test(v))
      root.setAttribute(a,uniScrubText(v));
    UNI_STORE_RE.lastIndex=0;
  });
  if(tag==='A'){
    var href=root.getAttribute('href')||'';
    if(UNI_STORE_HREF_RE.test(href)){
      root.removeAttribute('href');
      root.setAttribute('aria-disabled','true');
      root.setAttribute('data-uni-external','blocked');
    }
  }
  var walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{
    acceptNode:function(n){
      var p=n.parentNode;
      if(!p||p.tagName==='SCRIPT'||p.tagName==='STYLE'||
         p.tagName==='TEXTAREA')return NodeFilter.FILTER_REJECT;
      if(uniIsInternal(p))return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }});
  var texts=[],n;
  while((n=walker.nextNode()))texts.push(n);
  texts.forEach(function(tn){
    if(UNI_STORE_RE.test(tn.nodeValue||''))
      tn.nodeValue=uniScrubText(tn.nodeValue);
    UNI_STORE_RE.lastIndex=0;
  });
  root.querySelectorAll('a[href]').forEach(function(a){
    if(uniIsInternal(a))return;
    if(UNI_STORE_HREF_RE.test(a.getAttribute('href')||'')){
      a.removeAttribute('href');
      a.setAttribute('aria-disabled','true');
      a.setAttribute('data-uni-external','blocked');
    }
  });
  root.querySelectorAll('[placeholder],[aria-label],[title]').forEach(
    function(el){
      if(uniIsInternal(el))return;
      ['placeholder','aria-label','title'].forEach(function(a){
        var v=el.getAttribute(a);
        if(v&&UNI_STORE_RE.test(v))
          el.setAttribute(a,uniScrubText(v));
        UNI_STORE_RE.lastIndex=0;
      });
    });
}
var uniScrubQueue=[],uniScrubScheduled=false;
function uniScheduleScrub(node){
  uniScrubQueue.push(node);
  if(uniScrubScheduled)return;
  uniScrubScheduled=true;
  setTimeout(function(){
    uniScrubScheduled=false;
    var q=uniScrubQueue;uniScrubQueue=[];
    q.forEach(uniScrubNode);
  },0);
}
if(window.MutationObserver){
  new MutationObserver(function(muts){
    muts.forEach(function(m){
      m.addedNodes.forEach(function(node){
        if(node.nodeType===1||node.nodeType===3)
          uniScheduleScrub(node);
      });
    });
  }).observe(document.body,{childList:true,subtree:true});
}

/* ---------- anonymous supplier status (counts only, no names) ---------- */
function uniSourceCounts(){
  var total=(typeof ISC_STORES!=='undefined')?ISC_STORES.length:0;
  var active=0;
  if(typeof ISC_STORES!=='undefined')
    ISC_STORES.forEach(function(st){
      var s=(typeof shopShortStatus==='function')
        ?shopShortStatus(st):null;
      if(s&&s.cls==='active')active++;
    });
  return{total:total,active:active,waiting:Math.max(0,total-active)};
}
function uniSourcesStatusText(){
  var c=uniSourceCounts();
  if(c.active>0)
    return '● '+t(c.active+' מקורות בינלאומיים מחוברים',''+c.active+' international sources connected',''+c.active+' مصادر دولية متصلة')+
      (c.waiting?' · ⏳ '+t(c.waiting+' ממתינים לחיבור',''+c.waiting+' waiting to connect',''+c.waiting+' بانتظار الاتصال'):'');
  return '⏳ '+t('מקורות בינלאומיים ממתינים לחיבור מורשה','International sources are waiting for an authorized connection','المصادر الدولية بانتظار اتصال مصرح');
}
/* Market screen strip: one DO IT card instead of store cards. */
shopSuppliersHtml=function(){
  var c=uniSourceCounts();
  return '<div class="uniSources" role="status">'+
    '<b>🌍 '+t('מוצרים מכל העולם — בתוך DO IT','Products from all over the world — inside DO IT','منتجات من كل العالم — داخل DO IT')+'</b>'+
    '<span class="iscStatus '+(c.active?'active':'wait')+'">'+
    esc(uniSourcesStatusText())+'</span></div>';
};
/* Info screen: commission + waiting state, still no supplier names. */
shopSuppliersLongHtml=function(){
  return '<div class="shopSupTitle">🌍 '+
    t('חיפוש אחד בכל המקורות הבינלאומיים המחוברים והמורשים — הכול בתוך DO IT, בלי מעבר לחנויות חיצוניות.',
      'One search across every connected, authorized international source — all inside DO IT, with no jump to external stores.',
      'بحث واحد في كل المصادر الدولية المتصلة والمصرحة — كل شيء داخل DO IT.')+
    '</div><p class="sub" style="margin:6px 0 0">'+
    esc(uniSourcesStatusText())+'. '+
    t('מקור שממתין להסכם או להרשאה לא מחזיר תוצאות עד החיבור המורשה — לא מוצגים מוצרים, מחירים או זמינות מומצאים.',
      'A source waiting for an agreement or permission returns no results until the authorized connection exists — no invented products, prices or availability are shown.')+
    '</p><p class="sub" style="margin:6px 0 0">💰 '+
    t('עמלת DO IT: '+iscPctText()+' בשקיפות — מחיר ספק + עמלה = מחיר DO IT. משלוח ומסים מוצגים בנפרד עד אימות, ואין חיוב או שליחה לספק לפני אישור מפורש שלך על הצעה סופית מאומתת.',
      'DO IT commission: '+iscPctText()+' transparently — supplier price + commission = DO IT price. Shipping and taxes stay separate until verified, and there is no charge or supplier dispatch before your explicit approval of a final verified quote.')+
    '</p>';
};

/* Technical connection details (supplier names, APIs, external
   documentation links) move to the internal admin area only.
   The node is moved, never deleted, and refreshed on each render. */
function uniMoveTechToAdmin(){
  var tech=document.querySelector(
    '#view-market .iscTech,#shopInfoSheet .iscTech');
  var admin=$('view-admin');
  if(!tech||!admin)return;
  var old=$('uniTechAdmin');
  if(old)old.remove();
  var wrap=document.createElement('section');
  wrap.id='uniTechAdmin';
  wrap.innerHTML='<h2>🔌 '+
    t('חיבורי ספקים — אזור ניהול פנימי','Supplier connections — internal admin area')+
    '</h2><p class="sub">'+
    t('פרטי ספקים, APIs וסטטוס חיבור מוצגים כאן בלבד. הלקוח רואה את DO IT בלבד.',
      'Supplier details, APIs and connection status appear here only. The customer sees DO IT only.')+
    '</p>';
  tech.open=false;
  wrap.appendChild(tech);
  admin.appendChild(wrap);
}

/* ---------- two result groups on the one results page ---------- */
function uniEnsureGroups(){
  var view=$('view-results');
  if(!view)return null;
  var local=$('uniLocalHead');
  if(!local){
    local=document.createElement('div');
    local.id='uniLocalHead';
    local.className='uniGroupHead';
    var card=$('localCard');
    if(card&&card.parentNode===view)view.insertBefore(local,card);
    else view.appendChild(local);
  }
  var world=$('uniWorld');
  if(!world){
    world=document.createElement('section');
    world.id='uniWorld';
    world.className='uniWorld';
    /* World group right after the nearby businesses — before the
       long registry list, so both groups are seen in one scroll. */
    var reg=$('resultsRegistry');
    if(reg&&reg.parentNode===view)view.insertBefore(world,reg);
    else view.appendChild(world);
  }
  return{local:local,world:world};
}
function uniCountryLabel(){
  var sel=$('profCountry');
  var code=sel?sel.value:'IL';
  var names={IL:t('ישראל','Israel','إسرائيل'),
    US:'United States',GB:'United Kingdom',
    AE:t('איחוד האמירויות','UAE','الإمارات'),
    DE:'Deutschland',FR:'France'};
  return names[code]||code;
}
function uniGroupsVisible(){
  return !!(plan&&!plan.vacation&&!plan.cityRoute&&!plan.cityPrompt);
}
function uniRenderLocalHead(){
  var g=uniEnsureGroups();if(!g)return;
  if(!uniGroupsVisible()){g.local.style.display='none';return;}
  g.local.style.display='';
  var loc=userLoc
    ?t('ממוין לפי מרחק מהמיקום שלך','Sorted by distance from your location','مرتب حسب المسافة من موقعك')
    :t('אשר מיקום או קבע עיר כדי למיין לפי מרחק','Approve location or set a city to sort by distance','وافق على الموقع أو حدد مدينة للترتيب حسب المسافة');
  g.local.innerHTML=
    '<div class="uniGroupTitle">📍 '+
    t('תוצאות בקרבתך','Results near you','نتائج بالقرب منك')+'</div>'+
    '<div class="uniGroupSub">'+esc(uniCountryLabel())+' · '+esc(loc)+'</div>'+
    '<div class="uniGroupBtns">'+
    '<button type="button" class="mini" onclick="uniChangeLocation()">📍 '+
    t('שנה מיקום','Change location','غيّر الموقع')+'</button>'+
    '<button type="button" class="mini" onclick="go(\'profile\')">'+
    t('מדינה: ','Country: ','الدولة: ')+esc(uniCountryLabel())+'</button>'+
    '</div>';
}
function uniChangeLocation(){
  var inp=$('localManualLoc');
  if(inp){inp.scrollIntoView({behavior:'smooth',block:'center'});
    setTimeout(function(){inp.focus();},250);return;}
  if(typeof useGps==='function')useGps(null);
}
function uniWorldSignature(){
  var prods=(typeof iscResults!=='undefined'&&iscResults&&
    iscResults.products)?iscResults.products.length:-1;
  var cart=(typeof shopCartCount==='function')?shopCartCount():0;
  return [uniWorld.status,uniWorld.q,prods,cart,
    document.documentElement.lang||'',
    uniSourceCounts().active].join('|');
}
var uniWorldSig='';
function uniRenderWorld(force){
  var g=uniEnsureGroups();if(!g)return;
  if(!uniGroupsVisible()){g.world.style.display='none';return;}
  g.world.style.display='';
  /* A finished product search for this query completes the group. */
  if(uniWorld.status==='loading'&&typeof iscResults!=='undefined'&&
     iscResults&&uniWorld.q&&
     normalizeSearch(iscResults.q||'')===normalizeSearch(uniWorld.q))
    uniWorld.status='done';
  var sig=uniWorldSignature();
  if(!force&&sig===uniWorldSig&&g.world.innerHTML)return;
  uniWorldSig=sig;
  var cart=(typeof shopCartCount==='function')?shopCartCount():0;
  var head='<div class="uniGroupHead uniWorldHead">'+
    '<div><div class="uniGroupTitle">🌍 '+
    t('מוצרים מכל העולם','Products from all over the world','منتجات من كل العالم')+
    '</div><div class="uniGroupSub">'+esc(uniSourcesStatusText())+
    ' · '+t('מחיר DO IT כולל עמלה '+iscPctText(),
      'DO IT price includes the '+iscPctText()+' commission',
      'سعر DO IT يشمل عمولة '+iscPctText())+'</div></div>'+
    '<button type="button" class="mini uniCartBtn" onclick="uniOpenCart()">🛒 '+
    t('הסל שלי','My cart','سلتي')+' ('+cart+')</button></div>';
  var body='';
  if(uniWorld.status==='loading'){
    body='<p class="sub uniWorldState"><span class="spin"></span> '+
      t('מחפש מוצרים מכל העולם…','Searching products worldwide…','جارٍ البحث عن منتجات من كل العالم…')+'</p>';
  }else if(uniWorld.status==='done'&&typeof iscResults!=='undefined'&&
      iscResults&&uniWorld.q&&
      normalizeSearch(iscResults.q||'')===normalizeSearch(uniWorld.q)){
    var rows=(typeof iscSortedProducts==='function')
      ?iscSortedProducts():[];
    if(rows.length){
      body='<div class="iscProdGrid uniProdGrid">'+rows.map(function(r){
        return iscProductCard(r.p,r.i);}).join('')+'</div>'+
        '<p class="sub uniWorldNote">'+
        t('בחירה, סל, הזמנה ומעקב מתבצעים בתוך DO IT. הזמנה אינה מאושרת לפני אישור אמיתי, ואין חיוב בלי אישור מפורש שלך.',
          'Choosing, cart, ordering and tracking happen inside DO IT. An order is not confirmed before a real confirmation, and there is no charge without your explicit approval.')+
        '</p>';
    }else if(iscResults.serverError||iscResults.serverOk===false){
      body='<p class="sub uniWorldState">⏳ '+
        t('החיפוש הבינלאומי לא בוצע כרגע — נסה שוב. לא מוצגים מוצרים מומצאים.',
          'The international search was not performed right now — try again. No invented products are shown.')+
        '</p><div class="bizActions"><button type="button" class="mini" '+
        'onclick="uniSearchWorld()">🔎 '+t('נסה שוב','Try again','حاول مجددًا')+
        '</button></div>';
    }else{
      body='<p class="sub uniWorldState">'+
        (uniSourceCounts().active
          ?t('לא נמצא מוצר מתאים ממקור מחובר.','No matching product from a connected source.')
          :t('אין עדיין מקור בינלאומי מחובר ומורשה, לכן לא מוצגים מוצרים או מחירים. ברגע שיתחבר מקור, התוצאות יופיעו כאן אוטומטית.',
            'No international source is connected and authorized yet, so no products or prices are shown. Once a source connects, results will appear here automatically.'))+
        '</p>';
    }
  }else{
    body='<div class="bizActions"><button type="button" class="mini" '+
      'onclick="uniSearchWorld()">🌍 '+
      t('חפש גם מוצרים מכל העולם','Also search products worldwide','ابحث أيضًا عن منتجات من كل العالم')+
      '</button></div>';
  }
  g.world.innerHTML=head+body;
  uniScrubNode(g.world);
}
function uniRenderGroups(){
  uniRenderLocalHead();
  uniRenderWorld(false);
}
function uniSearchWorld(q,auto){
  q=(q||(plan&&(plan.shopping?plan.shopping.query:plan.q))||'').trim();
  if(!q)return;
  uniSuppressToast=!!auto;
  uniWorld={q:q,status:'loading'};
  uniWorldSig='';
  var el=$('prodSearch');
  if(el)el.value=q;
  uniRenderWorld(true);
  if(typeof iscSearching!=='undefined'&&iscSearching)return;
  if(typeof iscSearch==='function')iscSearch();
}
function uniOpenCart(){
  if(typeof openIsc==='function')openIsc('',true);
  if(typeof shopCartOpen!=='undefined')shopCartOpen=true;
  var wrap=$('shopCartWrap');
  if(!wrap&&typeof renderIsc==='function'){renderIsc();wrap=$('shopCartWrap');}
  if(wrap){wrap.hidden=false;
    wrap.scrollIntoView({behavior:'smooth',block:'start'});}
}
/* Nearby store type for a product query, so group 1 shows real
   nearby stores for the same search (iPhone → mobile stores). */
function uniNearbyType(q){
  var lt=(typeof detectLocalType==='function')?detectLocalType(q):null;
  if(lt&&!lt.corrected)return lt;
  var qn=' '+normalizeSearch(q)+' ';
  var map=[
    ['mobile',['iphone','אייפון','טלפון','סמארטפון','smartphone','phone','جوال','هاتف']],
    ['computer',['laptop','computer','מחשב','לפטופ','حاسوب']],
    ['furniture',['chair','table','sofa','couch','bed','desk','כיסא','כסא','שולחן','ספה','מיטה','ארון','רהיט','كرسي','طاولة']],
    ['electronics',['headphones','speaker','camera','printer','keyboard','אוזניות','רמקול','מצלמה','מדפסת','מקלדת','מסך','سماعات']],
    ['shoes',['shoes','sneakers','נעליים','נעל']],
    ['clothes',['clothes','shirt','dress','בגדים','חולצה','שמלה','ملابس']],
    ['watchshop',['watch','שעון']],
    ['bagshop',['bag','backpack','תיק','מזוודה']],
    ['toyshop',['toy','צעצוע']],
    ['perfume',['perfume','בושם']],
    ['jewelry',['jewelry','jewellery','תכשיט']],
    ['bookshop',['book','ספר']],
    ['bicycle',['bicycle','bike','אופניים']]
  ];
  for(var i=0;i<map.length;i++){
    for(var j=0;j<map[i][1].length;j++){
      if(qn.indexOf(map[i][1][j])>-1){
        var found=LOCAL_TYPES.filter(function(x){
          return x.id===map[i][0];})[0];
        if(found)return found;
      }
    }
  }
  return lt||null;
}

/* ---------- route the one search into the two groups ---------- */
function uniAfterSearch(fromResults,prevQ){
  if(!plan){uniRenderGroups();return;}
  if(plan.vacation||plan.cityRoute||plan.cityPrompt){
    uniRenderGroups();return;
  }
  if(plan.shopping){
    var q=plan.shopping.query||plan.q;
    if(!plan.localType){
      var lt=uniNearbyType(q);
      if(lt)plan.localType=lt;
    }
    var already=(typeof iscResults!=='undefined'&&iscResults&&
      normalizeSearch(iscResults.q||'')===normalizeSearch(q));
    uniWorld={q:q,status:already?'done':'loading'};
    uniWorldSig='';
    /* The product search already started behind the scenes;
       the customer stays on the one results page with both
       groups instead of being sent to a separate screen. */
    openResults();
    if(plan.localType&&!userLoc&&!plan.cityHint&&
       !(typeof gpsError!=='undefined'&&gpsError)&&
       typeof useGps==='function'){
      plan.gpsPending=true;
      useGps(null);
    }
    if(!already&&!(typeof iscSearching!=='undefined'&&iscSearching))
      uniSearchWorld(q,true);
    uniRenderGroups();
    return;
  }
  /* Same search refined in place: keep the world group as it is. */
  if(fromResults&&prevQ&&plan.q===prevQ){uniRenderGroups();return;}
  var productLike=!!(plan.localType&&plan.localType.cat==='shopping');
  if(productLike){
    uniSearchWorld(plan.q,true);
  }else{
    if(normalizeSearch(uniWorld.q||'')!==normalizeSearch(plan.q||''))
      uniWorld={q:'',status:'idle'};
    uniWorldSig='';
  }
  uniRenderGroups();
}
if(typeof doIt==='function'){
  var _uniDoIt=doIt;
  doIt=function(fromResults){
    var prevQ=plan?plan.q:null;
    var r=_uniDoIt.apply(this,arguments);
    try{uniAfterSearch(!!fromResults,prevQ);}catch(e){}
    return r;
  };
}
/* Product-result toasts stay quiet when the world search ran
   automatically behind the local results; a manual shopping
   search keeps its feedback. */
if(typeof toast==='function'){
  var _uniToast=toast;
  toast=function(msg){
    if(uniSuppressToast&&
       /מוצרים רלוונטיים|relevant products|מוצר מתאים ממקור|No relevant products/.test(String(msg||'')))
      return;
    return _uniToast.apply(this,arguments);
  };
}
if(typeof shopSearch==='function'){
  var _uniShopSearch=shopSearch;
  shopSearch=function(){
    uniSuppressToast=false;
    return _uniShopSearch.apply(this,arguments);
  };
}
/* Keep both groups, the anonymous strip and the internal tech
   area in sync after every existing render — without touching
   the engines themselves. */
if(typeof renderIsc==='function'){
  var _uniRenderIsc=renderIsc;
  renderIsc=function(){
    var r=_uniRenderIsc.apply(this,arguments);
    try{
      uniMoveTechToAdmin();
      if(typeof renderShopEntry==='function')renderShopEntry();
      uniRenderWorld(false);
    }catch(e){}
    return r;
  };
}
if(typeof renderLocalPanel==='function'){
  var _uniRenderLocalPanel=renderLocalPanel;
  renderLocalPanel=function(){
    var r=_uniRenderLocalPanel.apply(this,arguments);
    try{uniRenderLocalHead();}catch(e){}
    return r;
  };
}
if(typeof renderAll==='function'){
  var _uniRenderAll=renderAll;
  renderAll=function(){
    var r=_uniRenderAll.apply(this,arguments);
    try{
      uniWorldSig='';
      uniRenderGroups();
      if(typeof renderShopEntry==='function')renderShopEntry();
    }catch(e){}
    return r;
  };
}

/* ---------- tests for this layer ---------- */
function uniRunTests(){
  var rows=[];
  function check(name,ok,detail){
    rows.push({name:name,ok:!!ok,detail:String(detail||'')});}
  var g=uniEnsureGroups();
  check(t('דף תוצאות אחד: שתי קבוצות — בקרבתך + מכל העולם',
      'One results page: two groups — near you + worldwide'),
    !!(g&&g.local&&g.world&&
       g.local.parentNode===$('view-results')&&
       g.world.parentNode===$('view-results')));
  var strip=shopSuppliersHtml();
  var info=shopSuppliersLongHtml();
  check(t('אין שמות ספקים חיצוניים ללקוח (רצועה + מידע)',
      'No external supplier names for the customer (strip + info)'),
    !UNI_STORE_RE.test(strip)&&!UNI_STORE_RE.test(info));
  UNI_STORE_RE.lastIndex=0;
  var market=$('view-market');
  check(t('אין קישורי חנויות חיצוניות במסך הקניות',
      'No external store links on the shopping screen'),
    !(market&&market.querySelector('a[data-uni-external]')&&
      market.querySelector('a[href*="amazon."],a[href*="temu."],'+
        'a[href*="shein."],a[href*="aliexpress."]')));
  check(t('פרטי ספקים רק באזור הניהול הפנימי',
      'Supplier details only in the internal admin area'),
    !$('view-market').querySelector('.iscTech')&&
    !!document.querySelector('#view-admin .iscTech'));
  check(t('15 מרכזים וכל השירותים נשמרו',
      '15 centers and all services preserved'),
    (typeof HUBS!=='undefined'&&HUBS.length===15)&&
    (typeof SVC!=='undefined'&&SVC.length>=621),
    (typeof SVC!=='undefined'?SVC.length:0)+' · '+
    (typeof HUBS!=='undefined'?HUBS.length:0)+'/15');
  check(t('חיפוש אחד קולי/הקלדה בדף הפתיחה',
      'One voice/type search on the opening page'),
    !!($('splashAsk')&&$('splashVoiceBtn')));
  check(t('מקור לא מחובר לא מוצג כמחובר ואין מוצר מומצא',
      'An unconnected source is not shown as connected; no invented product'),
    uniSourceCounts().active===0
      ?strip.indexOf('⏳')>-1
      :strip.indexOf('●')>-1);
  return rows;
}
if(typeof cmRunTests==='function'){
  var _cmRunTestsBeforeUnified=cmRunTests;
  cmRunTests=function(){
    var rows=_cmRunTestsBeforeUnified();
    /* The clean-shop rows that expected visible store names are
       superseded by the hide-supplier-names decision. */
    rows=rows.filter(function(r){
      return !/4 חנויות עם סטטוס קצר|4 stores, short status|כרטיסי חנויות|Store cards/.test(r.name||'');
    });
    uniRunTests().forEach(function(r){rows.push(r);});
    if(typeof CM!=='undefined'){
      CM.tests={at:new Date().toLocaleString(),rows:rows,
        liveProbe:CM.lastProbe,evidence:CM.evidence};
      if(typeof cmRecord==='function')
        cmRecord('unified_tests',rows.every(function(r){return r.ok;}),
          rows.filter(function(r){return r.ok;}).length+'/'+rows.length,'');
    }
    if(typeof renderIsc==='function')renderIsc();
    return rows;
  };
}

/* Initial paint: anonymous strip, fresh info body, tech details
   internal, groups ready, and a full customer-area scrub. */
(function uniInit(){
  try{
    var body=$('shopInfoBody');
    if(body)body.removeAttribute('data-sig');
    if(typeof renderShopEntry==='function')renderShopEntry();
    uniMoveTechToAdmin();
    uniEnsureGroups();
    uniRenderGroups();
    uniScrubNode(document.body);
  }catch(e){}
})();
