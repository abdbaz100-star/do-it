/* ===== Amazon affiliate link — DO IT store (29.12.2026) =====
   Connected at the owner's request with his Amazon Associates
   Tracking ID: doitabdullah2-20 (amazon.com).
   What this is: an affiliate LINK. The customer searches and
   buys on Amazon itself; DO IT may earn a commission on
   qualifying purchases, disclosed next to every link.
   What this is not: an API connection. The Creators API for
   searching Amazon products inside DO IT still waits for Amazon
   approval (finally accepted Associates account + 10 qualifying
   sales in the past 30 days) — the store status strip and the
   admin area keep saying so, and no Amazon product, price,
   shipping or availability is shown or invented here.
   The product typed in the store search (or searched from the
   home page) is carried into the Amazon search URL, always with
   the Tracking ID. Nothing else in the app changes: every
   service, center, the unified search, cart and orders stay. */
var AMAZON_TAG='doitabdullah2-20';

function amazonAffiliateUrl(q){
  q=String(q||'').trim();
  return q
    ?'https://www.amazon.com/s?k='+encodeURIComponent(q)+
      '&tag='+AMAZON_TAG
    :'https://www.amazon.com/?tag='+AMAZON_TAG;
}
function amazonStoreQuery(){
  var el=$('prodSearch');
  return el?el.value.trim():'';
}
/* Keep the store button pointed at the typed product. The href
   is also recomputed on click, so a query set programmatically
   (home search -> store) is carried even without an input event. */
function amazonSyncStoreLink(){
  var btn=$('amzBtn');
  if(btn)btn.href=amazonAffiliateUrl(amazonStoreQuery());
}
function amazonRenderTexts(){
  var badge=$('amzBadge'),text=$('amzText'),
      btnText=$('amzBtnText'),disc=$('amzDisclosure');
  if(badge)badge.textContent=
    t('● קישור מחובר','● Link connected','● الرابط متصل');
  if(text)text.textContent=t(
    'חפש וקנה ישירות ב-Amazon דרך הקישור של DO IT. אם כתבת מוצר למעלה, החיפוש ייפתח עליו.',
    'Search and buy directly on Amazon through the DO IT link. If you typed a product above, the search opens on it.',
    'ابحث واشترِ مباشرة في Amazon عبر رابط DO IT. إذا كتبت منتجًا في الأعلى، سيفتح البحث عليه.');
  if(btnText)btnText.textContent=
    t('חפש וקנה ב-Amazon','Search & buy on Amazon',
      'ابحث واشترِ في Amazon');
  if(disc)disc.textContent=t(
    'גילוי נאות: כשותף Amazon, DO IT עשויה להרוויח מעמלות על רכישות מזכות דרך קישור זה. הקנייה, התשלום והמשלוח מתבצעים באתר Amazon. חיפוש מוצרים בתוך DO IT דרך ה-API של Amazon עדיין ממתין לאישור Amazon.',
    'Disclosure: As an Amazon Associate, DO IT may earn from qualifying purchases made through this link. Buying, payment and shipping happen on Amazon itself. In-app product search through the Amazon API still waits for Amazon approval.',
    'إفصاح: بصفتها شريك Amazon، قد تربح DO IT عمولات على المشتريات المؤهلة عبر هذا الرابط. الشراء والدفع والشحن تتم في موقع Amazon نفسه. بحث المنتجات داخل DO IT عبر واجهة Amazon ما زال بانتظار موافقة Amazon.');
  amazonSyncStoreLink();
}
document.addEventListener('input',function(e){
  if(e.target&&e.target.id==='prodSearch')amazonSyncStoreLink();
});
document.addEventListener('click',function(e){
  var a=e.target&&e.target.closest?e.target.closest('#amzBtn'):null;
  if(a)a.href=amazonAffiliateUrl(amazonStoreQuery());
},true);
/* Language switches re-render the app; keep this card in step. */
if(typeof renderAll==='function'){
  var _renderAllBeforeAmazon=renderAll;
  renderAll=function(){
    var r=_renderAllBeforeAmazon.apply(this,arguments);
    try{amazonRenderTexts();}catch(e){}
    return r;
  };
}

/* The same tagged link under the worldwide-products group on the
   one results page, carrying the searched product — so a product
   search from the home page can also reach Amazon. Shown once a
   search finished (results or none), never while loading, and
   always with the disclosure. */
function amazonWorldHtml(q){
  return '<div class="amzWorld" data-amazon-affiliate="1">'+
    '<a class="amzBtn" href="'+esc(amazonAffiliateUrl(q))+
    '" target="_blank" rel="noopener sponsored" '+
    'style="display:flex;align-items:center;justify-content:center;'+
    'gap:8px;min-height:56px;padding:13px 22px;border-radius:14px;'+
    'background:#ff9900;color:#14100a;font-size:17px;font-weight:900;'+
    'text-decoration:none;text-align:center" '+
    'onclick="var w=null;try{w=window.open(this.href,\'_blank\');}'+
    'catch(e){}if(!w){window.location.href=this.href;}return false;">📦 '+
    esc(t('חפש וקנה ב-Amazon','Search & buy on Amazon',
      'ابحث واشترِ في Amazon'))+
    ' <span aria-hidden="true">↗</span></a>'+
    '<p class="amzDisclosure">'+
    esc(t('גילוי נאות: כשותף Amazon, DO IT עשויה להרוויח מעמלות על רכישות מזכות דרך קישור זה. הקנייה מתבצעת באתר Amazon.',
      'Disclosure: As an Amazon Associate, DO IT may earn from qualifying purchases made through this link. Buying happens on Amazon itself.',
      'إفصاح: بصفتها شريك Amazon، قد تربح DO IT عمولات على المشتريات المؤهلة عبر هذا الرابط. الشراء يتم في موقع Amazon نفسه.'))+
    '</p></div>';
}
if(typeof uniRenderWorld==='function'){
  var _uniRenderWorldBeforeAmazon=uniRenderWorld;
  uniRenderWorld=function(force){
    var r=_uniRenderWorldBeforeAmazon.apply(this,arguments);
    try{
      var world=$('uniWorld');
      if(world&&uniWorld.status==='done'&&uniWorld.q&&
         world.style.display!=='none'&&
         !world.querySelector('.amzWorld')){
        var holder=document.createElement('div');
        holder.innerHTML=amazonWorldHtml(uniWorld.q);
        world.appendChild(holder.firstChild);
      }
    }catch(e){}
    return r;
  };
}

/* Tests for this layer, appended to the existing commerce run. */
if(typeof cmRunTests==='function'){
  var _cmRunTestsBeforeAmazon=cmRunTests;
  cmRunTests=function(){
    var rows=_cmRunTestsBeforeAmazon();
    function check(name,ok,detail){
      rows.push({name:name,ok:!!ok,detail:String(detail||'')});}
    check(t('קישור Amazon מחובר לחנות עם Tracking ID doitabdullah2-20',
        'Amazon link connected to the store with Tracking ID doitabdullah2-20'),
      !!$('amzCard')&&!!$('amzBtn')&&
      /[?&]tag=doitabdullah2-20\b/.test($('amzBtn').getAttribute('href')||''),
      $('amzBtn')?$('amzBtn').getAttribute('href'):'missing');
    check(t('חיפוש מוצר עובר ל-Amazon עם ה-Tracking ID',
        'Product search carries into Amazon with the Tracking ID'),
      amazonAffiliateUrl('iphone 15')===
        'https://www.amazon.com/s?k=iphone%2015&tag=doitabdullah2-20'&&
      amazonAffiliateUrl('')===
        'https://www.amazon.com/?tag=doitabdullah2-20');
    check(t('גילוי עמלת שותפים מוצג ליד הקישור',
        'Affiliate commission disclosure shown next to the link'),
      !!$('amzDisclosure')&&$('amzDisclosure').textContent.length>20);
    check(t('קישור Amazon לא מוצג כחיבור API',
        'Amazon link is not presented as an API connection'),
      typeof ISC_STORES!=='undefined'&&ISC_STORES.every(function(st){
        return st.id!=='amazon'||st.status!=='active'||
          !!(st.lastCheck&&st.lastCheck.ok);
      }));
    if(typeof CM!=='undefined'){
      CM.tests={at:new Date().toLocaleString(),rows:rows,
        liveProbe:CM.lastProbe,evidence:CM.evidence};
      if(typeof cmRecord==='function')
        cmRecord('amazon_affiliate_tests',
          rows.every(function(r){return r.ok;}),
          rows.filter(function(r){return r.ok;}).length+'/'+rows.length,'');
    }
    if(typeof renderIsc==='function')renderIsc();
    return rows;
  };
}
amazonRenderTexts();
