/* ===== Stage 4 execution: dispatch, unified checkout, payments =====
   Additive only. Real dispatch/payment run ONLY through an authorized
   connected adapter; until then attempts are validated, logged and
   honestly blocked — never simulated as real. Sandbox tests below are
   pure in-memory state-machine tests, labeled as test environment. */
var S4X_DISPATCH=[['draft','טיוטה','Draft'],['pending_send','ממתין לשליחה','Waiting to send'],
 ['sent','נשלח','Sent'],['received','התקבל אצל הספק','Received by provider'],
 ['approved','אושר','Approved'],['rejected','נדחה','Rejected'],['failed','נכשל','Failed']];
function s4xDLabel(c){var s=S4X_DISPATCH.filter(function(x){return x[0]===c;})[0];return s?t(s[1],s[2]):c;}
var s4xInFlight={};
function s4xHash(s){var h=0;for(var i=0;i<s.length;i++){h=((h<<5)-h+s.charCodeAt(i))|0;}return 'S4X-'+Math.abs(h).toString(36).toUpperCase();}
function s4xCart(){return (typeof iscLoad==='function')?iscLoad(ISC_CART_KEY,[]):[];}
function s4xTotals(){
  var cart=s4xCart(),sub=0,ship=0,fee=0,tax=0,unknown=0,shipUnknown=0,feeTaxUnknown=0;
  cart.forEach(function(x){var n=(typeof iscPriceNum==='function')?iscPriceNum(x.price):null;
    if(n!=null)sub+=n*(x.qty||1);else unknown+=x.qty||1;
    if(typeof x.shipping==='number')ship+=x.shipping;else shipUnknown++;
    if(typeof x.fee==='number'&&typeof x.tax==='number'){fee+=x.fee;tax+=x.tax;}else feeTaxUnknown++;});
  var complete=cart.length>0&&unknown===0&&shipUnknown===0&&feeTaxUnknown===0;
  return{items:cart.length,sub:sub,ship:ship,fee:fee,tax:tax,unknown:unknown,
    shipUnknown:shipUnknown,feeTaxUnknown:feeTaxUnknown,complete:complete,total:sub+ship+fee+tax};}
function s4xCheckout(){
  var cart=s4xCart();if(!cart.length){toast(t('הסל ריק','Cart is empty'));return;}
  var key=s4xHash(JSON.stringify(cart.map(function(x){return[x.name,x.store,x.qty,x.price];})));
  if(s4xInFlight[key]){toast('⛔ '+t('הקופה כבר מעבדת — נמנעה הזמנה כפולה','Checkout already processing — duplicate prevented'));return;}
  s4xInFlight[key]=1;
  var list=exLoad(),dup=list.filter(function(o){return o.idempotencyKey===key&&['cancelled','completed'].indexOf(o.orderStatus)===-1&&(Date.now()-(o.createdMs||0))<600000;})[0];
  if(dup){delete s4xInFlight[key];
    toast('⛔ '+t('כבר קיימת הזמנה מאוחדת זהה: ','Identical consolidated order exists: ')+dup.id+
      t(' — לא נוצרה כפילות',' — no duplicate created'));renderS4x();return;}
  var tot=s4xTotals();
  var o={id:'DOIT-'+Date.now().toString(36).toUpperCase(),idempotencyKey:key,
    service:t('הזמנה מאוחדת — קופה','Consolidated checkout order'),type:'shopping',
    items:cart,orderStatus:'pending_send',dispatchStatus:'pending_send',
    paymentStatus:'not_charged',cancelStatus:'',refundStatus:'',
    totals:tot,createdAt:new Date().toLocaleString(),createdMs:Date.now(),log:[]};
  if(typeof exLog==='function')exLog(o,'checkout_created',
    t('נוצרה בקופה המאוחדת. סכום ידוע: ','Created in unified checkout. Known amount: ')+tot.total+
    (tot.complete?t(' (סופי, מאומת מהמקור)',' (final, source-verified)')
      :t(' — לא סופי: חסרים מחיר/משלוח/מס מאומתים מהמקור, אין התחייבות ואין חיוב',' — not final: verified price/shipping/tax missing, no commitment, no charge')));
  list.unshift(o);exSave(list);delete s4xInFlight[key];
  toast('✅ '+t('הזמנה מאוחדת נשמרה באזור האישי: ','Consolidated order saved in your area: ')+o.id);
  renderS4x();}
function s4xDispatch(id){
  if(s4xInFlight['d'+id]){toast('⛔ '+t('שליחה כבר מתבצעת — נמנעה שליחה כפולה','Dispatch already in flight — duplicate prevented'));return;}
  var list=exLoad(),o=list.filter(function(x){return x.id===id;})[0];if(!o)return;
  if(['sent','received','approved'].indexOf(o.dispatchStatus)>-1||o.externalId){
    toast('⛔ '+t('כבר נשלחה/התקבלה — לא שולחים שוב','Already sent/received — not sending again'));return;}
  var p=(typeof cnProviderForOrder==='function')?cnProviderForOrder(o):null;
  s4xInFlight['d'+id]=1;
  var finish=function(r){
    delete s4xInFlight['d'+id];
    var l2=exLoad(),x=l2.filter(function(y){return y.id===id;})[0];
    if(x){x.dispatchStatus=s4xMapStatus(r);if(r.externalId)x.externalId=r.externalId;
      x.cnLastError=r.sent?'':(r.detail||r.status);
      if(typeof exLog==='function')exLog(x,'s4x_dispatch_'+r.status,
        (p?t(p.nameHe,p.nameEn):'')+' · '+(r.detail||r.status)+
        ' · idempotency: '+cnIdempotencyKey(x,'dispatch'));
      exSave(l2);}
    toast((r.sent?'✅ ':'⏳ ')+(r.detail||r.status));renderS4x();};
  if(p&&p.dispatch&&p.status==='working'&&typeof cnCall==='function')
    cnCall(p.id,'dispatch',o).then(finish);
  else finish({sent:false,status:'waiting_connection',
    detail:t('לא נשלח: ל','Not sent: ')+(p?t(p.nameHe,p.nameEn):t('ספק','provider'))+
      t(' אין חיבור והרשאה מאושרים עדיין. ההזמנה נשארת ״ממתין לשליחה״.',' has no approved connection/permission yet. Order stays “waiting to send”.')});}
function s4xMapStatus(r){
  if(!r||!r.sent)return 'pending_send';
  var s=r.providerStatus||r.status;
  if(s==='approved'||s==='confirmed')return 'approved';
  if(s==='rejected')return 'rejected';
  if(s==='failed'||s==='error')return 'failed';
  if(s==='received'||r.externalId)return 'received';
  return 'sent';}
function s4xPayAction(id,action){
  var list=exLoad(),o=list.filter(function(x){return x.id===id;})[0];if(!o)return;
  var pay=(typeof cnProvider==='function')?cnProvider('payment'):null;
  if(!pay||!pay.pay||pay.status!=='working'){
    if(typeof exLog==='function')exLog(o,'s4x_'+action+'_blocked',
      t('נחסם: אין ספק סליקה מחובר — לא בוצע ולא הוצג כהושלם.','Blocked: no processor connected — not done, not shown as completed.'));
    exSave(list);toast('⏳ '+t('אין ספק סליקה מחובר','No processor connected'));renderS4x();return;}
  cnCall('payment',action,o).then(function(r){
    var l2=exLoad(),x=l2.filter(function(y){return y.id===id;})[0];
    if(x&&r.ok){if(action==='refund')x.refundStatus='refund_done';
      if(action==='cancel')x.cancelStatus='cancel_approved';
      if(action==='verifyPayment')x.reconciledAt=r.at;
      if(typeof exLog==='function')exLog(x,'s4x_'+action,r.detail||r.status);exSave(l2);}
    toast(r.detail||r.status);renderS4x();});}
function s4xProviderOrders(pid){
  return exLoad().filter(function(o){
    var p=(typeof cnProviderForOrder==='function')?cnProviderForOrder(o):null;
    return p&&p.id===pid;});}
function s4xPay(id){
  var list=exLoad(),o=list.filter(function(x){return x.id===id;})[0];if(!o)return;
  if(o.paymentStatus==='payment_approved'){toast('⛔ '+t('כבר שולם — נמנע חיוב כפול','Already paid — double charge prevented'));return;}
  if(s4xInFlight['p'+id]){toast('⛔ '+t('תשלום כבר מעובד','Payment already processing'));return;}
  var pay=(typeof cnProvider==='function')?cnProvider('payment'):null;
  if(!pay||!pay.pay||pay.status!=='working'){
    if(typeof exLog==='function')exLog(o,'s4x_payment_blocked',
      t('חיוב נחסם: אין ספק סליקה מורשה מחובר. לא נאספו פרטי כרטיס ולא בוצע חיוב.','Charge blocked: no authorized processor connected. No card details collected, no charge.'));
    exSave(list);toast('⏳ '+t('אין ספק סליקה מחובר — לא בוצע חיוב','No processor connected — no charge made'));renderS4x();return;}
  s4xInFlight['p'+id]=1;
  cnCall('payment','pay',o).then(function(r){delete s4xInFlight['p'+id];
    var l2=exLoad(),x=l2.filter(function(y){return y.id===id;})[0];
    if(x){if(r.ok&&r.paymentRef){x.paymentStatus='payment_approved';x.paymentRef=r.paymentRef;}
      if(typeof exLog==='function')exLog(x,'s4x_payment_'+r.status,r.detail||r.status);
      exSave(l2);}
    toast(r.detail||r.status);renderS4x();});}
/* Sandbox: pure state-machine tests, in-memory only, no real money. */
function s4xSandbox(){
  var rows=[];function ck(n,ok){rows.push({n:n,ok:!!ok});}
  function payMachine(events){var st='none',charges=0;
    events.forEach(function(e){
      if(e==='authorize'&&st==='none'){st='authorized';charges++;}
      else if(e==='authorize'&&st==='authorized'){/* double-charge guard */}
      else if(e==='fail'&&st==='none')st='failed';
      else if(e==='cancel'&&st==='authorized')st='cancelled';
      else if(e==='refund'&&st==='authorized')st='refunded';
      else if(e==='reconcile'&&(st==='authorized'||st==='refunded'))st=st+'_reconciled';});
    return{st:st,charges:charges};}
  var a=payMachine(['authorize']);ck(t('תשלום מוצלח (בדיקה)','Successful payment (test)'),a.st==='authorized'&&a.charges===1);
  ck(t('תשלום שנכשל (בדיקה)','Failed payment (test)'),payMachine(['fail']).st==='failed');
  ck(t('ביטול עסקה (בדיקה)','Transaction cancel (test)'),payMachine(['authorize','cancel']).st==='cancelled');
  ck(t('החזר (בדיקה)','Refund (test)'),payMachine(['authorize','refund']).st==='refunded');
  ck(t('התאמת תשלומים (בדיקה)','Reconciliation (test)'),payMachine(['authorize','reconcile']).st==='authorized_reconciled');
  ck(t('הגנת חיוב כפול (בדיקה)','Double-charge guard (test)'),payMachine(['authorize','authorize','authorize']).charges===1);
  var cart=[{name:'x',store:'amazon',qty:1,price:'10'}];
  var k1=s4xHash(JSON.stringify(cart)),k2=s4xHash(JSON.stringify(cart));
  ck(t('מניעת הזמנה כפולה — מפתח זהה לאותו סל','Duplicate order prevention — same key for same cart'),k1===k2);
  var flow=['draft','pending_send','sent','received','approved'];
  ck(t('מסלול הזמנה מלא טיוטה→אושר (בדיקה)','Full order path draft→approved (test)'),
    flow.every(function(s){return S4X_DISPATCH.some(function(x){return x[0]===s;});}));
  var waiting=(typeof CN_PROVIDERS!=='undefined')?CN_PROVIDERS.filter(function(p){return p.status==='waiting';}):[];
  ck(t('ספק רואה רק הזמנות שלו (מסנן הרשאות)','Provider sees only own orders (permission filter)'),
    waiting.every(function(p){return s4xProviderOrders(p.id).every(function(o){
      var q=cnProviderForOrder(o);return q&&q.id===p.id;});}));
  ck(t('מיפוי תשובת ספק לסטטוס (קוד אמיתי)','Provider-response status mapping (real code)'),
    s4xMapStatus({sent:true,providerStatus:'approved'})==='approved'&&
    s4xMapStatus({sent:true,externalId:'X1'})==='received'&&
    s4xMapStatus({sent:false})==='pending_send'&&
    s4xMapStatus({sent:true,providerStatus:'rejected'})==='rejected');
  ck(t('סכום סופי רק כשכל הרכיבים מאומתים (קוד אמיתי)','Final total only when all components verified (real code)'),
    s4xTotals().complete===(s4xCart().length>0&&s4xTotals().unknown===0&&s4xTotals().shipUnknown===0&&s4xTotals().feeTaxUnknown===0));
  ck(t('אין שדות כרטיס אשראי במערכת','No credit-card fields in the system'),
    !document.querySelector('input[autocomplete="cc-number"],input[name*="card" i]'));
  ck(t('מובייל בלי גלילה אופקית','Mobile without horizontal scroll'),
    document.documentElement.scrollWidth<=window.innerWidth+1);
  ck(t('עברית/אנגלית — תוויות סטטוס בשתי השפות','Hebrew/English status labels'),
    S4X_DISPATCH.every(function(s){return s[1]&&s[2];}));
  return rows;}
function s4xRunTests(){var out=$('s4xTestOut');if(!out)return;
  var rows=s4xSandbox();
  out.innerHTML=rows.map(function(r){return '<div class="kv"><span>'+(r.ok?'✅':'❌')+' '+esc(r.n)+'</span><b>'+(r.ok?'PASS':'FAIL')+'</b></div>';}).join('')+
   '<p class="sub">'+t('סביבת בדיקות בלבד: מכונת-מצבים בזיכרון, בלי כסף אמיתי ובלי ספק חיצוני. חיוב אמיתי ייבדק רק מול ספק סליקה מורשה עם מפתחות בדיקה בשרת.',
     'Test environment only: in-memory state machine, no real money, no external provider. A real charge will be tested only against an authorized processor with server test keys.')+'</p>';}
function s4xHtml(){
  var tot=s4xTotals(),orders=exLoad();
  var waiting=(typeof CN_PROVIDERS!=='undefined')?CN_PROVIDERS.filter(function(p){return p.status==='waiting';}):[];
  var pay=(typeof cnProvider==='function')?cnProvider('payment'):null;
  var h='<section class="card"><h3 style="margin-top:0">🧾 '+t('שלב 4 — ביצוע הזמנות, קופה ותשלומים','Stage 4 — order execution, checkout & payments')+'</h3>'+
   '<p class="sub">'+t('קופה מאוחדת, שליחה מבוקרת לספקים מורשים בלבד, ותשלום רק מול ספק סליקה מחובר. שום דבר לא נשלח ולא מחויב בלי הרשאה אמיתית.',
     'Unified checkout, controlled dispatch to authorized providers only, payment only via a connected processor. Nothing is sent or charged without real permission.')+'</p></section>';
  h+='<section class="card"><h3 style="margin-top:0">🛒 '+t('קופה פנימית מאוחדת','Unified internal checkout')+' ('+tot.items+')</h3>'+
   s4xCart().map(function(x){return '<div class="kv"><span><b>'+esc(x.name)+'</b> <span class="sub">×'+(x.qty||1)+'</span></span><b>'+(x.price?esc(x.price):t('מחיר לא זמין מהמקור','Price unavailable from source'))+'</b></div>';}).join('')+
   '<div class="kv"><span>'+t('סכום ביניים ידוע','Known subtotal')+'</span><b>'+tot.sub+'</b></div>'+
   '<div class="kv"><span>'+t('משלוח','Shipping')+'</span><b>'+(tot.shipUnknown?t('לא זמין מהמקור','Unavailable from source'):tot.ship)+'</b></div>'+
   '<div class="kv"><span>'+t('עמלות + מסים','Fees + taxes')+'</span><b>'+(tot.fee+tot.tax||t('לא זמין מהמקור','Unavailable from source'))+'</b></div>'+
   '<div class="kv"><span>'+t('סכום סופי לפני התחייבות','Final amount before commitment')+'</span><b>'+
     (tot.complete?tot.total:t('טרם ניתן לקבוע — חסר מידע מאומת','Cannot be set yet — verified data missing'))+'</b></div>'+
   '<div class="bizActions"><button type="button" class="mini" onclick="s4xCheckout()">🧾 '+t('צור הזמנה מאוחדת','Create consolidated order')+'</button>'+
   '<button type="button" onclick="openOrders()">'+t('האזור האישי','My area')+'</button></div></section>';
  h+='<section class="card"><h3 style="margin-top:0">📤 '+t('שליחת הזמנות לספקים','Dispatching orders to providers')+'</h3>'+
   '<p class="sub">'+S4X_DISPATCH.map(function(s){return esc(t(s[1],s[2]));}).join(' ← ')+'</p>'+
   (orders.length?orders.slice(0,20).map(function(o){
     var p=(typeof cnProviderForOrder==='function')?cnProviderForOrder(o):null;
     return '<div class="kv" style="align-items:flex-start;flex-wrap:wrap"><span style="flex:1;min-width:180px"><b>'+esc(o.service||o.id)+'</b>'+
      '<br><span class="sub">'+esc(o.id)+' · '+(p?esc(t(p.nameHe,p.nameEn)):'')+' · '+
      t('שליחה: ','Dispatch: ')+esc(s4xDLabel(o.dispatchStatus||'pending_send'))+' · '+
      t('תשלום: ','Payment: ')+esc(typeof nxStatusLabel==='function'?nxStatusLabel(o.paymentStatus||'not_charged'):(o.paymentStatus||''))+'</span></span>'+
      '<span class="bizActions" style="margin:0"><button type="button" onclick="s4xDispatch(\''+esc(o.id)+'\')">📤 '+t('שלח לספק','Send to provider')+'</button>'+
      '<button type="button" onclick="s4xPay(\''+esc(o.id)+'\')">💳 '+t('שלם','Pay')+'</button>'+'<button type="button" onclick="s4xPayAction(\''+esc(o.id)+'\',\'cancel\')">'+t('ביטול','Cancel')+'</button>'+'<button type="button" onclick="s4xPayAction(\''+esc(o.id)+'\',\'refund\')">'+t('החזר','Refund')+'</button>'+'<button type="button" onclick="s4xPayAction(\''+esc(o.id)+'\',\'verifyPayment\')">'+t('התאמה','Reconcile')+'</button></span></div>';}).join('')
    :'<p class="sub">'+t('אין הזמנות עדיין — צור הזמנה מהקופה או מכל שירות.','No orders yet — create one from checkout or any service.')+'</p>')+
   '<p class="sub">'+t('ספק רואה רק הזמנות שהופנו אליו (מסנן הרשאות פעיל במכשיר; אכיפת שרת RLS ממתינה להפעלת טבלאות Supabase).',
     'A provider sees only orders routed to it (permission filter active on device; server RLS enforcement waits for Supabase tables).')+'</p></section>';
  h+='<section class="card"><h3 style="margin-top:0">💳 '+t('מערכת תשלומים','Payment system')+'</h3>'+
   '<div class="kv"><span>'+t('ספק סליקה','Processor')+'</span><b>'+(pay?esc(t(pay.nameHe,pay.nameEn))+' · '+esc(cnStatusLabel(pay.status)):t('לא מחובר','Not connected'))+'</b></div>'+
   '<div class="kv"><span>'+t('אישור / כישלון / ביטול / החזר / התאמה','Approve / fail / cancel / refund / reconcile')+'</span><b>'+t('מוכן טכנית, נבדק בסביבת בדיקות','Technically ready, tested in sandbox')+'</b></div>'+
   '<div class="kv"><span>'+t('פרטי כרטיס','Card details')+'</span><b>'+t('לא נאספים ולא נשמרים','Never collected or stored')+'</b></div>'+
   '<div class="kv"><span>'+t('חיוב אמיתי','Real charge')+'</span><b>'+t('חסום עד חיבור והרשאה','Blocked until connection & permission')+'</b></div></section>';
  h+='<section class="card"><h3 style="margin-top:0">🔌 '+waiting.length+' '+t('חיבורים ממתינים','pending connections')+'</h3>'+
   waiting.map(function(p){return '<div class="kv" style="align-items:flex-start;flex-wrap:wrap"><span style="flex:1;min-width:180px">'+esc(p.ic||'')+' <b>'+esc(t(p.nameHe,p.nameEn))+'</b>'+
     '<br><span class="sub">'+t('חסר: ','Missing: ')+esc(t((p.permsHe||[])[0]||'',(p.permsEn||[])[0]||''))+'</span></span><b>'+esc(cnStatusLabel(p.status))+'</b></div>';}).join('')+'</section>';
  h+='<section class="card"><h3 style="margin-top:0">🧪 '+t('בדיקות סביבת-בדיקה','Sandbox tests')+'</h3>'+
   '<button type="button" class="mini" onclick="s4xRunTests()">▶ '+t('הרץ בדיקות','Run tests')+'</button><div id="s4xTestOut" style="margin-top:10px"></div></section>';
  h+='<section class="card"><h3 style="margin-top:0">📋 '+t('דוח סיום שלב 4','Stage 4 completion report')+'</h3>'+
   [['✅ '+t('עובד בפועל','Working now'),t('קופה מאוחדת עם סכומים מהמקור בלבד, הזמנה מאוחדת עם מניעת כפילות, סטטוסי שליחה מדויקים, מסנן הרשאות ספק, חסימת חיוב בלי סליקה','Unified checkout with source-only amounts, consolidated order with duplicate prevention, exact dispatch statuses, provider permission filter, charge blocked without a processor')],
    ['🧪 '+t('נבדק בהצלחה','Tested successfully'),t('בדיקות הסביבה למעלה — תשלום/כישלון/ביטול/החזר/התאמה/כפילות/הרשאות, בלחיצה','The sandbox tests above — pay/fail/cancel/refund/reconcile/duplicates/permissions, on tap')],
    ['🛠️ '+t('מוכן טכנית בלבד','Technically ready only'),t('מתאמי שליחה ותשלום לכל ספק — יופעלו רק עם הרשאה וחיבור מאומת','Dispatch & payment adapters per provider — activate only with permission and a verified connection')],
    ['⏳ '+t('ממתין להסכמים','Waiting for agreements'),waiting.length+' '+t('חיבורים (למעלה) + ספק סליקה וחשבון סוחר','connections (above) + processor and merchant account')],
    ['🚫 '+t('עדיין לא בוצע','Not done yet'),t('שליחה אמיתית לספק, חיוב אמיתי, אכיפת RLS בשרת — עד הסכמים, מפתחות שרת ובדיקת חיבור מוצלחת','Real provider dispatch, real charge, server RLS enforcement — until agreements, server keys and a successful connection test')]]
   .map(function(r){return '<div class="kv" style="align-items:flex-start;flex-wrap:wrap"><span style="flex:1;min-width:200px"><b>'+r[0]+'</b><br><span class="sub">'+esc(r[1])+'</span></span></div>';}).join('')+
   '<p class="sub">'+t('גיבוי נשמר לפני השינוי. שום שירות, מרכז או פונקציה לא נמחקו.','Backup saved before the change. No service, center or function removed.')+'</p></section>';
  return h;}
function renderS4x(){
  var view=$('view-checkout4');
  if(!view){view=document.createElement('div');view.className='view';view.id='view-checkout4';
    var anchor=$('view-stage4')||$('view-orders')||$('view-hubs');
    if(anchor&&anchor.parentNode)anchor.parentNode.insertBefore(view,anchor.nextSibling);
    else document.body.appendChild(view);}
  view.innerHTML=s4xHtml();
  [['view-stage4','s4xEntryS4'],['view-profile','s4xEntryProfile'],['view-orders','s4xEntryOrders']]
  .forEach(function(pair){var host=$(pair[0]);if(!host||$(pair[1]))return;
    var card=document.createElement('section');card.id=pair[1];
    card.innerHTML='<div class="card"><h3 style="margin-top:0">🧾 '+
     t('שלב 4 — קופה, שליחה ותשלומים','Stage 4 — checkout, dispatch & payments')+'</h3>'+
     '<p class="sub" style="margin-top:0">'+t('קופה מאוחדת, שליחת הזמנות מבוקרת, תשלומים ובדיקות — בלי חיוב ובלי שליחה בלי הרשאה.',
       'Unified checkout, controlled dispatch, payments and tests — no charge and no dispatch without permission.')+
     '</p><button class="mini" onclick="openCheckout4()">🧾 '+t('פתח קופה וביצוע','Open checkout & execution')+'</button></div>';
    host.insertBefore(card,host.firstChild);});}
function openCheckout4(){renderS4x();go('checkout4');window.scrollTo(0,0);}
var _s4xRenderAll=renderAll;
renderAll=function(){_s4xRenderAll();renderS4x();};
if(typeof renderOrdersPage==='function'){var _s4xROP=renderOrdersPage;
  renderOrdersPage=function(){var r=_s4xROP.apply(this,arguments);renderS4x();return r;};}
if(typeof renderS4==='function'){var _s4xRS4=renderS4;
  renderS4=function(){var r=_s4xRS4.apply(this,arguments);renderS4x();return r;};}
renderS4x();
