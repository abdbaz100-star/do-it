/* ===== Actual commerce server integration (29.12.2026) =====
   The browser talks to one Supabase Edge Function: do-it-commerce.
   Store credentials, supplier orders, payment verification and
   supplier payment live on the server only. A local record is a
   draft/request, never a success: quote only after documented
   supplier verification, charge only after explicit customer
   approval, supplier payment only after signed-webhook payment
   verification, final confirmation only with supplier evidence.
   Existing services, centers, search, cart and screens stay. */
var CM={
  url:(typeof SUPABASE_SEARCH_URL!=='undefined')
    ?SUPABASE_SEARCH_URL.replace(/do-it-search$/,'do-it-commerce'):'',
  caps:null,lastProbe:null,probing:false,tests:null,evidence:[],
  stripe:null,stripeElements:null,paymentOrderId:''
};
function cmToken(){
  return (typeof MU!=='undefined'&&MU.auth&&MU.auth.access_token)||'';
}
function cmRecord(kind,ok,detail,ref){
  CM.evidence.unshift({at:new Date().toLocaleString(),kind:kind,ok:!!ok,
    detail:String(detail||''),ref:String(ref||'')});
  CM.evidence=CM.evidence.slice(0,40);
}
function cmCall(action,payload,timeoutMs){
  if(!CM.url)return Promise.resolve({ok:false,status:0,code:'server_url_missing',
    message:t('כתובת שרת המסחר לא מוגדרת','Commerce server URL is not configured')});
  var ctrl=(typeof AbortController!=='undefined')?new AbortController():null;
  var timer=ctrl?setTimeout(function(){ctrl.abort();},timeoutMs||20000):null;
  var body=Object.assign({action:action},payload||{});
  return fetch(CM.url,{method:'POST',
    headers:{'Content-Type':'application/json',
      'apikey':SUPABASE_ANON_KEY,
      'Authorization':'Bearer '+(cmToken()||SUPABASE_ANON_KEY),
      'x-client-info':'do-it-web-commerce'},
    body:JSON.stringify(body),
    signal:ctrl?ctrl.signal:undefined})
  .then(function(r){
    if(timer)clearTimeout(timer);
    return r.text().then(function(txt){
      var data=null;try{data=JSON.parse(txt);}catch(e){}
      if(r.status===404){
        return {ok:false,status:404,code:'function_not_deployed',data:data,
          message:t('פונקציית do-it-commerce עדיין לא פרוסה ב-Supabase (HTTP 404). לא בוצעה פעולה.',
            'do-it-commerce is not deployed in Supabase yet (HTTP 404). No action was completed.')};
      }
      if(!r.ok||!data||data.success!==true){
        var msg=(data&&data.message)||'';
        if(!msg&&(r.status===401||r.status===403))
          msg=t('אין הרשאה לשרת המסחר (HTTP '+r.status+') — לא בוצעה פעולה.',
            'No authorization for the commerce server (HTTP '+r.status+') — no action was completed.');
        else if(!msg&&r.status>=500)
          msg=t('שרת המסחר החזיר שגיאה (HTTP '+r.status+') — לא בוצעה פעולה.',
            'Commerce server returned an error (HTTP '+r.status+') — no action was completed.');
        else if(!msg)msg='HTTP '+r.status;
        return {ok:false,status:r.status,
          code:(data&&data.error)||('http_'+r.status),data:data,
          message:msg};
      }
      return {ok:true,status:r.status,data:data};
    });
  }).catch(function(e){
    if(timer)clearTimeout(timer);
    var aborted=e&&e.name==='AbortError';
    return {ok:false,status:0,code:aborted?'timeout':'network_or_cors',
      message:aborted
        ?t('שרת המסחר לא ענה בזמן — לא בוצעה פעולה.','Commerce server timed out — no action was completed.')
        :t('הדפדפן לא קיבל תשובה משרת המסחר (רשת/CORS/פונקציה לא פרוסה) — לא בוצעה פעולה.',
          'Browser received no commerce-server response (network/CORS/function not deployed) — no action was completed.')};
  });
}
function cmApplyCaps(caps){
  if(!caps)return;
  CM.caps=caps;
  if(caps.markupPct!=null&&typeof iscSetMarkupPct==='function')
    iscSetMarkupPct(caps.markupPct,true);
  Object.keys(caps.stores||{}).forEach(function(id){
    var st=typeof iscStore==='function'?iscStore(id):null;
    if(!st)return;
    var cap=caps.stores[id];
    st.serverCap=cap;
    if(cap.state==='active'){
      st.status='active';st.conn='active';
      st.lastCheck={at:new Date().toLocaleString(),ok:true,
        detail:t('השרת דיווח על חיבור פעיל עם בדיקה מוצלחת','Server reported an active, successfully checked connection')};
    }else{
      st.status=cap.state==='error'?'error':'waiting_connection';
      st.conn=cap.state==='waiting_agreement'?'waiting_agreement':
        cap.state==='waiting_key'?'waiting_key':
        cap.state==='error'?'error':'waiting_permission';
      st.lastCheck={at:new Date().toLocaleString(),ok:false,
        detail:cap.note||cap.state};
    }
  });
  if(typeof ISC_PAYMENT_CONNECTED!=='undefined'){
    ISC_PAYMENT_CONNECTED=!!(caps.payment&&caps.payment.state==='active');
  }
}
function cmProbe(silent){
  if(CM.probing)return Promise.resolve(CM.lastProbe);
  CM.probing=true;
  return cmCall('health',{},15000).then(function(r){
    CM.probing=false;
    CM.lastProbe={at:new Date().toLocaleString(),ok:r.ok,status:r.status,
      code:r.code||'',message:r.ok
        ?t('שרת המסחר ענה. סטטוס כל חנות ותשלום מוצג לפי תשובת השרת.',
          'Commerce server answered. Store/payment states come from the server.')
        :r.message};
    if(r.ok&&r.data.capabilities)cmApplyCaps(r.data.capabilities);
    else{
      ISC_STORES.forEach(function(st){
        st.status='waiting_connection';
        st.lastCheck={at:CM.lastProbe.at,ok:false,detail:r.message};
      });
      if(typeof ISC_PAYMENT_CONNECTED!=='undefined')ISC_PAYMENT_CONNECTED=false;
    }
    cmRecord('health',r.ok,CM.lastProbe.message,'HTTP '+r.status);
    if(typeof renderIsc==='function')renderIsc();
    if(typeof renderS3b==='function')renderS3b();
    if(!silent)toast(CM.lastProbe.message);
    return CM.lastProbe;
  });
}
var _iscProbeBeforeCommerce=iscProbe;
iscProbe=function(id){
  return cmProbe(false).then(function(){
    var st=iscStore(id);
    if(st)toast(st.name+': '+iscStatusMeta(st).label);
  });
};
function cmProduct(p){
  var price=(p.price==null?null:Number(p.price));
  return {id:p.id||p.productId,productId:p.productId||p.id,
    name:p.name||'',desc:p.desc||'',kind:'product',store:p.store||'',
    supplierId:p.supplierId||null,supplier:p.supplier||'',
    source:p.source||'',image:p.image||'',variant:p.variant||'',
    price:price==null?'':String(price),currency:p.currency||'',
    shipping:p.shipping==null?'':String(p.shipping),
    shippingNum:p.shipping==null?null:Number(p.shipping),
    taxes:p.taxes==null?null:Number(p.taxes),
    delivery:p.delivery||p.deliveryDate||'',stock:p.stock||'',
    rating:p.rating||'',terms:p.terms||'',updatedAt:p.updatedAt||'',
    externalUrl:p.externalUrl||'',rel:Number(p.relevance||1),
    searchedAt:new Date().toLocaleString()};
}
function cmRelevant(parsed,q,p){
  var hay=iscNorm((p.name||'')+' '+(p.desc||'')+' '+(p.variant||''));
  if(iscMatchScore(parsed.core||q,hay)>0)return true;
  var terms=iscExpand(q).concat(iscExpand(parsed.core||''));
  return terms.some(function(term){
    return term&&iscMatchScore(term,hay)>0;
  })||Number(p.relevance||0)>0;
}
/* One server search across every authorized source. Local on-device
   listings/services remain, clearly separated by source. */
iscSearch=function(){
  var qEl=iscQueryEl(),q=qEl?qEl.value.trim():'';
  if(!q&&!iscPhotoData){
    toast(t('כתוב מוצר לחיפוש או צרף תמונה','Type a product or attach a photo'));
    if(qEl)qEl.focus();return;
  }
  var brand=($('iscBrand')||{}).value||'',cat=($('iscCat')||{}).value||'';
  var parsed=iscParseQuery(q);
  if(brand&&!parsed.brand)parsed.brand=brand;
  var query=[q,brand,cat].filter(Boolean).join(' ');
  var searchTerms=iscExpand(query);
  var latin=searchTerms.filter(function(x){return /^[a-z0-9 ]+$/i.test(x);})[0];
  var btn=$('iscSearchBtn');
  if(btn){btn.disabled=true;btn.textContent=t('מחפש במקביל…','Searching in parallel…');}
  cmCall('search_products',{
    query:latin||query,originalQuery:query,searchTerms:searchTerms,
    locale:(typeof lang!=='undefined'?lang:'he'),
    destinationCountry:'IL',currency:'ILS'
  },30000).then(function(r){
    var now=new Date().toLocaleString();
    var storeResults=[],fromStores=[];
    if(r.ok){
      if(r.data.markupPct!=null)iscSetMarkupPct(r.data.markupPct,true);
      storeResults=(r.data.stores||[]).map(function(s){
        var st=iscStore(s.store);
        if(st){
          st.lastCheck={at:now,ok:s.status==='active',
            detail:s.error||t('חיפוש שרת הצליח','Server search succeeded')};
          if(s.status==='active'){st.status='active';st.conn='active';}
          else if(s.status==='error'){st.status='error';st.conn='error';}
        }
        return {store:s.store,status:s.status,products:s.products||[],
          error:s.error||'',checkedAt:now,evidenceRef:s.evidenceRef||''};
      });
      storeResults.forEach(function(s){
        (s.products||[]).forEach(function(raw){
          var p=cmProduct(raw);
          if(!p.name||!cmRelevant(parsed,q,p))return;
          var as=iscAttrScore(parsed,iscNorm(p.name+' '+p.desc+' '+p.variant));
          if(as<0)return;
          p.rel=(p.rel||1)+Math.max(0,as);
          fromStores.push(p);
        });
      });
      cmRecord('search_products',true,
        fromStores.length+' '+t('מוצרים ממקורות שרת מורשים','products from authorized server sources'),
        r.data.searchedAt||now);
    }else{
      storeResults=ISC_STORES.map(function(st){
        st.lastCheck={at:now,ok:false,detail:r.message};
        return {store:st.id,status:'waiting_connection',products:[],
          error:r.message,checkedAt:now};
      });
      cmRecord('search_products',false,r.message,'HTTP '+r.status);
    }
    var local=q?iscLocalSearch(q,[brand,cat].filter(Boolean).join(' '),parsed):[];
    var products=iscDedupe(fromStores.concat(
      local.filter(function(p){return p.kind!=='service';})));
    var services=local.filter(function(p){return p.kind==='service';});
    CM.lastProbe={at:now,ok:r.ok,status:r.status,code:r.code||'',
      message:r.ok?t('שרת המסחר ענה לחיפוש — תשובת הצלחה מאומתת.',
        'Commerce server answered the search — verified success response.')
        :r.message};
    iscResults={q:q,query:query,parsed:parsed,at:now,stores:storeResults,
      local:products,products:products,services:services,
      serverOk:r.ok,serverStatus:r.status,serverCode:r.code||'',
      serverError:r.ok?'':r.message,
      connectedSources:storeResults.filter(function(s){
        return s.status==='active'&&!s.error;}).length};
    var prevStats=iscLoad(ISC_STATS_KEY,null);
    iscSave(ISC_STATS_KEY,{q:q,at:now,
      searchesTotal:((prevStats&&prevStats.searchesTotal)||0)+1,
      storesQueried:storeResults.length,storeProducts:fromStores.length,
      localFound:products.length,
      errors:storeResults.filter(function(s){return s.error;})
        .map(function(s){return (iscStore(s.store)?iscStore(s.store).name:s.store)+': '+s.error;})});
    iscRecordPriceHistory(products);
    var hist=iscLoad(ISC_HIST_KEY,[]);
    hist.unshift({q:q,at:now,found:products.length});
    iscSave(ISC_HIST_KEY,hist.slice(0,10));
    renderIsc();
    if(typeof renderS3b==='function')renderS3b();
    toast(!r.ok&&products.length
      ?t('נמצאו ','Found ')+products.length+
        t(' במכשיר בלבד; שרת המסחר לא ענה — החיפוש החיצוני לא בוצע',
          ' on this device only; commerce server did not answer — external search was not performed')
      :products.length
      ?t('נמצאו ','Found ')+products.length+t(' מוצרים רלוונטיים במסך אחד',' relevant products on one screen')
      :(r.ok?t('לא נמצא מוצר רלוונטי ממקור מחובר — לא מוצגים מוצרים מומצאים',
          'No relevant product from a connected source — no invented products shown')
        :r.message));
  });
};
var _iscSheetItemBeforeCommerce=iscSheetItem;
iscSheetItem=function(){
  var item=_iscSheetItemBeforeCommerce();
  var p=iscCurProduct||{},best=p.best||p;
  item.productId=best.productId||best.id||p.productId||p.id||'';
  item.supplierId=best.supplierId||p.supplierId||null;
  item.externalUrl=best.externalUrl||p.externalUrl||'';
  item.taxes=best.taxes==null?null:best.taxes;
  item.terms=best.terms||p.terms||'';
  return item;
};
function cmRequireAuth(){
  if(cmToken())return true;
  toast(t('צריך להתחבר לחשבון DO IT כדי שהשרת ייצור הזמנה וישמור אסמכתאות. לא בוצע חיוב.',
    'Sign in to DO IT so the server can create the order and store evidence. No charge was made.'));
  go('profile');
  return false;
}
function cmOrderPayload(o){
  var f=iscFlow(o);
  return {orderId:o.serverOrderId||undefined,clientOrderId:o.id,
    idempotencyKey:o.commerceIdempotencyKey||('order-'+o.id),
    items:(o.isc.items||[]).map(function(x){
      return {store:x.store||'doit',productId:x.productId||'',
        supplierId:x.supplierId||null,supplier:x.supplier||'',
        name:x.name,variant:x.variant||'',color:x.color||'',
        size:x.size||'',model:x.model||'',qty:x.qty||1,
        supplierPrice:x.supplierPrice,currency:x.currency,
        source:x.source||''};
    }),
    quoteHash:f.quote?f.quote.hash:undefined};
}
function cmApplyServerOrder(o,data){
  if(!data)return o;
  var so=data.order||data;
  if(so&&so.id){
    o.serverOrderId=so.id;o.serverReference=so.reference||'';
    if(so.supplier_confirmation&&so.supplier_confirmation.externalOrderIds)
      o.externalId=so.supplier_confirmation.externalOrderIds.join(', ');
    o.orderStatus=so.order_status||o.orderStatus;
    o.paymentStatus=so.payment_status||o.paymentStatus;
    o.cancelStatus=so.cancel_status||o.cancelStatus||'';
    o.refundStatus=so.refund_status||o.refundStatus||'';
    if(so.tracking)o.isc.tracking=so.tracking;
    var f=iscFlow(o);
    if(so.stage)f.stage=so.stage;
    if(so.quote)f.quote=so.quote;
    if(so.approval)f.approval=so.approval;
    if(so.exception_detail&&so.stage==='exception'){
      f.exceptions.push({type:'server_exception',
        at:new Date().toLocaleString(),detail:so.exception_detail});
    }
  }
  if(data.verifications){
    var f2=iscFlow(o);
    data.verifications.forEach(function(v){
      f2.evidence.push({store:v.store,verified:!!v.verified,
        ref:v.ref||'',detail:v.detail||'',at:v.at||new Date().toLocaleString()});
    });
  }
  if(data.quote)iscFlow(o).quote=data.quote;
  if(data.payments&&data.payments.length){
    var p=data.payments[0],f3=iscFlow(o);
    f3.payment={key:p.ref||p.id,status:p.status,evidence:p.evidenceRef||null,
      requestedAt:p.createdAt||'',mode:p.mode,provider:p.provider};
  }
  if(data.payment){
    var p2=data.payment,f4=iscFlow(o);
    f4.payment={key:p2.ref||p2.id,status:p2.status,
      evidence:p2.evidenceRef||null,requestedAt:p2.createdAt||'',
      mode:p2.mode,provider:p2.provider,
      clientSecret:p2.clientSecret||'',publishableKey:p2.publishableKey||''};
  }
  return o;
}
function cmSaveOrder(o){
  var list=exLoad();
  var copy=JSON.parse(JSON.stringify(o));
  if(copy.isc&&copy.isc.flow&&copy.isc.flow.payment){
    delete copy.isc.flow.payment.clientSecret;
    delete copy.isc.flow.payment.publishableKey;
  }
  for(var i=0;i<list.length;i++)if(list[i].id===o.id)list[i]=copy;
  exSave(list);
}
function cmLoadLocalOrder(id){
  return exLoad().filter(function(x){return x.id===id;})[0]||null;
}
