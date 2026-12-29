/* ===== DO IT FULL REPAIR & COMPLETION CENTER (2026-12-29) =====
   Additive only. This layer audits and connects what already exists:
   15 centers, the full service registry, business search, provider
   adapters, universal orders, shopping, AI, navigation, Supabase
   status, security and performance. It never deletes a service and
   never marks a provider, order, payment or confirmation as real
   without a real authorized response. */
var FR_VERSION='full-repair-2026-12-29';
var frProbeState={at:'',running:false,rows:[],booking:null,search:null,ai:null,tables:null};
var frGlobalState={running:false,at:'',rows:[],errors:[],center:null,query:''};
var frTestState={at:'',rows:[]};
var frRate={last:{},cache:{},active:{}};
function frEsc(x){return esc(String(x==null?'':x));}
function frKv(label,value){
  return '<div class="kv" style="align-items:flex-start;flex-wrap:wrap;gap:6px">'+
   '<span style="flex:1;min-width:170px">'+frEsc(label)+'</span>'+
   '<b style="text-align:end;overflow-wrap:anywhere;max-width:100%">'+value+'</b></div>';
}
function frCard(title,body){
  return '<section class="card" style="margin-top:16px;min-width:0"><h3 style="margin-top:0">'+
   title+'</h3>'+body+'</section>';
}
function frStateLabel(state){
  var map={
    connected:['✅ מחובר','✅ Connected'],
    tested:['✅ נבדק','✅ Tested'],
    partial:['🟡 פעיל חלקית','🟡 Partially active'],
    manual:['📲 ידני באישור הלקוח','📲 Manual with customer approval'],
    waiting_key:['⏳ ממתין למפתח','⏳ Waiting for key'],
    waiting_agreement:['⏳ ממתין להסכם','⏳ Waiting for agreement'],
    waiting_deploy:['⏳ ממתין לפריסת שרת','⏳ Waiting for server deployment'],
    unsupported:['⛔ לא נתמך','⛔ Unsupported'],
    protected:['🔒 מוגן בהרשאות','🔒 Permission-protected'],
    unknown:['❔ לא נבדק עדיין','❔ Not tested yet'],
    error:['⚠️ שגיאה בבדיקה','⚠️ Probe error']
  };
  var x=map[state]||map.unknown;return t(x[0],x[1]);
}
function frNormName(x){
  return normalizeSearch(x).replace(/\s+/g,' ').trim();
}
function frServiceRoute(sv){
  var name=String(sv.he||'')+' '+String(sv.en||'');
  if(/Amazon|Temu|SHEIN|AliExpress|אמזון|טמו|שיין|עליאקספרס/i.test(name))
    return {kind:'shopping',he:'מרכז קניות + סל/בקשה פנימית',en:'Shopping center + cart/internal request'};
  if(sv.cat==='mobility'||/ניווט|מסלול|חניה|תחבורה|GPS|Raider/i.test(name))
    return {kind:'navigation',he:'חיפוש יעד / ניווט / ספק תחבורה',en:'Destination search / navigation / transport provider'};
  if(sv.cat==='safety'||/חירום|SOS|גרר|חילוץ|מקלט/i.test(name))
    return {kind:'emergency',he:'ספק קרוב מהר + בקשה פנימית',en:'Nearest provider fast + internal request'};
  if(sv.cat==='travel'||/מלון|טיסה|חופשה|נופש/i.test(name))
    return {kind:'travel',he:'חיפוש/תכנון + בקשת הזמנה פנימית',en:'Search/planning + internal booking request'};
  if(sv.cat==='shopping'||sv.cat==='delivery'||/קנייה|משלוח|מעקב|החזר/i.test(name))
    return {kind:'shopping',he:'חיפוש מוצר/ספק + סל או בקשה',en:'Product/provider search + cart or request'};
  if(sv.cat==='gov'||/ממשלה|רשות|מסמכ|רישיון|טופס/i.test(name))
    return {kind:'gov',he:'בקשה פנימית מודרכת',en:'Guided internal request'};
  if(sv.cat==='ai'||sv.cat==='digital'||/AI|בינה|אוטומציה/i.test(name))
    return {kind:'ai',he:'עוזר AI מקומי + בקשה פנימית',en:'Local AI assistant + internal request'};
  return {kind:'provider',he:'חיפוש ספקים אמיתיים + בקשת הזמנה',en:'Real provider search + booking request'};
}
function frCanonicalizeServices(){
  var first={},groups={};
  SVC.forEach(function(sv){
    var key=frNormName(sv.he);
    if(!first[key])first[key]=sv;
    (groups[key]=groups[key]||[]).push(sv);
    sv.canonicalId=first[key].id;
    sv.duplicateOf=first[key].id===sv.id?'':first[key].id;
    sv.actionRoute=frServiceRoute(sv).kind;
    sv.actionLabelHe=frServiceRoute(sv).he;
    sv.actionLabelEn=frServiceRoute(sv).en;
  });
  return groups;
}
var frServiceGroups=frCanonicalizeServices();
function frCatalogStats(){
  var dupGroups=Object.keys(frServiceGroups).filter(function(k){
    return frServiceGroups[k].length>1;});
  var byCat={};SVC.forEach(function(sv){byCat[sv.cat]=(byCat[sv.cat]||0)+1;});
  return {
    records:SVC.length,
    uniqueNames:Object.keys(frServiceGroups).length,
    duplicateGroups:dupGroups.length,
    duplicateRecords:dupGroups.reduce(function(a,k){
      return a+frServiceGroups[k].length-1;},0),
    categories:CATS.length,
    categoriesWithServices:Object.keys(byCat).length,
    centers:HUBS.length,
    original:(typeof origCount==='function'?origCount():0),
    additions:(typeof extraCount==='function'?extraCount():0),
    missingOriginal:(typeof missingOriginal==='function'?missingOriginal():3),
    actionReady:SVC.filter(function(sv){return !!sv.actionRoute;}).length,
    dupNames:dupGroups.map(function(k){
      return frServiceGroups[k][0].he+' ('+
       frServiceGroups[k].map(function(sv){return sv.id+' · '+catName(sv.cat);}).join(' / ')+')';
    })
  };
}
function frRunService(id){
  var sv=SVC.filter(function(x){return x.id===id;})[0];if(!sv)return;
  var route=frServiceRoute(sv);
  if(route.kind==='shopping'&&typeof openIsc==='function'){
    openIsc(t(sv.he,sv.en));return;
  }
  if(route.kind==='ai'){
    go('assistant');
    var q=$('aiQ')||$('ask');
    if(q)q.value=t(sv.he,sv.en);
    return;
  }
  askServiceById(id);
}
function frOrderService(id){
  var sv=SVC.filter(function(x){return x.id===id;})[0];if(!sv)return;
  var type=(typeof ubClassify==='function')?ubClassify(sv.he+' '+sv.en,sv.cat):'pro';
  ubOpenBooking(t(sv.he,sv.en),type,'','','');
}
function frCatalogHtml(){
  var c=frCatalogStats();
  var q=(($('frSvcQ')||{}).value||'').trim();
  var qn=frNormName(q);
  var list=SVC.filter(function(sv){
    return !qn||frNormName(sv.he+' '+sv.en+' '+sv.id+' '+catName(sv.cat)).indexOf(qn)>-1;
  }).slice(0,60);
  var rows=list.map(function(sv){
    return '<div class="kv" style="align-items:flex-start;flex-wrap:wrap;gap:8px">'+
     '<span style="flex:1;min-width:190px"><b>'+frEsc(t(sv.he,sv.en))+'</b>'+
     '<br><span class="sub"><span dir="ltr">'+frEsc(sv.id)+'</span> · '+
     frEsc(catName(sv.cat))+' · '+frEsc(t(sv.actionLabelHe,sv.actionLabelEn))+
     (sv.duplicateOf?' · '+t('מאוחד לפעולה עם ','Canonical action: ')+
       '<span dir="ltr">'+frEsc(sv.canonicalId)+'</span>':'')+
     '</span></span><span class="bizActions" style="margin:0">'+
     '<button type="button" class="mini" onclick="frRunService(\''+frEsc(sv.id)+'\')">'+
       t('הפעל','Run')+'</button>'+
     '<button type="button" onclick="frOrderService(\''+frEsc(sv.id)+'\')">'+
       t('בקשת הזמנה','Booking request')+'</button></span></div>';
  }).join('');
  return frCard('🧩 '+t('קטלוג שירותים — ספירה, כפילויות ופעולה לכל שירות',
      'Service catalog — count, duplicates and an action for every service'),
    frKv(t('רשומות שירות טעונות','Loaded service records'),c.records)+
    frKv(t('שמות ייחודיים','Unique names'),c.uniqueNames)+
    frKv(t('קטגוריות','Categories'),c.categories+' · '+
      c.categoriesWithServices+' '+t('עם שירותים','with services'))+
    frKv(t('מרכזי DO IT','DO IT centers'),c.centers+'/15')+
    frKv(t('מקוריים / תוספות','Original / additions'),
      c.original+'/435 · '+c.additions)+
    frKv(t('שמות מקוריים חסרים','Missing original names'),
      c.missingOriginal+' — '+t('קטגוריה 16 נקטעה; לא הומצאו שמות',
        'category 16 was cut off; no names invented'))+
    frKv(t('כפילויות שאוחדו לפעולה אחת','Duplicates unified to one action'),
      c.duplicateGroups+' '+t('קבוצות','groups')+' · '+
      c.duplicateRecords+' '+t('רשומות נוספות נשמרו','extra records preserved'))+
    (c.dupNames.length?'<p class="sub">'+c.dupNames.map(frEsc).join('<br>')+'</p>':'')+
    frKv(t('שירותים עם פעולה מתאימה','Services with a fitting action'),
      c.actionReady+'/'+c.records)+
    '<div class="field" style="margin-top:12px"><label>'+
      t('חפש שירות במטריצת הפעולות','Search the action matrix')+'</label>'+
      '<input id="frSvcQ" value="'+frEsc(q)+'" oninput="frRefreshCatalog()" '+
      'placeholder="'+t('שם, קטגוריה או מזהה','Name, category or id')+'"></div>'+
    '<div id="frCatalogRows">'+rows+'</div>'+
    '<p class="sub">'+t('מוצגות עד 60 תוצאות. כל רשומה נשמרה, כולל כפילויות מהמקור; כפילות מפנה לאותה פעולה קנונית ולא נמחקת.',
      'Up to 60 results shown. Every record is preserved, including source duplicates; a duplicate points to the same canonical action and is not deleted.')+'</p>');
}
function frRefreshCatalog(){
  var old=$('frCatalogCard');if(!old)return;
  var q=(($('frSvcQ')||{}).value||'');
  old.innerHTML=frCatalogHtml();
  var input=$('frSvcQ');
  if(input){input.focus();input.setSelectionRange(q.length,q.length);}
}
/* Precise provider states requested by the owner. Existing status
   fields stay untouched; connectionState adds the exact meaning. */
var FR_PROVIDER_STATE={
  discovery:'tested',supabase:'tested',localpros:'partial',manual:'manual',
  booking:'waiting_agreement',flights:'waiting_agreement',
  amazon:'waiting_key',temu:'waiting_agreement',shein:'waiting_agreement',
  aliexpress:'waiting_key',restaurants:'waiting_agreement',
  events:'waiting_agreement',carrental:'waiting_agreement',
  health:'waiting_agreement',bizservices:'waiting_agreement',
  delivery:'waiting_agreement',payment:'waiting_key'
};
function frUpgradeProviders(){
  if(typeof CN_PROVIDERS==='undefined')return;
  CN_PROVIDERS.forEach(function(p){
    p.connectionState=FR_PROVIDER_STATE[p.id]||
      (p.status==='working'?'tested':p.status==='partial'?'partial':
       p.status==='manual'?'manual':'waiting_agreement');
    p.capabilities={
      search:p.search==='yes'||p.search==='partial'||p.id==='supabase',
      availability:p.id==='discovery'||p.id==='supabase'||p.id==='localpros',
      quote:p.id==='localpros'||p.id==='manual',
      dispatch:!!p.dispatch,confirm:!!p.confirm,change:false,
      cancel:false,refund:false,realtime:false,payment:!!p.pay
    };
  });
  ['availability','quote','change','realtime'].forEach(function(action){
    if(CN_ACTIONS.indexOf(action)===-1)CN_ACTIONS.push(action);
  });
  Object.keys(CN_ADAPTERS||{}).forEach(function(id){
    var a=CN_ADAPTERS[id];
    a.checkAvailability=function(payload){return a.call('availability',payload||{});};
    a.requestQuote=function(payload){return a.call('quote',payload||{});};
    a.changeOrder=function(order){return a.call('change',{order:order});};
    a.subscribeStatus=function(order){return a.call('realtime',{order:order});};
  });
}
frUpgradeProviders();
function frProviderStats(){
  var list=(typeof CN_PROVIDERS!=='undefined'?CN_PROVIDERS:[]);
  function n(state){return list.filter(function(p){
    return p.connectionState===state;}).length;}
  return {total:list.length,connected:n('connected'),tested:n('tested'),
    partial:n('partial'),manual:n('manual'),waitingKey:n('waiting_key'),
    waitingAgreement:n('waiting_agreement'),unsupported:n('unsupported'),
    dispatch:list.filter(function(p){return p.dispatch;}).length,
    confirm:list.filter(function(p){return p.confirm;}).length,
    payment:list.filter(function(p){return p.pay;}).length};
}
function frProvidersHtml(){
  var s=frProviderStats();
  var cards=(typeof CN_PROVIDERS!=='undefined'?CN_PROVIDERS:[]).map(function(p){
    var cap=p.capabilities||{};
    function yn(v){return v?t('כן','Yes'):t('לא עדיין','Not yet');}
    return '<div class="card" style="padding:12px;min-width:0">'+
     '<h4 style="margin:0 0 4px">'+p.ic+' '+frEsc(t(p.nameHe,p.nameEn))+'</h4>'+
     '<p class="sub" style="margin:0 0 8px">'+frEsc(t(p.typeHe,p.typeEn))+'</p>'+
     frKv(t('מצב מדויק','Exact state'),frStateLabel(p.connectionState))+
     frKv(t('חיפוש / זמינות / הצעת מחיר','Search / availability / quote'),
       yn(cap.search)+' · '+yn(cap.availability)+' · '+yn(cap.quote))+
     frKv(t('שליחה / אישור / שינוי','Dispatch / confirm / change'),
       yn(cap.dispatch)+' · '+yn(cap.confirm)+' · '+yn(cap.change))+
     frKv(t('ביטול / החזר / זמן אמת','Cancel / refund / realtime'),
       yn(cap.cancel)+' · '+yn(cap.refund)+' · '+yn(cap.realtime))+
     frKv(t('תשלום','Payment'),yn(cap.payment))+
     '<p class="sub">'+frEsc(t(p.ownerHe,p.ownerEn))+'</p></div>';
  }).join('');
  return frCard('🔌 '+t('חיבורי ספקים — מצב מדויק ויכולות',
      'Provider connections — exact state and capabilities'),
    frKv(t('מתאמים','Adapters'),s.total)+
    frKv(t('מחוברים / נבדקו','Connected / tested'),s.connected+' / '+s.tested)+
    frKv(t('חלקיים / ידניים','Partial / manual'),s.partial+' / '+s.manual)+
    frKv(t('ממתינים למפתח / להסכם','Waiting for key / agreement'),
      s.waitingKey+' / '+s.waitingAgreement)+
    frKv(t('שליחה / אישור / תשלום פעילים','Active dispatch / confirm / payment'),
      s.dispatch+' / '+s.confirm+' / '+s.payment)+
    '<p class="sub">'+t('שום ספק לא מסומן כמחובר בלי בדיקת API אמיתית. חיפוש עסקים חי אינו אישור הזמנה.',
      'No provider is marked connected without a real API test. Live business search is not an order confirmation.')+'</p>'+
    '<div class="grid g2">'+cards+'</div>'+
    '<div class="bizActions" style="margin-top:10px">'+
    '<button type="button" class="mini" onclick="openConnections()">'+
      t('מרכז בקרה מלא','Full control center')+'</button>'+
    '<button type="button" onclick="openIsc(\'\')">🌍 '+
      t('מרכז קניות בינלאומי','International shopping')+'</button></div>');
}
function frShoppingHtml(){
  var stores=(typeof ISC_STORES!=='undefined'?ISC_STORES:[]);
  var cart=[];try{cart=JSON.parse(lsGet('doit.isc.cart')||'[]');}catch(e){}
  var favs=[];try{favs=JSON.parse(lsGet('doit.isc.favs')||'[]');}catch(e){}
  return frCard('🛍️ '+t('מרכז קניות בינלאומי — Amazon / Temu / SHEIN / AliExpress',
      'International shopping — Amazon / Temu / SHEIN / AliExpress'),
    stores.map(function(st){
      var state=(st.id==='amazon'||st.id==='aliexpress')?'waiting_key':'waiting_agreement';
      return frKv(st.ic+' '+st.name,frStateLabel(state));
    }).join('')+
    frKv(t('סל DO IT / מועדפים במכשיר','DO IT cart / favorites on device'),
      cart.length+' / '+favs.length)+
    '<p class="sub">'+t('חיפוש מקביל, מסך מוצר, סל, מועדפים ובקשה פנימית מוכנים. מוצרים, מחירים, משלוח, מלאי, דירוג והזמנה מהחנות יוצגו רק ממקור מורשה; כיום אין הרשאה כזו לארבע החנויות.',
      'Parallel search, product screen, cart, favorites and internal requests are ready. Products, prices, shipping, stock, ratings and store ordering will show only from an authorized source; no such permission exists for the four stores today.')+'</p>'+
    '<button type="button" class="mini" onclick="openIsc(\'\')">'+
      t('פתח מרכז קניות','Open shopping center')+'</button>');
}
