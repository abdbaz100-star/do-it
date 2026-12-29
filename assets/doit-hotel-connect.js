/* ===== HOTEL CONNECT (29.12.2026) + Hotelbeds Adapter =====
   Two clearly separated sources inside the existing DO IT
   (vacation center + WORLD/MOVE hotels departments + My Orders):
   1. OpenStreetMap lodging DISCOVERY only: real tagged places
      (name, type, stars when tagged, address, phone, website,
      distance). It is NOT a booking search: no prices, no room
      availability, no confirmation. Picking one saves a booking
      REQUEST with separate order/payment/provider statuses.
   2. Hotelbeds (HBX Group) booking adapter: the browser talks
      only to the Supabase Edge Function do-it-hotelbeds
      (assets/hotelbeds/do-it-hotelbeds.ts). API key/secret and
      the X-Signature live server-side in Secrets; sandbox and
      production are separated server-side. Availability, room
      offers, price recheck, booking creation/confirmation,
      details, lookup and cancellation all go through it, and a
      booking is shown confirmed ONLY on Hotelbeds' own CONFIRMED.
      Until credentials are configured and a live status check
      passes, Hotelbeds stays honestly "pending" in the UI.
   - Nothing deleted; all 621 + 221 + MOVE services untouched. */
var HC_TYPES={
 hotel:['מלון','Hotel','فندق'],hostel:['אכסניה','Hostel','نزل'],
 guest_house:['בית הארחה','Guest house','بيت ضيافة'],
 apartment:['דירת נופש','Holiday apartment','شقة عطلات'],
 resort:['ריזורט','Resort','منتجع'],motel:['מוטל','Motel','موتيل'],
 chalet:['בקתת נופש','Chalet','شاليه'],alpine_hut:['בקתת הרים','Alpine hut','كوخ جبلي']};
var hcState={dest:'',center:null,hotels:[],radius:0,loading:false,error:'',sort:'distance',typeFilter:'',at:'',
  checkin:'',checkout:'',rooms:1,adults:2,children:0,childAges:'',starsMin:0,budgetNight:'',
  wantBreakfast:false,wantCancel:false,wantWifi:false,wantParking:false,wantPool:false,
  guestName:'',guestSurname:'',guestPhone:'',guestEmail:'',
  roomType:'standard',guestNotes:''};
/* provider normalization layer: every hotel source is normalized to
   one record shape (hcParse) and carries an honest connection state.
   Prices/availability/confirmation activate only after agreement +
   API test; until then picks are booking requests. */
var HC_PROVIDERS=[
 {id:'osm',name:'OpenStreetMap / Overpass (איתור לינה בלבד)',
  status:'configured_discovery_only',
  search:true,prices:false,availability:false,booking:false,cancel:false},
 {id:'hotelbeds',name:'Hotelbeds / HBX Group',
  status:'adapter_ready_waiting_credentials',
  search:false,prices:false,availability:false,booking:false,cancel:false},
 {id:'expedia',name:'Expedia',status:'candidate',
  search:false,prices:false,availability:false,booking:false,cancel:false},
 {id:'booking',name:'Booking.com Demand API',status:'waiting_agreement',
  search:false,prices:false,availability:false,booking:false,cancel:false}];
function hcNights(){
  if(!hcState.checkin||!hcState.checkout)return null;
  var a=new Date(hcState.checkin+'T00:00:00'),b=new Date(hcState.checkout+'T00:00:00');
  if(isNaN(a.getTime())||isNaN(b.getTime()))return null;
  return Math.round((b-a)/86400000);
}
function hcSyncForm(){
  var g=function(id){var e=document.getElementById(id);return e?e.value.trim():null;};
  if(document.getElementById('hcDest'))hcState.dest=g('hcDest');
  ['checkin','checkout','childAges','budgetNight','guestName','guestSurname','guestPhone','guestEmail','guestNotes']
    .forEach(function(k){var v=g('hc_'+k);if(v!=null)hcState[k]=v;});
  ['rooms','adults','children','starsMin'].forEach(function(k){
    var v=g('hc_'+k);if(v!=null&&v!=='')hcState[k]=parseInt(v,10)||0;});
  var rt=g('hc_roomType');if(rt)hcState.roomType=rt;
  ['wantBreakfast','wantCancel','wantWifi','wantParking','wantPool'].forEach(function(k){
    var e=document.getElementById('hc_'+k);if(e)hcState[k]=!!e.checked;});
  /* SMART VACATION is the single source of truth when its form is on
     screen: dates/travelers/rooms/child ages always overwrite (the
     old fill-only-if-empty kept stale check-in/out after the user
     changed vacation dates). Standalone hotel edits flow back to
     the vacation form through hcDatesChanged. */
  if(typeof svState!=='undefined'&&document.getElementById('svFrom')){
    if(svState.from)hcState.checkin=svState.from;
    if(svState.to)hcState.checkout=svState.to;
    if(svState.rooms)hcState.rooms=svState.rooms;
    if(svState.adults)hcState.adults=svState.adults;
    if(svState.children!=null)hcState.children=svState.children;
    if(svState.childAges&&svState.childAges.length)
      hcState.childAges=svState.childAges.filter(function(a){return a!==''&&a!=null;}).join(', ');
  }
}
function hcDatesChanged(){
  var ci=document.getElementById('hc_checkin'),
      co=document.getElementById('hc_checkout');
  if(!ci||!co)return;
  var oldN=hcNights();
  hcState.checkin=ci.value;hcState.checkout=co.value;
  if(ci.value&&co.value&&hcNights()<=0){
    var d=new Date(ci.value+'T00:00:00');
    d.setDate(d.getDate()+(oldN&&oldN>0?oldN:1));
    hcState.checkout=d.toISOString().slice(0,10);co.value=hcState.checkout;
  }
  if(ci.value){var m=new Date(ci.value+'T00:00:00');m.setDate(m.getDate()+1);
    co.min=m.toISOString().slice(0,10);}
  /* flow back into SMART VACATION so every screen shows the same dates */
  if(typeof svState!=='undefined'){
    svState.from=hcState.checkin;svState.to=hcState.checkout;
    var f=document.getElementById('svFrom'),to=document.getElementById('svTo');
    if(f)f.value=svState.from;
    if(to){to.value=svState.to;if(svState.from)to.min=co.min;}
    if(typeof svSave==='function')svSave();
    if(typeof svRefreshLive==='function')svRefreshLive();
  }
  hcRenderAll();
}
function hcPartyChanged(){
  var g=function(id){var e=document.getElementById(id);return e?e.value.trim():null;};
  ['rooms','adults','children'].forEach(function(k){
    var v=g('hc_'+k);if(v!=null&&v!=='')hcState[k]=parseInt(v,10)||0;});
  var ages=g('hc_childAges');if(ages!=null)hcState.childAges=ages;
  if(typeof svState!=='undefined'){
    svState.rooms=Math.max(1,hcState.rooms);
    svState.adults=Math.max(1,hcState.adults);
    svState.children=Math.max(0,hcState.children);
    svState.childAges=String(hcState.childAges||'').split(/[,\s]+/)
      .filter(Boolean).map(function(a){return parseInt(a,10);});
    [['svRooms',svState.rooms],['svAdults',svState.adults],
     ['svChildren',svState.children]].forEach(function(x){
      var e=document.getElementById(x[0]);if(e)e.value=x[1];});
    if(typeof svSave==='function')svSave();
    if(typeof svRefreshLive==='function')svRefreshLive();
  }
}
function hcSafeUrl(u){
  /* only http/https hotel websites are rendered as links — an OSM
     tag with a javascript:/data: scheme must never become clickable */
  try{var p=new URL(String(u||''));return (p.protocol==='http:'||p.protocol==='https:')?p.href:'';}
  catch(e){return '';}
}
function hcEsc(s){return (typeof worldEsc==='function')?worldEsc(s):String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function hcDistKm(a,b,c,d){
  var R=6371,rad=Math.PI/180,dLa=(c-a)*rad,dLo=(d-b)*rad;
  var x=Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(a*rad)*Math.cos(c*rad)*Math.sin(dLo/2)*Math.sin(dLo/2);
  return 2*R*Math.asin(Math.sqrt(x));
}
function hcQuery(lat,lng,radiusM){
  var types='hotel|hostel|guest_house|apartment|resort|motel|chalet|alpine_hut';
  return '[out:json][timeout:25];('+
    'node["tourism"~"^('+types+')$"](around:'+radiusM+','+lat+','+lng+');'+
    'way["tourism"~"^('+types+')$"](around:'+radiusM+','+lat+','+lng+');'+
    'relation["tourism"~"^('+types+')$"](around:'+radiusM+','+lat+','+lng+');'+
    ');out center tags 300;';
}
function hcParse(elements,center){
  var seen={},out=[];
  (elements||[]).forEach(function(el){
    var tg=el.tags||{};
    var name=tg['name:he']||tg.name||tg['name:en']||'';
    if(!name)return;
    var lat=el.lat!=null?el.lat:(el.center&&el.center.lat);
    var lng=el.lon!=null?el.lon:(el.center&&el.center.lon);
    if(lat==null||lng==null)return;
    var key=name.toLowerCase()+'|'+lat.toFixed(4)+'|'+lng.toFixed(4);
    if(seen[key])return;seen[key]=1;
    var addr=[tg['addr:street'],tg['addr:housenumber'],tg['addr:city']]
      .filter(Boolean).join(' ');
    out.push({
      id:el.type+'/'+el.id,name:name,type:tg.tourism||'hotel',
      stars:parseInt(tg.stars,10)||0,lat:lat,lng:lng,
      distKm:center?hcDistKm(center.lat,center.lng,lat,lng):null,
      address:addr,phone:tg.phone||tg['contact:phone']||'',
      website:hcSafeUrl(tg.website||tg['contact:website']||''),
      checkin:tg['check_in']||'',checkout:tg['check_out']||'',
      wheelchair:tg.wheelchair||'',internet:tg.internet_access||'',
      pool:tg.swimming_pool==='yes',breakfast:tg.breakfast==='yes',
      parking:tg.parking==='yes'||tg['parking:fee']!=null,
      rooms:parseInt(tg.rooms,10)||0,beds:parseInt(tg.beds,10)||0,
      source:'OpenStreetMap (live)'});
  });
  return out;
}
function hcSortList(list){
  var l=list.slice();
  if(hcState.typeFilter)l=l.filter(function(h){return h.type===hcState.typeFilter;});
  if(hcState.starsMin>0)l=l.filter(function(h){return h.stars>=hcState.starsMin;});
  if(hcState.wantPool)l=l.filter(function(h){return h.pool;});
  if(hcState.wantBreakfast)l=l.filter(function(h){return h.breakfast;});
  if(hcState.wantWifi)l=l.filter(function(h){return !!h.internet;});
  if(hcState.wantParking)l=l.filter(function(h){return h.parking;});
  if(hcState.sort==='stars')l.sort(function(a,b){return (b.stars-a.stars)||((a.distKm||999)-(b.distKm||999));});
  else if(hcState.sort==='name')l.sort(function(a,b){return a.name.localeCompare(b.name);});
  else l.sort(function(a,b){return (a.distKm||999)-(b.distKm||999);});
  return l;
}
function hcGeocode(dest){
  var nom=(typeof SearchProviders!=='undefined'&&SearchProviders.nominatim)?
    SearchProviders.nominatim.geocode(dest):Promise.reject(new Error('no nominatim'));
  return nom.then(function(list){
    if(list&&list.length)return{lat:parseFloat(list[0].lat),lng:parseFloat(list[0].lon),
      label:list[0].display_name||dest};
    throw new Error('empty');
  }).catch(function(){
    if(typeof openMeteoGeocode==='function')
      return openMeteoGeocode(dest).then(function(list){
        if(list&&list.length)return{lat:list[0].lat,lng:list[0].lng,
          label:list[0].display_name||dest};
        throw new Error('not found');
      });
    throw new Error('not found');
  });
}
function hcSearch(dest){
  dest=String(dest||'').trim();
  if(!dest){if(typeof toast==='function')toast(t('כתוב יעד לחיפוש מלונות','Write a destination for hotel search','اكتب وجهة للبحث عن فنادق'));return Promise.resolve([]);}
  hcState.dest=dest;hcState.loading=true;hcState.error='';hcState.hotels=[];
  hcRenderAll();
  return hcGeocode(dest).then(function(center){
    hcState.center=center;
    var radii=[5000,10000,25000];
    function attempt(i){
      return overpassQueryRetry(hcQuery(center.lat,center.lng,radii[i]),20000)
        .then(function(r){
          var hotels=hcParse(r&&r.data&&r.data.elements,center);
          if(hotels.length<5&&i<radii.length-1)return attempt(i+1);
          hcState.radius=radii[i];return hotels;
        });
    }
    return attempt(0);
  }).then(function(hotels){
    hcState.hotels=hotels;hcState.loading=false;
    hcState.at=new Date().toLocaleString();
    hcRenderAll();
    return hotels;
  }).catch(function(e){
    hcState.loading=false;
    hcState.error=(typeof sourceErrorText==='function')?sourceErrorText(e):String(e&&e.message||e);
    hcRenderAll();
    return [];
  });
}
function hcCardHtml(h,idx){
  var ty=HC_TYPES[h.type]||HC_TYPES.hotel;
  var stars=h.stars>0?'★'.repeat(Math.min(5,h.stars))+' ':'';
  var na=t('לא זמין','Not available','غير متاح');
  var bits=[];
  bits.push('📍 '+(h.address?hcEsc(h.address):na)+
    (h.distKm!=null?' · '+h.distKm.toFixed(1)+' '+t('ק״מ מהמרכז','km from centre','كم من المركز'):''));
  bits.push('📞 '+(h.phone?'<a href="tel:'+hcEsc(h.phone.replace(/[^+\d]/g,''))+'">'+hcEsc(h.phone)+'</a>':na));
  if(h.website)bits.push('🌐 <a href="'+hcEsc(h.website)+'" target="_blank" rel="noopener">'+
    t('אתר המלון','Hotel website','موقع الفندق')+'</a>');
  var feats=[];
  if(h.pool)feats.push(t('בריכה','Pool','مسبح'));
  if(h.breakfast)feats.push(t('ארוחת בוקר','Breakfast','إفطار'));
  if(h.internet)feats.push('Wi-Fi');
  if(h.wheelchair==='yes')feats.push(t('נגיש','Accessible','متاح لذوي الاحتياجات'));
  if(h.rooms)feats.push(h.rooms+' '+t('חדרים','rooms','غرفة'));
  if(feats.length)bits.push('✨ '+feats.join(' · '));
  return '<div class="worldRow"><div class="wrMain"><b>'+stars+hcEsc(h.name)+'</b>'+
    '<small>'+t(ty[0],ty[1],ty[2])+' · '+bits.join('<br>')+'<br>'+
    t('מחיר וזמינות חדרים: ממתין לחיבור ספק מלונות (Hotelbeds / Expedia / Booking) — לא מוצג מחיר לא מאומת.',
      'Price and room availability: pending a hotel provider connection (Hotelbeds / Expedia / Booking) — no unverified price is shown.',
      'السعر وتوفر الغرف: بانتظار ربط مزود فنادق — لا يُعرض سعر غير مؤكد.')+
    '</small></div>'+
    '<div class="worldActions" style="margin:0">'+
    '<button type="button" class="mini" onclick="hcPick('+idx+')">🏨 '+
    t('בחר לינה זו','Pick this lodging','اختر هذا السكن')+'</button>'+
    '<button type="button" class="mini" onclick="hcNavigate('+idx+')">🧭 '+
    t('ניווט Raider','Raider navigation','ملاحة Raider')+'</button>'+
    '</div></div>';
}
/* ---------- Hotelbeds Adapter client (server-side only) ----------
   The browser never sees a Hotelbeds key/secret and never signs:
   every call goes to the do-it-hotelbeds Edge Function, which
   holds credentials in Secrets and separates sandbox/production.
   Nothing here invents a price, availability or confirmation:
   offers render only from a live server answer, and "confirmed"
   renders only when the server reports Hotelbeds' own CONFIRMED. */
var hbState={caps:null,verified:false,probeAt:'',probeError:'',
  loading:false,offers:null,offersAt:'',error:'',selected:null,
  recheck:null,msg:'',idem:'',clientRef:'',approved:false,
  paxText:'',childText:'',cancelQuote:{},busy:false};
function hbUrl(){
  return (typeof SUPABASE_SEARCH_URL!=='undefined')
    ?SUPABASE_SEARCH_URL.replace(/do-it-search$/,'do-it-hotelbeds'):'';
}
function hbToken(){
  return (typeof MU!=='undefined'&&MU.auth&&MU.auth.access_token)||'';
}
function hbCall(action,payload,timeoutMs){
  if(!hbUrl()||typeof SUPABASE_ANON_KEY==='undefined')
    return Promise.resolve({ok:false,status:0,code:'server_url_missing',
      message:t('כתובת שרת המלונות לא מוגדרת','Hotel server URL is not configured','عنوان خادم الفنادق غير مضبوط')});
  var ctrl=(typeof AbortController!=='undefined')?new AbortController():null;
  var timer=ctrl?setTimeout(function(){ctrl.abort();},timeoutMs||30000):null;
  return fetch(hbUrl(),{method:'POST',
    headers:{'Content-Type':'application/json',
      'apikey':SUPABASE_ANON_KEY,
      'Authorization':'Bearer '+(hbToken()||SUPABASE_ANON_KEY),
      'x-client-info':'do-it-web-hotelbeds'},
    body:JSON.stringify(Object.assign({action:action},payload||{})),
    signal:ctrl?ctrl.signal:undefined})
  .then(function(r){
    if(timer)clearTimeout(timer);
    return r.text().then(function(txt){
      var data=null;try{data=JSON.parse(txt);}catch(e){}
      if(r.status===404)return{ok:false,status:404,code:'function_not_deployed',
        data:data,message:t(
          'פונקציית do-it-hotelbeds עדיין לא פרוסה ב-Supabase (HTTP 404) — המתאם מוכן בקוד, החיבור ממתין לפריסה ולמפתחות Hotelbeds.',
          'do-it-hotelbeds is not deployed in Supabase yet (HTTP 404) — the adapter is ready in code; connection waits for deployment and Hotelbeds keys.',
          'وظيفة do-it-hotelbeds غير منشورة بعد (404) — المحول جاهز في الكود.')};
      if(!r.ok||!data||data.success!==true){
        var msg=(data&&data.message)||'';
        if(!msg&&r.status===401)msg=t(
          'נדרשת התחברות לחשבון DO IT כדי לחפש ולהזמין דרך Hotelbeds.',
          'Sign in to your DO IT account to search and book via Hotelbeds.',
          'سجل الدخول إلى حساب DO IT للبحث والحجز عبر Hotelbeds.');
        else if(!msg)msg='HTTP '+r.status;
        return{ok:false,status:r.status,code:(data&&data.error)||('http_'+r.status),
          data:data,message:msg};
      }
      return{ok:true,status:r.status,data:data};
    });
  }).catch(function(e){
    if(timer)clearTimeout(timer);
    var aborted=e&&e.name==='AbortError';
    return{ok:false,status:0,code:aborted?'timeout':'network_or_cors',
      message:aborted
        ?t('שרת המלונות לא ענה בזמן — לא בוצעה פעולה ולא אושר דבר.','Hotel server timed out — nothing was completed or confirmed.','انتهت مهلة خادم الفنادق.')
        :t('הדפדפן לא קיבל תשובה משרת המלונות (רשת/CORS/פונקציה לא פרוסה) — לא בוצעה פעולה.','No hotel-server response (network/CORS/not deployed) — nothing was completed.','لا رد من خادم الفنادق.')};
  });
}
function hbApplyCaps(caps,verified){
  if(!caps)return;
  hbState.caps=caps;
  if(verified)hbState.verified=true;
  var p=HC_PROVIDERS.filter(function(x){return x.id==='hotelbeds';})[0];
  if(p){
    p.status=hbState.verified
      ?('connected_'+caps.environment)
      :caps.credentialsConfigured
        ?'credentials_configured_unverified'
        :'adapter_ready_waiting_credentials';
    /* capabilities turn on ONLY after a live status check */
    p.search=!!hbState.verified;
    p.prices=!!hbState.verified;
    p.availability=!!hbState.verified;
    p.booking=!!(hbState.verified&&caps.bookingCreate);
    p.cancel=!!hbState.verified;
  }
}
function hbProbe(){
  hbState.busy=true;hbState.probeError='';hcRenderAll();
  return hbCall('health',{},15000).then(function(r){
    if(!r.ok){hbState.busy=false;hbState.probeError=r.message;
      hbState.probeAt=new Date().toLocaleString();hcRenderAll();
      if(typeof renderWorldAdmin==='function')renderWorldAdmin();
      return r;}
    hbApplyCaps(r.data.capabilities,false);
    if(!r.data.capabilities.credentialsConfigured){
      hbState.busy=false;hbState.probeAt=new Date().toLocaleString();
      hbState.probeError=t(
        'המתאם פרוס אך אין מפתחות Hotelbeds בשרת — ממתין לרישום ולקבלת מפתח בדיקות (Sandbox).',
        'Adapter deployed but no Hotelbeds keys on the server — waiting for registration and a test (sandbox) key.',
        'المحول منشور لكن لا مفاتيح Hotelbeds على الخادم بعد.');
      hcRenderAll();
      if(typeof renderWorldAdmin==='function')renderWorldAdmin();
      return r;
    }
    return hbCall('status_check',{},20000).then(function(r2){
      hbState.busy=false;hbState.probeAt=new Date().toLocaleString();
      if(r2.ok&&r2.data.connectionVerified){
        hbApplyCaps(hbState.caps,true);
        hbState.probeError='';
        if(typeof toast==='function')toast('✅ Hotelbeds '+
          t('מחובר ונבדק','connected and verified','متصل ومتحقق')+
          ' ('+r2.data.environment+')');
      }else hbState.probeError=r2.message;
      hcRenderAll();
      if(typeof renderWorldAdmin==='function')renderWorldAdmin();
      return r2;
    });
  });
}
function hbChildAges(){
  if(!hcState.children)return[];
  return String(hcState.childAges||'').split(/[,\s]+/).filter(Boolean)
    .map(function(x){return parseInt(x,10);})
    .filter(function(x){return !isNaN(x);});
}
function hbSearchOffers(){
  hcSyncForm();
  var destEl=document.getElementById('hcDest');
  if(destEl&&destEl.value.trim())hcState.dest=destEl.value.trim();
  if(!hcState.dest){hbState.error=t('כתוב יעד תחילה','Write a destination first','اكتب وجهة أولا');hcRenderAll();return;}
  var nights=hcNights();
  if(!hcState.checkin||!hcState.checkout||nights==null||nights<1){
    hbState.error=t('בחר תאריכי צ׳ק-אין וצ׳ק-אאוט תקינים — Hotelbeds מחפש זמינות אמיתית לתאריכים.',
      'Pick valid check-in/check-out dates — Hotelbeds searches real availability for those dates.',
      'اختر تواريخ وصول ومغادرة صالحة.');hcRenderAll();return;}
  if(hcState.children>0&&hbChildAges().length!==hcState.children){
    hbState.error=t('הזן גיל לכל ילד (למשל: 5, 8) — נדרש לזמינות Hotelbeds.',
      'Enter an age for each child (e.g. 5, 8) — required for Hotelbeds availability.',
      'أدخل عمر كل طفل.');hcRenderAll();return;}
  hbState.loading=true;hbState.error='';hbState.offers=null;
  hbState.selected=null;hbState.recheck=null;hbState.msg='';hcRenderAll();
  var centerP=hcState.center?Promise.resolve(hcState.center)
    :hcGeocode(hcState.dest);
  centerP.then(function(center){
    hcState.center=center;
    return hbCall('availability',{
      checkIn:hcState.checkin,checkOut:hcState.checkout,
      rooms:hcState.rooms,adults:hcState.adults,
      children:hcState.children,childAges:hbChildAges(),
      geolocation:{latitude:center.lat,longitude:center.lng,radius:25},
      maxHotels:20,maxRatesPerRoom:3,
      minCategory:hcState.starsMin||undefined,
      breakfastOnly:!!hcState.wantBreakfast,
      sourceMarket:'IL'},45000);
  }).then(function(r){
    hbState.loading=false;
    if(r.ok){
      hbState.offers=r.data.hotels||[];
      hbState.offersAt=new Date().toLocaleString();
      hbApplyCaps(hbState.caps||{environment:r.data.environment,
        credentialsConfigured:true,bookingCreate:false},true);
    }else{
      hbState.error=r.message;
      if(r.data&&r.data.capabilities)hbApplyCaps(r.data.capabilities,false);
    }
    hcRenderAll();
  }).catch(function(e){
    hbState.loading=false;
    hbState.error=t('לא הצלחנו לאתר את היעד במפה','Could not locate the destination','تعذر تحديد الوجهة');
    hcRenderAll();
  });
}
function hbMoney(amount,currency){
  if(amount==null)return t('לא זמין','Not available','غير متاح');
  return Number(amount).toFixed(2)+' '+hcEsc(currency||'');
}
function hbCancelPolicyText(rate){
  var pol=(rate.cancellationPolicies||[]).filter(function(p){return p.amount!=null;});
  if(!pol.length)return t('מדיניות ביטול: לא הוחזרה מהספק — תאומת לפני הזמנה',
    'Cancellation policy: not returned by provider — verified before booking',
    'سياسة الإلغاء: لم ترد من المزود');
  return t('ביטול','Cancellation','إلغاء')+': '+pol.map(function(p){
    return hbMoney(p.amount,rate.currency)+' '+
      t('מ-','from','من ')+hcEsc(String(p.from||'').slice(0,16).replace('T',' '));
  }).join(' · ');
}
function hbOffersHtml(){
  var caps=hbState.caps;
  var h='<div class="worldPanel" style="margin-top:12px"><h3>🏨 Hotelbeds / HBX Group</h3>';
  h+='<p class="sub" style="margin:0">'+t(
    'הצעות חדרים, מחירים וזמינות אמיתיים מ-Hotelbeds דרך שרת DO IT בלבד (המפתחות בשרת, Sandbox ו-Production מופרדים). המחיר נבדק שוב מיד לפני הזמנה, והזמנה מאושרת רק באישור Hotelbeds עצמו.',
    'Real room offers, prices and availability from Hotelbeds via the DO IT server only (keys on the server, sandbox/production separated). Price is rechecked right before booking, and a booking is confirmed only by Hotelbeds itself.',
    'عروض غرف وأسعار وتوفر حقيقي من Hotelbeds عبر خادم DO IT فقط.')+'</p>';
  var statusLine;
  if(hbState.verified&&caps)statusLine='✅ '+t('מחובר ונבדק','Connected and verified','متصل ومتحقق')+
    ' · '+hcEsc(caps.environment)+
    (caps.bookingCreate?' · '+t('הזמנות פעילות','booking enabled','الحجز مفعل')
      :' · '+t('הזמנות עדיין כבויות בשרת','booking still disabled on server','الحجز معطل على الخادم'));
  else if(caps&&caps.credentialsConfigured)statusLine='🟡 '+t(
    'מפתחות מוגדרים בשרת — טרם אומת חיבור חי','Keys configured on server — live connection not yet verified','المفاتيح مضبوطة — لم يتحقق الاتصال بعد');
  else statusLine='🟡 '+t(
    'ממתין לחיבור: המתאם מוכן, חסרים מפתחות Hotelbeds ופריסת שרת',
    'Pending connection: adapter ready, Hotelbeds keys and server deployment still needed',
    'بانتظار الاتصال: المحول جاهز، المفاتيح والنشر مطلوبان');
  h+='<p class="sub"><span class="worldPill'+(hbState.verified?' ok':'')+'">'+
    statusLine+'</span>'+
    (hbState.probeAt?' · '+t('נבדק','checked','تم الفحص')+' '+hcEsc(hbState.probeAt):'')+'</p>';
  if(hbState.probeError)h+='<p class="sub">⚠️ '+hcEsc(hbState.probeError)+'</p>';
  h+='<div class="worldActions">'+
    '<button type="button" class="mini" onclick="hbProbe()"'+
    (hbState.busy?' disabled':'')+'>🔌 '+t('בדוק חיבור Hotelbeds','Check Hotelbeds connection','فحص اتصال Hotelbeds')+'</button>'+
    '<button type="button" class="bigbtn" onclick="hbSearchOffers()"'+
    (hbState.loading?' disabled':'')+'>🏨 '+
    t('חפש הצעות Hotelbeds','Search Hotelbeds offers','ابحث عن عروض Hotelbeds')+'</button></div>';
  if(hbState.loading)h+='<p class="sub">⏳ '+t('מחפש זמינות אמיתית ב-Hotelbeds…',
    'Searching real Hotelbeds availability…','جارٍ البحث في Hotelbeds…')+'</p>';
  if(hbState.error)h+='<p class="sub">⚠️ '+hcEsc(hbState.error)+'</p>';
  if(hbState.msg)h+='<p class="sub">'+hcEsc(hbState.msg)+'</p>';
  if(hbState.offers){
    h+='<p class="sub">'+hbState.offers.length+' '+
      t('מלונות עם זמינות אמיתית','hotels with real availability','فنادق بتوفر حقيقي')+
      ' · '+hcEsc(hbState.offersAt)+' · '+
      t('המחיר יאומת שוב לפני הזמנה','price re-verified before booking','يعاد التحقق من السعر قبل الحجز')+'</p>';
    if(!hbState.offers.length)h+='<p class="sub">'+t(
      'אין זמינות Hotelbeds ליעד/תאריכים אלה. נסה תאריכים או יעד אחרים — לא מוצגות הצעות מומצאות.',
      'No Hotelbeds availability for this destination/dates. Try other dates or destination — no invented offers are shown.',
      'لا توفر في Hotelbeds لهذه التواريخ.')+'</p>';
    hbState.offers.slice(0,20).forEach(function(hotel,hi){
      h+='<div class="worldRow"><div class="wrMain"><b>'+hcEsc(hotel.name)+'</b>'+
        '<small>'+hcEsc(hotel.categoryName||'')+
        (hotel.zoneName?' · '+hcEsc(hotel.zoneName):'')+
        (hotel.destinationName?' · '+hcEsc(hotel.destinationName):'')+
        ' · Hotelbeds #'+hotel.hotelCode+'</small>';
      (hotel.rooms||[]).forEach(function(room,ri){
        (room.rates||[]).forEach(function(rate,ti){
          var price=rate.sellingRate!=null?rate.sellingRate:rate.net;
          var basis=rate.sellingRate!=null?''
            :' ('+t('מחיר נטו ספק, לפני תמחור DO IT','provider net, before DO IT pricing','صافي المزود')+')';
          h+='<small>🛏️ '+hcEsc(room.name||room.code)+' · '+
            hcEsc(rate.boardName||rate.boardCode)+' · <b>'+
            hbMoney(price,rate.currency)+'</b>'+basis+' · '+
            (rate.paymentType==='AT_HOTEL'
              ?t('תשלום במלון','pay at hotel','الدفع في الفندق')
              :t('תשלום דרך DO IT/ספק סליקה','pay via DO IT/processor','الدفع عبر DO IT'))+
            '<br>'+hbCancelPolicyText(rate)+'</small>'+
            '<div class="worldActions" style="margin:4px 0 8px">'+
            '<button type="button" class="mini" onclick="hbPickOffer('+
            hi+','+ri+','+ti+')">✓ '+
            t('בחר ובדוק מחיר','Pick and recheck price','اختر وتحقق من السعر')+
            '</button></div>';
        });
      });
      h+='</div></div>';
    });
  }
  h+=hbBookingPanelHtml();
  return h+'</div>';
}
function hbPickOffer(hi,ri,ti){
  var hotel=hbState.offers&&hbState.offers[hi];if(!hotel)return;
  var room=hotel.rooms[ri],rate=room&&room.rates[ti];if(!rate)return;
  hbState.selected={hotel:hotel,room:room,rate:rate};
  hbState.recheck=null;hbState.approved=false;hbState.msg='';
  hbState.idem='hb-'+Date.now().toString(36)+'-'+
    Math.random().toString(36).slice(2,8);
  hbState.clientRef=('DOIT'+Date.now().toString(36).toUpperCase()).slice(0,20);
  hbState.loading=true;hcRenderAll();
  hbCall('price_recheck',{rateKeys:[rate.rateKey],acceptedNet:rate.net},45000)
  .then(function(r){
    hbState.loading=false;
    if(r.ok){
      hbState.recheck=r.data;
      if(r.data.priceChanged)hbState.msg='⚠️ '+t(
        'המחיר השתנה בבדיקה החוזרת: '+hbMoney(r.data.totalNet,r.data.currency)+
        ' במקום '+hbMoney(rate.net,rate.currency)+'. אשר רק אם המחיר החדש מתאים.',
        'Price changed on recheck: '+hbMoney(r.data.totalNet,r.data.currency)+
        ' instead of '+hbMoney(rate.net,rate.currency)+'. Approve only if the new price suits you.',
        'تغير السعر عند إعادة الفحص.');
    }else hbState.msg='⚠️ '+r.message;
    hcRenderAll();
  });
}
function hbBookingPanelHtml(){
  var sel=hbState.selected,rc=hbState.recheck;
  if(!sel||!rc)return '';
  var rate=(rc.rates&&rc.rates[0])||sel.rate;
  var payAtHotel=rate.paymentType==='AT_HOTEL';
  var h='<div class="worldPanel" style="margin-top:10px"><h3>🧾 '+
    t('אישור הזמנה — Hotelbeds','Booking approval — Hotelbeds','تأكيد الحجز — Hotelbeds')+'</h3>';
  h+='<p class="sub" style="margin:0"><b>'+hcEsc(sel.hotel.name)+'</b> · '+
    hcEsc(sel.room.name||sel.room.code)+' · '+hcEsc(rate.boardName||rate.boardCode)+
    '<br>'+hcEsc(hcState.checkin)+' ← '+hcEsc(hcState.checkout)+' · '+
    hcState.rooms+' '+t('חדרים','rooms','غرف')+' · '+hcState.adults+' '+
    t('מבוגרים','adults','بالغون')+
    (hcState.children?' · '+hcState.children+' '+t('ילדים','children','أطفال'):'')+
    '<br>'+t('מחיר מאומת בבדיקה חוזרת','Rechecked price','السعر المتحقق')+
    ': <b>'+hbMoney(rc.totalNet,rc.currency)+'</b> ('+
    t('נטו ספק, לפני תמחור DO IT ותשלום','provider net, before DO IT pricing and payment','صافي المزود')+')'+
    '<br>'+hbCancelPolicyText(rate)+
    (rate.rateComments?'<br>ℹ️ '+hcEsc(rate.rateComments):'')+
    '<br>'+(payAtHotel
      ?t('תשלום במלון לפי תנאי התעריף.','Pay at hotel under this rate.','الدفع في الفندق.')
      :t('התשלום יבוצע רק דרך ספק סליקה מורשה — לא נגבה דבר באישור זה.',
         'Payment runs only through a licensed processor — nothing is charged by this approval.',
         'الدفع عبر معالج مرخص فقط.'))+'</p>';
  h+='<div class="worldForm">'+
    '<label>'+t('שמות מבוגרים (שורה לכל מבוגר: שם משפחה)','Adult names (one line each: first last)','أسماء البالغين')+
    '<textarea id="hb_paxText" rows="'+Math.max(2,hcState.adults)+
    '" placeholder="'+hcEsc((hcState.guestName||'')+' '+(hcState.guestSurname||''))+
    '">'+hcEsc(hbState.paxText)+'</textarea></label>'+
    (hcState.children?'<label>'+t('שמות ילדים (שורה לכל ילד)','Child names (one line each)','أسماء الأطفال')+
    '<textarea id="hb_childText" rows="'+Math.max(1,hcState.children)+'">'+
    hcEsc(hbState.childText)+'</textarea></label>':'')+
    '</div>'+
    '<label class="svFlex"><input type="checkbox" id="hb_approved"'+
    (hbState.approved?' checked':'')+
    ' onchange="hbState.approved=this.checked"> '+
    t('אני מאשר הזמנה במחיר המאומת '+hbMoney(rc.totalNet,rc.currency)+
      ' ובתנאי הביטול שלמעלה',
      'I approve booking at the rechecked price '+hbMoney(rc.totalNet,rc.currency)+
      ' under the cancellation terms above',
      'أوافق على الحجز بالسعر المتحقق وشروط الإلغاء')+'</label>'+
    '<div class="worldActions">'+
    '<button type="button" class="bigbtn" onclick="hbBook()"'+
    (hbState.busy?' disabled':'')+'>🏨 '+
    t('שלח הזמנה ל-Hotelbeds','Send booking to Hotelbeds','أرسل الحجز إلى Hotelbeds')+
    '</button></div>'+
    '<p class="sub">'+t(
      'השרת יבדוק מחיר וזמינות שוב מיד לפני השליחה. אם המחיר יעלה — ההזמנה לא תישלח ותתבקש לאשר מחדש. אישור סופי רק בתשובת Hotelbeds.',
      'The server rechecks price and availability right before sending. If the price rose, nothing is sent and you approve again. Final confirmation only from Hotelbeds.',
      'يعيد الخادم فحص السعر قبل الإرسال.')+'</p></div>';
  return h;
}
function hbParsePaxLines(textValue,count,surnameFallback){
  var lines=String(textValue||'').split('\n').map(function(s){return s.trim();})
    .filter(Boolean);
  if(lines.length<count)return null;
  return lines.slice(0,count).map(function(line){
    var parts=line.split(/\s+/);
    if(parts.length<2)return surnameFallback
      ?{name:parts[0],surname:surnameFallback}:null;
    return{name:parts.slice(0,-1).join(' '),surname:parts[parts.length-1]};
  });
}
function hbSaveRecord(fields){
  var reqs=hcRequests();
  var rec={id:'HB-'+Date.now().toString(36).toUpperCase(),
    provider:'hotelbeds',hotel:hbState.selected?hbState.selected.hotel.name:'',
    dest:hcState.dest,checkin:hcState.checkin,checkout:hcState.checkout,
    rooms:hcState.rooms,adults:hcState.adults,children:hcState.children,
    childAges:hcState.childAges,roomType:hcState.roomType,
    guestName:hcState.guestName,guestSurname:hcState.guestSurname,
    guestPhone:hcState.guestPhone,guestEmail:hcState.guestEmail,
    clientReference:hbState.clientRef,idempotencyKey:hbState.idem,
    at:new Date().toLocaleString()};
  Object.keys(fields||{}).forEach(function(k){rec[k]=fields[k];});
  reqs.unshift(rec);hcSaveRequests(reqs);
  if(typeof svState!=='undefined'&&svState.picks&&svState.picks.hotel){
    svState.picks.hotel.on=true;
    svState.picks.hotel.name=rec.hotel;
    svState.picks.hotel.note=(rec.bookingStatus==='confirmed'
      ?t('אושר Hotelbeds','Hotelbeds confirmed','مؤكد Hotelbeds')+
        (rec.providerReference?' · '+rec.providerReference:'')
      :t('ממתין לאישור Hotelbeds','Pending Hotelbeds confirmation','بانتظار تأكيد Hotelbeds'))+
      (rec.totalNet!=null?' · '+hbMoney(rec.totalNet,rec.currency):'');
    if(typeof svSave==='function')svSave();
  }
  if(typeof worldAddToCart==='function'){
    worldAddToCart({dept:'hotels',n:15,
      he:'מלונות Hotelbeds — '+rec.hotel,en:'Hotelbeds hotels — '+rec.hotel},
      {dest:rec.dest,hotel:rec.hotel,
       date:rec.checkin+' ← '+rec.checkout,
       notes:rec.bookingStatus==='confirmed'
         ?t('הזמנה מאושרת Hotelbeds','Hotelbeds confirmed booking','حجز مؤكد')+
           (rec.providerReference?' · '+rec.providerReference:'')
         :t('בקשת הזמנה Hotelbeds — ממתין לאישור ספק','Hotelbeds booking request — pending provider confirmation','طلب حجز بانتظار التأكيد')});
  }
  return rec;
}
function hbBook(){
  hcSyncForm();
  var paxEl=document.getElementById('hb_paxText');
  var childEl=document.getElementById('hb_childText');
  var apprEl=document.getElementById('hb_approved');
  if(paxEl)hbState.paxText=paxEl.value;
  if(childEl)hbState.childText=childEl.value;
  if(apprEl)hbState.approved=!!apprEl.checked;
  if(!hbState.selected||!hbState.recheck)return;
  if(!hcState.guestName||!hcState.guestSurname){
    hbState.msg='⚠️ '+t('מלא שם ושם משפחה של בעל ההזמנה בטופס למעלה.',
      'Fill holder first and last name in the form above.','املأ اسم صاحب الحجز.');hcRenderAll();return;}
  if(!hbState.approved){
    hbState.msg='⚠️ '+t('אשר את המחיר ותנאי הביטול לפני שליחה.',
      'Approve the price and cancellation terms before sending.','وافق على السعر وشروط الإلغاء.');hcRenderAll();return;}
  var adults=hbParsePaxLines(hbState.paxText,hcState.adults,null);
  if(!adults||adults.some(function(p){return !p;})){
    hbState.msg='⚠️ '+t('הזן שם מלא (שם + משפחה) לכל מבוגר, שורה לכל אחד.',
      'Enter a full name (first + last) for each adult, one per line.','أدخل الاسم الكامل لكل بالغ.');hcRenderAll();return;}
  var children=hcState.children
    ?hbParsePaxLines(hbState.childText,hcState.children,hcState.guestSurname):[];
  if(!children||children.some(function(p){return !p;})){
    hbState.msg='⚠️ '+t('הזן שם לכל ילד, שורה לכל אחד.',
      'Enter a name for each child, one per line.','أدخل اسم كل طفل.');hcRenderAll();return;}
  var perRoom=Math.max(1,Math.ceil(hcState.adults/Math.max(1,hcState.rooms)));
  var paxes=adults.map(function(p,i){return{roomId:Math.min(hcState.rooms,
    Math.floor(i/perRoom)+1),type:'AD',name:p.name,surname:p.surname};})
    .concat(children.map(function(p,i){return{roomId:Math.min(hcState.rooms,i+1),
      type:'CH',name:p.name,surname:p.surname};}));
  var rate=(hbState.recheck.rates&&hbState.recheck.rates[0])||hbState.selected.rate;
  hbState.busy=true;hbState.msg='⏳ '+t('שולח ל-Hotelbeds אחרי בדיקת מחיר חוזרת…',
    'Sending to Hotelbeds after a fresh price recheck…','جارٍ الإرسال إلى Hotelbeds…');
  hcRenderAll();
  hbCall('booking_create',{
    idempotencyKey:hbState.idem,clientReference:hbState.clientRef,
    holder:{name:hcState.guestName,surname:hcState.guestSurname},
    rooms:[{rateKey:hbState.recheck.rateKeys[0],paxes:paxes}],
    acceptedNet:hbState.recheck.totalNet,tolerance:0,
    currency:hbState.recheck.currency,customerApproved:true,
    acceptPayAtHotel:rate.paymentType==='AT_HOTEL',
    hotelCode:hbState.selected.hotel.hotelCode,
    hotelName:hbState.selected.hotel.name,
    checkIn:hcState.checkin,checkOut:hcState.checkout,
    remark:hcState.guestNotes||''},60000)
  .then(function(r){
    hbState.busy=false;
    if(r.ok&&r.data.confirmed){
      hbSaveRecord({bookingStatus:'confirmed',
        paymentStatus:r.data.paymentState||'pending_payment_provider',
        providerStatus:'Hotelbeds CONFIRMED ('+r.data.environment+')',
        providerReference:r.data.booking.reference,
        totalNet:r.data.booking.totalNet,currency:r.data.booking.currency,
        cancelStatus:''});
      hbState.msg='✅ '+t('ההזמנה אושרה על ידי Hotelbeds','Booking confirmed by Hotelbeds','تم تأكيد الحجز')+
        ' · '+r.data.booking.reference+' ('+r.data.environment+')';
      hbState.selected=null;hbState.recheck=null;hbState.approved=false;
    }else if(r.ok){
      hbSaveRecord({bookingStatus:'pending_provider',
        paymentStatus:'no_charge',
        providerStatus:'Hotelbeds: '+(r.data.booking?r.data.booking.status:''),
        providerReference:r.data.booking?r.data.booking.reference:'',
        totalNet:hbState.recheck.totalNet,currency:hbState.recheck.currency,
        cancelStatus:''});
      hbState.msg='🟡 '+t('Hotelbeds ענה אך לא אישר סופית — הסטטוס נשמר כממתין, לא כמאושר.',
        'Hotelbeds answered without final confirmation — saved as pending, not confirmed.',
        'رد Hotelbeds دون تأكيد نهائي.');
    }else if(r.code==='price_changed'&&r.data&&r.data.recheck){
      hbState.recheck=r.data.recheck;hbState.approved=false;
      hbState.msg='⚠️ '+t('המחיר עלה ל-','Price rose to ','ارتفع السعر إلى ')+
        hbMoney(r.data.currentNet,r.data.currency)+' — '+
        t('ההזמנה לא נשלחה. אשר מחדש את המחיר החדש.','nothing was sent. Approve the new price again.','لم يرسل شيء. وافق مجددا.');
    }else if(r.code==='booking_state_unknown'){
      hbSaveRecord({bookingStatus:'unknown_verify',paymentStatus:'unknown',
        providerStatus:t('מצב לא ידוע — חובה לאמת מול Hotelbeds','Unknown state — must verify with Hotelbeds','حالة غير معروفة'),
        providerReference:'',totalNet:hbState.recheck.totalNet,
        currency:hbState.recheck.currency,cancelStatus:''});
      hbState.msg='⚠️ '+r.message;
    }else{
      hbSaveRecord({bookingStatus:'pending_provider',paymentStatus:'no_charge',
        providerStatus:t('ממתין לחיבור/אישור Hotelbeds','Pending Hotelbeds connection/approval','بانتظار اتصال Hotelbeds'),
        providerReference:'',totalNet:hbState.recheck.totalNet,
        currency:hbState.recheck.currency,cancelStatus:''});
      hbState.msg='🟡 '+r.message+' '+
        t('הבקשה נשמרה ב״ההזמנות שלי״ ללא חיוב וללא אישור מדומה.',
          'The request was saved in My Orders with no charge and no fake confirmation.',
          'حفظ الطلب دون خصم ودون تأكيد وهمي.');
    }
    hcRenderAll();
    if(typeof svRerender==='function'&&document.getElementById('svHotels'))
      svRerender('svHotels');
  });
}
function hbUpdateRecord(id,patch){
  var reqs=hcRequests();
  reqs.forEach(function(r){if(r.id===id)
    Object.keys(patch).forEach(function(k){r[k]=patch[k];});});
  hcSaveRequests(reqs);hcRenderAll();
}
function hbVerifyRecord(id){
  var rec=hcRequests().filter(function(r){return r.id===id;})[0];
  if(!rec||!rec.clientReference)return;
  hbCall('booking_lookup',{clientReference:rec.clientReference},45000)
  .then(function(r){
    if(r.ok&&r.data.found&&r.data.booking){
      hbUpdateRecord(id,{bookingStatus:r.data.confirmed?'confirmed':'pending_provider',
        providerReference:r.data.booking.reference,
        providerStatus:'Hotelbeds '+r.data.booking.status,
        totalNet:r.data.booking.totalNet,currency:r.data.booking.currency});
      if(typeof toast==='function')toast('Hotelbeds: '+r.data.booking.status+
        ' · '+r.data.booking.reference);
    }else if(r.ok){
      hbUpdateRecord(id,{bookingStatus:'pending_provider',
        providerStatus:t('לא נמצאה הזמנה ב-Hotelbeds — הניסיון לא יצר הזמנה',
          'No Hotelbeds booking found — the attempt created nothing',
          'لا حجز في Hotelbeds')});
      if(typeof toast==='function')toast(t('לא נמצאה הזמנה ב-Hotelbeds',
        'No Hotelbeds booking found','لا حجز'));
    }else if(typeof toast==='function')toast('⚠️ '+r.message);
  });
}
function hbCancelQuote(id){
  var rec=hcRequests().filter(function(r){return r.id===id;})[0];
  if(!rec||!rec.providerReference)return;
  hbCall('cancellation_quote',{reference:rec.providerReference},45000)
  .then(function(r){
    if(r.ok){
      hbState.cancelQuote[rec.providerReference]=
        {amount:r.data.cancellationAmount,currency:r.data.currency};
      hcRenderAll();
    }else if(typeof toast==='function')toast('⚠️ '+r.message);
  });
}
function hbCancelBooking(id){
  var rec=hcRequests().filter(function(r){return r.id===id;})[0];
  if(!rec||!rec.providerReference)return;
  var quote=hbState.cancelQuote[rec.providerReference];
  if(!quote){hbCancelQuote(id);return;}
  hbCall('booking_cancel',{reference:rec.providerReference,
    customerApproved:true,
    acceptedCancellationAmount:quote.amount==null?0:quote.amount},60000)
  .then(function(r){
    if(r.ok&&r.data.cancelled){
      hbUpdateRecord(id,{bookingStatus:'cancelled',
        cancelStatus:'Hotelbeds CANCELLED'+
          (r.data.cancellationReference?' · '+r.data.cancellationReference:'')+
          ' · '+t('דמי ביטול','fee','رسوم')+' '+
          hbMoney(r.data.cancellationAmount,r.data.currency),
        paymentStatus:'refund_pending_payment_provider'});
      if(typeof toast==='function')toast('✅ '+t('בוטל ב-Hotelbeds','Cancelled at Hotelbeds','ألغي'));
    }else if(typeof toast==='function')
      toast('⚠️ '+(r.message||t('הביטול לא אושר','Cancellation not confirmed','لم يؤكد الإلغاء')));
  });
}
function hcResultsHtml(){
  var h='<div class="worldPanel" style="margin-top:10px"><h3>🏨 HOTEL CONNECT</h3>';
  h+='<p class="sub" style="margin:0">'+t(
    'שני מקורות מופרדים בבירור: Hotelbeds להצעות חדרים, מחירים, זמינות והזמנות דרך שרת DO IT — ו-OpenStreetMap לאיתור מקומות לינה בלבד (שמות, כתובות, טלפונים, מרחק), בלי מחירים ובלי אישור הזמנה.',
    'Two clearly separated sources: Hotelbeds for room offers, prices, availability and bookings via the DO IT server — and OpenStreetMap for lodging discovery only (names, addresses, phones, distance), with no prices and no booking confirmation.',
    'مصدران منفصلان: Hotelbeds للعروض والحجز عبر خادم DO IT، وOpenStreetMap لاكتشاف أماكن الإقامة فقط.')+'</p>';
  h+='<div class="worldSearch"><input id="hcDest" type="search" value="'+hcEsc(hcState.dest)+
    '" placeholder="'+t('יעד: עיר, אזור או כתובת…','Destination: city, area or address…','الوجهة: مدينة أو منطقة…')+
    '" onkeydown="if(event.key===\'Enter\'){event.preventDefault();hcSyncForm();hcSearch(document.getElementById(\'hcDest\').value);}">'+
    '<button type="button" class="bigbtn" onclick="hcSearch(document.getElementById(\'hcDest\').value)">🔎 '+
    t('אתר מקומות לינה','Find lodging places','ابحث عن أماكن إقامة')+'</button></div>';
  var nights=hcNights();
  h+='<div class="worldForm">'+
    '<label>'+t('צ׳ק-אין','Check-in','تسجيل الوصول')+'<input id="hc_checkin" type="date" value="'+hcEsc(hcState.checkin)+'" onchange="hcDatesChanged()"></label>'+
    '<label>'+t('צ׳ק-אאוט','Check-out','تسجيل المغادرة')+'<input id="hc_checkout" type="date" value="'+hcEsc(hcState.checkout)+'"'+(hcState.checkin?' min="'+hcEsc((function(){var d=new Date(hcState.checkin+'T00:00:00');d.setDate(d.getDate()+1);return d.toISOString().slice(0,10);})())+'"':'')+' onchange="hcDatesChanged()"></label>'+
    '<label>'+t('חדרים','Rooms','غرف')+'<input id="hc_rooms" type="number" min="1" max="10" value="'+hcState.rooms+'" oninput="hcPartyChanged()"></label>'+
    '<label>'+t('מבוגרים','Adults','بالغون')+'<input id="hc_adults" type="number" min="1" max="20" value="'+hcState.adults+'" oninput="hcPartyChanged()"></label>'+
    '<label>'+t('ילדים','Children','أطفال')+'<input id="hc_children" type="number" min="0" max="10" value="'+hcState.children+'" oninput="hcPartyChanged()"></label>'+
    '<label>'+t('גילאי ילדים','Child ages','أعمار الأطفال')+'<input id="hc_childAges" type="text" placeholder="5, 8" value="'+hcEsc(hcState.childAges)+'" oninput="hcPartyChanged()"></label>'+
    '<label>'+t('כוכבים מינימום','Minimum stars','الحد الأدنى للنجوم')+'<select id="hc_starsMin">'+
      [0,2,3,4,5].map(function(n){return '<option value="'+n+'"'+(hcState.starsMin===n?' selected':'')+'>'+(n?n+'★':t('הכול','Any','الكل'))+'</option>';}).join('')+'</select></label>'+
    '<label>'+t('תקציב מלון ללילה','Hotel budget per night','ميزانية الفندق لليلة')+'<input id="hc_budgetNight" type="number" min="0" placeholder="₪" value="'+hcEsc(hcState.budgetNight)+'"></label>'+
    '<label>'+t('סוג חדר','Room type','نوع الغرفة')+'<select id="hc_roomType">'+
      [['standard',t('רגיל','Standard','قياسي')],['family',t('משפחתי','Family','عائلي')],
       ['suite',t('סוויטה','Suite','جناح')],['accessible',t('נגיש','Accessible','متاح')]]
      .map(function(o){return '<option value="'+o[0]+'"'+(hcState.roomType===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select></label>'+
    '</div>'+
    '<div class="worldChips">'+
    [['wantBreakfast',t('ארוחת בוקר','Breakfast','إفطار')],
     ['wantCancel',t('ביטול חינם','Free cancellation','إلغاء مجاني')],
     ['wantWifi','Wi-Fi'],['wantParking',t('חניה','Parking','موقف')],
     ['wantPool',t('בריכה','Pool','مسبح')]].map(function(f){
      return '<label class="worldChip'+(hcState[f[0]]?' on':'')+'"><input type="checkbox" id="hc_'+f[0]+'"'+
        (hcState[f[0]]?' checked':'')+' onchange="hcSyncForm();hcRenderAll()"> '+f[1]+'</label>';
    }).join('')+'</div>'+
    '<p class="sub">'+(nights!=null&&nights>0?nights+' '+t('לילות','nights','ليالٍ')+' · ':'')+
    t('סינון לפי כוכבים/בריכה/ארוחת בוקר/Wi-Fi/חניה פועל על נתונים מתויגים אמיתיים; תקציב וביטול חינם נשמרים בבקשה ויאומתו מול ספק המלונות בחיבור.',
      'Star/pool/breakfast/Wi-Fi/parking filters run on real tagged data; budget and free cancellation are saved in the request and verified with the hotel provider once connected.',
      'عوامل التصفية تعمل على بيانات حقيقية؛ الميزانية والإلغاء المجاني يُحفظان في الطلب.')+'</p>'+
    '<div class="worldForm">'+
    '<label>'+t('שם בעל ההזמנה','Holder first name','اسم صاحب الحجز')+'<input id="hc_guestName" type="text" value="'+hcEsc(hcState.guestName)+'"></label>'+
    '<label>'+t('שם משפחה','Holder surname','اسم العائلة')+'<input id="hc_guestSurname" type="text" value="'+hcEsc(hcState.guestSurname)+'"></label>'+
    '<label>'+t('טלפון','Phone','هاتف')+'<input id="hc_guestPhone" type="tel" value="'+hcEsc(hcState.guestPhone)+'"></label>'+
    '<label>'+t('אימייל','Email','بريد إلكتروني')+'<input id="hc_guestEmail" type="email" value="'+hcEsc(hcState.guestEmail)+'"></label>'+
    '<label>'+t('הערות','Notes','ملاحظات')+'<input id="hc_guestNotes" type="text" value="'+hcEsc(hcState.guestNotes)+'"></label>'+
    '</div>'+hbOffersHtml()+hcRequestsHtml()+
    '<h4 style="margin:16px 0 4px">📍 '+t(
      'איתור מקומות לינה — OpenStreetMap (לא חיפוש הזמנות)',
      'Lodging discovery — OpenStreetMap (not a booking search)',
      'اكتشاف أماكن الإقامة — OpenStreetMap (ليس بحث حجز)')+'</h4>'+
    '<p class="sub">'+t(
      'מקומות אמיתיים מתויגים במפה. אין כאן מחיר, זמינות חדרים או אישור — בחירה שומרת בקשת הזמנה בלבד.',
      'Real tagged places on the map. No price, room availability or confirmation here — picking saves a booking request only.',
      'أماكن حقيقية موسومة. لا سعر ولا توفر ولا تأكيد هنا.')+'</p>';
  if(hcState.loading){
    h+='<p class="sub">⏳ '+t('מחפש מלונות אמיתיים ב'+hcEsc(hcState.dest)+'…',
      'Searching real hotels in '+hcEsc(hcState.dest)+'…','جارٍ البحث عن فنادق حقيقية…')+'</p>';
  }else if(hcState.error){
    h+='<p class="sub">⚠️ '+t('החיפוש החי נכשל כרגע','The live search failed right now','فشل البحث الحي الآن')+
      ' ('+hcEsc(hcState.error)+'). '+
      t('נסה שוב בעוד רגע או נסח את היעד אחרת.','Try again in a moment or rephrase the destination.','حاول مجددًا بعد لحظة.')+'</p>';
  }else if(hcState.dest&&hcState.center){
    var list=hcSortList(hcState.hotels);
    h+='<p class="sub">'+list.length+' '+t('מקומות לינה אמיתיים','real lodging places','أماكن إقامة حقيقية')+
      ' · '+t('רדיוס','radius','نطاق')+' '+(hcState.radius/1000)+' '+t('ק״מ','km','كم')+
      ' · '+hcEsc(hcState.center.label||hcState.dest)+' · '+hcEsc(hcState.at)+'</p>';
    var types={};hcState.hotels.forEach(function(x){types[x.type]=(types[x.type]||0)+1;});
    h+='<div class="worldChips">'+
      '<button type="button" class="worldChip'+(!hcState.typeFilter?' on':'')+
      '" onclick="hcSetType(\'\')">'+t('הכול','All','الكل')+' ('+hcState.hotels.length+')</button>'+
      Object.keys(types).map(function(ty){
        var lbl=HC_TYPES[ty]||HC_TYPES.hotel;
        return '<button type="button" class="worldChip'+(hcState.typeFilter===ty?' on':'')+
          '" onclick="hcSetType(\''+ty+'\')">'+t(lbl[0],lbl[1],lbl[2])+' ('+types[ty]+')</button>';
      }).join('')+
      '<button type="button" class="worldChip'+(hcState.sort==='distance'?' on':'')+
      '" onclick="hcSetSort(\'distance\')">'+t('הקרוב ביותר','Nearest','الأقرب')+'</button>'+
      '<button type="button" class="worldChip'+(hcState.sort==='stars'?' on':'')+
      '" onclick="hcSetSort(\'stars\')">'+t('כוכבים','Stars','النجوم')+'</button></div>';
    h+=list.length?list.slice(0,60).map(function(hotel){
        return hcCardHtml(hotel,hcState.hotels.indexOf(hotel));
      }).join('')
      :'<p class="sub">'+t('לא נמצאו מקומות לינה מתויגים ביעד זה ב-OpenStreetMap. נסה עיר קרובה או יעד רחב יותר.',
        'No tagged lodging found for this destination in OpenStreetMap. Try a nearby city or a wider destination.',
        'لم يتم العثور على إقامة موسومة لهذه الوجهة.')+'</p>';
  }
  return h+'</div>';
}
function hcRenderAll(){
  document.querySelectorAll('.hcMount').forEach(function(el){el.innerHTML=hcResultsHtml();});
  var ordersMount=document.getElementById('hcOrdersMount');
  if(ordersMount){
    var reqs=hcRequestsHtml();
    ordersMount.innerHTML=reqs
      ?'<section><div class="worldPanel"><h3>🏨 '+
        t('הזמנות ובקשות מלון','Hotel bookings and requests','حجوزات وطلبات الفنادق')+
        '</h3>'+reqs+'</div></section>':'';
  }
}
function hcSetType(ty){hcState.typeFilter=ty;hcRenderAll();}
function hcSetSort(s){hcState.sort=s;hcRenderAll();}
function hcPick(idx){
  var h=hcState.hotels[idx];if(!h)return;
  hcSyncForm();
  hcRecheck(h).then(function(stillListed){
    if(!stillListed&&typeof toast==='function')
      toast(t('המלון לא הופיע בבדיקה החוזרת — הבקשה נשמרת עם סימון לבדיקה מול הספק',
        'The hotel did not appear in the recheck — the request is saved flagged for provider verification',
        'لم يظهر الفندق في إعادة الفحص'));
    hcPickConfirmed(h,stillListed);
  });
}
function hcPickConfirmed(h,stillListed){
  var dates='';
  if(typeof svState!=='undefined'&&svState.from&&svState.to)
    dates=svState.from+' ← '+svState.to;
  /* vacation component */
  if(typeof svState!=='undefined'&&svState.picks&&svState.picks.hotel){
    svState.picks.hotel.on=true;
    svState.picks.hotel.name=h.name;
    svState.picks.hotel.note=(h.address||hcState.dest)+
      (dates?' · '+dates:'')+' · '+
      t('מחיר ממתין לאימות ספק','price pending provider verification','السعر بانتظار تحقق المزود');
    if(typeof svSave==='function')svSave();
  }
  /* hotel request record with separate statuses */
  var reqs=hcRequests();
  reqs.unshift({id:'HC-'+Date.now().toString(36).toUpperCase(),
    hotel:h.name,dest:hcState.dest,checkin:hcState.checkin,checkout:hcState.checkout,
    rooms:hcState.rooms,adults:hcState.adults,children:hcState.children,
    childAges:hcState.childAges,roomType:hcState.roomType,
    budgetNight:hcState.budgetNight,wantBreakfast:hcState.wantBreakfast,
    wantCancel:hcState.wantCancel,guestName:hcState.guestName,
    guestPhone:hcState.guestPhone,guestEmail:hcState.guestEmail,
    notes:hcState.guestNotes,stillListed:!!stillListed,
    bookingStatus:'pending_provider',paymentStatus:'no_charge',
    providerStatus:t('ממתין לאישור ספק מלונות','Pending hotel provider approval','بانتظار موافقة المزود'),
    cancelStatus:'',at:new Date().toLocaleString()});
  hcSaveRequests(reqs);
  /* global cart as a booking request — no fake confirmation */
  if(typeof worldAddToCart==='function'){
    worldAddToCart({dept:'hotels',n:15,
      he:'מלונות — '+h.name,en:'Hotels — '+h.name},
      {dest:hcState.dest,hotel:h.name,address:h.address,phone:h.phone,
       website:h.website,date:dates,
       notes:t('בקשת הזמנה — ממתין לאישור ספק מלונות ולמחיר מאומת',
         'Booking request — pending hotel provider approval and a verified price',
         'طلب حجز — بانتظار موافقة مزود الفنادق وسعر مؤكد')});
  }
  if(typeof toast==='function')toast('🏨 '+t(
    h.name+' נבחר ונוסף כבקשת הזמנה (ללא חיוב, ממתין לאישור ספק)',
    h.name+' picked and added as a booking request (no charge, pending provider approval)',
    'تم اختيار '+h.name+' كطلب حجز (بدون خصم)'));
  if(typeof svRerender==='function'&&document.getElementById('svHotels'))
    svRerender('svHotels');
  hcRenderAll();
}
function hcNavigate(idx){
  var h=hcState.hotels[idx];if(!h)return;
  /* place search inside DO IT opens live Raider navigation */
  if(typeof hubSearch==='function'){hubSearch(h.name+(hcState.dest?' '+hcState.dest:''));return;}
  if(typeof go==='function')go('raider');
}
/* auto-run inside the vacation flow after a vacation search */
function hcAutoSearch(){
  if(typeof svState!=='undefined'&&svState.dest&&svState.searched){
    if(typeof svPushToProviders==='function')svPushToProviders();
    hcSyncForm();
    hcSearch(svState.dest);
  }
}
/* keep hotel results mounted across re-renders of the host screens */
(function(){
  if(typeof renderWorld==='function'){
    var _hcRenderWorld=renderWorld;
    renderWorld=function(){var r=_hcRenderWorld.apply(this,arguments);hcRenderAll();return r;};
  }
  if(typeof svRerender==='function'){
    var _hcSvRerender=svRerender;
    svRerender=function(id){var r=_hcSvRerender.apply(this,arguments);hcRenderAll();return r;};
  }
})();
/* ---------- hotel booking requests: separate statuses, cancel/change ---------- */
var HC_REQ_KEY='doit.hotel.requests';
function hcRequests(){return (typeof worldLoad==='function')?worldLoad(HC_REQ_KEY,[]):[];}
function hcSaveRequests(r){if(typeof worldSave==='function')worldSave(HC_REQ_KEY,r);}
function hcRequestsHtml(){
  var reqs=hcRequests();
  if(!reqs.length)return '';
  return '<h4 style="margin:14px 0 6px">🏨 '+t('הזמנות ובקשות הלינה שלי','My hotel bookings and requests','حجوزاتي وطلباتي')+
    ' ('+reqs.length+')</h4>'+reqs.map(function(r){
    var quote=r.providerReference?hbState.cancelQuote[r.providerReference]:null;
    var actions='';
    if(r.bookingStatus==='confirmed'&&r.providerReference){
      actions='<button type="button" class="mini" onclick="hbCancelQuote(\''+r.id+'\')">🧾 '+
        t('בדוק דמי ביטול','Check cancellation fee','فحص رسوم الإلغاء')+'</button>'+
        (quote?'<button type="button" class="mini" onclick="hbCancelBooking(\''+r.id+'\')">✕ '+
          t('אשר ביטול ב-Hotelbeds','Confirm Hotelbeds cancellation','تأكيد الإلغاء')+
          ' ('+hbMoney(quote.amount,quote.currency)+')</button>':'');
    }else if(r.bookingStatus==='unknown_verify'){
      actions='<button type="button" class="mini" onclick="hbVerifyRecord(\''+r.id+'\')">🔎 '+
        t('אמת מול Hotelbeds','Verify with Hotelbeds','تحقق من Hotelbeds')+'</button>';
    }else if(r.bookingStatus!=='cancelled'){
      actions='<button type="button" class="mini" onclick="hcChangeRequest(\''+r.id+'\')">✏️ '+
        t('בקש שינוי','Request change','طلب تغيير')+'</button>'+
        '<button type="button" class="mini" onclick="hcCancelRequest(\''+r.id+'\')">✕ '+
        t('בטל בקשה','Cancel request','إلغاء الطلب')+'</button>';
    }
    return '<div class="worldRow"><div class="wrMain"><b>'+hcEsc(r.hotel)+'</b>'+
      '<small>'+hcEsc(r.dest||'')+(r.checkin?' · '+hcEsc(r.checkin)+' ← '+hcEsc(r.checkout):'')+
      ' · '+r.rooms+' '+t('חדרים','rooms','غرف')+' · '+r.adults+' '+t('מבוגרים','adults','بالغون')+
      (r.children?' · '+r.children+' '+t('ילדים','children','أطفال'):'')+'<br>'+
      t('הזמנה','Booking','حجز')+': '+hcEsc(r.bookingStatus)+' · '+
      t('תשלום','Payment','دفع')+': '+hcEsc(r.paymentStatus)+' · '+
      t('ספק','Provider','مزود')+': '+hcEsc(r.providerStatus)+
      (r.providerReference?'<br>'+t('מספר הזמנה אצל הספק','Provider booking reference','رقم الحجز لدى المزود')+
        ': <b>'+hcEsc(r.providerReference)+'</b>':'')+
      (r.clientReference?' · '+t('אסמכתא פנימית','internal reference','مرجع داخلي')+
        ': '+hcEsc(r.clientReference):'')+
      (r.totalNet!=null?' · '+hbMoney(r.totalNet,r.currency):'')+
      (quote?'<br>🧾 '+t('דמי ביטול לפי Hotelbeds','Hotelbeds cancellation fee','رسوم الإلغاء')+
        ': <b>'+hbMoney(quote.amount,quote.currency)+'</b> — '+
        t('ההזמנה עדיין פעילה עד אישור ביטול','booking stays active until you confirm cancellation','الحجز فعال حتى تأكيد الإلغاء'):'')+
      (r.cancelStatus?' · '+t('ביטול','Cancellation','إلغاء')+': '+hcEsc(r.cancelStatus):'')+
      '</small></div>'+
      (actions?'<div class="worldActions" style="margin:0">'+actions+'</div>':'')+
      '</div>';
  }).join('');
}
function hcCancelRequest(id){
  var existing=hcRequests().filter(function(r){return r.id===id;})[0];
  if(existing&&existing.bookingStatus==='confirmed'&&existing.providerReference){
    /* a confirmed Hotelbeds booking is cancelled only through
       Hotelbeds (fee quote first), never by local status edit */
    if(typeof toast==='function')toast(t(
      'זו הזמנה מאושרת ב-Hotelbeds — בטל דרך בדיקת דמי ביטול ואישור ביטול.',
      'This is a confirmed Hotelbeds booking — cancel via the fee quote and cancellation confirmation.',
      'هذا حجز مؤكد — ألغ عبر فحص الرسوم.'));
    return;
  }
  var reqs=hcRequests();
  reqs.forEach(function(r){if(r.id===id){
    r.bookingStatus='cancelled';
    r.cancelStatus=t('בוטל על ידי הלקוח לפני אישור ספק — לא בוצע חיוב, אין החזר נדרש',
      'Cancelled by customer before provider approval — no charge was made, no refund needed',
      'أُلغي قبل موافقة المزود — لا خصم ولا استرداد');
  }});
  hcSaveRequests(reqs);hcRenderAll();
  if(typeof toast==='function')toast(t('הבקשה בוטלה (לא בוצע חיוב)','Request cancelled (no charge was made)','أُلغي الطلب'));
}
function hcChangeRequest(id){
  var existing=hcRequests().filter(function(r){return r.id===id;})[0];
  if(existing&&existing.bookingStatus==='confirmed'&&existing.providerReference){
    if(typeof toast==='function')toast(t(
      'שינוי הזמנה מאושרת מתבצע מול Hotelbeds בלבד וממתין לאישורו — לא שונה דבר מקומית.',
      'Changing a confirmed booking happens only with Hotelbeds approval — nothing was changed locally.',
      'تغيير الحجز المؤكد بموافقة Hotelbeds فقط.'));
    return;
  }
  hcSyncForm();
  var reqs=hcRequests();
  reqs.forEach(function(r){if(r.id===id){
    if(hcState.checkin)r.checkin=hcState.checkin;
    if(hcState.checkout)r.checkout=hcState.checkout;
    r.rooms=hcState.rooms;r.adults=hcState.adults;r.children=hcState.children;
    r.bookingStatus='change_requested';
    r.providerStatus=t('ממתין לאישור ספק מלונות','Pending hotel provider approval','بانتظار موافقة المزود');
  }});
  hcSaveRequests(reqs);hcRenderAll();
  if(typeof toast==='function')toast(t('בקשת השינוי נשמרה וממתינה לאישור ספק','Change request saved, pending provider approval','حُفظ طلب التغيير'));
}
/* recheck before pick: re-query the live source and confirm the
   lodging is still listed; price/availability recheck activates
   only with a connected hotel provider. */
function hcRecheck(h){
  if(!hcState.center)return Promise.resolve(true);
  return overpassQueryRetry(hcQuery(hcState.center.lat,hcState.center.lng,hcState.radius||10000),20000)
    .then(function(r){
      var list=hcParse(r&&r.data&&r.data.elements,hcState.center);
      return list.some(function(x){return x.id===h.id;});
    }).catch(function(){return true;});
}
/* hotel provider administration block (world admin) */
function hcAdminHtml(){
  var reqs=hcRequests();
  return '<div class="card" style="margin-top:16px"><h3 style="margin-top:0">🏨 '+
    t('HOTEL CONNECT — ניהול ספקי מלונות','HOTEL CONNECT — hotel provider admin','HOTEL CONNECT — إدارة مزودي الفنادق')+'</h3>'+
    HC_PROVIDERS.map(function(p){
      return '<div class="kv"><span>'+hcEsc(p.name)+'</span><b>'+hcEsc(p.status)+
        ' · '+t('חיפוש','search','بحث')+' '+(p.search?'✓':'—')+
        ' · '+t('מחירים','prices','أسعار')+' '+(p.prices?'✓':'—')+
        ' · '+t('זמינות','availability','توفر')+' '+(p.availability?'✓':'—')+
        ' · '+t('הזמנה','booking','حجز')+' '+(p.booking?'✓':'—')+
        ' · '+t('ביטול','cancel','إلغاء')+' '+(p.cancel?'✓':'—')+'</b></div>';
    }).join('')+
    '<div class="kv"><span>'+t('בקשות לינה','Lodging requests','طلبات إقامة')+'</span><b>'+reqs.length+
    ' · '+t('ממתינות','pending','قيد الانتظار')+' '+
    reqs.filter(function(r){return r.bookingStatus==='pending_provider';}).length+
    ' · '+t('מאושרות Hotelbeds','Hotelbeds confirmed','مؤكدة')+' '+
    reqs.filter(function(r){return r.bookingStatus==='confirmed';}).length+
    ' · '+t('בוטלו','cancelled','ملغاة')+' '+
    reqs.filter(function(r){return r.bookingStatus==='cancelled';}).length+'</b></div>'+
    '<div class="kv"><span>Hotelbeds Adapter (do-it-hotelbeds)</span><b>'+
    (hbState.verified?t('מחובר ונבדק','connected and verified','متصل')+' · '+
      hcEsc(hbState.caps?hbState.caps.environment:'')
      :t('מוכן בקוד — ממתין למפתחות ולפריסה','ready in code — waiting for keys and deployment','جاهز في الكود'))+
    '</b></div>'+
    '<p class="sub">'+t(
      'פעולות המתאם בשרת: תוכן מלונות ופרטים, זמינות, הצעות חדרים, בדיקת מחיר חוזרת, יצירת הזמנה, אישור, פרטי הזמנה, אימות לפי אסמכתא, הצעת ביטול וביטול. מפתחות ב-Secrets בלבד, Sandbox/Production מופרדים, הזמנות כבויות כברירת מחדל, אישור רק מ-Hotelbeds.',
      'Server adapter actions: hotel content/details, availability, room offers, price recheck, booking creation, confirmation, booking details, lookup, cancellation quote and cancellation. Keys in Secrets only, sandbox/production separated, booking off by default, confirmation only from Hotelbeds.',
      'إجراءات المحول على الخادم: المحتوى، التوفر، العروض، إعادة فحص السعر، الحجز، التأكيد، التفاصيل، الإلغاء.')+'</p>'+
    (hbState.probeError?'<p class="sub">⚠️ '+hcEsc(hbState.probeError)+'</p>':'')+
    '<div class="worldActions">'+
    '<button type="button" class="mini" onclick="hbProbe()">🔌 '+
    t('בדוק חיבור Hotelbeds','Check Hotelbeds connection','فحص الاتصال')+'</button>'+
    '<a class="mini" style="text-decoration:none;display:inline-flex;align-items:center" '+
    'href="https://developer.hotelbeds.com/documentation/getting-started/" '+
    'target="_blank" rel="noopener">🌐 '+
    t('רישום מפתח Hotelbeds','Hotelbeds key registration','تسجيل مفتاح Hotelbeds')+'</a></div>'+
    '<p class="sub">'+t(
      'בדיקות Sandbox ממתינות למפתח בדיקות: סטטוס, תוכן, זמינות, בדיקת מחיר, הזמנה, אישור, פרטים, ביטול. עד אז אין הכנסות או עסקאות מלונות ואין ספק מוצג כמחובר.',
      'Sandbox tests wait for a test key: status, content, availability, price recheck, booking, confirmation, details, cancellation. Until then no hotel revenue/transactions and no provider is shown connected.',
      'اختبارات Sandbox بانتظار مفتاح اختبار.')+'</p></div>';
}
(function(){
  if(typeof renderWorldAdmin==='function'){
    var _hcAdmin=renderWorldAdmin;
    renderWorldAdmin=function(){
      var r=_hcAdmin.apply(this,arguments);
      var root=document.getElementById('worldAdmin');
      if(root&&!document.getElementById('hcAdminBlock')){
        var d=document.createElement('div');d.id='hcAdminBlock';
        d.innerHTML=hcAdminHtml();root.appendChild(d);
      }
      return r;
    };
  }
})();
