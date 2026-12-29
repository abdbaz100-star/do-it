/* ===== HOTEL CONNECT (29.12.2026) =====
   Real hotel discovery connected to live open sources, inside the
   existing DO IT (vacation center + WORLD/MOVE hotels departments).
   - Destination is geocoded with the existing Nominatim provider
     (Open-Meteo fallback), then real lodging places are fetched live
     from OpenStreetMap via the existing Overpass mirror layer:
     tourism=hotel|hostel|guest_house|apartment|resort|motel|chalet.
   - Every card shows only real tagged data: name, lodging type,
     stars (only when tagged), address, phone, website, distance
     from the destination centre. Missing fields say "not available".
   - Prices, room availability and booking confirmation are NOT
     invented: they stay Pending Integration until a hotel provider
     agreement + API test succeed (Hotelbeds / Expedia / Booking).
     Picking a hotel adds it to the vacation plan / global cart as a
     booking REQUEST with separate order/payment/provider statuses.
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
  guestName:'',guestPhone:'',guestEmail:'',roomType:'standard',guestNotes:''};
/* provider normalization layer: every hotel source is normalized to
   one record shape (hcParse) and carries an honest connection state.
   Prices/availability/confirmation activate only after agreement +
   API test; until then picks are booking requests. */
var HC_PROVIDERS=[
 {id:'osm',name:'OpenStreetMap / Overpass',status:'configured',
  search:true,prices:false,availability:false,booking:false,cancel:false},
 {id:'hotelbeds',name:'Hotelbeds',status:'candidate',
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
  ['checkin','checkout','childAges','budgetNight','guestName','guestPhone','guestEmail','guestNotes']
    .forEach(function(k){var v=g('hc_'+k);if(v!=null)hcState[k]=v;});
  ['rooms','adults','children','starsMin'].forEach(function(k){
    var v=g('hc_'+k);if(v!=null&&v!=='')hcState[k]=parseInt(v,10)||0;});
  var rt=g('hc_roomType');if(rt)hcState.roomType=rt;
  ['wantBreakfast','wantCancel','wantWifi','wantParking','wantPool'].forEach(function(k){
    var e=document.getElementById('hc_'+k);if(e)hcState[k]=!!e.checked;});
  /* vacation form values flow in when present */
  if(typeof svState!=='undefined'){
    if(!hcState.checkin&&svState.from)hcState.checkin=svState.from;
    if(!hcState.checkout&&svState.to)hcState.checkout=svState.to;
    if(svState.rooms)hcState.rooms=svState.rooms;
    if(svState.adults)hcState.adults=svState.adults;
    if(svState.children!=null)hcState.children=svState.children;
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
function hcResultsHtml(){
  var h='<div class="worldPanel" style="margin-top:10px"><h3>🏨 '+
    t('HOTEL CONNECT — מלונות אמיתיים','HOTEL CONNECT — real hotels','HOTEL CONNECT — فنادق حقيقية')+'</h3>';
  h+='<p class="sub" style="margin:0">'+t(
    'חיפוש חי ב-OpenStreetMap לפי היעד: שמות, כתובות, טלפונים ומרחק אמיתיים. מחירים, זמינות חדרים ואישור הזמנה יופעלו רק אחרי הסכם ובדיקת API עם ספק מלונות — עד אז הבחירה נשלחת כבקשת הזמנה.',
    'Live OpenStreetMap search by destination: real names, addresses, phones and distances. Prices, room availability and booking confirmation activate only after a hotel provider agreement and API test — until then a pick is sent as a booking request.',
    'بحث حي في OpenStreetMap حسب الوجهة: أسماء وعناوين وهواتف ومسافات حقيقية. الأسعار وتأكيد الحجز بعد اتفاقية مزود فقط.')+'</p>';
  h+='<div class="worldSearch"><input id="hcDest" type="search" value="'+hcEsc(hcState.dest)+
    '" placeholder="'+t('יעד: עיר, אזור או כתובת…','Destination: city, area or address…','الوجهة: مدينة أو منطقة…')+
    '" onkeydown="if(event.key===\'Enter\'){event.preventDefault();hcSyncForm();hcSearch(document.getElementById(\'hcDest\').value);}">'+
    '<button type="button" class="bigbtn" onclick="hcSearch(document.getElementById(\'hcDest\').value)">🔎 '+
    t('חפש מלונות','Search hotels','ابحث عن فنادق')+'</button></div>';
  var nights=hcNights();
  h+='<div class="worldForm">'+
    '<label>'+t('צ׳ק-אין','Check-in','تسجيل الوصول')+'<input id="hc_checkin" type="date" value="'+hcEsc(hcState.checkin)+'"></label>'+
    '<label>'+t('צ׳ק-אאוט','Check-out','تسجيل المغادرة')+'<input id="hc_checkout" type="date" value="'+hcEsc(hcState.checkout)+'"></label>'+
    '<label>'+t('חדרים','Rooms','غرف')+'<input id="hc_rooms" type="number" min="1" max="10" value="'+hcState.rooms+'"></label>'+
    '<label>'+t('מבוגרים','Adults','بالغون')+'<input id="hc_adults" type="number" min="1" max="20" value="'+hcState.adults+'"></label>'+
    '<label>'+t('ילדים','Children','أطفال')+'<input id="hc_children" type="number" min="0" max="10" value="'+hcState.children+'"></label>'+
    '<label>'+t('גילאי ילדים','Child ages','أعمار الأطفال')+'<input id="hc_childAges" type="text" placeholder="5, 8" value="'+hcEsc(hcState.childAges)+'"></label>'+
    '<label>'+t('כוכבים מינימום','Minimum stars','الحد الأدنى للنجوم')+'<select id="hc_starsMin">'+
      [0,2,3,4,5].map(function(n){return '<option value="'+n+'"'+(hcState.starsMin===n?' selected':'')+'>'+(n?n+'★':t('הכול','Any','الكل'))+'</option>';}).join('')+'</select></label>'+
    '<label>'+t('תקציב ללילה','Budget per night','ميزانية الليلة')+'<input id="hc_budgetNight" type="number" min="0" placeholder="₪" value="'+hcEsc(hcState.budgetNight)+'"></label>'+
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
    '<label>'+t('שם אורח','Guest name','اسم الضيف')+'<input id="hc_guestName" type="text" value="'+hcEsc(hcState.guestName)+'"></label>'+
    '<label>'+t('טלפון','Phone','هاتف')+'<input id="hc_guestPhone" type="tel" value="'+hcEsc(hcState.guestPhone)+'"></label>'+
    '<label>'+t('אימייל','Email','بريد إلكتروني')+'<input id="hc_guestEmail" type="email" value="'+hcEsc(hcState.guestEmail)+'"></label>'+
    '<label>'+t('הערות','Notes','ملاحظات')+'<input id="hc_guestNotes" type="text" value="'+hcEsc(hcState.guestNotes)+'"></label>'+
    '</div>'+hcRequestsHtml();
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
  if(typeof svState!=='undefined'&&svState.dest&&svState.searched)
    hcSearch(svState.dest);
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
  return '<h4 style="margin:14px 0 6px">🏨 '+t('בקשות הלינה שלי','My lodging requests','طلبات الإقامة')+
    ' ('+reqs.length+')</h4>'+reqs.map(function(r){
    return '<div class="worldRow"><div class="wrMain"><b>'+hcEsc(r.hotel)+'</b>'+
      '<small>'+hcEsc(r.dest)+(r.checkin?' · '+hcEsc(r.checkin)+' ← '+hcEsc(r.checkout):'')+
      ' · '+r.rooms+' '+t('חדרים','rooms','غرف')+' · '+r.adults+' '+t('מבוגרים','adults','بالغون')+
      (r.children?' · '+r.children+' '+t('ילדים','children','أطفال'):'')+'<br>'+
      t('הזמנה','Booking','حجز')+': '+hcEsc(r.bookingStatus)+' · '+
      t('תשלום','Payment','دفع')+': '+hcEsc(r.paymentStatus)+' · '+
      t('ספק','Provider','مزود')+': '+hcEsc(r.providerStatus)+
      (r.cancelStatus?' · '+t('ביטול','Cancellation','إلغاء')+': '+hcEsc(r.cancelStatus):'')+
      '</small></div>'+
      (r.bookingStatus==='cancelled'?'':'<div class="worldActions" style="margin:0">'+
      '<button type="button" class="mini" onclick="hcChangeRequest(\''+r.id+'\')">✏️ '+
      t('בקש שינוי','Request change','طلب تغيير')+'</button>'+
      '<button type="button" class="mini" onclick="hcCancelRequest(\''+r.id+'\')">✕ '+
      t('בטל בקשה','Cancel request','إلغاء الطلب')+'</button></div>')+
      '</div>';
  }).join('');
}
function hcCancelRequest(id){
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
    ' · '+t('בוטלו','cancelled','ملغاة')+' '+
    reqs.filter(function(r){return r.bookingStatus==='cancelled';}).length+'</b></div>'+
    '<p class="sub">'+t('אין הכנסות או עסקאות מלונות — שום ספק מלונות לא מחובר עדיין.',
      'No hotel revenue or transactions — no hotel provider is connected yet.',
      'لا إيرادات فنادق — لا مزود متصل بعد.')+'</p></div>';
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
