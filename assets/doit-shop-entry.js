/* ===== Shopping-center entry fix (29.12.2026) =====
   Safari test finding: typing "iPhone 17" inside the shopping
   center landed in the universal 12-step order form (field
   "שירות") with no product results. The shopping center now
   opens on one clear product search at the top: one query is
   searched in parallel in every connected, authorized supplier
   (through the commerce server), unified results show image /
   price / supplier / availability only when the source verified
   them, suppliers still waiting for an agreement or API key show
   a clear status strip, products are added to the cart inside
   DO IT, and the 12-step universal form remains available only
   as an explicit special-order path. Nothing existing is
   deleted: all services, centers, cart, orders and screens stay,
   and no product, price or availability is invented. */
var shopSpecialOrderAllowed=false;
var shopSearching=false;

function shopSuppliersHtml(){
  var rows=ISC_STORES.map(function(st){
    return '<span class="shopSup"><b>'+esc(st.ic+' '+st.name)+'</b> '+
      iscStatusPill(st)+'</span>';
  }).join('');
  var server='';
  if(typeof CM!=='undefined'&&CM.lastProbe){
    server='<span class="shopSup"><b>'+t('שרת המסחר','Commerce server')+'</b> '+
      (CM.lastProbe.ok
        ?'<span class="iscStatus active">● '+t('מחובר ונבדק','Connected & verified')+'</span>'
        :'<span class="iscStatus wait">⏳ '+t('ממתין לחיבור — החיפוש החיצוני טרם בוצע','Waiting for connection — external search not performed yet')+'</span>')+
      '</span>';
  }
  return '<div class="shopSupTitle">'+
    t('ספקים בחיפוש האחוד — חיפוש אחד במקביל בכל ספק מחובר ומורשה:',
      'Suppliers in the unified search — one parallel search in every connected, authorized supplier:')+
    '</div><div class="shopSupRow">'+rows+server+'</div>'+
    '<p class="sub" style="margin:6px 0 0">'+
    t('ספק שממתין להסכם או למפתח API לא מחזיר תוצאות עד החיבור המורשה — לא מוצגים מוצרים, מחירים או זמינות מומצאים.',
      'A supplier waiting for an agreement or API key returns no results until the authorized connection exists — no invented products, prices or availability are shown.')+
    '</p>';
}
function renderShopEntry(){
  var box=$('shopSuppliers');
  if(box)box.innerHTML=shopSuppliersHtml();
  var cartBtn=$('shopCartBtn');
  if(cartBtn){
    var n=iscLoad(ISC_CART_KEY,[]).length;
    cartBtn.textContent='🛒 '+t('הסל שלי','My cart')+(n?' ('+n+')':'');
  }
  var special=$('shopSpecialBtn');
  if(special)special.textContent='🧾 '+
    t('הזמנה מיוחדת — טופס 12 שלבים','Special order — 12-step form');
}
/* Keep the supplier strip and cart count in sync with every
   shopping-center render (search results, cart, language). */
var _renderIscBeforeShopEntry=renderIsc;
renderIsc=function(){
  _renderIscBeforeShopEntry();
  shopSearching=false;
  /* the header search button lives outside iscBox: restore it
     after every render so it never stays stuck on "searching" */
  var btn=$('iscSearchBtn');
  if(btn){btn.disabled=false;
    btn.textContent='🔎 '+t('חפש מוצרים','Search products');}
  renderShopEntry();
};
/* Immediate, honest searching state: the customer sees that one
   parallel search is running in the connected/authorized
   suppliers instead of a silent form. The commerce-server search
   itself is unchanged. */
var _iscSearchBeforeShopEntry=iscSearch;
iscSearch=function(){
  var qEl=iscQueryEl(),q=qEl?qEl.value.trim():'';
  if(!q&&!iscPhotoData){_iscSearchBeforeShopEntry();return;}
  if(shopSearching)return;
  shopSearching=true;
  var rb=$('iscResultsBox');
  if(rb)rb.innerHTML='<h3>🔎 '+esc(q)+'</h3>'+
    '<div><span class="iscPayStatus">⏳ '+
    t('מחפש במקביל בכל הספקים המחוברים והמורשים…',
      'Searching in parallel in every connected, authorized supplier…')+
    '</span></div><p class="sub">'+
    t('תוצאות אחודות יופיעו כאן עם תמונה, מחיר, ספק וזמינות — רק אם אומתו מהמקור.',
      'Unified results will appear here with image, price, supplier and availability — only when verified from the source.')+
    '</p>';
  _iscSearchBeforeShopEntry();
};
/* Result cards: supplier + verified availability line and a
   direct add-to-cart inside DO IT, on top of the existing card
   (image, supplier price, DO IT price, shipping/delivery/stock
   from the source). Availability is shown as verified only when
   the source actually returned it. */
var _iscProductCardBeforeShopEntry=iscProductCard;
iscProductCard=function(p,i){
  var h=_iscProductCardBeforeShopEntry(p,i);
  var best=p.best||p;
  var stock=best.stock||p.stock||'';
  var extra='<div class="sub" style="margin-top:6px">🏪 '+
    t('ספק: ','Supplier: ')+'<b>'+esc(iscSupplierLabel(best))+'</b>'+
    (best.store&&best.store!=='doit'&&iscStore(best.store)
      ?' · '+esc(iscStore(best.store).name):'')+
    '<br>'+(stock
      ?(/אזל|לא זמין|out of stock|sold out|unavailable/i.test(stock)
        ?'⚠️ '+t('זמינות מהמקור: ','Availability from source: ')+esc(stock)
        :'✅ '+t('זמינות מהמקור: ','Availability from source: ')+esc(stock))
      :'⏳ '+t('זמינות: לא אומתה מהמקור','Availability: not verified from source'))+
    '</div>'+
    '<div class="bizActions"><button type="button" class="mini" '+
    'onclick="iscAddToCartDirect('+i+')">🛒 '+
    t('הוסף לסל','Add to cart')+'</button></div>';
  return h.replace(/<\/article>$/,extra+'</article>');
};
function iscAddToCartDirect(i){
  var p=(iscResults&&iscResults.products[i])||null;
  if(!p)return;
  iscCurProduct=p;
  var cart=iscLoad(ISC_CART_KEY,[]);
  cart.unshift(iscSheetItem());
  iscSave(ISC_CART_KEY,cart);
  renderIsc();
  toast(t('נוסף לסל בתוך DO IT ✓','Added to the cart inside DO IT ✓'));
  var head=$('iscCartHead');
  if(head)head.scrollIntoView({behavior:'smooth',block:'start'});
}
var _iscCartHtmlBeforeShopEntry=iscCartHtml;
iscCartHtml=function(){
  return _iscCartHtmlBeforeShopEntry()
    .replace('<h3>🛒','<h3 id="iscCartHead">🛒');
};
function shopGoCart(){
  var head=$('iscCartHead');
  if(head)head.scrollIntoView({behavior:'smooth',block:'start'});
}
/* The 12-step universal form is for special orders only. A
   generic shopping/marketplace booking entry (center button,
   service list) opens the product search first; the form opens
   only from the explicit special-order button or when editing
   an existing order draft. All other booking types are
   untouched. */
function shopSpecialOrder(){
  var qEl=iscQueryEl(),q=qEl?qEl.value.trim():'';
  shopSpecialOrderAllowed=true;
  try{ubOpenBooking(q,'shopping','marketplace','','');}
  finally{shopSpecialOrderAllowed=false;}
}
var _ubOpenBookingBeforeShopEntry=ubOpenBooking;
ubOpenBooking=function(service,typeId,centerId,provider,price){
  var shoppingEntry=(typeId==='shopping'||
    centerId==='marketplace'||centerId==='deals');
  if(shoppingEntry&&!shopSpecialOrderAllowed&&!provider&&!price){
    openIsc(service||'');
    return;
  }
  _ubOpenBookingBeforeShopEntry(service,typeId,centerId,provider,price);
};
if(typeof oeEditDraft==='function'){
  var _oeEditDraftBeforeShopEntry=oeEditDraft;
  oeEditDraft=function(id){
    shopSpecialOrderAllowed=true;
    try{_oeEditDraftBeforeShopEntry(id);}
    finally{shopSpecialOrderAllowed=false;}
  };
}
renderShopEntry();
