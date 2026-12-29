/* ===== Products inside DO IT (29.12.2026) =====
   Real products are shown, chosen and added to the central cart
   inside DO IT — the customer is not sent to an external site to
   search or pick a product.
   Source: Open Facts (Open Products / Food / Beauty Facts), a
   public open database (ODbL; product images CC-BY-SA, credited
   on the results). It joins the existing unified product search
   as one more authorized source — no second search engine, and
   the commerce-server / store sources keep working as before.
   Honest limits: Open Facts has no prices, stock or checkout, so
   no price or availability is shown for these products; adding
   one creates the usual internal DO IT order request, and price
   + availability are verified with a supplier before any order
   or charge. Payment inside DO IT stays for verified providers
   only. The Amazon affiliate card moves to the info screen: the
   link and its disclosure are kept, but product search and
   selection happen inside DO IT, not on Amazon. */
var OF_HOSTS=[
  {host:'world.openproductsfacts.org',label:'Open Products Facts'},
  {host:'world.openfoodfacts.org',label:'Open Food Facts'},
  {host:'world.openbeautyfacts.org',label:'Open Beauty Facts'}
];
var ofSearchSeq=0;

function ofMapProduct(raw,hostLabel){
  if(!raw||!raw.code)return null;
  var name=String(raw.product_name_he||raw.product_name||'').trim();
  if(!name)return null;
  var brand=String(raw.brands||'').split(',')[0].trim();
  var qty=String(raw.quantity||'').trim();
  return {id:'OF-'+raw.code,productId:String(raw.code),
    name:name,desc:qty,kind:'product',store:'',
    supplier:brand||hostLabel,
    source:hostLabel+' · ODbL',
    image:raw.image_front_small_url||'',
    variant:qty,price:'',currency:'',shipping:'',delivery:'',
    stock:'',rating:'',terms:'',
    externalUrl:'https://'+
      (hostLabel==='Open Food Facts'?'world.openfoodfacts.org'
       :hostLabel==='Open Beauty Facts'?'world.openbeautyfacts.org'
       :'world.openproductsfacts.org')+'/product/'+raw.code,
    rel:0.5,openFacts:true,
    searchedAt:new Date().toLocaleString()};
}
function ofFetchHost(h,term){
  var url='https://'+h.host+'/cgi/search.pl?search_terms='+
    encodeURIComponent(term)+
    '&search_simple=1&action=process&json=1&page_size=12'+
    '&fields=code,product_name,product_name_he,brands,'+
    'image_front_small_url,quantity';
  var ctrl=(typeof AbortController!=='undefined')
    ?new AbortController():null;
  var timer=ctrl?setTimeout(function(){ctrl.abort();},12000):null;
  return fetch(url,{signal:ctrl?ctrl.signal:undefined})
    .then(function(r){
      if(timer)clearTimeout(timer);
      if(!r.ok)return [];
      return r.json().then(function(data){
        return ((data&&data.products)||[])
          .map(function(raw){return ofMapProduct(raw,h.label);})
          .filter(Boolean);
      });
    }).catch(function(){if(timer)clearTimeout(timer);return [];});
}
function ofFetchProducts(term){
  return Promise.all(OF_HOSTS.map(function(h){
    return ofFetchHost(h,term);
  })).then(function(lists){
    var seen={},out=[];
    lists.forEach(function(list){
      list.forEach(function(p){
        if(seen[p.productId])return;
        seen[p.productId]=1;out.push(p);
      });
    });
    /* Exact name matches first, source order otherwise. */
    var tokens=iscNorm(term).split(' ').filter(function(w){
      return w.length>=3;});
    out.forEach(function(p){
      var hay=iscNorm(p.name+' '+p.supplier);
      if(tokens.some(function(w){return hay.indexOf(w)>-1;}))
        p.rel=2;
    });
    out.sort(function(a,b){return b.rel-a.rel;});
    return out.slice(0,18);
  });
}
/* Merge into the existing results without flattening the offers
   the unified search already grouped. */
function ofMergeInto(results,openList){
  if(!results||!openList.length)return 0;
  var byKey={};
  (results.products||[]).forEach(function(g){
    byKey[iscNorm(g.name)+'|'+iscNorm(g.variant||g.model||'')]=g;
  });
  var added=0;
  iscDedupe(openList).forEach(function(g){
    var k=iscNorm(g.name)+'|'+iscNorm(g.variant||g.model||'');
    if(byKey[k]){
      (g.offers||[]).forEach(function(o){
        if(!byKey[k].offers.some(function(x){
          return x.supplier===o.supplier&&x.source===o.source;}))
          byKey[k].offers.push(o);
      });
    }else{
      byKey[k]=g;results.products.push(g);added++;
    }
  });
  return added;
}
/* Join the one existing product search: the commerce-server and
   on-device sources run exactly as before, Open Facts answers in
   parallel, and its products merge into the same results screen
   inside DO IT. */
if(typeof iscSearch==='function'){
  var _iscSearchBeforeOpenProducts=iscSearch;
  iscSearch=function(){
    var qEl=(typeof iscQueryEl==='function')?iscQueryEl():null;
    var q=qEl?qEl.value.trim():'';
    _iscSearchBeforeOpenProducts();
    if(!q)return;
    var seq=++ofSearchSeq;
    var prevResults=(typeof iscResults!=='undefined')?iscResults:null;
    var terms=(typeof iscExpand==='function')?iscExpand(q):[q];
    var latin=terms.filter(function(x){
      return /^[a-z0-9 ]+$/i.test(x);})[0];
    ofFetchProducts(latin||q).then(function(openList){
      if(seq!==ofSearchSeq||!openList.length)return;
      var tries=0;
      (function waitResults(){
        if(seq!==ofSearchSeq)return;
        var r=(typeof iscResults!=='undefined')?iscResults:null;
        var ready=r&&r!==prevResults&&r.q===q;
        if(!ready){
          if(++tries>120)return;
          setTimeout(waitResults,300);return;
        }
        var added=ofMergeInto(r,openList);
        r.openFacts={count:added,at:new Date().toLocaleString()};
        if(added){
          r.connectedSources=(r.connectedSources||0)+1;
          if(typeof renderIsc==='function')renderIsc();
          if(typeof doitCartSyncUi==='function')doitCartSyncUi();
          toast(t('נמצאו ','Found ')+added+
            t(' מוצרים בתוך DO IT ממאגר פתוח מורשה',
              ' products inside DO IT from an authorized open database',
              ' منتجات داخل DO IT من قاعدة مفتوحة مصرحة'));
        }
      })();
    });
  };
}
/* A connected authorized source answered, so the unified results
   show the products even if the commerce server itself failed. */
if(typeof uniShopState==='function'){
  var _uniShopStateBeforeOpenProducts=uniShopState;
  uniShopState=function(result){
    var state=_uniShopStateBeforeOpenProducts(result);
    if(result&&result.openFacts&&result.openFacts.count>0&&
       (result.products||[]).length>0&&state.kind==='technical')
      return {kind:'results',counts:state.counts,
        products:result.products.length,
        activeRows:state.activeRows,errorRows:state.errorRows,
        waitingRows:state.waitingRows};
    return state;
  };
}
/* Source credit + honest price status on the results, once. */
if(typeof iscResultsHtml==='function'){
  var _iscResultsHtmlBeforeOpenProducts=iscResultsHtml;
  iscResultsHtml=function(){
    var h=_iscResultsHtmlBeforeOpenProducts();
    if(typeof iscResults!=='undefined'&&iscResults&&
       iscResults.openFacts&&iscResults.openFacts.count>0)
      h+='<p class="sub" style="margin-top:10px">🌍 '+
        t('מוצרים ממאגר פתוח מורשה (Open Facts, רישיון ODbL; תמונות CC-BY-SA) — מוצגים ונבחרים בתוך DO IT. מחיר וזמינות אינם במאגר ולא מומצאים: הם יאומתו מול ספק לפני הזמנה, ואין חיוב בלי אישור מפורש שלך.',
          'Products from an authorized open database (Open Facts, ODbL license; images CC-BY-SA) — shown and chosen inside DO IT. Price and availability are not in the database and are not invented: they are verified with a supplier before ordering, with no charge without your explicit approval.',
          'منتجات من قاعدة مفتوحة مصرحة (Open Facts، رخصة ODbL؛ الصور CC-BY-SA) — تُعرض وتُختار داخل DO IT. السعر والتوفر غير موجودين في القاعدة ولا يُخترعان: يُتحقق منهما مع مزود قبل الطلب، وبلا خصم دون موافقتك الصريحة.')+
        '</p>';
    return h;
  };
}
/* One compact line on the shopping screen: products are inside. */
function ofHintText(){
  return '🌍 '+t(
    'מוצרים ממאגר פתוח מורשה יוצגו כאן בתוך DO IT — חפש, בחר כמות והוסף לסל המרכזי. מחיר יאומת מול ספק לפני הזמנה.',
    'Products from an authorized open database appear here inside DO IT — search, pick a quantity and add to the central cart. Price is verified with a supplier before ordering.',
    'منتجات من قاعدة مفتوحة مصرحة تظهر هنا داخل DO IT — ابحث، اختر الكمية وأضف إلى السلة المركزية. السعر يُتحقق منه مع مزود قبل الطلب.');
}
function ofRenderHint(){
  var anchor=$('shopSuppliers');
  if(!anchor)return;
  var hint=$('ofHint');
  if(!hint){
    hint=document.createElement('p');
    hint.id='ofHint';hint.className='sub';
    hint.style.margin='8px 0 0';
    anchor.parentNode.insertBefore(hint,anchor.nextSibling);
  }
  hint.textContent=ofHintText();
}
if(typeof renderShopEntry==='function'){
  var _renderShopEntryBeforeOpenProducts=renderShopEntry;
  renderShopEntry=function(){
    _renderShopEntryBeforeOpenProducts();
    ofRenderHint();
  };
}
/* Amazon card: kept with its link and disclosure, but in the
   info screen — product search/selection stays inside DO IT. */
function ofPlaceAmazonCard(){
  var card=$('amzCard');
  if(!card||typeof shopEnsureInfo!=='function')return;
  shopEnsureInfo();
  var body=$('shopInfoBody');
  if(body&&card.parentNode!==body)body.appendChild(card);
}
if(typeof shopEnsureInfo==='function'){
  var _shopEnsureInfoBeforeOpenProducts=shopEnsureInfo;
  shopEnsureInfo=function(){
    var card=$('amzCard');
    var holder=null;
    if(card&&card.parentNode&&card.parentNode.id==='shopInfoBody'){
      holder=document.createElement('div');
      holder.hidden=true;document.body.appendChild(holder);
      holder.appendChild(card);
    }
    var sheet=_shopEnsureInfoBeforeOpenProducts();
    if(holder){
      var body=$('shopInfoBody');
      if(body)body.appendChild(card);
      holder.remove();
    }
    return sheet;
  };
}
if(typeof shopOpenInfo==='function'){
  var _shopOpenInfoBeforeOpenProducts=shopOpenInfo;
  shopOpenInfo=function(){
    ofPlaceAmazonCard();
    _shopOpenInfoBeforeOpenProducts();
    ofPlaceAmazonCard();
  };
}
/* Tests for this layer, appended to the existing commerce run.
   Mapping/label checks only — no network, no cart mutation. */
if(typeof cmRunTests==='function'){
  var _cmRunTestsBeforeOpenProducts=cmRunTests;
  cmRunTests=function(){
    var rows=_cmRunTestsBeforeOpenProducts();
    function check(name,ok,detail){
      rows.push({name:name,ok:!!ok,detail:String(detail||'')});}
    var p=ofMapProduct({code:'123',product_name:'Coffee 100g',
      brands:'Brand',quantity:'100 g',
      image_front_small_url:'https://images.openfoodfacts.org/x.jpg'},
      'Open Food Facts');
    check(t('מוצר ממאגר פתוח ממופה לתוך DO IT בלי מחיר מומצא',
        'Open-database product maps inside DO IT, no invented price'),
      !!p&&p.name==='Coffee 100g'&&p.price===''&&
      p.source.indexOf('ODbL')>-1&&p.productId==='123');
    check(t('מוצר בלי שם או קוד לא מוצג',
        'Product without name or code is not shown'),
      ofMapProduct({code:'1'},'Open Food Facts')===null&&
      ofMapProduct({product_name:'x'},'Open Food Facts')===null);
    var card=$('amzCard');
    check(t('כרטיס Amazon לא במסך הקניות הראשי — החיפוש בתוך DO IT',
        'Amazon card off the main shopping screen — search inside DO IT'),
      !card||!!card.closest('#shopInfoSheet'),
      card?(card.parentNode?card.parentNode.id||card.parentNode.tagName:'')
        :'missing');
    check(t('מקורות המוצרים הם מאגרים פתוחים מורשים בלבד',
        'Product sources are authorized open databases only'),
      OF_HOSTS.length===3&&OF_HOSTS.every(function(h){
        return /open(products|food|beauty)facts\.org$/.test(h.host);}));
    if(typeof CM!=='undefined'){
      CM.tests={at:new Date().toLocaleString(),rows:rows,
        liveProbe:CM.lastProbe,evidence:CM.evidence};
      if(typeof cmRecord==='function')
        cmRecord('open_products_tests',
          rows.every(function(r){return r.ok;}),
          rows.filter(function(r){return r.ok;}).length+'/'+rows.length,'');
    }
    if(typeof renderIsc==='function')renderIsc();
    return rows;
  };
}
ofPlaceAmazonCard();
ofRenderHint();
if(typeof renderIsc==='function')renderIsc();
