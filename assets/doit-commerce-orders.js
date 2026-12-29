/* Commerce order actions: every success state below requires a
   server acknowledgement/evidence. Local-only records stay drafts. */
iscCreateOrder=function(){
  var cart=iscLoad(ISC_CART_KEY,[]);
  if(!cart.length){toast(t('הסל ריק','Cart is empty'));return;}
  if(!iscApproved){
    toast(t('נדרש אישור מפורש שלך לפני הגשת בקשת הזמנה',
      'Your explicit approval is required before submitting an order request'));
    return;
  }
  var key='cart-'+exHash(JSON.stringify(cart.map(function(x){
    return [x.store,x.productId,x.name,x.variant,x.color,x.size,x.model,x.qty,x.supplierPrice,x.currency];
  })));
  var dup=iscOrders().filter(function(o){
    return o.commerceIdempotencyKey===key&&o.orderStatus!=='cancelled';
  })[0];
  if(dup){
    toast(t('בקשת הזמנה זהה כבר קיימת — לא נוצרה כפילות: ',
      'Identical order request already exists — no duplicate: ')+dup.id);
    return;
  }
  var stores=[];cart.forEach(function(x){
    var st=x.store||'any';if(stores.indexOf(st)<0)stores.push(st);
  });
  var r=nxCreateOrder('marketplace',
    t('קניות בינלאומיות: ','International shopping: ')+
      cart.map(function(x){return x.name;}).join(', '),
    cart.map(function(x){
      var pr=iscItemPricing(x);
      return x.name+' ×'+x.qty+' ['+t('מקור: ','source: ')+iscSourceLabel(x)+
        ' · '+t('ספק: ','supplier: ')+iscSupplierLabel(x)+']'+
        (pr.supplier!=null?' · '+t('ספק ','supplier ')+
          iscMoney(pr.supplier,pr.currency)+' → DO IT '+
          iscMoney(pr.doit,pr.currency)
          :' · '+t('מחיר לא זמין מהמקור','price not available from source'));
    }).join(' | '));
  if(r.dup){
    toast(t('הזמנה פנימית זהה כבר קיימת — לא נוצרת כפילות: ',
      'Identical internal order exists — no duplicate: ')+r.dup.id);
    return;
  }
  var list=exLoad(),o=list.filter(function(x){return x.id===r.order.id;})[0];
  if(!o)return;
  o.commerceIdempotencyKey=key;
  o.isc={items:cart,stores:stores,totals:iscCartTotals(cart),tracking:null};
  iscFlow(o);
  exLog(o,'order_request_draft',
    t('בקשת הזמנה נוצרה. טרם חויבת ואין התחייבות לספק. אישור יתקבל רק אחרי אימות ספק מתועד בשרת.',
      'Order request created. Not charged and no supplier commitment. Confirmation only after documented server supplier verification.'));
  exSave(list);
  iscSave(ISC_CART_KEY,[]);iscApproved=false;
  renderIsc();renderNxMarket();
  if(!cmToken()){
    toast(t('בקשת ההזמנה נשמרה כטיוטה במכשיר. התחבר לחשבון כדי לשלוח לשרת ולאמת מול הספק — לא בוצע חיוב.',
      'Order request saved as an on-device draft. Sign in to send it to the server and verify with the supplier — no charge.'));
    return;
  }
  cmCall('create_order_request',cmOrderPayload(o),20000).then(function(res){
    o=cmLoadLocalOrder(o.id);if(!o)return;
    if(res.ok){
      cmApplyServerOrder(o,res.data);
      exLog(o,'order_request_server_recorded',
        t('השרת רשם את בקשת ההזמנה [','Server recorded the order request [')+
        (o.serverReference||o.serverOrderId)+
        t(']. זה עדיין לא אישור ספק ולא תשלום.',' ]. This is not supplier confirmation or payment yet.'));
      cmRecord('create_order_request',true,'Server order request recorded',
        o.serverReference||o.serverOrderId);
      toast(t('בקשת ההזמנה נרשמה בשרת ✓ טרם חויבת. השלב הבא: אימות מול הספק.',
        'Order request recorded on server ✓ not charged. Next: supplier verification.'));
    }else{
      exLog(o,'order_request_server_failed',res.message);
      cmRecord('create_order_request',false,res.message,'HTTP '+res.status);
      toast(res.message);
    }
    cmSaveOrder(o);renderIsc();renderNxMarket();
  });
};
iscVerifyOrder=function(id){
  var o=cmLoadLocalOrder(id);if(!o||!o.isc)return;
  var f=iscFlow(o);
  if(f.verifying){
    toast(t('אימות כבר מתבצע — לא נשלחה בקשה כפולה',
      'Verification already running — no duplicate sent'));return;
  }
  if(['payment_verified','supplier_paid','confirmed','cancelled'].indexOf(f.stage)>-1)return;
  if(!cmRequireAuth())return;
  f.verifying=true;cmSaveOrder(o);renderIsc();
  cmCall('verify_supplier',cmOrderPayload(o),45000).then(function(res){
    o=cmLoadLocalOrder(id);if(!o)return;
    f=iscFlow(o);f.verifying=false;
    if(res.ok){
      cmApplyServerOrder(o,res.data);
      var verified=f.stage==='quote_ready'&&f.quote&&f.quote.complete;
      exLog(o,verified?'supplier_verified_quote_ready':'supplier_not_verified',
        verified?t('הספק אימת מלאי, מחיר, משלוח, מסים ואספקה. ההצעה הסופית מוכנה לאישורך; טרם חויבת.',
            'Supplier verified stock, price, shipping, taxes and delivery. Final quote is ready; not charged.')
          :t('הספק לא אישר את כל הנתונים — לא נשלחה בקשת חיוב.',
            'Supplier did not confirm all data — no charge request sent.'));
      cmRecord('verify_supplier',verified,
        verified?'Verified quote ready':'Supplier verification incomplete',
        o.serverReference||'');
      toast(verified
        ?t('הספק אומת ✓ ההצעה הסופית מוכנה לאישורך','Supplier verified ✓ final quote ready')
        :t('ממתין לאימות ספק — לא חויבת ולא נשלחה בקשת חיוב',
          'Waiting for supplier verification — not charged, no charge request sent'));
    }else{
      f.stage='awaiting_supplier';f.quote=null;f.approval=null;
      f.evidence.push({store:'server',verified:false,
        ref:'SERVER-'+Date.now().toString(36).toUpperCase(),
        detail:res.message,at:new Date().toLocaleString()});
      exLog(o,'supplier_verification_failed',res.message);
      cmRecord('verify_supplier',false,res.message,'HTTP '+res.status);
      toast(res.message);
    }
    cmSaveOrder(o);renderIsc();renderNxMarket();
  });
};
iscApproveQuote=function(id){
  var o=cmLoadLocalOrder(id);if(!o)return;
  var f=iscFlow(o);
  if(f.stage!=='quote_ready'||!f.quote||!f.quote.complete){
    toast(t('אין הצעה סופית מאומתת ושלמה לאשר',
      'No verified complete final quote to approve'));return;
  }
  if(!cmRequireAuth())return;
  var payload=cmOrderPayload(o);payload.explicitApproval=true;
  cmCall('approve_quote',payload,20000).then(function(res){
    o=cmLoadLocalOrder(id);if(!o)return;
    if(res.ok){
      cmApplyServerOrder(o,res.data);
      exLog(o,'customer_approved_quote_server',
        t('אישרת את ההצעה הסופית והשרת תיעד את האישור. עדיין לא בוצע חיוב.',
          'You approved the final quote and the server recorded it. No charge yet.'));
      cmRecord('approve_quote',true,'Explicit approval recorded',o.serverReference||'');
      toast(t('ההצעה אושרה ✓ טרם חויבת','Quote approved ✓ not charged yet'));
    }else{
      exLog(o,'customer_approval_failed',res.message);
      cmRecord('approve_quote',false,res.message,'HTTP '+res.status);
      toast(res.message);
    }
    cmSaveOrder(o);renderIsc();renderNxMarket();
  });
};
function cmLoadStripeJs(){
  if(window.Stripe)return Promise.resolve(window.Stripe);
  return new Promise(function(resolve,reject){
    var s=document.createElement('script');
    s.src='https://js.stripe.com/v3/';
    s.onload=function(){resolve(window.Stripe);};
    s.onerror=function(){reject(new Error('Stripe.js failed to load'));};
    document.head.appendChild(s);
  });
}
function cmOpenPaymentSheet(o){
  var f=iscFlow(o),p=f.payment||{};
  if(!p.clientSecret||!p.publishableKey){
    toast(t('בקשת התשלום נרשמה בשרת, אבל פרטי תשלום מאובטח לא הוחזרו. לא בוצע חיוב.',
      'Payment request was recorded, but secure payment details were not returned. No charge.'));
    return;
  }
  CM.paymentOrderId=o.id;
  openSheetHtml('<h3 style="margin-top:0">💳 '+
    t('תשלום מאובטח','Secure payment')+'</h3>'+
    '<p class="sub">'+t('פרטי הכרטיס מוזנים אצל ספק הסליקה בלבד ואינם נשמרים ב-DO IT. ההזמנה תסומן כשולמה רק אחרי אימות Webhook בשרת.',
      'Card details go only to the payment processor and are never stored in DO IT. The order is marked paid only after server webhook verification.')+'</p>'+
    '<div id="cmStripeElement" style="min-height:180px"></div>'+
    '<div id="cmStripeMsg" class="sub" style="margin-top:8px"></div>'+
    '<div class="bizActions"><button type="button" class="mini" id="cmStripePayBtn" onclick="cmConfirmStripePayment()">'+
    t('שלם','Pay')+'</button>'+
    '<button type="button" onclick="closeSheet()">'+t('סגור','Close')+'</button></div>');
  cmLoadStripeJs().then(function(Stripe){
    CM.stripe=Stripe(p.publishableKey);
    CM.stripeElements=CM.stripe.elements({clientSecret:p.clientSecret});
    var el=CM.stripeElements.create('payment');
    el.mount('#cmStripeElement');
  }).catch(function(e){
    var m=$('cmStripeMsg');
    if(m)m.textContent=t('לא ניתן לטעון את ספק הסליקה כרגע — לא בוצע חיוב.',
      'Payment processor could not load — no charge.');
  });
}
function cmConfirmStripePayment(){
  var btn=$('cmStripePayBtn'),msg=$('cmStripeMsg');
  if(!CM.stripe||!CM.stripeElements)return;
  if(btn)btn.disabled=true;
  if(msg)msg.textContent=t('מעבד תשלום אצל ספק הסליקה…','Processing with payment processor…');
  CM.stripe.confirmPayment({elements:CM.stripeElements,redirect:'if_required',confirmParams:{return_url:'https://abdbaz100-star.github.io/do-it/'}})
  .then(function(result){
    if(result.error){
      if(msg)msg.textContent=result.error.message||t('התשלום נכשל','Payment failed');
      if(btn)btn.disabled=false;
      cmRecord('stripe_confirm',false,result.error.message||'failed','');
      return;
    }
    if(msg)msg.textContent=t('הסליקה עיבדה את הבקשה. ממתין לאימות שרת — עדיין לא מסומן כשולם.',
      'Processor handled the request. Waiting for server verification — not marked paid yet.');
    cmRecord('stripe_confirm',true,'Browser result only; waiting for webhook','');
    setTimeout(function(){
      closeSheet();
      cmRefreshOrder(CM.paymentOrderId);
    },1200);
  });
}
iscRequestPayment=function(id){
  var o=cmLoadLocalOrder(id);if(!o)return;
  var f=iscFlow(o);
  if(f.stage!=='quote_approved'||!f.approval){
    toast(t('אין חיוב ללא אישור לקוח להצעה הסופית',
      'No charge without customer approval of the final quote'));return;
  }
  if(!f.quote||!f.quote.complete){
    toast(t('המחיר הסופי לא שלם — לא נשלחה בקשת חיוב',
      'Final price incomplete — no charge request sent'));return;
  }
  if(f.payment&&f.payment.clientSecret&&f.stage==='payment_requested'){
    cmOpenPaymentSheet(o);return;
  }
  if(!cmRequireAuth())return;
  cmCall('create_payment',cmOrderPayload(o),30000).then(function(res){
    o=cmLoadLocalOrder(id);if(!o)return;
    if(res.ok){
      cmApplyServerOrder(o,res.data);
      exLog(o,'payment_request_server',
        t('בקשת תשלום נוצרה אצל ספק סליקה מורשה. לא שולם עד אימות Webhook חתום בשרת.',
          'Payment request created with authorized processor. Not paid until signed webhook verification.'));
      cmRecord('create_payment',true,'Processor payment request created',
        f.payment?f.payment.key:'');
      cmSaveOrder(o);renderIsc();renderNxMarket();
      cmOpenPaymentSheet(o);
    }else{
      exLog(o,'payment_request_failed',res.message);
      cmRecord('create_payment',false,res.message,'HTTP '+res.status);
      cmSaveOrder(o);renderIsc();renderNxMarket();
      toast(res.message);
    }
  });
};
function cmRefreshOrder(id){
  var o=cmLoadLocalOrder(id);if(!o)return;
  if(!cmRequireAuth())return;
  cmCall('refresh_order',cmOrderPayload(o),20000).then(function(res){
    o=cmLoadLocalOrder(id);if(!o)return;
    if(res.ok){
      cmApplyServerOrder(o,res.data);
      var f=iscFlow(o);
      exLog(o,'order_refreshed_server',
        t('סטטוס עודכן מהשרת: ','Status refreshed from server: ')+f.stage);
      cmRecord('refresh_order',true,'Stage '+f.stage,o.serverReference||'');
      toast(t('הסטטוס עודכן מהשרת: ','Status refreshed from server: ')+
        iscFlowStageLabel(f.stage));
    }else{
      cmRecord('refresh_order',false,res.message,'HTTP '+res.status);
      toast(res.message);
    }
    cmSaveOrder(o);renderIsc();renderNxMarket();
  });
}
iscPaySupplier=function(id){
  var o=cmLoadLocalOrder(id);if(!o)return;
  var f=iscFlow(o);
  if(f.stage!=='payment_verified'){
    toast(t('אין תשלום לספק לפני אימות תשלום הלקוח בשרת',
      'No supplier payment before server-verified customer payment'));return;
  }
  if(!cmRequireAuth())return;
  cmCall('pay_supplier',cmOrderPayload(o),45000).then(function(res){
    o=cmLoadLocalOrder(id);if(!o)return;
    if(res.ok){
      cmApplyServerOrder(o,res.data);
      var done=res.data.completed===true&&iscFlow(o).stage==='confirmed';
      exLog(o,done?'supplier_paid_confirmed':'supplier_payment_exception',
        done?t('הספק שולם ואישר את ההזמנה עם אסמכתה. נשלח אישור סופי ללקוח במסך ההזמנה.',
            'Supplier was paid and confirmed the order with evidence. Final customer confirmation is shown.')
          :t('תשלום/אישור ספק לא הושלם — ההזמנה בחריגה ולא הוצגה כמושלמת.',
            'Supplier payment/confirmation did not complete — order is in exception, not shown completed.'));
      cmRecord('pay_supplier',done,done?'Supplier confirmed':'Supplier exception',
        o.externalId||o.serverReference||'');
      toast(done?t('ההזמנה אושרה סופית ✓','Order finally confirmed ✓')
        :t('חריגה בתשלום לספק — ההזמנה לא הושלמה','Supplier payment exception — order not completed'));
    }else{
      exLog(o,'supplier_payment_failed',res.message);
      cmRecord('pay_supplier',false,res.message,'HTTP '+res.status);
      toast(res.message);
    }
    cmSaveOrder(o);renderIsc();renderNxMarket();
  });
};
var _iscOrderActBeforeCommerce=iscOrderAct;
iscOrderAct=function(id,act){
  var o=cmLoadLocalOrder(id);
  if(!o||!o.serverOrderId||(act!=='cancel'&&act!=='refund')){
    return _iscOrderActBeforeCommerce(id,act);
  }
  if(!cmRequireAuth())return;
  var action=act==='cancel'?'cancel_order':'request_refund';
  cmCall(action,Object.assign(cmOrderPayload(o),{reason:''}),30000)
  .then(function(res){
    o=cmLoadLocalOrder(id);if(!o)return;
    if(res.ok){
      cmApplyServerOrder(o,res.data);
      exLog(o,act==='cancel'?'cancel_server_confirmed':'refund_server_result',
        act==='cancel'
          ?t('הביטול אושר בשרת/ספק.','Cancellation confirmed by server/supplier.')
          :t('החזר עודכן לפי תשובת ספק הסליקה.','Refund updated from processor response.'));
      cmRecord(action,true,'Server acknowledged',o.serverReference||'');
      toast(act==='cancel'?t('ההזמנה בוטלה ✓','Order cancelled ✓')
        :t('סטטוס ההחזר עודכן מהשרת','Refund status updated from server'));
    }else{
      exLog(o,action+'_failed',res.message);
      cmRecord(action,false,res.message,'HTTP '+res.status);
      toast(res.message);
    }
    cmSaveOrder(o);renderIsc();renderNxMarket();
  });
};
function cmTrackOrder(id){
  var o=cmLoadLocalOrder(id);if(!o)return;
  if(!o.serverOrderId){
    toast(t('אין עדיין הזמנת שרת/ספק למעקב אוטומטי. מעקב ידני נשאר מסומן כידני.',
      'No server/supplier order for automatic tracking yet. Manual tracking stays labeled manual.'));
    return;
  }
  if(!cmRequireAuth())return;
  cmCall('track_order',cmOrderPayload(o),30000).then(function(res){
    o=cmLoadLocalOrder(id);if(!o)return;
    if(res.ok){
      cmApplyServerOrder(o,res.data);
      if(res.data.tracking)o.isc.tracking=res.data.tracking;
      exLog(o,'tracking_server',t('מעקב עודכן מהשרת/ספק: ','Tracking updated from server/supplier: ')+
        (res.data.status||''));
      cmRecord('track_order',true,res.data.status||'',o.serverReference||'');
      toast(t('מעקב עודכן מהשרת','Tracking updated from server'));
    }else{
      cmRecord('track_order',false,res.message,'HTTP '+res.status);
      toast(res.message);
    }
    cmSaveOrder(o);renderIsc();renderNxMarket();
  });
}
var _iscFlowHtmlBeforeCommerce=iscFlowHtml;
iscFlowHtml=function(o){
  var h=_iscFlowHtmlBeforeCommerce(o);
  var f=iscFlow(o);
  var buttons='';
  if(o.serverOrderId)
    buttons+='<button type="button" onclick="cmRefreshOrder(\''+o.id+'\')">🔄 '+
      t('עדכן סטטוס מהשרת','Refresh from server')+'</button>'+
      '<button type="button" onclick="cmTrackOrder(\''+o.id+'\')">🚚 '+
      t('מעקב ספק','Supplier tracking')+'</button>';
  if(f.stage==='payment_requested'&&f.payment&&f.payment.clientSecret)
    buttons+='<button type="button" class="mini" onclick="iscRequestPayment(\''+o.id+'\')">💳 '+
      t('המשך תשלום מאובטח','Continue secure payment')+'</button>';
  var serverLine=o.serverOrderId
    ?t('הזמנת שרת: ','Server order: ')+esc(o.serverReference||o.serverOrderId)
    :t('טיוטה במכשיר — טרם נרשמה בשרת','On-device draft — not recorded on server yet');
  return h+'<div class="sub" style="margin-top:8px">☁️ '+serverLine+'</div>'+
    (buttons?'<div class="bizActions">'+buttons+'</div>':'');
};
