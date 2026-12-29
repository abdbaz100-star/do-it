/* Global business search: GPS/city/address/category/name. Sources are
   the on-device seed, Supabase server search (Geoapify/Foursquare/
   Overpass behind it) and Photon for global name/address discovery.
   Client rate limiting, in-flight dedupe and a short cache prevent
   request bursts; every row keeps its real source label. */
function frRateCall(key,minMs,fn){
  var now=Date.now(),hit=frRate.cache[key];
  if(hit&&now-hit.at<5*60*1000)return Promise.resolve(hit.data);
  if(frRate.active[key])return frRate.active[key];
  var wait=Math.max(0,(frRate.last[key]||0)+minMs-now);
  var p=new Promise(function(resolve){setTimeout(resolve,wait);})
    .then(function(){frRate.last[key]=Date.now();return fn();})
    .then(function(data){frRate.cache[key]={at:Date.now(),data:data};return data;});
  frRate.active[key]=p;
  p.then(function(){delete frRate.active[key];},
         function(){delete frRate.active[key];});
  return p;
}
function frBizKey(b){
  var lat=Number(b.lat),lng=Number(b.lng!=null?b.lng:b.lon);
  return frNormName(b.name)+'|'+
   (isFinite(lat)?lat.toFixed(3):'')+'|'+(isFinite(lng)?lng.toFixed(3):'');
}
function frDedupeBiz(list){
  var seen={},out=[];
  (list||[]).forEach(function(b){
    if(!b||!String(b.name||'').trim())return;
    var k=frBizKey(b),prev=seen[k];
    if(prev){
      ['address','phone','website','hours','city','country','category'].forEach(function(f){
        if(!prev[f]&&b[f])prev[f]=b[f];});
      if(prev.source&&b.source&&prev.source.indexOf(b.source)===-1)
        prev.source+=' + '+b.source;
      return;
    }
    seen[k]=b;out.push(b);
  });
  return out;
}
function frLocalBizSearch(q,category,center,radiusKm){
  var terms=frNormName(q+' '+category).split(' ').filter(Boolean);
  var rows=(typeof BIZDB!=='undefined'?BIZDB:[]).map(function(b){
    var hay=frNormName([b.name,b.address,b.city,b.country,b.category,
      (b.services||[]).join(' ')].join(' '));
    var score=terms.reduce(function(a,w){return a+(hay.indexOf(w)>-1?1:0);},0);
    var dist=(center&&b.lat!=null&&b.lng!=null)?
      haversine(center.lat,center.lng,b.lat,b.lng):null;
    return {b:b,score:score,dist:dist};
  }).filter(function(x){
    if(terms.length&&x.score===0)return false;
    if(center&&radiusKm&&x.dist!=null&&x.dist>radiusKm*1000)return false;
    return true;
  }).sort(function(a,b){
    return b.score-a.score||
      ((a.dist==null?1e18:a.dist)-(b.dist==null?1e18:b.dist));
  }).slice(0,40);
  return rows.map(function(x){
    var b=x.b;
    return {name:b.name,address:b.address||'',phone:b.phone||'',
      website:b.website||'',hours:b.hours||'',city:b.city||'',
      country:b.country||'',category:b.category||'',lat:b.lat,lng:b.lng,
      dist:x.dist,source:b.source||'DO IT database (OpenStreetMap ODbL)'};
  });
}
function frGeocode(text){
  var url='https://photon.komoot.io/api/?limit=1&q='+encodeURIComponent(text);
  return frRateCall('geocode:'+frNormName(text),700,function(){
    return fetchJson(url,{headers:{'Accept':'application/json'}},14000);
  }).then(function(d){
    var f=d&&d.features&&d.features[0];
    if(!f||!f.geometry)return null;
    var p=f.properties||{};
    return {lat:f.geometry.coordinates[1],lng:f.geometry.coordinates[0],
      label:[p.name,p.city,p.state,p.country].filter(Boolean).join(', '),
      source:'Photon (OpenStreetMap)'};
  });
}
function frPhotonBizSearch(q,center){
  var url='https://photon.komoot.io/api/?limit=20'+
    (center?'&lat='+center.lat+'&lon='+center.lng:'')+
    '&q='+encodeURIComponent(q);
  return frRateCall('photon:'+frNormName(q)+'@'+
    (center?center.lat.toFixed(3)+','+center.lng.toFixed(3):'global'),700,
    function(){return fetchJson(url,{headers:{'Accept':'application/json'}},14000);})
  .then(function(d){
    return ((d&&d.features)||[]).filter(function(f){
      return f.geometry&&f.properties&&f.properties.name;
    }).map(function(f){
      var p=f.properties,lat=f.geometry.coordinates[1],lng=f.geometry.coordinates[0];
      return {name:p.name,address:[p.street,p.housenumber].filter(Boolean).join(' '),
        phone:'',website:'',hours:'',city:p.city||p.town||p.village||'',
        country:p.country||'',category:p.osm_value||'',lat:lat,lng:lng,
        dist:center?haversine(center.lat,center.lng,lat,lng):null,
        source:'Photon (OpenStreetMap live)'};
    });
  });
}
function frServerBizSearch(q,center){
  if(!center||typeof supabasePost!=='function')return Promise.resolve([]);
  var key='server:'+frNormName(q)+'@'+center.lat.toFixed(3)+','+center.lng.toFixed(3);
  return frRateCall(key,1200,function(){
    return supabasePost({query:q,lat:center.lat,lon:center.lng,
      type:'',lang:lang},30000);
  }).then(function(d){
    frProbeState.search={at:new Date().toLocaleString(),
      providers:d.providers||null,count:(d.results||[]).length};
    return (d.results||[]).map(function(r){
      var lat=parseFloat(r.lat),lng=parseFloat(r.lon);
      return {name:r.name,address:r.address||'',phone:r.phone||'',
        website:r.website||'',hours:r.hours||'',city:r.city||'',
        country:r.country||'',category:r.category||'',lat:lat,lng:lng,
        dist:(typeof r.distance_m==='number'?r.distance_m:
          haversine(center.lat,center.lng,lat,lng)),
        source:'Supabase · '+(r.source||'Geoapify/Foursquare/Overpass')+' (live)'};
    }).filter(function(b){return b.name&&isFinite(b.lat)&&isFinite(b.lng);});
  });
}
function frUseGps(){
  var out=$('frGlobalOut');
  if(!navigator.geolocation){
    if(out)out.innerHTML='<div class="note">'+
      t('GPS לא נתמך במכשיר/מסגרת זו. כתוב עיר או כתובת.',
        'GPS is not supported in this device/frame. Enter a city or address.')+'</div>';
    return;
  }
  if(out)out.innerHTML='<div class="note"><span class="spin"></span>'+
    t('מבקש מיקום GPS…','Requesting GPS location…')+'</div>';
  navigator.geolocation.getCurrentPosition(function(pos){
    var center={lat:pos.coords.latitude,lng:pos.coords.longitude,
      label:t('המיקום שלי (GPS)','My location (GPS)'),source:'GPS'};
    if(typeof setUserLoc==='function')
      setUserLoc({lat:center.lat,lng:center.lng,label:center.label,
        source:'gps',accuracy:pos.coords.accuracy||null});
    frGlobalState.center=center;
    var city=$('frBizCity');if(city)city.value='';
    if(out)out.innerHTML='<div class="note">✅ '+
      t('GPS נקלט. עכשיו חפש שם עסק או קטגוריה.',
        'GPS received. Now search a business name or category.')+'</div>';
  },function(err){
    if(out)out.innerHTML='<div class="note">⚠️ '+
      t('GPS לא אושר או לא זמין במסגרת זו. זה לא מונע חיפוש: כתוב עיר/כתובת בכל העולם.',
        'GPS was denied or is unavailable in this frame. Search still works: enter any city/address worldwide.')+
      ' <span class="sub">('+frEsc(err&&err.message||'')+')</span></div>';
  },{enableHighAccuracy:true,timeout:12000,maximumAge:60000});
}
function frGlobalSearch(){
  if(frGlobalState.running)return;
  var q=(($('frBizQ')||{}).value||'').trim();
  var category=(($('frBizCat')||{}).value||'').trim();
  var place=(($('frBizCity')||{}).value||'').trim();
  var radiusKm=parseFloat((($('frBizRadius')||{}).value||'25'))||25;
  var query=[q,category].filter(Boolean).join(' ').trim();
  var out=$('frGlobalOut');
  if(!query&&!place){
    toast(t('כתוב שם עסק, קטגוריה, עיר או כתובת',
      'Enter a business name, category, city or address'));return;
  }
  if(typeof loadBizDbSeed==='function')loadBizDbSeed();
  frGlobalState.running=true;frGlobalState.query=query||place;
  if(out)out.innerHTML='<div class="note"><span class="spin"></span>'+
    t('מחפש במקורות אמיתיים במקביל…','Searching real sources in parallel…')+'</div>';
  var centerPromise=place?frGeocode(place).catch(function(){return null;}):
    Promise.resolve(frGlobalState.center||
      (typeof userLoc!=='undefined'&&userLoc?
        {lat:userLoc.lat,lng:userLoc.lng,label:userLoc.label||'',source:'saved location'}:null));
  centerPromise.then(function(center){
    frGlobalState.center=center;
    var jobs=[
      Promise.resolve({name:'DO IT database',rows:frLocalBizSearch(q,category,center,radiusKm)}),
      frPhotonBizSearch(query||place,center)
        .then(function(rows){return{name:'Photon',rows:rows};})
        .catch(function(e){return{name:'Photon',rows:[],error:String(e&&e.message||e)};}),
      (center?frServerBizSearch(query||place,center):
        Promise.reject(new Error(t('דולג — אין מרכז חיפוש','skipped — no search center'))))
        .then(function(rows){return{name:'Supabase server',rows:rows};})
        .catch(function(e){return{name:'Supabase server',rows:[],
          error:String(e&&e.message||e)};})
    ];
    return Promise.all(jobs).then(function(parts){
      var rows=frDedupeBiz(parts.reduce(function(a,p){return a.concat(p.rows);},[]));
      if(center&&radiusKm)rows=rows.filter(function(b){
        return b.dist==null||b.dist<=radiusKm*1000;});
      rows.sort(function(a,b){
        return (a.dist==null?1e18:a.dist)-(b.dist==null?1e18:b.dist);});
      frGlobalState.rows=rows.slice(0,60);
      frGlobalState.errors=parts.filter(function(p){return p.error;})
        .map(function(p){return p.name+': '+p.error;});
      frGlobalState.at=new Date().toLocaleString();
      frGlobalState.running=false;
      frRenderGlobalResults(parts,center);
    });
  }).catch(function(e){
    frGlobalState.running=false;
    if(out)out.innerHTML='<div class="note">⚠️ '+
      t('החיפוש נכשל. נסה שוב או שנה עיר/כתובת.','Search failed. Retry or change city/address.')+
      '<br><span class="sub">'+frEsc(e&&e.message||e)+'</span></div>';
  });
}
function frRenderGlobalResults(parts,center){
  var out=$('frGlobalOut');if(!out)return;
  var rows=frGlobalState.rows;
  var head='<p class="sub">'+t('מרכז חיפוש: ','Search center: ')+
    '<b>'+frEsc(center?(center.label||center.lat.toFixed(4)+', '+center.lng.toFixed(4)):
      t('ללא מרכז — חיפוש שם עולמי','No center — global name search'))+'</b>'+
    ' · '+frEsc(frGlobalState.at)+'<br>'+
    parts.map(function(p){return frEsc(p.name)+': '+p.rows.length+
      (p.error?' ⚠️':' ✓');}).join(' · ')+
    (frGlobalState.errors.length?'<br>'+frGlobalState.errors.map(frEsc).join('<br>'):'')+
    '</p>';
  if(!rows.length){
    out.innerHTML=head+'<div class="empty">'+
      t('לא נמצאו עסקים אמיתיים במקורות שחזרו. לא הומצאה תוצאה. נסה שם אחר, קטגוריה רחבה או רדיוס גדול.',
        'No real businesses were returned by the sources. Nothing was invented. Try another name, broader category or larger radius.')+'</div>';
    return;
  }
  out.innerHTML=head+rows.map(function(b,i){
    var dist=b.dist==null?'':(b.dist<1000?Math.round(b.dist)+' מ׳':
      (b.dist/1000).toFixed(1)+' ק״מ');
    return '<div class="kv" style="align-items:flex-start;flex-wrap:wrap;gap:8px">'+
     '<span style="flex:1;min-width:200px"><b>'+frEsc(b.name)+'</b>'+
     '<br><span class="sub">'+
     frEsc([b.category,b.address,b.city,b.country].filter(Boolean).join(' · ')||
       t('כתובת לא זמינה מהמקור','Address unavailable from source'))+
     '<br>'+t('מקור: ','Source: ')+frEsc(b.source)+
     (b.phone?' · '+frEsc(b.phone):' · '+t('טלפון לא זמין','phone unavailable'))+
     (b.hours?' · '+frEsc(b.hours):'')+'</span></span>'+
     '<span style="text-align:end"><b>'+frEsc(dist)+'</b>'+
     '<span class="bizActions" style="margin:6px 0 0">'+
     '<button type="button" class="mini" onclick="frGlobalOrder('+i+')">'+
       t('בקשת הזמנה','Booking request')+'</button></span></span></div>';
  }).join('');
}
function frGlobalOrder(i){
  var b=frGlobalState.rows[i];if(!b)return;
  var service=frGlobalState.query||b.category||b.name;
  var type=(typeof ubClassify==='function')?ubClassify(service,b.category):'pro';
  ubOpenBooking(service,type,'',b.name,'');
}
function frBizStats(){
  var countries={},missingPhone=0,missingAddress=0,missingCity=0;
  (typeof BIZDB!=='undefined'?BIZDB:[]).forEach(function(b){
    if(b.country)countries[b.country]=(countries[b.country]||0)+1;
    if(!b.phone)missingPhone++;
    if(!b.address)missingAddress++;
    if(!b.city)missingCity++;
  });
  return {loaded:(typeof BIZDB!=='undefined'?BIZDB.length:0),
    countries:countries,missingPhone:missingPhone,
    missingAddress:missingAddress,missingCity:missingCity,
    seed:(typeof dbSeedState!=='undefined'?dbSeedState:{})};
}
function frGlobalHtml(){
  var s=frBizStats(),seed=s.seed||{};
  var countryText=Object.keys(s.countries).sort(function(a,b){
    return s.countries[b]-s.countries[a];}).map(function(k){
      return k+' '+s.countries[k];}).join(' · ');
  return frCard('🌍 '+t('מאגר וחיפוש עסקים בינלאומי',
      'International business database & search'),
    frKv(t('קובץ בסיס','Seed file'),
      seed.fileCount?seed.fileCount+' '+t('רשומות','records'):
        t('נטען בפתיחת המאגר/החיפוש','loads when opening database/search'))+
    frKv(t('במכשיר אחרי מיזוג כפילויות','On device after dedupe'),s.loaded)+
    frKv(t('מוזגו / דולגו','Merged / skipped'),
      (seed.merged||0)+' / '+(seed.skipped||0))+
    frKv(t('מדינות במכשיר אחרי מיזוג','Countries on device after dedupe'),
      countryText||t('הבסיס עוד לא נטען','Seed not loaded yet'))+
    frKv(t('חסר טלפון / כתובת / עיר','Missing phone / address / city'),
      s.missingPhone+' / '+s.missingAddress+' / '+s.missingCity)+
    '<p class="sub">'+t('הבסיס המקומי הוא ישראל והאזור מ-OpenStreetMap (ODbL), לא כל העולם. חיפוש חי מרחיב לכל עיר/כתובת בעולם דרך שרת DO IT ו-Photon, עם מקור לכל תוצאה.',
      'The local seed covers Israel and region from OpenStreetMap (ODbL), not the whole world. Live search extends to any city/address worldwide via the DO IT server and Photon, with a source per result.')+'</p>'+
    '<div class="grid g2">'+
    '<div class="field"><label>'+t('שם עסק','Business name')+'</label>'+
      '<input id="frBizQ" placeholder="'+t('למשל: בית מרקחת','e.g. pharmacy')+'"></div>'+
    '<div class="field"><label>'+t('קטגוריה','Category')+'</label>'+
      '<input id="frBizCat" placeholder="'+t('מסעדה, מוסך, רופא…','restaurant, garage, doctor…')+'"></div>'+
    '<div class="field"><label>'+t('עיר / כתובת בכל העולם','City / address worldwide')+'</label>'+
      '<input id="frBizCity" placeholder="'+t('דובאי, לונדון, ניו יורק…','Dubai, London, New York…')+'"></div>'+
    '<div class="field"><label>'+t('רדיוס','Radius')+'</label><select id="frBizRadius">'+
      '<option value="5">5 ק״מ</option><option value="10">10 ק״מ</option>'+
      '<option value="25" selected>25 ק״מ</option><option value="50">50 ק״מ</option>'+
      '<option value="200">200 ק״מ</option></select></div></div>'+
    '<div class="bizActions" style="margin-top:10px">'+
    '<button type="button" class="mini" onclick="frGlobalSearch()">🔎 '+
      t('חפש בעולם','Search worldwide')+'</button>'+
    '<button type="button" onclick="frUseGps()">📍 GPS</button>'+
    '<button type="button" onclick="go(\'bizdb\');loadBizDbSeed()">🗄️ '+
      t('מאגר עסקים','Business database')+'</button></div>'+
    '<div id="frGlobalOut" style="margin-top:10px"></div>');
}
function frAiParse(q){
  q=String(q||'').trim();
  var qn=normalizeSearch(q);
  var intent=(typeof detectIntent==='function')?detectIntent(q):null;
  /* same central classifier as every DO IT search entry */
  var reqKind=(typeof classifyRequest==='function')?classifyRequest(q):null;
  if(reqKind&&reqKind.kind!=='unknown')
    intent={title:[{product:'מוצר לקנייה ← מרכז הקניות',flight:'טיסה ← חיפוש טיסות',navigation:'מסלול נסיעה ← ניווט',place:'מקום ← ניווט',lodging:'מלון ← חיפוש לינה',restaurant:'מסעדה ← חיפוש מסעדות',business:'עסק/בעל מקצוע ← חיפוש עסקים'}[reqKind.kind]||reqKind.kind],cat:reqKind.center||''};
  var services=[];
  try{
    var found=(typeof searchServices==='function')?searchServices(q,'',null):null;
    services=((found&&found.list)||[]).slice(0,5).map(function(x){
      return x.s?x.s.he:String(x);});
  }catch(e){}
  var budget=(q.match(/(?:עד|תקציב|budget|up to)\s*([0-9][0-9,]*)/i)||[])[1]||'';
  var qty=(q.match(/([0-9]+)\s*(?:אנשים|אורחים|נוסעים|people|guests|travelers)/i)||[])[1]||'';
  var when='';
  try{
    var w=(typeof parseWhen==='function')?parseWhen(q):null;
    if(w)when=w.labelHe||w.dayHe||w.text||'';
  }catch(e){}
  var urgency=/דחוף|מיד|חירום|urgent|emergency|asap|عاجل|طارئ/i.test(q);
  var complex=/וגם|אחר כך|ואז|בנוסף|and then|also|ثم|أيضا/i.test(q);
  var missing=[];
  if(!intent&&!services.length)missing.push(t('איזה שירות בדיוק?','Which exact service?'));
  if(!/ב[א-ת]{2,}|in [a-z]|near|ליד|قرب/i.test(q)&&
     !(typeof userLoc!=='undefined'&&userLoc))
    missing.push(t('באיזו עיר/כתובת?','Which city/address?'));
  if(!when)missing.push(t('מתי צריך את זה?','When is it needed?'));
  return {q:q,intent:intent?(intent.title?intent.title[0]:intent.cat):'',
    services:services,budget:budget,qty:qty,when:when,urgency:urgency,
    complex:complex,missing:missing,
    language:/[\u0590-\u05FF]/.test(q)?'עברית':
      /[\u0600-\u06FF]/.test(q)?'العربية':'English'};
}
function frAiRun(){
  var q=(($('frAiQ')||{}).value||'').trim(),out=$('frAiOut');
  if(!q){toast(t('כתוב בקשה חופשית','Write a free-text request'));return;}
  var a=frAiParse(q);
  if(out)out.innerHTML=
    frKv(t('שפה','Language'),frEsc(a.language))+
    frKv(t('כוונה','Intent'),frEsc(a.intent||t('לא זוהתה בוודאות','Not identified with certainty')))+
    frKv(t('שירותים מתאימים','Matching services'),
      a.services.length?a.services.map(frEsc).join(' · '):
        t('אין התאמה בטוחה','No confident match'))+
    frKv(t('מועד / תקציב / כמות','When / budget / quantity'),
      frEsc([a.when,a.budget,a.qty].filter(Boolean).join(' · ')||
        t('לא צוין','Not stated')))+
    frKv(t('דחיפות / בקשה מורכבת','Urgency / complex request'),
      (a.urgency?t('דחוף','Urgent'):t('רגיל','Normal'))+' · '+
      (a.complex?t('מורכבת','Complex'):t('פשוטה','Simple')))+
    (a.missing.length?'<div class="note">❓ '+
      t('שאלות ממוקדות: ','Focused questions: ')+
      a.missing.map(frEsc).join(' · ')+'</div>':'')+
    '<div class="bizActions" style="margin-top:10px">'+
    '<button type="button" class="mini" onclick="frAiSearch()">🔎 '+
      t('חפש תוצאות אמיתיות','Search real results')+'</button></div>';
}
function frAiSearch(){
  var q=(($('frAiQ')||{}).value||'').trim();if(!q)return;
  var ask=$('ask');if(ask)ask.value=q;
  go('home');if(typeof doIt==='function')doIt();
}
function frAiHtml(){
  var ext=(typeof aiServerStatus!=='undefined'&&aiServerStatus.state==='ok')?
    frStateLabel('tested'):frStateLabel('unknown');
  return frCard('✦ '+t('AI — הבנת בקשות בעברית, ערבית ואנגלית',
      'AI — request understanding in Hebrew, Arabic and English'),
    frKv(t('מנגנון מקומי','Local engine'),frStateLabel('tested'))+
    frKv(t('AI חיצוני דרך שרת','External AI via server'),ext)+
    '<p class="sub">'+t('המקומי מסווג כוונה, שירות, מועד, תקציב, כמות ודחיפות ושואל רק על פרט חסר. חיבור AI חיצוני יופעל רק דרך שרת מאובטח ומפתח מורשה; אם אינו עונה, המקומי ממשיך.',
      'Local classification covers intent, service, timing, budget, quantity and urgency, asking only for missing details. External AI runs only through a secure server with an authorized key; if it does not answer, local fallback continues.')+'</p>'+
    '<div class="field"><label>'+t('בקשה חופשית','Free-text request')+'</label>'+
    '<input id="frAiQ" placeholder="'+
      t('למשל: צריך אינסטלטור דחוף מחר בבאר שבע עד 500',
        'e.g. urgent plumber tomorrow in Beersheba up to 500')+'"></div>'+
    '<div class="bizActions" style="margin-top:10px">'+
    '<button type="button" class="mini" onclick="frAiRun()">✦ '+
      t('נתח בקשה','Analyze request')+'</button></div>'+
    '<div id="frAiOut" style="margin-top:10px"></div>');
}
function frOrdersHtml(){
  var orders=[];try{orders=exLoad();}catch(e){}
  var statuses=(typeof OE_STATUSES!=='undefined'?OE_STATUSES.length:0);
  var by={};
  orders.forEach(function(o){
    var st=(typeof oeMainStatus==='function')?oeMainStatus(o):(o.orderStatus||'created');
    by[st]=(by[st]||0)+1;
  });
  var confirmed=orders.filter(function(o){return !!o.externalId;}).length;
  var paid=orders.filter(function(o){
    return o.paymentStatus==='paid'||o.paymentStatus==='approved';}).length;
  return frCard('🧾 '+t('הזמנות, קופה ותשלומים','Orders, checkout and payments'),
    frKv(t('שירותים במנוע ההזמנות','Services in order engine'),
      SVC.length+'/'+SVC.length)+
    frKv(t('סטטוסים נפרדים','Separate statuses'),statuses)+
    frKv(t('בקשות במכשיר','Requests on device'),orders.length)+
    frKv(t('אישורי ספק אמיתיים','Real provider confirmations'),confirmed)+
    frKv(t('תשלומים מאושרים','Approved payments'),paid)+
    frKv('do-it-booking',
      frProbeState.booking?frStateLabel(frProbeState.booking.state):
        frStateLabel('unknown'))+
    '<p class="sub">'+t('מספר פנייה ייחודי, מניעת כפילות, היסטוריית פעולות, שינוי/ביטול/החזר כבקשות ומעקב קיימים. אישור לקוח יוצג רק אחרי אישור ספק אמיתי; תשלום רק אחרי Webhook חתום מספק סליקה מורשה. אין שדות כרטיס ואין חיוב מדומה.',
      'Unique references, duplicate prevention, audit history, change/cancel/refund requests and tracking exist. Customer confirmation shows only after real provider approval; payment only after a signed webhook from an authorized processor. No card fields and no simulated charge.')+'</p>'+
    '<div class="bizActions">'+
    '<button type="button" class="mini" onclick="openOrders()">'+
      t('ההזמנות שלי','My orders')+'</button>'+
    '<button type="button" onclick="openCheckout4()">'+
      t('קופה וביצוע','Checkout & execution')+'</button>'+
    '<button type="button" onclick="frProbeAll()">🩺 '+
      t('בדוק שרת הזמנות','Probe booking server')+'</button></div>');
}
function frNavHtml(){
  return frCard('🧭 '+t('ניווט Raider','Raider navigation'),
    frKv(t('GPS ומסלול כביש','GPS and road route'),frStateLabel('partial'))+
    frKv(t('הוראות נסיעה','Driving instructions'),frStateLabel('partial'))+
    frKv(t('ETA','ETA'),t('הערכה מהמסלול','Route-based estimate'))+
    frKv(t('תנועה חיה','Live traffic'),frStateLabel('waiting_agreement'))+
    '<p class="sub">'+t('זמן ההגעה מסומן כהערכה בלי פקקים חיים עד חיבור ספק תנועה מורשה עם כיסוי מתאים. GPS בתוך מסגרת האפליקציה עלול להיות חסום; ב-Safari/Chrome יש לאשר מיקום.',
      'ETA is labeled an estimate without live traffic until an authorized traffic provider with suitable coverage is connected. GPS may be blocked inside the app frame; allow location in Safari/Chrome.')+'</p>'+
    '<button type="button" class="mini" onclick="go(\'raider\')">'+
      t('פתח Raider','Open Raider')+'</button>');
}
function frSecurityHtml(){
  var cardInputs=document.querySelectorAll(
    'input[autocomplete="cc-number"],input[name*="card" i]').length;
  var scripts=Array.prototype.slice.call(document.scripts)
    .map(function(s){return s.src||'';}).filter(Boolean);
  var xlsxLoaded=scripts.some(function(src){return /xlsx/i.test(src);});
  return frCard('🔐 '+t('Supabase, אבטחה וביצועים','Supabase, security and performance'),
    frKv(t('מפתח בדפדפן','Browser key'),
      t('anon ציבורי בלבד','Public anon only'))+
    frKv(t('מפתחות ספקים','Provider keys'),
      t('בשרת בלבד','Server-side only'))+
    frKv(t('שדות כרטיס אשראי','Card fields'),cardInputs)+
    frKv(t('Excel נטען בהפעלה','Excel loaded at startup'),
      xlsxLoaded?t('כן','Yes'):t('לא — רק בייבוא','No — import only'))+
    frKv(t('טבלאות Supabase','Supabase tables'),
      frProbeState.tables?frEsc(frProbeState.tables):
        frStateLabel('unknown'))+
    '<p class="sub">'+t('הרשאות לקוח/עסק/מנהל, RLS, Rate Limiting ולוג אבטחה חייבים להיאכף בשרת. הבדיקה כאן קוראת רק סטטוס HTTP מינימלי ולא חושפת מידע של משתמש אחר.',
      'Customer/business/admin permissions, RLS, rate limiting and security audit must be enforced server-side. This probe reads only minimal HTTP status and exposes no other user data.')+'</p>'+
    '<div class="bizActions">'+
    '<button type="button" class="mini" onclick="frProbeAll()">🩺 '+
      t('בדיקת חיבורים חיה','Live connection probe')+'</button>'+
    '<button type="button" onclick="frDownloadSql()">🗄️ SQL</button>'+
    '<button type="button" onclick="frDownloadBookingFunction()">⚙️ do-it-booking</button>'+
    '<button type="button" onclick="frDownloadDeploy()">🚀 '+
      t('הוראות פריסה','Deployment guide')+'</button></div>');
}
