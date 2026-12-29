/* ===== International commerce integrations (29.12.2026) =====
   One product search across Amazon, Temu, SHEIN and AliExpress,
   through authorized APIs / commercial agreements only. The
   search itself runs on the commerce server (do-it-commerce
   search_products, all stores in parallel); this layer adds, on
   top of the existing shopping center and without deleting
   anything:
   - a per-store strip that separates catalog search from in-app
     ordering, and names the exact API/agreement each store waits
     for (a waiting store is never shown as connected);
   - transparent DO IT commission: supplier price + commission
     amount (10%) = DO IT price, shipping/taxes separate until
     the supplier verifies them;
   - offer comparison by known total (DO IT price + shipping,
     same currency only), fastest delivery and availability —
     only from values the source actually returned;
   - add-to-cart per offer, so the unified cart keeps the exact
     store / supplier / product id the customer chose;
   - a unified-cart breakdown per store with the commission
     amount. No product, price, shipping, delivery or stock is
     invented, and no charge or supplier order is sent here. */
var INTL_API_NEED={
  amazon:{he:'Amazon Creators API: Associates עם קבלה סופית, 10 מכירות מזכות ב־30 הימים האחרונים, רישום Creators API, Credential ID/Secret/Version ו־Partner Tag בשרת בלבד. חיפוש קטלוג שותפים בלבד; הזמנה/תשלום בתוך DO IT דורשים הסכם מסחרי נפרד. לפני הפעלה חובה לבדוק תנאי תצוגה/קישור/מיתוג. בינתיים קישור שותפים עם Tracking ID doitabdullah2-20 מחובר לחנות DO IT (קנייה באתר Amazon, עם גילוי עמלה) — זה חיבור קישור בלבד, לא חיבור API.',
    en:'Amazon Creators API: finally accepted Associates account, 10 qualifying sales in the past 30 days, Creators API registration, Credential ID/Secret/Version and Partner Tag on the server only. Affiliate catalog search only; in-app ordering/payment needs a separate commercial agreement. Display/link/branding terms must be checked before activation. Meanwhile an affiliate link with Tracking ID doitabdullah2-20 is connected to the DO IT store (buying on Amazon, with commission disclosure) — a link connection only, not an API connection.'},
  temu:{he:'Temu Partner Platform מיועד למוכרים/ISV מורשים לניהול חנות (App Key/Secret ו־Access Token של המוכר), לא לחיפוש כל הקטלוג או קופה חיצונית. תוכנית השותפים היא הפניה בלבד. נדרשים הסכם מסחרי חתום, הרשאה מפורשת ונקודת קצה רשמית.',
    en:'Temu Partner Platform is for authorized sellers/ISVs managing a shop (App Key/Secret and the seller Access Token), not full-catalog search or external checkout. The affiliate program is referral only. A signed commercial agreement, explicit permission and an official endpoint are required.'},
  shein:{he:'SHEIN Developer/Open Platform מיועד למוכר עצמי, ISV או עסק מוזמן, עם אימות סוג מפתח, אפליקציה, הרשאת מוכר ומפתח חנות חתום — לנתוני חנות המוכר, לא לחיפוש כל הקטלוג או קופה חיצונית. נדרשים הסכם/הזמנה רשמיים והרשאה מפורשת.',
    en:'SHEIN Developer/Open Platform is for seller self-developed, ISV or platform-invited businesses, with developer-type verification, an app, seller authorization and a signed store key — for seller store data, not full-catalog search or external checkout. An official agreement/invitation and explicit permission are required.'},
  aliexpress:{he:'AliExpress Portals Affiliate + Open Platform: חשבון שותף, פרופיל מפתח ואפליקציה מאושרים, App Key/Secret ו־Tracking ID בשרת בלבד, קריאות חתומות. חיפוש קטלוג שותפים בלבד; הזמנה בתוך DO IT דורשת הרשאת Dropshipping/מסחר נפרדת וטוקן מתאים.',
    en:'AliExpress Portals Affiliate + Open Platform: partner account, approved developer profile and app, App Key/Secret and Tracking ID on the server only, signed calls. Affiliate catalog search only; in-app ordering needs separate approved dropshipping/commerce permission and the matching token.'}
};
/* Separate provider-connection layer (internal/admin only):
   every supplier is activated through its own official route,
   with secrets on the server only. No scraping, no mock data,
   and no supplier is "connected" before a real successful
   server check. Customer screens stay anonymous (DO IT only). */
var INTL_PROVIDER_LAYER={
  amazon:{route:'creators_api',catalog:'affiliate_search',
    order:'separate_agreement',secretsServerOnly:true},
  aliexpress:{route:'affiliate_open_platform',
    catalog:'affiliate_search',order:'separate_permission',
    secretsServerOnly:true},
  temu:{route:'partner_agreement',catalog:'agreement_only',
    order:'agreement_only',secretsServerOnly:true},
  shein:{route:'partner_agreement',catalog:'agreement_only',
    order:'agreement_only',secretsServerOnly:true}
};
function intlCap(id){
  return (typeof CM!=='undefined'&&CM.caps&&CM.caps.stores)
    ?CM.caps.stores[id]:null;
}
function intlStoreLine(st){
  var cap=intlCap(st.id);
  /* Catalog success never proves ordering: each capability is
     active only after its own successful server check. Older
     server payloads without per-capability states fall back to
     search-only, never to a guessed order connection. */
  var searchOk=!!(cap&&(cap.searchState
    ?cap.searchState==='active'
    :cap.search&&cap.state==='active'));
  var orderOk=!!(cap&&cap.orderState==='active');
  var state=cap?cap.state:null;
  var pill;
  if(searchOk)pill='<span class="iscStatus active">● '+
    t('חיפוש פעיל — מחובר ונבדק','Search active — connected & verified')+'</span>';
  else if(state==='configured_not_verified')
    pill='<span class="iscStatus wait">⏳ '+
      t('מוגדר בשרת — טרם עבר בדיקה מוצלחת, לא מחובר','Configured on server — not verified yet, not connected')+'</span>';
  else if(state==='error')
    pill='<span class="iscStatus error">⚠️ '+
      t('תקלת חיבור','Connection error')+'</span>';
  else pill=iscStatusPill(st);
  var caps='<span class="sub intlCaps">'+
    t('חיפוש: ','Search: ')+(searchOk?'✅':'⏳')+' · '+
    t('הזמנה בתוך DO IT: ','In-app order: ')+(orderOk?'✅':'⏳')+'</span>';
  var need=INTL_API_NEED[st.id]
    ?'<span class="sub intlNeed">'+esc(t(INTL_API_NEED[st.id].he,INTL_API_NEED[st.id].en))+'</span>':'';
  return '<span class="shopSup intlSup"><b>'+esc(st.ic+' '+st.name)+'</b> '+
    pill+caps+need+'</span>';
}
var _shopSuppliersHtmlBeforeIntl=shopSuppliersHtml;
shopSuppliersHtml=function(){
  var rows=ISC_STORES.map(intlStoreLine).join('');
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
    '<p class="sub" style="margin:6px 0 0">💰 '+
    t('עמלת DO IT: '+iscPctText()+' בשקיפות — מחיר ספק + עמלה = מחיר DO IT. משלוח ומסים מוצגים בנפרד עד שהספק מאמת אותם, ואין חיוב לפני אישור מפורש שלך על הצעה סופית מאומתת.',
      'DO IT commission: '+iscPctText()+' transparently — supplier price + commission = DO IT price. Shipping and taxes stay separate until the supplier verifies them, and nothing is charged before your explicit approval of a final verified quote.')+
    '</p><p class="sub" style="margin:6px 0 0">'+
    t('ספק שממתין להסכם או למפתח API לא מחזיר תוצאות עד החיבור המורשה — לא מוצגים מוצרים, מחירים או זמינות מומצאים.',
      'A supplier waiting for an agreement or API key returns no results until the authorized connection exists — no invented products, prices or availability are shown.')+
    '</p>';
};
/* Commission amount + known total for one offer. Returns nulls
   when the source gave no numeric price/shipping. */
function intlOfferMath(o){
  var pr=iscPricing(o||{});
  if(pr.supplier==null||pr.doit==null)
    return {supplier:null,commission:null,doit:null,shipping:pr.shipping,
      total:null,currency:pr.currency};
  var commission=iscRoundCur(pr.doit-pr.supplier,pr.currency);
  var total=(pr.shipping!=null)
    ?iscRoundCur(pr.doit+pr.shipping,pr.currency):null;
  return {supplier:pr.supplier,commission:commission,doit:pr.doit,
    shipping:pr.shipping,total:total,currency:pr.currency};
}
function intlDeliveryDays(o){
  var s=String((o&&(o.delivery||o.deliveryDate))||'');
  var m=s.match(/(\d+)\s*[-–]\s*(\d+)/);
  if(m)return parseInt(m[2],10);
  m=s.match(/(\d+)\s*(יום|ימים|days?|d\b)/i);
  if(m)return parseInt(m[1],10);
  var d=Date.parse(s);
  if(!isNaN(d)&&d>Date.now())
    return Math.ceil((d-Date.now())/86400000);
  return null;
}
function intlOffersHtml(p,i){
  var offers=(p.offers&&p.offers.length)?p.offers:[p.best||p];
  if(offers.length<2)return '';
  var rows=offers.map(function(o,oi){
    return {o:o,oi:oi,m:intlOfferMath(o),days:intlDeliveryDays(o)};
  });
  /* Cheapest known total only within one currency; unknown
     shipping never wins by pretending to be free. */
  var byCur={};
  rows.forEach(function(r){
    if(r.m.total==null)return;
    var c=r.m.currency||'';
    if(byCur[c]==null||r.m.total<byCur[c])byCur[c]=r.m.total;
  });
  var fastest=null;
  rows.forEach(function(r){
    if(r.days!=null&&(fastest==null||r.days<fastest))fastest=r.days;
  });
  rows.sort(function(a,b){
    var ta=a.m.total,tb=b.m.total;
    if(ta!=null&&tb!=null&&(a.m.currency||'')===(b.m.currency||''))
      return ta-tb;
    if(ta!=null&&tb==null)return -1;
    if(ta==null&&tb!=null)return 1;
    var da=a.m.doit,db=b.m.doit;
    return (da==null?1e18:da)-(db==null?1e18:db);
  });
  var na=t('לא זמין מהמקור','Not available from source');
  return '<div class="iscOffers intlOffers"><b>⚖️ '+
    t('השוואת הצעות — מחיר, משלוח, אספקה וזמינות מהמקור בלבד',
      'Offer comparison — price, shipping, delivery and availability from the source only')+
    '</b>'+rows.map(function(r){
      var o=r.o,m=r.m;
      var badges='';
      if(m.total!=null&&byCur[m.currency||'']===m.total)
        badges+=' <span class="intlBadge">🏆 '+t('סה״כ ידוע נמוך ביותר','Lowest known total')+'</span>';
      if(r.days!=null&&fastest!=null&&r.days===fastest)
        badges+=' <span class="intlBadge">🚀 '+t('אספקה מהירה ביותר','Fastest delivery')+'</span>';
      var price=m.supplier!=null
        ?t('ספק ','Supplier ')+esc(iscMoney(m.supplier,m.currency))+
          ' + '+t('עמלה ','commission ')+iscPctText()+' '+
          esc(iscMoney(m.commission,m.currency))+
          ' = <b>DO IT '+esc(iscMoney(m.doit,m.currency))+'</b>'
        :na;
      var ship=m.shipping!=null
        ?' · '+t('משלוח ','shipping ')+esc(iscMoney(m.shipping,m.currency))
        :(o.shipping?' · '+t('משלוח ','shipping ')+esc(o.shipping)
          :' · '+t('משלוח: לא אומת','shipping: not verified'));
      var total=m.total!=null
        ?' · <b>'+t('סה״כ ידוע ','Known total ')+
          esc(iscMoney(m.total,m.currency))+'</b>':'';
      var del=o.delivery?' · 🚚 '+esc(o.delivery)
        :' · '+t('אספקה: לא אומתה','delivery: not verified');
      var stock=o.stock?' · '+esc(o.stock)
        :' · '+t('זמינות: לא אומתה','availability: not verified');
      return '<div class="iscOfferRow intlOfferRow"><span><b>'+
        esc(iscSupplierLabel(o))+'</b>'+
        (o.store&&iscStore(o.store)?' · '+esc(iscStore(o.store).name):'')+
        badges+'<br><span class="sub">'+price+ship+total+del+stock+
        '</span></span>'+
        '<button type="button" class="mini" onclick="intlAddOfferToCart('+
        i+','+r.oi+')">🛒 '+t('הוסף הצעה זו לסל','Add this offer to cart')+
        '</button></div>';
    }).join('')+'</div>';
}
var _iscProductCardBeforeIntl=iscProductCard;
iscProductCard=function(p,i){
  var h=_iscProductCardBeforeIntl(p,i);
  var best=p.best||(p.offers&&p.offers[0])||p,m=intlOfferMath(best);
  var extra='';
  if(m.supplier!=null){
    extra+='<div class="sub intlCommission">💰 '+
      t('עמלת DO IT ','DO IT commission ')+iscPctText()+': '+
      esc(iscMoney(m.commission,m.currency))+' ('+
      esc(iscMoney(m.supplier,m.currency))+' → '+
      esc(iscMoney(m.doit,m.currency))+')'+
      (m.total!=null?'<br>'+t('סה״כ ידוע כולל משלוח מהמקור: ',
        'Known total incl. source shipping: ')+
        '<b>'+esc(iscMoney(m.total,m.currency))+'</b>'
        :'<br>'+t('סה״כ סופי ייקבע רק אחרי אימות משלוח ומסים מול הספק.',
          'Final total is set only after the supplier verifies shipping and taxes.'))+
      '</div>';
  }
  extra+=intlOffersHtml(p,i);
  return h.replace(/<\/article>$/,extra+'</article>');
};
/* Add the exact offer the customer picked: store, supplier and
   product id come from that offer, not from another store's
   listing of the same product. */
function intlAddOfferToCart(i,oi){
  var p=(iscResults&&iscResults.products[i])||null;
  if(!p)return;
  var offer=(p.offers&&p.offers[oi])||p.best||p;
  iscCurProduct=Object.assign({},p,offer,{best:offer,
    name:p.name,variant:p.variant||offer.variant||''});
  var cart=iscLoad(ISC_CART_KEY,[]);
  cart.unshift(iscSheetItem());
  iscSave(ISC_CART_KEY,cart);
  renderIsc();
  toast(t('ההצעה נוספה לסל האחוד בתוך DO IT ✓','Offer added to the unified cart inside DO IT ✓'));
  var head=$('iscCartHead');
  if(head)head.scrollIntoView({behavior:'smooth',block:'start'});
}
/* Unified-cart breakdown: one cart, grouped by store, with the
   commission amount per store and currency. Currencies are never
   added together; unknown shipping stays unknown. */
function intlCartBreakdownHtml(){
  var cart=iscLoad(ISC_CART_KEY,[]);
  if(!cart.length)return '';
  var groups={},order=[];
  cart.forEach(function(x){
    var store=x.store||'';
    var pr=iscItemPricing(x);
    var key=store+'|'+(pr.currency||'');
    if(!groups[key]){
      groups[key]={store:store,currency:pr.currency||'',items:0,
        supplier:0,doit:0,shipping:0,shipUnknown:0,unknown:0};
      order.push(key);
    }
    var g=groups[key];g.items+=x.qty||1;
    if(pr.supplier==null||pr.doit==null)g.unknown+=x.qty||1;
    else{g.supplier+=pr.supplier*(x.qty||1);
      g.doit+=pr.doit*(x.qty||1);}
    if(pr.shipping!=null)g.shipping+=pr.shipping;
    else g.shipUnknown++;
  });
  var rows=order.map(function(key){
    var g=groups[key];
    var name=g.store&&iscStore(g.store)?iscStore(g.store).name
      :g.store==='doit'?t('מוכרי DO IT','DO IT sellers')
      :t('מקור טרם נקבע','Source not set yet');
    var commission=iscRoundCur(g.doit-g.supplier,g.currency);
    var knownTotal=iscRoundCur(g.doit+g.shipping,g.currency);
    return '<div class="kv" style="align-items:flex-start"><span style="flex:1"><b>'+
      esc(name)+'</b> · '+g.items+' '+t('פריטים','items')+
      (g.currency?' · '+esc(g.currency):'')+
      '<br><span class="sub">'+
      t('ספק ','Supplier ')+esc(iscMoney(iscRoundCur(g.supplier,g.currency),g.currency))+
      ' + '+t('עמלת DO IT ','DO IT commission ')+iscPctText()+' '+
      esc(iscMoney(commission,g.currency))+
      ' = <b>DO IT '+esc(iscMoney(iscRoundCur(g.doit,g.currency),g.currency))+'</b>'+
      '<br>'+(g.shipping
        ?t('משלוח מהמקור: ','Source shipping: ')+
          esc(iscMoney(iscRoundCur(g.shipping,g.currency),g.currency))
        :t('משלוח: לא אומת מהמקור','Shipping: not verified from source'))+
      (g.shipUnknown?' · '+t('לחלק מהפריטים המשלוח לא אומת',
        'shipping unverified for some items'):'')+
      '<br>'+t('סה״כ ידוע: ','Known total: ')+
      '<b>'+esc(iscMoney(knownTotal,g.currency))+'</b>'+
      (g.unknown?' · '+g.unknown+' '+
        t('פריטים בלי מחיר מהמקור — לא נכללו בסכום',
          'items without a source price — excluded from the sum'):'')+
      '</span></span></div>';
  }).join('');
  return '<h4 style="margin:14px 0 6px">🧺 '+
    t('סל אחוד — פירוט לפי ספק ועמלה','Unified cart — breakdown by supplier & commission')+
    '</h4>'+rows+
    '<p class="sub">'+
    t('ההזמנה ממשיכה בתוך DO IT: אימות מול הספק ← הצעה סופית ← אישור מפורש שלך ← תשלום. עד אז לא מבוצע חיוב ולא נשלחת הזמנה לספק.',
      'The order continues inside DO IT: supplier verification → final quote → your explicit approval → payment. Until then nothing is charged and no order is sent to a supplier.')+
    '</p>';
}
var _iscCartHtmlBeforeIntl=iscCartHtml;
iscCartHtml=function(){
  return _iscCartHtmlBeforeIntl()+intlCartBreakdownHtml();
};
/* Commerce tests for this layer, appended to the existing run. */
if(typeof cmRunTests==='function'){
  var _cmRunTestsBeforeIntl=cmRunTests;
  cmRunTests=function(){
    var rows=_cmRunTestsBeforeIntl();
    function check(name,ok,detail){
      rows.push({name:name,ok:!!ok,detail:String(detail||'')});}
    var oldPct=iscMarkupPct();iscSetMarkupPct(10,true);
    var m=intlOfferMath({price:'100',currency:'ILS',shipping:'20'});
    check(t('עמלה 10% בשקיפות: 100 + 10 = 110, סה״כ ידוע 130',
        'Transparent 10% commission: 100 + 10 = 110, known total 130'),
      m.commission===10&&m.doit===110&&m.total===130,
      JSON.stringify(m));
    var noShip=intlOfferMath({price:'100',currency:'ILS'});
    check(t('משלוח לא ידוע לא נחשב חינם','Unknown shipping is not treated as free'),
      noShip.total===null&&noShip.shipping===null);
    var noPrice=intlOfferMath({price:'',currency:'ILS'});
    check(t('בלי מחיר מהמקור אין מחיר מומצא','No source price means no invented price'),
      noPrice.supplier===null&&noPrice.doit===null);
    iscSetMarkupPct(oldPct,true);
    check(t('כל 4 החנויות עם API/הסכם נדרש מתועד',
        'All 4 stores document the required API/agreement'),
      ISC_STORES.length===4&&ISC_STORES.every(function(st){
        return !!INTL_API_NEED[st.id];}),
      ISC_STORES.map(function(st){return st.id;}).join(', '));
    check(t('חנות ממתינה לא מוצגת כמחוברת',
        'A waiting store is never shown as connected'),
      ISC_STORES.every(function(st){
        var cap=intlCap(st.id);
        var active=!!(cap&&(cap.searchState
          ?cap.searchState==='active'
          :cap.search&&cap.state==='active'));
        var html=intlStoreLine(st);
        return active||html.indexOf('חיפוש פעיל')<0&&
          html.indexOf('Search active')<0;
      }));
    check(t('שכבת חיבור נפרדת לכל ספק, מפתחות בשרת בלבד',
        'Separate connection layer per supplier, server-only secrets'),
      ISC_STORES.every(function(st){
        var layer=INTL_PROVIDER_LAYER[st.id];
        return !!layer&&layer.secretsServerOnly===true&&
          !!layer.route&&!!layer.catalog&&!!layer.order;
      }));
    check(t('חיפוש פעיל לא מוכיח הזמנה פעילה',
        'Active search does not prove active ordering'),
      ISC_STORES.every(function(st){
        var cap=intlCap(st.id);
        return !cap||cap.orderState==='active'||
          intlStoreLine(st).indexOf('הזמנה בתוך DO IT: ✅')<0&&
          intlStoreLine(st).indexOf('In-app order: ✅')<0;
      }));
    CM.tests={at:new Date().toLocaleString(),rows:rows,
      liveProbe:CM.lastProbe,evidence:CM.evidence};
    cmRecord('intl_commerce_tests',rows.every(function(r){return r.ok;}),
      rows.filter(function(r){return r.ok;}).length+'/'+rows.length,'');
    renderIsc();
    return rows;
  };
}
renderShopEntry();
