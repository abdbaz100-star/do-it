/* ===== Clean shopping screen (29.12.2026) =====
   Main shopping screen shows only: product search field, search
   button, the 4 stores with a short status, search results, and
   the cart button with its item count (plus a small info button
   and an in-flow back button — no floating button covers content
   on this screen). All long explanations (APIs, agreements,
   commission, shipping, taxes, payment), the special-order
   12-step entry, quick-search chips, filters/comparison/orders
   details, the shopping list and market cards live on a separate
   info screen. Nothing is deleted: the unified search engine,
   unified cart, 10% commission and the 12-step special order are
   the existing ones, unchanged. A waiting store is shown only as
   waiting; no product or price is invented. */
var shopCartOpen=false;
var shopSuppliersLongHtml=shopSuppliersHtml;

function shopShortStatus(st){
  var cap=(typeof intlCap==='function')?intlCap(st.id):null;
  if(cap&&(cap.searchState?cap.searchState==='active'
      :cap.search&&cap.state==='active'))
    return {cls:'active',label:t('● מחובר','● Connected','● متصل')};
  if(st.status==='active'&&st.lastCheck&&st.lastCheck.ok)
    return {cls:'active',label:t('● מחובר','● Connected','● متصل')};
  if((cap&&cap.state==='error')||st.conn==='error'||st.status==='error')
    return {cls:'error',label:t('⚠️ תקלה','⚠️ Error','⚠️ خطأ')};
  return {cls:'wait',label:t('⏳ ממתין','⏳ Waiting','⏳ بانتظار')};
}
shopSuppliersHtml=function(){
  return '<div class="shopStoreGrid">'+ISC_STORES.map(function(st){
    var s=shopShortStatus(st);
    return '<span class="shopStore"><b class="shopStoreName">'+
      esc(st.name)+'</b>'+
      '<span class="iscStatus shopStoreBadge '+s.cls+'">'+
      esc(s.label)+'</span></span>';
  }).join('')+'</div>';
};
function shopCartCount(){
  return iscLoad(ISC_CART_KEY,[]).reduce(function(n,x){
    return n+(x.qty||1);},0);
}
function shopInfoHtml(){
  return '<h3 style="margin-top:0">ℹ️ '+
    t('מידע על הקניות','Shopping info','معلومات التسوق')+'</h3>'+
    shopSuppliersLongHtml()+
    '<p class="sub">💳 '+
    t('תשלום: ממתין לחיבור סליקה — לא מבוצע חיוב. משלוח ומסים מוצגים בנפרד ורק אם הספק אימת אותם; הסכום הסופי נקבע בהצעה מאומתת ובאישור מפורש שלך.',
      'Payment: waiting for a processor connection — no charge is made. Shipping and taxes are shown separately and only when the supplier verified them; the final total is set in a verified quote with your explicit approval.')+
    '</p>'+
    '<div class="bizActions"><button type="button" class="mini" '+
    'onclick="shopInfoSpecial()">🧾 '+
    t('הזמנה מיוחדת — טופס 12 שלבים','Special order — 12-step form')+
    '</button></div>'+
    '<div id="shopInfoChips"></div>'+
    '<div id="shopInfoMore"></div>'+
    '<div id="shopInfoList"></div>';
}
function shopEnsureInfo(){
  var sheet=$('shopInfoSheet');
  if(!sheet){
    sheet=document.createElement('div');
    sheet.id='shopInfoSheet';sheet.hidden=true;
    sheet.setAttribute('role','dialog');
    sheet.setAttribute('aria-modal','true');
    sheet.innerHTML='<div class="shopInfoBar">'+
      '<button type="button" class="mini" id="shopInfoClose" '+
      'onclick="shopCloseInfo()">✕ '+t('סגור','Close','إغلاق')+'</button></div>'+
      '<div id="shopInfoBody"></div>';
    document.body.appendChild(sheet);
    document.addEventListener('keydown',function(e){
      if(e.key==='Escape'&&!sheet.hidden)shopCloseInfo();});
  }
  var body=$('shopInfoBody');
  /* Re-render the explanations only when language or connection
     state changed, so an open info screen never loses focus or
     scroll; relocated sections are re-attached either way. */
  var sig=(document.documentElement.lang||'')+'|'+
    ISC_STORES.map(function(st){return shopShortStatus(st).cls;}).join(',')+
    '|'+((typeof CM!=='undefined'&&CM.lastProbe)
      ?String(CM.lastProbe.ok):'');
  if(body.getAttribute('data-sig')!==sig||!$('shopInfoMore')){
    var keep=['iscMore','shopListMore','nxMarketBox','s3bEntryMarket']
      .map(function(id){return $(id);}).filter(Boolean);
    var chips=$('shopInfoChips');
    var chipsHtml=chips?chips.innerHTML:'';
    body.innerHTML=shopInfoHtml();
    body.setAttribute('data-sig',sig);
    if(chipsHtml)$('shopInfoChips').innerHTML=chipsHtml;
    keep.forEach(function(node){
      $(node.id==='iscMore'?'shopInfoMore':'shopInfoList')
        .appendChild(node);
    });
  }
  return sheet;
}
function shopOpenInfo(){
  var sheet=shopEnsureInfo();
  sheet.hidden=false;
  document.body.classList.add('shop-info-open');
  var c=$('shopInfoClose');if(c)c.focus();
}
function shopCloseInfo(){
  var sheet=$('shopInfoSheet');
  if(sheet)sheet.hidden=true;
  document.body.classList.remove('shop-info-open');
}
function shopInfoSpecial(){
  shopCloseInfo();
  shopSpecialOrder();
}
function renderShopEntry(){
  var box=$('shopSuppliers');
  if(box)box.innerHTML=shopSuppliersHtml();
  var cartBtn=$('shopCartBtn');
  if(cartBtn)cartBtn.textContent='🛒 '+t('הסל שלי','My cart','سلتي')+
    ' ('+shopCartCount()+')';
  var infoBtn=$('shopInfoBtn');
  if(infoBtn)infoBtn.textContent='ℹ️ '+t('מידע','Info','معلومات');
  var backBtn=$('shopBackBtn');
  if(backBtn)backBtn.textContent='← '+
    t('חזרה','Back','عودة');
  var btn=$('iscSearchBtn');
  if(btn&&!btn.disabled)btn.textContent='🔎 '+t('חפש','Search','ابحث');
  shopEnsureInfo();
}
/* Move everything that is not search/stores/results/cart off the
   main screen into the info screen, and keep the cart itself
   behind its button until opened. Nodes are moved, not removed,
   so every existing capability keeps working. */
function shopCleanDom(){
  shopEnsureInfo();
  var box=$('iscBox');if(!box)return;
  var chips=box.querySelector('.iscChipsRow');
  if(chips&&$('shopInfoChips')){
    $('shopInfoChips').innerHTML='';
    $('shopInfoChips').appendChild(chips);
  }
  var more=$('iscMore');
  if(more&&$('shopInfoMore'))$('shopInfoMore').appendChild(more);
  var list=$('shopListMore');
  if(list&&$('shopInfoList'))$('shopInfoList').appendChild(list);
  /* internal product screen + stage-3 card also live in info */
  ['nxMarketBox','s3bEntryMarket'].forEach(function(id){
    var node=$(id);
    if(node&&$('shopInfoList'))$('shopInfoList').appendChild(node);
  });
  var head=$('iscCartHead');
  if(head&&head.parentNode){
    var wrap=document.createElement('div');
    wrap.id='shopCartWrap';
    head.parentNode.insertBefore(wrap,head);
    var node=head;
    while(node){
      var next=node.nextSibling;
      if(node.id==='iscMore')break;
      wrap.appendChild(node);
      node=next;
    }
    wrap.hidden=!shopCartOpen;
  }
  var rb=$('iscResultsBox');
  if(rb){
    var parsed=rb.querySelector('.iscChips');
    if(parsed&&$('shopInfoChips')){
      /* what DO IT understood moves to the info screen */
      $('shopInfoChips').innerHTML='';
      $('shopInfoChips').appendChild(parsed);
    }
    /* One state message only in the results area. The compact
       waiting tag above the results is hidden by
       shopSuppliersHtml() on zero/technical outcomes, and the
       old waiting pills / connected-store lists are removed
       here, so waiting is never shown twice on this screen.
       Zero results, technical failure and waiting-for-connection
       stay three distinct states; nothing is invented. */
    var shopState=(typeof uniShopState==='function')
      ?uniShopState((typeof iscResults!=='undefined')?iscResults:null)
      :null;
    rb.querySelectorAll('.iscPayStatus').forEach(function(pill){
      var wrap=pill.parentNode;
      pill.remove();
      if(wrap&&wrap.tagName==='DIV'&&!wrap.textContent.trim())
        wrap.remove();
    });
    rb.querySelectorAll('p.sub').forEach(function(p){
      var txt=p.textContent||'';
      if(/חנויות מחוברות|Connected stores|חנויות ממתינות|Stores waiting/.test(txt))
        p.remove();
      else if(/Browser received no commerce-server|\(HTTP \d+\)|לא קיבל תשובה משרת המסחר|did not answer/.test(txt)&&
          !/לא ניתן לדעת|Cannot tell|لا يمكن معرفة/.test(txt))
        p.remove(); /* raw technical detail stays off this screen */
      else if(shopState&&shopState.kind==='zero'&&
          /לא נמצא מוצר מתאים|No matching product|لم يُعثر على منتج/.test(txt)){
        p.className='sub shopStateMsg is-zero';
        p.setAttribute('data-shop-state','zero');
        p.setAttribute('role','status');
        p.textContent=uniZeroResultsText(shopState);
      }else if(shopState&&shopState.kind==='technical'&&
          /לא ניתן לדעת|Cannot tell|لا يمكن معرفة/.test(txt)){
        p.className='sub shopStateMsg is-technical';
        p.setAttribute('data-shop-state','technical');
        p.setAttribute('role','alert');
        p.textContent='⚠️ '+uniTechnicalText();
      }
    });
    /* No results -> no "open product screen" button on the main
       screen (iPhone design fix 29.12.2026). The capability itself
       is not deleted: the same button stays in the info screen
       (iscMore), and it returns here when products exist. */
    var hasProducts=!!(typeof iscResults!=='undefined'&&iscResults&&
      iscResults.products&&iscResults.products.length);
    if(!hasProducts)
      rb.querySelectorAll('button[onclick*="iscManualProduct"]')
        .forEach(function(b){b.remove();});
  }
}
var _renderIscBeforeShopClean=renderIsc;
renderIsc=function(){
  _renderIscBeforeShopClean();
  shopCleanDom();
  renderShopEntry();
};
/* Short searching state on the clean screen. */
var _iscSearchBeforeShopClean=iscSearch;
iscSearch=function(){
  _iscSearchBeforeShopClean();
  var rb=$('iscResultsBox');
  if(rb&&/מחפש במקביל|Searching in parallel|جارٍ البحث بالتوازي/.test(rb.textContent||'')){
    var qEl=iscQueryEl(),q=qEl?qEl.value.trim():'';
    rb.innerHTML='<h3>🔎 '+esc(q)+'</h3><p class="sub shopStateMsg is-searching" '+
      'data-shop-state="searching" role="status">⏳ '+
      t('מחפש…','Searching…','جارٍ البحث…')+'</p>';
  }
  /* Searching message replaces the waiting tag meanwhile. */
  if(typeof renderShopEntry==='function')renderShopEntry();
};
/* Adding to the cart (or submitting its order) opens the cart so
   the customer sees it; the cart button toggles it. */
['iscAddToCartDirect','intlAddOfferToCart','iscAddToCart',
 'iscCreateOrder'].forEach(function(name){
  if(typeof window[name]!=='function')return;
  var orig=window[name];
  window[name]=function(){
    shopCartOpen=true;shopCloseInfo();
    return orig.apply(this,arguments);
  };
});
if(typeof iscQuickSearch==='function'){
  var _iscQuickSearchBeforeShopClean=iscQuickSearch;
  iscQuickSearch=function(q){
    shopCloseInfo();
    _iscQuickSearchBeforeShopClean(q);
  };
}
/* Layers that re-render into the market view keep their boxes
   in the info screen after every render. */
['renderNxMarket','renderS3b'].forEach(function(name){
  if(typeof window[name]!=='function')return;
  var orig=window[name];
  window[name]=function(){
    var r=orig.apply(this,arguments);
    shopCleanDom();
    return r;
  };
});
shopGoCart=function(){
  shopCartOpen=!shopCartOpen;
  var wrap=$('shopCartWrap');
  if(!wrap){renderIsc();wrap=$('shopCartWrap');}
  if(wrap){
    wrap.hidden=!shopCartOpen;
    if(shopCartOpen)wrap.scrollIntoView({behavior:'smooth',block:'start'});
  }
};
/* Tests for this layer, appended to the existing commerce run. */
if(typeof cmRunTests==='function'){
  var _cmRunTestsBeforeShopClean=cmRunTests;
  cmRunTests=function(){
    var rows=_cmRunTestsBeforeShopClean();
    function check(name,ok,detail){
      rows.push({name:name,ok:!!ok,detail:String(detail||'')});}
    var strip=shopSuppliersHtml();
    check(t('מסך נקי: 4 חנויות עם סטטוס קצר, בלי הסברי API',
        'Clean screen: 4 stores, short status, no API explanations'),
      ISC_STORES.length===4&&
      ISC_STORES.every(function(st){return strip.indexOf(st.name)>-1;})&&
      strip.indexOf('Creators API')<0&&strip.indexOf('הסכם')<0);
    check(t('חנות ממתינה מוצגת כממתינה, לא כמחוברת',
        'A waiting store shows as waiting, not connected'),
      ISC_STORES.every(function(st){
        var s=shopShortStatus(st);
        var active=s.cls==='active';
        var cap=(typeof intlCap==='function')?intlCap(st.id):null;
        var reallyActive=!!(cap&&(cap.searchState
            ?cap.searchState==='active'
            :cap.search&&cap.state==='active'))||
          !!(st.status==='active'&&st.lastCheck&&st.lastCheck.ok);
        return active===reallyActive;
      }));
    check(t('מסך מידע נפרד קיים עם עמלה והזמנה מיוחדת',
        'Separate info screen exists with commission & special order'),
      !!$('shopInfoSheet')&&
      shopInfoHtml().indexOf(iscPctText())>-1&&
      typeof shopSpecialOrder==='function');
    check(t('כרטיסי חנויות: שם ותג סטטוס נפרדים, בלי חפיפה',
        'Store cards: name and status badge separate, no overlap'),
      (strip.match(/shopStoreName/g)||[]).length===4&&
      (strip.match(/shopStoreBadge/g)||[]).length===4);
    var rbNow=$('iscResultsBox');
    var hasProdNow=!!(typeof iscResults!=='undefined'&&iscResults&&
      iscResults.products&&iscResults.products.length);
    check(t('בלי תוצאות אין כפתור פתח מסך מוצר במסך הראשי',
        'No results: no open-product-screen button on main screen'),
      hasProdNow||!rbNow||
      !rbNow.querySelector('button[onclick*="iscManualProduct"]'));
    var ps=$('prodSearch');
    check(t('שדה חיפוש מוצר: מה תרצה לקנות?',
        'Product search placeholder set'),
      !!ps&&(ps.placeholder==='מה תרצה לקנות?'||
        ps.placeholder==='What would you like to buy?'||
        ps.placeholder==='ماذا تريد أن تشتري؟'));
    check(t('ערבית: placeholder וכותרת קניות בערבית, לא באנגלית',
        'Arabic: shopping placeholder & title in Arabic, not English'),
      typeof uiLang!=='undefined'&&uiLang!=='ar'
        ? t('מה תרצה לקנות?','What would you like to buy?')!==''
        : (!!ps&&ps.placeholder==='ماذا تريد أن تشتري؟'&&
           t('🛍️ קניות','🛍️ Shopping').indexOf('التسوق')>-1));
    check(t('סל עם מספר פריטים ומנוע חיפוש אחוד נשמרו',
        'Cart with item count and unified search engine preserved'),
      typeof shopCartCount()==='number'&&!!$('shopCartBtn')&&
      typeof iscSearch==='function'&&typeof shopSearch==='function');
    CM.tests={at:new Date().toLocaleString(),rows:rows,
      liveProbe:CM.lastProbe,evidence:CM.evidence};
    cmRecord('shop_clean_tests',rows.every(function(r){return r.ok;}),
      rows.filter(function(r){return r.ok;}).length+'/'+rows.length,'');
    renderIsc();
    return rows;
  };
}
renderIsc();
