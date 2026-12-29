/* ===== DO IT GLOBAL INFORMATION ENGINE (29.12.2026) =====
   מנוע מידע עולמי: one search over real, free, no-key sources —
   Wikipedia (knowledge), Open-Meteo geocoding (places worldwide)
   and Open-Meteo forecast (weather + local time zone). Nothing is
   invented: every result names its source, a failed source says so
   plainly, and no price/availability/booking is shown here.
   Display follows the DO IT rule: one search row, compact grouped
   list, details open on tap, one clear action per result. */
var giState={q:'',busy:false,seq:0};
function giLang(){
  var l=(typeof lang!=='undefined')?lang:'he';
  return (l==='en'||l==='ar')?l:'he';
}
function giEsc(s){
  return (typeof esc==='function')?esc(s==null?'':s)
    :String(s==null?'':s).replace(/[&<>"]/g,function(c){
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});
}
function giT(he,en,ar){
  return (typeof t==='function')?t(he,en,ar):he;
}
/* ---------- pure parsers (unit-testable, no DOM) ---------- */
function giParseWiki(json,sub){
  var rows=(json&&json.query&&json.query.search)||[];
  return rows.slice(0,5).map(function(r){
    var plain=String(r.snippet||'').replace(/<[^>]*>/g,'')
      .replace(/&quot;/g,'"').replace(/&#39;/g,"'")
      .replace(/&amp;/g,'&').trim();
    return {title:r.title||'',snippet:plain,
      url:'https://'+sub+'.wikipedia.org/wiki/'+
        encodeURIComponent(String(r.title||'').replace(/ /g,'_'))};
  }).filter(function(r){return r.title;});
}
function giParsePlaces(json){
  var rows=(json&&json.results)||[];
  return rows.slice(0,6).map(function(r){
    return {name:r.name||'',country:r.country||'',
      admin:r.admin1||'',lat:r.latitude,lon:r.longitude,
      timezone:r.timezone||'',population:r.population||null,
      countryCode:r.country_code||''};
  }).filter(function(r){return r.name&&
    typeof r.lat==='number'&&typeof r.lon==='number';});
}
var GI_WMO={0:['בהיר','Clear','صافٍ'],1:['בהיר בעיקר','Mainly clear','صافٍ غالبًا'],
  2:['מעונן חלקית','Partly cloudy','غائم جزئيًا'],3:['מעונן','Overcast','غائم'],
  45:['ערפל','Fog','ضباب'],48:['ערפל קפוא','Rime fog','ضباب متجمد'],
  51:['טפטוף קל','Light drizzle','رذاذ خفيف'],53:['טפטוף','Drizzle','رذاذ'],
  55:['טפטוף חזק','Heavy drizzle','رذاذ غزير'],61:['גשם קל','Light rain','مطر خفيف'],
  63:['גשם','Rain','مطر'],65:['גשם חזק','Heavy rain','مطر غزير'],
  71:['שלג קל','Light snow','ثلج خفيف'],73:['שלג','Snow','ثلج'],
  75:['שלג חזק','Heavy snow','ثلج غزير'],80:['ממטרים קלים','Light showers','زخات خفيفة'],
  81:['ממטרים','Showers','زخات'],82:['ממטרים חזקים','Heavy showers','زخات غزيرة'],
  95:['סופת רעמים','Thunderstorm','عاصفة رعدية'],
  96:['סופת רעמים וברד','Thunderstorm, hail','عاصفة وبَرَد'],
  99:['סופת רעמים וברד חזק','Thunderstorm, heavy hail','عاصفة وبَرَد غزير']};
function giParseWeather(json){
  var c=json&&json.current;
  if(!c||typeof c.temperature_2m!=='number')return null;
  var w=GI_WMO[c.weather_code];
  return {temp:c.temperature_2m,humidity:c.relative_humidity_2m,
    wind:c.wind_speed_10m,code:c.weather_code,
    label:w?giT(w[0],w[1],w[2]):giT('לא ידוע','Unknown','غير معروف'),
    timezone:(json&&json.timezone)||'',time:c.time||''};
}
function giLocalTime(timezone){
  if(!timezone)return '';
  try{
    return new Intl.DateTimeFormat(
      giLang()==='he'?'he-IL':(giLang()==='ar'?'ar':'en-GB'),
      {timeZone:timezone,hour:'2-digit',minute:'2-digit',
       weekday:'short',day:'numeric',month:'numeric'}).format(new Date());
  }catch(e){return '';}
}
/* ---------- fetching: real sources only, honest failure ---------- */
function giFetchJson(url,ms){
  return new Promise(function(resolve,reject){
    var done=false;
    var timer=setTimeout(function(){
      if(!done){done=true;reject(new Error('timeout'));}
    },ms||9000);
    fetch(url,{headers:{'Accept':'application/json'}})
      .then(function(r){
        if(!r.ok)throw new Error('HTTP '+r.status);
        return r.json();
      })
      .then(function(j){
        if(!done){done=true;clearTimeout(timer);resolve(j);}
      })
      .catch(function(e){
        if(!done){done=true;clearTimeout(timer);reject(e);}
      });
  });
}
function giRow(ic,title,small,detailHtml){
  return '<details class="giRow"><summary>'+
    '<span class="giIc" aria-hidden="true">'+ic+'</span>'+
    '<span class="giMain"><b>'+giEsc(title)+'</b>'+
    (small?'<small>'+giEsc(small)+'</small>':'')+'</span>'+
    '<span class="giGo" aria-hidden="true">‹</span></summary>'+
    '<div class="giDetail">'+detailHtml+'</div></details>';
}
function giSourceLine(name,ok,when){
  return '<p class="giSrc">'+(ok?'🟢':'🔴')+' '+
    giEsc(giT('מקור','Source','المصدر'))+': '+giEsc(name)+
    (ok?(when?' · '+giEsc(when):'')
       :' · '+giEsc(giT('לא זמין כרגע — לא מוצג מידע במקומו',
          'Unavailable right now — nothing is shown in its place',
          'غير متاح الآن')))+'</p>';
}
function giRenderResults(q,places,placeErr,wiki,wikiErr,weather,weatherErr){
  var box=document.getElementById('giResults');
  if(!box)return;
  var h='';
  /* places + weather/local time for the first place */
  h+='<h3 class="giGroup">📍 '+giEsc(giT('מקומות בעולם','Places worldwide','أماكن في العالم'))+'</h3>';
  if(placeErr||!places.length){
    h+='<p class="giEmpty">'+giEsc(placeErr
      ?giT('חיפוש המקומות לא זמין כרגע. נסה שוב בעוד רגע.',
           'Place search is unavailable right now. Try again shortly.',
           'بحث الأماكن غير متاح الآن.')
      :giT('לא נמצא מקום בשם הזה. נסה שם עיר או מדינה.',
           'No place found by that name. Try a city or country name.',
           'لم يتم العثور على مكان بهذا الاسم.'))+'</p>';
  }else{
    h+=places.map(function(p,i){
      var bits=[p.admin,p.country].filter(Boolean).join(' · ');
      var det='<p>'+giEsc(giT('קואורדינטות','Coordinates','الإحداثيات'))+
        ': <span dir="ltr">'+p.lat.toFixed(4)+', '+p.lon.toFixed(4)+'</span></p>';
      if(p.population)det+='<p>'+giEsc(giT('אוכלוסייה','Population','السكان'))+
        ': '+Number(p.population).toLocaleString()+'</p>';
      if(p.timezone){
        var lt=giLocalTime(p.timezone);
        det+='<p>🕐 '+giEsc(giT('שעה מקומית','Local time','الوقت المحلي'))+
          ': <b>'+giEsc(lt)+'</b> <span dir="ltr">('+giEsc(p.timezone)+')</span></p>';
      }
      if(i===0){
        if(weather){
          det+='<p>🌡️ <b>'+weather.temp+'°C</b> · '+giEsc(weather.label)+
            (typeof weather.humidity==='number'
              ?' · '+giEsc(giT('לחות','Humidity','الرطوبة'))+' '+weather.humidity+'%':'')+
            (typeof weather.wind==='number'
              ?' · '+giEsc(giT('רוח','Wind','الرياح'))+' '+weather.wind+' km/h':'')+'</p>';
        }else if(weatherErr){
          det+='<p>'+giEsc(giT('מזג האוויר לא זמין כרגע.',
            'Weather is unavailable right now.','الطقس غير متاح الآن.'))+'</p>';
        }
      }
      det+='<button type="button" class="giAct" onclick="giNavigate('+
        p.lat+','+p.lon+',\''+giEsc(p.name).replace(/'/g,'')+'\')">'+
        giEsc(giT('נווט עם Raider','Navigate with Raider','التنقل مع Raider'))+
        '</button>';
      return giRow('📍',p.name,bits,det);
    }).join('');
  }
  h+=giSourceLine('Open-Meteo Geocoding'+
    (places.length?' + Forecast':''),!placeErr,
    weather&&weather.time?weather.time.replace('T',' '):'');
  /* knowledge */
  h+='<h3 class="giGroup">📚 '+giEsc(giT('מידע','Knowledge','معلومات'))+'</h3>';
  if(wikiErr||!wiki.length){
    h+='<p class="giEmpty">'+giEsc(wikiErr
      ?giT('ויקיפדיה לא זמינה כרגע. נסה שוב בעוד רגע.',
           'Wikipedia is unavailable right now. Try again shortly.',
           'ويكيبيديا غير متاحة الآن.')
      :giT('לא נמצא מידע על החיפוש הזה.',
           'No information found for this search.',
           'لم يتم العثور على معلومات.'))+'</p>';
  }else{
    h+=wiki.map(function(r){
      return giRow('📚',r.title,r.snippet,
        '<p>'+giEsc(r.snippet)+'</p>'+
        '<a class="giAct" href="'+giEsc(r.url)+
        '" target="_blank" rel="noopener">'+
        giEsc(giT('קרא בוויקיפדיה','Read on Wikipedia','اقرأ في ويكيبيديا'))+
        ' ↗</a>');
    }).join('');
  }
  h+=giSourceLine('Wikipedia ('+giLang()+')',!wikiErr,'');
  box.innerHTML=h;
}
function giNavigate(lat,lon,name){
  closeGlobalInfo();
  if(typeof closeSplash==='function')closeSplash();
  if(typeof startNavigation==='function'){
    startNavigation({lat:lat,lng:lon,label:name},null,
      {direct:true,query:name});
    return;
  }
  if(typeof world8Open==='function')world8Open('raider');
}
function giSearch(q){
  q=String(q||'').trim();
  var box=document.getElementById('giResults');
  if(!q||!box)return;
  giState.q=q;
  var seq=++giState.seq;
  box.innerHTML='<p class="giEmpty">⏳ '+
    giEsc(giT('מחפש בעולם…','Searching the world…','جارٍ البحث في العالم…'))+'</p>';
  var sub=giLang();
  var wikiP=giFetchJson('https://'+sub+
    '.wikipedia.org/w/api.php?action=query&list=search&srlimit=5&format=json&origin=*&srsearch='+
    encodeURIComponent(q))
    .then(function(j){return {rows:giParseWiki(j,sub)};})
    .catch(function(){return {rows:[],err:true};});
  var placeP=giFetchJson('https://geocoding-api.open-meteo.com/v1/search?count=6&format=json&language='+
    sub+'&name='+encodeURIComponent(q))
    .then(function(j){return {rows:giParsePlaces(j)};})
    .catch(function(){return {rows:[],err:true};});
  placeP.then(function(pr){
    var first=pr.rows[0];
    var weatherP=first
      ?giFetchJson('https://api.open-meteo.com/v1/forecast?current='+
          'temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m'+
          '&timezone=auto&latitude='+first.lat+'&longitude='+first.lon)
        .then(function(j){return {w:giParseWeather(j)};})
        .catch(function(){return {w:null,err:true};})
      :Promise.resolve({w:null});
    return Promise.all([wikiP,weatherP]).then(function(all){
      if(seq!==giState.seq)return;
      giRenderResults(q,pr.rows,pr.err,all[0].rows,all[0].err,
        all[1].w,all[1].err);
    });
  });
}
function giSubmit(e){
  e.preventDefault();
  var inp=document.getElementById('giQ');
  giSearch(inp?inp.value:'');
  return false;
}
function giEnsurePanel(){
  if(document.getElementById('giPanel'))return;
  var d=document.createElement('div');
  d.id='giPanel';
  d.setAttribute('role','dialog');
  d.setAttribute('aria-modal','true');
  d.setAttribute('aria-label',giT('מנוע מידע עולמי','Global Information Engine','محرك المعلومات العالمي'));
  d.innerHTML=
    '<div class="giCard">'+
    '<div class="giHead"><h2>🌍 '+giEsc(giT('מנוע מידע עולמי',
      'Global Information Engine','محرك المعلومات العالمي'))+'</h2>'+
    '<button type="button" class="giClose" onclick="closeGlobalInfo()" aria-label="'+
    giEsc(giT('סגור','Close','إغلاق'))+'">✕</button></div>'+
    '<p class="giSub">'+giEsc(giT(
      'מקומות, מזג אוויר, שעה מקומית ומידע מכל העולם — ממקורות חיים, עם שם המקור ליד כל תוצאה.',
      'Places, weather, local time and knowledge from all over the world — from live sources, each result naming its source.',
      'أماكن وطقس ووقت محلي ومعلومات من كل العالم — من مصادر حية.'))+'</p>'+
    '<form class="giForm" onsubmit="return giSubmit(event)">'+
    '<input id="giQ" type="search" autocomplete="off" enterkeyhint="search" placeholder="'+
    giEsc(giT('עיר, מדינה או נושא… למשל דובאי','City, country or topic… e.g. Dubai','مدينة أو دولة أو موضوع…'))+
    '" aria-label="'+giEsc(giT('חיפוש מידע עולמי','Global information search','بحث معلومات عالمي'))+'">'+
    '<button type="submit">'+giEsc(giT('חיפוש','Search','ابحث'))+'</button></form>'+
    '<div class="giChips">'+
    ['דובאי','לונדון','טוקיו','פריז'].map(function(x){
      return '<button type="button" onclick="giChip(\''+x+'\')">'+x+'</button>';
    }).join('')+'</div>'+
    '<div id="giResults" aria-live="polite"><p class="giEmpty">'+
    giEsc(giT('כתוב שם מקום או נושא — התוצאות יופיעו כאן ברשימה אחת.',
      'Type a place or topic — results appear here in one list.',
      'اكتب اسم مكان أو موضوع.'))+'</p></div>'+
    '</div>';
  document.body.appendChild(d);
  d.addEventListener('click',function(e){
    if(e.target===d)closeGlobalInfo();
  });
}
function giChip(q){
  var inp=document.getElementById('giQ');
  if(inp)inp.value=q;
  giSearch(q);
}
function openGlobalInfo(q){
  giEnsurePanel();
  var d=document.getElementById('giPanel');
  d.classList.add('open');
  document.body.classList.add('gi-open');
  var inp=document.getElementById('giQ');
  if(q){if(inp)inp.value=q;giSearch(q);}
  else if(inp)inp.focus();
}
function closeGlobalInfo(){
  var d=document.getElementById('giPanel');
  if(d)d.classList.remove('open');
  document.body.classList.remove('gi-open');
}
if(typeof window!=='undefined'){
  window.__globalInfo={parseWiki:giParseWiki,parsePlaces:giParsePlaces,
    parseWeather:giParseWeather,localTime:giLocalTime};
}
