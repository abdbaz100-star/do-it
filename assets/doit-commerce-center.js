/* Commerce connection center, package downloads and honest tests. */
function cmStateLabel(state){
  var m={
    active:t('פעיל — מחובר ונבדק','Active — connected and verified'),
    configured_not_verified:t('מוגדר — טרם עבר בדיקת Sandbox מוצלחת','Configured — sandbox check not passed yet'),
    waiting_key:t('ממתין למפתח API / אישור שותף','Waiting for API key / partner approval'),
    waiting_agreement:t('ממתין להסכם מסחרי','Waiting for commercial agreement'),
    waiting_permission:t('ממתין להרשאה','Waiting for permission'),
    disabled:t('כבוי עד אישור והשלמת בדיקות','Disabled until approval and tests'),
    error:t('תקלת חיבור','Connection error')
  };
  return m[state]||state||t('לא נבדק','Not checked');
}
function cmCommerceHtml(){
  var caps=CM.caps;
  var rows='';
  if(caps){
    rows=Object.keys(caps.stores||{}).map(function(id){
      var c=caps.stores[id];
      return '<div class="kv" style="align-items:flex-start"><span style="flex:1"><b>'+
        esc(id==='doit'?'DO IT sellers':id)+'</b><br><span class="sub">'+
        esc(c.note||'')+'</span></span><b>'+esc(cmStateLabel(c.state))+'</b></div>';
    }).join('')+
    '<div class="kv"><span><b>'+t('סליקה','Payment processor')+'</b> · Stripe · '+
      esc(caps.payment.mode||'')+'</span><b>'+esc(cmStateLabel(caps.payment.state))+'</b></div>'+
    '<div class="kv"><span><b>'+t('תשלום לספק','Supplier payment')+'</b></span><b>'+
      esc(cmStateLabel(caps.supplierPayment.state))+'</b></div>';
  }else{
    rows=ISC_STORES.map(function(st){
      return '<div class="kv"><span><b>'+esc(st.name)+'</b></span><b>'+
        esc(iscStatusMeta(st).label)+'</b></div>';
    }).join('');
  }
  var probe=CM.lastProbe
    ?esc(CM.lastProbe.at)+' · HTTP '+CM.lastProbe.status+' · '+esc(CM.lastProbe.message)
    :t('טרם נבדק במפגש זה','Not checked in this session');
  var tests=CM.tests?CM.tests.rows.map(function(r){
    return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+
      (r.ok?'✅ ':'❌ ')+esc(r.name)+
      (r.detail?'<br><span class="sub">'+esc(r.detail)+'</span>':'')+
      '</span><b>'+(r.ok?'WORKING':'FAILED')+'</b></div>';
  }).join(''):'';
  var evidence=CM.evidence.length?CM.evidence.slice(0,12).map(function(e){
    return '<div class="kv" style="align-items:flex-start"><span style="flex:1">'+
      (e.ok?'✅ ':'⏳ ')+'<b dir="ltr">'+esc(e.kind)+'</b><br><span class="sub">'+
      esc(e.detail)+'</span></span><span class="sub">'+esc(e.at)+
      (e.ref?'<br><span dir="ltr">'+esc(e.ref)+'</span>':'')+'</span></div>';
  }).join(''):'<p class="sub">'+t('אין עדיין אסמכתאות במפגש זה.','No evidence in this session yet.')+'</p>';
  return '<h4 style="margin:16px 0 6px">🏦 '+
    t('מערכת מסחר בפועל — שרת, חנויות וסליקה','Actual commerce system — server, stores and payments')+'</h4>'+
    '<p class="sub" style="margin-top:0">'+
    t('אישור ספק ומחיר ← אישור לקוח ותשלום ← תשלום לספק ← אישור סופי. רישום מקומי אינו הצלחה, ואין מוצרים או מחירים מומצאים.',
      'Supplier/price approval → customer approval/payment → supplier payment → final confirmation. A local record is not success; no invented products or prices.')+'</p>'+
    '<div class="kv" style="align-items:flex-start"><span style="flex:1"><b>do-it-commerce</b><br><span class="sub" dir="ltr">'+
      esc(CM.url)+'</span></span><b>'+probe+'</b></div>'+
    rows+
    '<div class="bizActions">'+
    '<button type="button" class="mini" onclick="cmProbe(false)">🩺 '+
      t('בדוק חיבור שרת ו-CORS','Check server & CORS')+'</button>'+
    '<button type="button" onclick="cmSandboxProbe()">🧪 '+
      t('בדיקת Sandbox בשרת (מנהל)','Server sandbox check (admin)')+'</button>'+
    '<button type="button" onclick="cmRunTests()">🧪 '+
      t('הרץ בדיקות מסחר','Run commerce tests')+'</button></div>'+
    (tests?'<div style="margin-top:8px">'+tests+'</div>':'')+
    '<h4 style="margin:14px 0 6px">📎 '+t('אסמכתאות מפגש','Session evidence')+'</h4>'+evidence+
    '<h4 style="margin:14px 0 6px">⬇️ '+t('קוד שרת וחבילת פריסה','Server code & deployment package')+'</h4>'+
    '<div class="bizActions">'+
    '<a class="mini" href="assets/commerce/do-it-commerce.ts" download>do-it-commerce.ts</a>'+
    '<a href="assets/commerce/commerce.sql" download>commerce.sql</a>'+
    '<a href="assets/commerce/README.md" download>README</a>'+
    '<a href="assets/commerce/TEST-REPORT.md" download>TEST-REPORT</a>'+
    '<button type="button" onclick="cmDownloadPackage()">ZIP '+
      t('חבילת שרת','server package')+'</button>'+
    '<button type="button" onclick="cmDownloadEvidence()">JSON '+
      t('אסמכתאות','evidence')+'</button></div>'+
    '<p class="sub">'+t('ה-ZIP המלא של האפליקציה כולל index.html וכל assets. מפתחות חנויות/סליקה נשמרים רק כ-Secrets בשרת.',
      'The full app ZIP includes index.html and all assets. Store/payment keys stay only as server secrets.')+'</p>';
}
var _iscStoresHtmlBeforeCommerce=iscStoresHtml;
iscStoresHtml=function(){
  return cmCommerceHtml()+_iscStoresHtmlBeforeCommerce();
};
function cmSandboxProbe(){
  if(!cmRequireAuth())return;
  var q=(iscQueryEl()&&iscQueryEl().value.trim())||'headphones';
  cmCall('sandbox_probe',{searchQuery:q,locale:'en',
    destinationCountry:'IL',currency:'USD'},60000).then(function(r){
    if(r.ok){
      if(r.data.capabilities)cmApplyCaps(r.data.capabilities);
      cmRecord('sandbox_probe',true,
        JSON.stringify(r.data.payment||{})+' · '+
        JSON.stringify(r.data.results||[]),r.data.at||'');
      toast(t('בדיקת Sandbox הסתיימה — האסמכתה מוצגת במרכז המסחר.',
        'Sandbox check finished — evidence is shown in the commerce center.'));
    }else{
      cmRecord('sandbox_probe',false,r.message,'HTTP '+r.status);
      toast(r.message);
    }
    renderIsc();
  });
}
function cmRunTests(){
  var rows=[];
  function check(name,ok,detail){rows.push({name:name,ok:!!ok,detail:String(detail||'')});}
  var oldPct=iscMarkupPct();iscSetMarkupPct(10,true);
  check(t('מחיר DO IT = ספק × 1.10','DO IT price = supplier × 1.10'),
    iscDoItPriceNum(10,'USD')===11&&iscDoItPriceNum(100,'ILS')===110&&
    iscDoItPriceNum(1000,'JPY')===1100,'10→11 · 100→110 · ¥1000→¥1100');
  iscSetMarkupPct(oldPct,true);
  check(t('אין הצעה/חיוב בלי אימות ספק','No quote/charge without supplier verification'),
    iscOrders().every(function(o){
      var f=o.isc&&o.isc.flow;
      return !f||!f.payment||!!f.approval;
    }),t('נבדקו הזמנות קיימות במכשיר','Checked existing on-device orders'));
  check(t('אין תשלום לספק לפני אימות תשלום לקוח','No supplier payment before verified customer payment'),
    iscOrders().every(function(o){
      var f=o.isc&&o.isc.flow;
      return !f||f.stage!=='confirmed'||!!o.externalId;
    }));
  check(t('אין שדות כרטיס ב-DO IT','No card fields in DO IT'),
    !document.querySelector('input[autocomplete="cc-number"],input[name*="card" i]'));
  check(t('חיפוש עובר דרך שרת המסחר','Search goes through commerce server'),
    String(iscSearch).indexOf("cmCall('search_products'")>-1,CM.url);
  check(t('אימות/אישור/תשלום/ספק עוברים דרך שרת','Verify/approve/pay/supplier go through server'),
    String(iscVerifyOrder).indexOf("cmCall('verify_supplier'")>-1&&
    String(iscApproveQuote).indexOf("cmCall('approve_quote'")>-1&&
    String(iscRequestPayment).indexOf("cmCall('create_payment'")>-1&&
    String(iscPaySupplier).indexOf("cmCall('pay_supplier'")>-1);
  check(t('אין חנות פעילה בלי בדיקת שרת מוצלחת','No active store without successful server check'),
    ISC_STORES.every(function(st){
      return st.status!=='active'||(st.lastCheck&&st.lastCheck.ok);
    }));
  check(t('שלב 3 ירוק רק אחרי תשובת הצלחה מאומתת משרת המסחר',
      'Stage 3 green only after a verified commerce-server success'),
    typeof s3CommerceVerified==='function'&&
    s3CommerceVerified()===!!(CM.lastProbe&&CM.lastProbe.ok)&&
    (s3CommerceVerified()||s3CommerceStatusText().indexOf('⏳')===0),
    s3CommerceStatusText());
  check(t('אפס תוצאות מובחן מכשל תקשורת בחיפוש',
      'Zero results distinguished from communication failure'),
    String(iscResultsHtml).indexOf('serverError')>-1&&
    String(iscResultsHtml).indexOf('serverFailed')>-1);
  check(t('15 מרכזים וכל השירותים נשמרו','15 centers and all services preserved'),
    HUBS.length===15&&SVC.length>0,HUBS.length+'/15 · '+SVC.length);
  CM.tests={at:new Date().toLocaleString(),rows:rows,
    liveProbe:CM.lastProbe,evidence:CM.evidence};
  cmRecord('local_tests',rows.every(function(r){return r.ok;}),
    rows.filter(function(r){return r.ok;}).length+'/'+rows.length,'');
  renderIsc();
  toast(t('בדיקות המסחר הסתיימו: ','Commerce tests finished: ')+
    rows.filter(function(r){return r.ok;}).length+'/'+rows.length);
  return rows;
}
function cmDownload(name,blob){
  var a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;
  document.body.appendChild(a);a.click();a.remove();
  setTimeout(function(){URL.revokeObjectURL(a.href);},1500);
}
function cmDownloadEvidence(){
  var payload={generatedAt:new Date().toISOString(),endpoint:CM.url,
    liveProbe:CM.lastProbe,capabilities:CM.caps,tests:CM.tests,
    evidence:CM.evidence,
    note:'Local records are not supplier/payment success. Only server evidence counts.'};
  cmDownload('do-it-commerce-evidence.json',
    new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));
}
var CM_CRC_TABLE=null;
function cmCrc32(bytes){
  if(!CM_CRC_TABLE){
    CM_CRC_TABLE=[];
    for(var n=0;n<256;n++){
      var c=n;
      for(var k=0;k<8;k++)c=(c&1)?(0xEDB88320^(c>>>1)):(c>>>1);
      CM_CRC_TABLE[n]=c>>>0;
    }
  }
  var crc=0xFFFFFFFF;
  for(var i=0;i<bytes.length;i++)
    crc=CM_CRC_TABLE[(crc^bytes[i])&255]^(crc>>>8);
  return (crc^0xFFFFFFFF)>>>0;
}
function cmZipStore(files){
  var enc=new TextEncoder(),chunks=[],central=[],offset=0;
  function u16(v){return new Uint8Array([v&255,(v>>>8)&255]);}
  function u32(v){return new Uint8Array([v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255]);}
  function push(parts,arr){parts.forEach(function(p){arr.push(p);});}
  files.forEach(function(f){
    var name=enc.encode(f.name),data=f.data,crc=cmCrc32(data);
    var local=[u32(0x04034b50),u16(20),u16(0x0800),u16(0),u16(0),u16(0),
      u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),name,data];
    var localSize=local.reduce(function(s,p){return s+p.length;},0);
    push(local,chunks);
    var cen=[u32(0x02014b50),u16(20),u16(20),u16(0x0800),u16(0),u16(0),u16(0),
      u32(crc),u32(data.length),u32(data.length),u16(name.length),u16(0),u16(0),
      u16(0),u16(0),u32(0),u32(offset),name];
    push(cen,central);
    offset+=localSize;
  });
  var centralSize=central.reduce(function(s,p){return s+p.length;},0);
  var end=[u32(0x06054b50),u16(0),u16(0),u16(files.length),u16(files.length),
    u32(centralSize),u32(offset),u16(0)];
  return new Blob(chunks.concat(central,end),{type:'application/zip'});
}
function cmDownloadPackage(){
  var names=['do-it-commerce.ts','commerce.sql','README.md','TEST-REPORT.md'];
  Promise.all(names.map(function(name){
    return fetch('assets/commerce/'+name).then(function(r){
      if(!r.ok)throw new Error(name+' HTTP '+r.status);
      return r.arrayBuffer();
    }).then(function(buf){
      return {name:'do-it-commerce/'+name,data:new Uint8Array(buf)};
    });
  })).then(function(files){
    var evidence=new TextEncoder().encode(JSON.stringify({
      generatedAt:new Date().toISOString(),liveProbe:CM.lastProbe,
      capabilities:CM.caps,tests:CM.tests,evidence:CM.evidence
    },null,2));
    files.push({name:'do-it-commerce/evidence.json',data:evidence});
    cmDownload('do-it-commerce-server.zip',cmZipStore(files));
    toast(t('חבילת השרת הורדה ✓','Server package downloaded ✓'));
  }).catch(function(e){
    toast(t('הורדת החבילה נכשלה: ','Package download failed: ')+e.message);
  });
}

/* Adapter/recheck compatibility: external catalog data comes only
   from the commerce server; recheck matches the exact product id. */
iscAdapterSearch=function(storeId,q){
  return cmCall('search_products',{query:q,locale:'en',
    destinationCountry:'IL',currency:'USD'},30000).then(function(r){
    if(!r.ok)return {store:storeId,status:'waiting_connection',products:[],
      checkedAt:new Date().toLocaleString(),error:r.message};
    var row=(r.data.stores||[]).filter(function(x){return x.store===storeId;})[0];
    return {store:storeId,status:row?row.status:'error',
      products:row?(row.products||[]).map(cmProduct):[],
      checkedAt:new Date().toLocaleString(),error:row?(row.error||''):'store missing'};
  });
};
var _iscRecheckCartBeforeCommerce=iscRecheckCart;
iscRecheckCart=function(done){
  var cart=iscLoad(ISC_CART_KEY,[]);
  var external=cart.filter(function(x){return x.store&&x.store!=='doit'&&x.productId;});
  if(!external.length)return _iscRecheckCartBeforeCommerce(done);
  var pending=external.length,changed=false,unverifiable=0;
  external.forEach(function(x){
    cmCall('search_products',{query:x.name,locale:'en',
      destinationCountry:'IL',currency:x.currency||'USD'},30000)
    .then(function(r){
      var found=null;
      if(r.ok){
        (r.data.products||[]).forEach(function(p){
          if(String(p.productId||p.id)===String(x.productId)&&p.store===x.store)found=p;
        });
      }
      if(found){
        var price=Number(found.price);
        if(!isNaN(price)&&x.supplierPrice!=null&&price!==x.supplierPrice){
          x.supplierPrice=price;x.price=String(price);x.currency=found.currency||x.currency;
          x.doitPrice=iscDoItPriceNum(price,x.currency);changed=true;
          x.recheck='🔄 '+t('המחיר עודכן מהשרת: ','Price updated from server: ')+
            iscMoney(price,x.currency)+' → DO IT '+iscMoney(x.doitPrice,x.currency);
        }else{
          x.stock=found.stock||x.stock;
          x.recheck='✓ '+t('נבדק מחדש בשרת: מחיר וזמינות מהמקור','Re-checked on server: source price/availability')+
            ' · '+new Date().toLocaleString();
        }
      }else{
        unverifiable++;
        x.recheck='⏳ '+t('לא ניתן לאמת את המוצר המדויק בשרת כרגע','Exact product cannot be verified on server now')+
          (r.ok?'':' · '+r.message);
      }
      pending--;
      if(!pending){
        iscSave(ISC_CART_KEY,cart);renderIsc();
        toast(changed?t('הבדיקה מצאה שינוי מחיר — בדוק את הסל','Re-check found a price change — review cart')
          :unverifiable?t('חלק מהפריטים לא אומתו — לא ייווצר חיוב בלי אימות ספק','Some items unverified — no charge without supplier verification')
          :t('הבדיקה הסתיימה: מחיר וזמינות מהשרת','Re-check done: server price/availability'));
        if(done)done(!changed);
      }
    });
  });
};
var _iscPaymentsHtmlBeforeCommerce=iscPaymentsHtml;
iscPaymentsHtml=function(){
  var cap=CM.caps&&CM.caps.payment;
  var line=cap?'<div><span class="iscPayStatus">💳 '+
    t('סליקה: ','Payment: ')+esc(cmStateLabel(cap.state))+' · '+
    esc(cap.mode||'')+'</span></div>':'';
  return line+_iscPaymentsHtmlBeforeCommerce();
};

setTimeout(function(){cmProbe(true);},800);
renderIsc();
