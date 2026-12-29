/* ===== DO IT unified home + unified search (29.12.2026) =====
   One opening page, one search (type or voice), two result groups:
   1) 📍 תוצאות בקרבתך — businesses, stores, professionals and
      services in the customer's country, by location/distance.
   2) 🌍 מוצרים מכל העולם — products from every connected,
      authorized international source, unified into one list with
      the transparent DO IT price (incl. the 10% commission).
   External supplier/store names, logos and outbound store links
   are NOT shown to the customer: every connection runs behind
   the scenes and the interface shows DO IT only — with one
   explicit exception added 29.12.2026 at the owner's request:
   the Amazon affiliate link (Tracking ID doitabdullah2-20) in
   the DO IT store, labeled as Amazon with the Associates
   disclosure (see doit-amazon-affiliate.js). Supplier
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
/* .worldKeepNames: the owner's DO IT WORLD spec (29.12.2026) lists
   Amazon / AliExpress / Temu / SHEIN by name as services 162–165 of
   the international center, so those four service names stay visible
   inside that marked area only. Everywhere else the hide-supplier-
   names rule is unchanged. */
var UNI_INTERNAL='#view-admin,#view-connections,#view-master,#view-bizdb,.worldKeepNames';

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
/* The one explicit exception (29.12.2026, user request): the
   Amazon affiliate link connected to the DO IT store with the
   owner's Tracking ID. It is labeled as Amazon on purpose, with
   the Associates disclosure, so its name and tagged link are
   never scrubbed. Every other external store name/link stays
   hidden exactly as before. */
function uniIsAmazonAffiliate(el){
  return !!(el&&el.closest&&el.closest('[data-amazon-affiliate]'));
}
function uniScrubNode(root){
  if(!root||uniIsInternal(root)||uniIsAmazonAffiliate(root))return;
  if(root.nodeType===3){
    if(uniIsAmazonAffiliate(root.parentNode))return;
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
      if(uniIsInternal(p)||uniIsAmazonAffiliate(p))
        return NodeFilter.FILTER_REJECT;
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
    if(uniIsInternal(a)||uniIsAmazonAffiliate(a))return;
    if(UNI_STORE_HREF_RE.test(a.getAttribute('href')||'')){
      a.removeAttribute('href');
      a.setAttribute('aria-disabled','true');
      a.setAttribute('data-uni-external','blocked');
    }
  });
  root.querySelectorAll('[placeholder],[aria-label],[title]').forEach(
    function(el){
      if(uniIsInternal(el)||uniIsAmazonAffiliate(el))return;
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
  var active=0,error=0;
  if(typeof ISC_STORES!=='undefined')
    ISC_STORES.forEach(function(st){
      var s=(typeof shopShortStatus==='function')
        ?shopShortStatus(st):null;
      if(s&&s.cls==='active')active++;
      else if(s&&s.cls==='error')error++;
    });
  return{total:total,active:active,error:error,
    waiting:Math.max(0,total-active-error)};
}
/* One compact status tag only. It is a small pill, never a
   heading/card, and it disappears when the results area carries
   the single zero-results / technical-failure message, so the
   waiting message is never duplicated on one screen. */
function uniSourcesStatusText(){
  var c=uniSourceCounts();
  if(c.active>0)
    return '● '+t(c.active+' מקורות בינלאומיים מחוברים',''+c.active+' international sources connected',''+c.active+' مصادر دولية متصلة')+
      (c.waiting?' · ⏳ '+t(c.waiting+' ממתינים לחיבור',''+c.waiting+' waiting to connect',''+c.waiting+' بانتظار الاتصال'):'')+
      (c.error?' · ⚠️ '+t(c.error+' בתקלה',''+c.error+' in error',''+c.error+' بها عطل'):'');
  if(c.error>0)
    return '⚠️ '+t('תקלה בחיבור למקורות הבינלאומיים','International source connection error','عطل في اتصال المصادر الدولية');
  return '⏳ '+t('החנויות הבינלאומיות ממתינות לחיבור מורשה','International stores waiting for connection','المتاجر الدولية بانتظار الاتصال');
}
function uniShopState(result){
  var c=uniSourceCounts();
  if(!result)return{kind:'waiting',counts:c,products:0};
  var products=(result.products||[]).length;
  var rows=(result.stores||[]).filter(function(r){
    return r.store&&r.store!=='doit';});
  var activeRows=rows.filter(function(r){
    return r.status==='active'&&!r.error;}).length;
  var errorRows=rows.filter(function(r){
    return r.status==='error';}).length;
  var waitingRows=rows.filter(function(r){
    return r.status!=='active'&&r.status!=='error';}).length;
  var serverFailed=!!result.serverError||result.serverOk===false;
  /* A communication failure is not zero results. The same holds
     when every external source that answered reported an error
     and none is active: the search did not complete. */
  if(serverFailed||(errorRows>0&&activeRows===0&&!products))
    return{kind:'technical',counts:c,products:products,
      activeRows:activeRows,errorRows:errorRows,waitingRows:waitingRows};
  if(products>0)
    return{kind:'results',counts:c,products:products,
      activeRows:activeRows,errorRows:errorRows,waitingRows:waitingRows};
  return{kind:'zero',counts:c,products:0,
    activeRows:activeRows,errorRows:errorRows,waitingRows:waitingRows,
    waiting:waitingRows>0||c.waiting>0||activeRows===0};
}
function uniZeroResultsText(state){
  state=state||uniShopState();
  if(state.waiting)
    return t('לא נמצאו כרגע מוצרים ממקורות מחוברים. החיבורים הבינלאומיים עדיין בתהליך.',
      'No products were found right now from connected sources. The international connections are still in progress.',
      'لم يتم العثور حاليًا على منتجات من مصادر متصلة. الاتصالات الدولية ما زالت قيد التنفيذ.');
  return t('לא נמצאו כרגע מוצרים ממקורות מחוברים.',
    'No products were found right now from connected sources.',
    'لم يتم العثور حاليًا على منتجات من مصادر متصلة.');
}
function uniTechnicalText(){
  return t('החיפוש נכשל טכנית. נסה שוב.',
    'The search failed for a technical reason. Try again.',
    'فشل البحث لسبب تقني. حاول مرة أخرى.');
}
function uniStatusTagHtml(){
  var c=uniSourceCounts();
  var cls=c.active?'active':(c.error?'error':'wait');
  return '<span class="iscStatus shopStatusTag '+cls+'" '+
    'data-shop-status-tag="1" role="status">'+
    esc(uniSourcesStatusText())+'</span>';
}
shopSuppliersHtml=function(){
  if(typeof shopSearching!=='undefined'&&shopSearching)return '';
  var state=uniShopState(
    (typeof iscResults!=='undefined')?iscResults:null);
  if(state.kind==='zero'||state.kind==='technical')return '';
  return '<div class="uniSources">'+uniStatusTagHtml()+'</div>';
};
/* Info screen: commission + waiting state, still no supplier names. */
shopSuppliersLongHtml=function(){
  return '<div class="shopSupTitle">🌍 '+
    t('חיפוש אחד בכל המקורות הבינלאומיים המחוברים והמורשים — בתוך DO IT.',
      'One search across every connected, authorized international source — inside DO IT.',
      'بحث واحد في كل المصادر الدولية المتصلة والمصرحة — داخل DO IT.')+
    '</div><p class="sub" style="margin:6px 0 0" data-amazon-affiliate="1">📦 '+
    t('קישור Amazon מחובר לחנות DO IT: קנייה דרכו מתבצעת באתר Amazon עצמו, וכשותף Amazon, DO IT עשויה להרוויח מעמלות על רכישות מזכות. חיפוש מוצרים בתוך DO IT דרך ה-API של Amazon עדיין ממתין לאישור Amazon.',
      'An Amazon link is connected to the DO IT store: buying through it happens on Amazon itself, and as an Amazon Associate, DO IT may earn from qualifying purchases. In-app product search through the Amazon API still waits for Amazon approval.',
      'رابط Amazon متصل بمتجر DO IT: الشراء عبره يتم في موقع Amazon نفسه، وبصفتها شريك Amazon قد تربح DO IT عمولات على المشتريات المؤهلة. بحث المنتجات داخل DO IT عبر واجهة Amazon ما زال بانتظار موافقة Amazon.')+
    '</p><p class="sub" style="margin:6px 0 0">'+
    t('מקור שממתין להסכם או להרשאה לא מחזיר תוצאות עד החיבור המורשה — לא מוצגים מוצרים, מחירים או זמינות מומצאים.',
      'A source waiting for an agreement or permission returns no results until the authorized connection exists — no invented products, prices or availability are shown.',
      'المصدر الذي ينتظر اتفاقًا أو تصريحًا لا يعيد نتائج حتى الاتصال المصرح — لا تُعرض منتجات أو أسعار أو توفر مخترع.')+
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
  var c=uniSourceCounts();
  var state=uniShopState(
    (typeof iscResults!=='undefined')?iscResults:null);
  return [uniWorld.status,uniWorld.q,prods,cart,state.kind,
    document.documentElement.lang||'',
    c.active,c.waiting,c.error].join('|');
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
  var done=uniWorld.status==='done'&&typeof iscResults!=='undefined'&&
    iscResults&&uniWorld.q&&
    normalizeSearch(iscResults.q||'')===normalizeSearch(uniWorld.q);
  var state=done?uniShopState(iscResults):null;
  /* The compact tag appears once: before a search and with real
     results. On zero/technical outcomes the single clear state
     message below replaces it — no duplicate waiting text. */
  var showTag=!done||state.kind==='results';
  var head='<div class="uniGroupHead uniWorldHead">'+
    '<div><div class="uniGroupTitle">🌍 '+
    t('מוצרים מכל העולם','Products from all over the world','منتجات من كل العالم')+
    '</div>'+(showTag
      ?'<div class="uniGroupSub uniTagRow">'+uniStatusTagHtml()+
       ' <span>'+t('מחיר DO IT כולל עמלה '+iscPctText(),
          'DO IT price includes the '+iscPctText()+' commission',
          'سعر DO IT يشمل عمولة '+iscPctText())+'</span></div>'
      :'<div class="uniGroupSub">'+
       t('מחיר DO IT כולל עמלה '+iscPctText(),
          'DO IT price includes the '+iscPctText()+' commission',
          'سعر DO IT يشمل عمولة '+iscPctText())+'</div>')+
    '</div>'+
    '<button type="button" class="mini uniCartBtn" onclick="uniOpenCart()">🛒 '+
    t('הסל שלי','My cart','سلتي')+' ('+cart+')</button></div>';
  var body='';
  if(uniWorld.status==='loading'){
    body='<p class="sub uniWorldState"><span class="spin"></span> '+
      t('מחפש מוצרים מכל העולם…','Searching products worldwide…','جارٍ البحث عن منتجات من كل العالم…')+'</p>';
  }else if(done){
    var rows=(typeof iscSortedProducts==='function')
      ?iscSortedProducts():[];
    if(rows.length){
      body='<div class="iscProdGrid uniProdGrid">'+rows.map(function(r){
        return iscProductCard(r.p,r.i);}).join('')+'</div>'+
        '<p class="sub uniWorldNote">'+
        t('בחירה, סל, הזמנה ומעקב מתבצעים בתוך DO IT. הזמנה אינה מאושרת לפני אישור אמיתי, ואין חיוב בלי אישור מפורש שלך.',
          'Choosing, cart, ordering and tracking happen inside DO IT. An order is not confirmed before a real confirmation, and there is no charge without your explicit approval.',
          'الاختيار والسلة والطلب والتتبع تتم داخل DO IT. الطلب غير مؤكد قبل تأكيد حقيقي، ولا خصم دون موافقتك الصريحة.')+
        '</p>';
    }else if(state.kind==='technical'){
      body='<p class="sub uniWorldState shopStateMsg is-technical" '+
        'data-shop-state="technical" role="alert">⚠️ '+
        esc(uniTechnicalText())+
        '</p><div class="bizActions"><button type="button" class="mini" '+
        'onclick="uniSearchWorld()">🔎 '+t('נסה שוב','Try again','حاول مجددًا')+
        '</button></div>';
    }else{
      body='<p class="sub uniWorldState shopStateMsg is-zero" '+
        'data-shop-state="zero" role="status">'+
        esc(uniZeroResultsText(state))+'</p>';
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
  /* Only the owner's tagged Amazon affiliate link may point out;
     every other external store link stays blocked. */
  var extLinks=market?Array.prototype.slice.call(
    market.querySelectorAll('a[href*="amazon."],a[href*="temu."],'+
      'a[href*="shein."],a[href*="aliexpress."]')):[];
  check(t('רק קישור Amazon עם Tracking ID יוצא החוצה, בלי חנויות אחרות',
      'Only the tagged Amazon link points out, no other stores'),
    extLinks.length>0&&extLinks.every(function(a){
      return /amazon\.com/.test(a.getAttribute('href')||'')&&
        /[?&]tag=doitabdullah2-20\b/.test(a.getAttribute('href')||'')&&
        uniIsAmazonAffiliate(a);
    }));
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
      ?strip.indexOf('⏳')>-1||strip.indexOf('⚠️')>-1||strip==='' 
      :strip.indexOf('●')>-1);
  var zeroState=uniShopState({products:[],serverOk:true,stores:[
    {store:'amazon',status:'waiting_key',products:[]}]});
  var techState=uniShopState({products:[],serverOk:false,
    serverError:'network',stores:[]});
  var errorState=uniShopState({products:[],serverOk:true,stores:[
    {store:'amazon',status:'error',products:[]}]});
  check(t('הבחנה: אפס תוצאות ≠ כשל טכני ≠ ממתין לחיבור',
      'Distinct states: zero results ≠ technical failure ≠ waiting'),
    zeroState.kind==='zero'&&zeroState.waiting===true&&
    techState.kind==='technical'&&errorState.kind==='technical'&&
    uniShopState(null).kind==='waiting');
  check(t('אפס תוצאות: הודעה ברורה אחת, בלי מוצר מומצא',
      'Zero results: one clear message, no invented product'),
    uniZeroResultsText(zeroState).length>10&&
    uniTechnicalText().length>5&&
    uniZeroResultsText(zeroState)!==uniTechnicalText());
  check(t('הודעת המתנה כתגית קומפקטית אחת בלבד',
      'Waiting message as one compact tag only'),
    (uniStatusTagHtml().match(/data-shop-status-tag/g)||[]).length===1&&
    uniStatusTagHtml().indexOf('<b>')<0);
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
