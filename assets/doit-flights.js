/* ===== DO IT — מרכז טיסות פנימי (29.12.2026) =====
   Internal flight search & comparison center. The customer stays
   inside DO IT: origin, destination, swap, round-trip/one-way,
   dates, adults/children/infants, cabin, search inside DO IT.
   No external flight sites are offered as a substitute (no Google
   Flights / Skyscanner / Kayak / Momondo links), no dummy results,
   no invented prices. Until an authorized flight-provider API is
   connected, search shows the honest pending status. Real provider
   results — when a provider is connected — render in one merged,
   de-duplicated list with airline, times, duration, stops, total
   price, baggage, cancellation terms, source and freshness, and
   booking happens only after provider re-verification and the
   customer's explicit approval. */
function flightTripType(v){return (v&&v.tripType==='oneway')?'oneway':'round';}
function flightPendingText(){
  return t('חיפוש והזמנת טיסות פנימיים ממתינים לחיבור ספק',
    'Internal flight search & booking are waiting for a provider connection',
    'البحث عن الرحلات والحجز داخل DO IT بانتظار اتصال مزود مرخّص');
}
function flightCabinLabel(c){
  return {economy:t('תיירים','Economy','الاقتصادية'),
    premium:t('תיירים פלוס','Premium economy','الاقتصادية المميزة'),
    business:t('עסקים','Business','الأعمال'),
    first:t('ראשונה','First','الأولى')}[c||'economy']||c;
}
function flightCriteriaSummary(v){
  var parts=[(v.origin||'')+' ← '+(v.dest||'')];
  parts.push(flightTripType(v)==='oneway'
    ?t('כיוון אחד','One way','ذهاب فقط'):t('הלוך ושוב','Round trip','ذهاب وعودة'));
  if(v.from)parts.push(v.from+(flightTripType(v)==='round'&&v.to?' ← '+v.to:''));
  parts.push((v.travelers||1)+' '+t('מבוגרים','adults','بالغون'));
  if(v.children)parts.push(v.children+' '+t('ילדים','children','أطفال'));
  if(v.infants)parts.push(v.infants+' '+t('תינוקות','infants','رضّع'));
  parts.push(flightCabinLabel(v.cabin));
  return parts.join(' · ');
}
/* Real provider results only. Merged + de-duplicated + cheapest
   first. Every field shown comes from the provider response;
   anything the provider did not send stays "לא צוין". */
function flightResultsHtml(v){
  var rows=(v.flightResults||[]).filter(function(f){return f&&f.airline&&f.price>0;});
  if(!rows.length)return '';
  var seen={},uniq=[];
  rows.forEach(function(f){
    var k=[f.airline,f.departAt||f.times||'',f.arriveAt||'',f.price].join('|');
    if(!seen[k]){seen[k]=1;uniq.push(f);}
  });
  uniq.sort(function(a,b){return a.price-b.price;});
  var unknown=t('לא צוין','Not stated','غير مذكور');
  return '<div style="margin-top:12px"><h4 style="margin:0 0 8px">'+
    t('תוצאות מספקים מחוברים','Results from connected providers','نتائج من مزودين متصلين')+
    ' ('+uniq.length+')</h4>'+uniq.map(function(f,i){
    return '<div class="note" style="margin-top:8px">✈️ <b>'+esc(f.airline)+'</b> · '+
      '<b>'+esc(String(Number(f.price).toLocaleString()))+' '+
      esc(f.currency||'₪')+'</b> '+t('מחיר כולל','total price','السعر الإجمالي')+'<br>'+
      '<span class="sub">'+
      t('יציאה: ','Departs: ','المغادرة: ')+esc(f.departAt||unknown)+' · '+
      t('נחיתה: ','Arrives: ','الوصول: ')+esc(f.arriveAt||unknown)+
      ' · '+t('משך: ','Duration: ','المدة: ')+esc(f.duration||unknown)+'<br>'+
      t('עצירות: ','Stops: ','التوقفات: ')+esc(f.stops!=null?String(f.stops):unknown)+' · '+
      t('כבודה: ','Baggage: ','الأمتعة: ')+esc(f.baggage||unknown)+'<br>'+
      t('ביטול ושינוי: ','Cancellation & changes: ','الإلغاء والتغيير: ')+
      esc(f.cancel||unknown)+'<br>'+
      t('מקור: ','Source: ','المصدر: ')+esc(f.source||unknown)+
      ' · '+t('עודכן: ','Updated: ','حُدّث: ')+esc(f.fetchedAt||unknown)+
      '</span><div class="bizActions" style="margin-top:8px">'+
      '<button type="button" class="mini" onclick="flightPickResult('+i+')">'+
      t('בחר טיסה זו','Choose this flight','اختر هذه الرحلة')+'</button></div></div>';
  }).join('')+
  (v.flightPickNote?'<div class="note" style="margin-top:10px">ℹ️ '+
    esc(v.flightPickNote)+'</div>':'')+'</div>';
}
function flightStatusHtml(v){
  var results=flightResultsHtml(v);
  if(results)return '<div id="flightResults">'+results+'</div>';
  var searched=v.flightSearch&&v.flightSearch.status;
  return '<div id="flightResults"><div class="note" style="margin-top:12px">'+
    '⏳ <b>'+flightPendingText()+'.</b><br><span class="sub">'+
    (searched
      ?t('החיפוש שלך נשמר כאן: ','Your search is kept here: ','بحثك محفوظ هنا: ')+
        esc(flightCriteriaSummary(v))+'. '+
        t('ברגע שיחובר ספק טיסות מורשה, התוצאות האמיתיות יופיעו כאן — חברה, שעות, משך, עצירות, מחיר כולל, כבודה ותנאי ביטול — בלי לצאת מ-DO IT. עד אז לא מוצגות תוצאות דמה ולא מתבצע חיוב.',
          'Once an authorized flight provider is connected, real results will appear here — airline, times, duration, stops, total price, baggage and cancellation terms — without leaving DO IT. Until then no dummy results are shown and nothing is charged.',
          'عند اتصال مزود رحلات مرخّص ستظهر النتائج الحقيقية هنا دون مغادرة DO IT. حتى ذلك الحين لا نتائج وهمية ولا خصم.')
      :t('מלא מוצא, יעד ותאריכים ולחץ חיפוש. ברגע שיחובר ספק טיסות מורשה, התוצאות האמיתיות יופיעו כאן בלי לצאת מ-DO IT.',
        'Fill in origin, destination and dates, then tap Search. Once an authorized flight provider is connected, real results will appear here without leaving DO IT.',
        'املأ المغادرة والوجهة والتواريخ ثم اضغط بحث.'))+
    '</span></div></div>';
}
function flightHtml(){
  vacInitFromPlan();
  var v=vacState;
  var dest=(v.dest||'').trim();
  var trip=flightTripType(v);
  var recorded=(v.flights||[]).map(function(f){
    return '<div class="note" style="margin-top:8px">✈️ <b>'+esc(f.airline)+'</b> · '+
      esc(String(f.price))+' ₪'+(f.times?' · '+esc(f.times):'')+
      '<br><span class="sub">'+t('מקור: ','Source: ')+esc(f.source||'')+' · '+
      t('מחיר שנרשם על ידך — לא הוזמן ולא אומת מול הספק','Price you recorded — not booked, not provider-confirmed','سعر سجّلته بنفسك — لم يُحجز')+'</span></div>';
  }).join('');
  function seg(id,label){
    var on=trip===id;
    return '<button type="button" class="chip" aria-pressed="'+on+'" '+
      'style="flex:1;min-height:44px'+(on?';outline:2px solid currentColor;font-weight:900':'')+
      '" onclick="flightSetTripType(\''+id+'\')">'+label+'</button>';
  }
  return '<div class="card" style="margin-top:12px"><h3 style="margin-top:0">✈️ '+
    t('חיפוש טיסות'+(dest?' ל'+dest:''),'Flight search'+(dest?' to '+dest:''),'بحث عن رحلات طيران'+(dest?' إلى '+dest:''))+'</h3>'+
    '<div style="display:flex;gap:8px;margin-bottom:12px" role="group" aria-label="'+
      t('סוג נסיעה','Trip type','نوع الرحلة')+'">'+
      seg('round',t('הלוך ושוב','Round trip','ذهاب وعودة'))+
      seg('oneway',t('כיוון אחד','One way','ذهاب فقط'))+'</div>'+
    '<div class="grid g2 vacForm">'+
    '<div class="field"><label for="vacOrigin">'+t('מוצא','From','من')+'</label>'+
      '<input id="vacOrigin" list="vacOriginList" autocomplete="off" autocapitalize="words" enterkeyhint="next" value="'+esc(v.origin||'')+'" oninput="vacAirportSuggest();vacFieldSync()" onfocus="vacOriginFocus()" placeholder="'+t('עיר או שדה תעופה — למשל נתב״ג או TLV','City or airport — e.g. Ben Gurion or TLV','مدينة أو مطار')+'">'+
      '<datalist id="vacOriginList">'+(typeof vacOriginDatalistHtml==='function'?vacOriginDatalistHtml(v):'')+'</datalist>'+
      '<div id="vacOriginAirports">'+(typeof vacOriginAirportsHtml==='function'?vacOriginAirportsHtml(v):'')+'</div></div>'+
    '<div class="field"><label for="vacDest">'+t('יעד','To','إلى')+'</label>'+
      '<input id="vacDest" autocomplete="off" autocapitalize="words" enterkeyhint="next" value="'+esc(v.dest)+'" oninput="vacAirportSuggest(\'dest\');vacFieldSync()" onfocus="vacDestFocus()" onkeydown="vacSuggestKey(event,\'dest\')" placeholder="'+t('למשל: דובאי, פריז, לונדון','e.g. Dubai, Paris, London','مثال: دبي، باريس، لندن')+'">'+
      '<div id="vacDestSuggest">'+(typeof vacDestSuggestHtml==='function'?vacDestSuggestHtml(v):'')+'</div></div>'+
    '</div>'+
    '<button type="button" class="chip" style="min-height:44px;margin:4px 0 12px" '+
      'onclick="flightSwap()" aria-label="'+t('החלפת מוצא ויעד','Swap origin and destination','تبديل المغادرة والوجهة')+'">⇅ '+
      t('החלפת מוצא ויעד','Swap origin & destination','تبديل المغادرة والوجهة')+'</button>'+
    '<div class="grid g2 vacForm">'+
    '<div class="field"><label for="vacFrom">'+t('תאריך יציאה','Departure date','تاريخ المغادرة')+'</label>'+
      '<input id="vacFrom" type="date" value="'+esc(v.from)+'" oninput="vacSyncNights();vacFieldSync()"></div>'+
    '<div class="field"><label for="vacTo">'+t('תאריך חזרה','Return date','تاريخ العودة')+'</label>'+
      '<input id="vacTo" type="date" value="'+esc(v.to)+'"'+(v.from?' min="'+esc(v.from)+'"':'')+
      (trip==='oneway'?' disabled':'')+' oninput="vacSyncNights();vacFieldSync()">'+
      (trip==='oneway'?'<small class="sub" style="display:block;margin-top:4px">'+
        t('כיוון אחד — אין תאריך חזרה','One way — no return date','ذهاب فقط — بلا تاريخ عودة')+'</small>':'')+'</div>'+
    '<div class="field"><label for="vacTravelers">'+t('מבוגרים','Adults','بالغون')+'</label>'+
      '<input id="vacTravelers" type="number" inputmode="numeric" enterkeyhint="next" min="1" max="20" value="'+esc(v.travelers)+'" oninput="vacFieldSync()"></div>'+
    '<div class="field"><label for="vacChildren">'+t('ילדים (2–11)','Children (2–11)','أطفال (2–11)')+'</label>'+
      '<input id="vacChildren" type="number" inputmode="numeric" enterkeyhint="next" min="0" max="20" value="'+esc(v.children||0)+'" oninput="vacFieldSync()"></div>'+
    '<div class="field"><label for="vacInfants">'+t('תינוקות (עד 2)','Infants (under 2)','رضّع (حتى سنتين)')+'</label>'+
      '<input id="vacInfants" type="number" inputmode="numeric" enterkeyhint="next" min="0" max="20" value="'+esc(v.infants||0)+'" oninput="vacFieldSync()"></div>'+
    '<div class="field"><label for="vacCabin">'+t('מחלקה','Cabin class','الدرجة')+'</label>'+
      '<select id="vacCabin" onchange="vacFieldSync()">'+
      [['economy',t('תיירים','Economy','الاقتصادية')],
       ['premium',t('תיירים פלוס','Premium economy','الاقتصادية المميزة')],
       ['business',t('עסקים','Business','الأعمال')],
       ['first',t('ראשונה','First','الأولى')]].map(function(o){
        return '<option value="'+o[0]+'"'+((v.cabin||'economy')===o[0]?' selected':'')+'>'+esc(o[1])+'</option>';}).join('')+
      '</select></div>'+
    '</div><div id="flightAsk"></div>'+
    '<button type="button" class="bigbtn" onclick="flightSearchNow()">🔎 '+
      t('חפש טיסות ב-DO IT','Search flights in DO IT','ابحث عن رحلات في DO IT')+'</button>'+
    flightStatusHtml(v)+
    recorded+
    '<div class="bizActions" style="margin-top:12px"><button type="button" onclick="flightToVacation()">🧳 '+
      t('תוכנית חופשה מלאה ליעד הזה','Full vacation plan for this destination','خطة إجازة كاملة لهذه الوجهة')+'</button></div>'+
    '</div>';
}
function flightSetTripType(type){
  vacFieldSync();
  if(vacState)vacState.tripType=(type==='oneway')?'oneway':'round';
  renderResults();
}
function flightSwap(){
  vacFieldSync();
  var v=vacState;if(!v)return;
  var tmp=v.origin||'';v.origin=v.dest||'';v.dest=tmp;
  v.destAirport='';
  if(plan&&plan.vacation)plan.vacation.dest=v.dest;
  renderResults();
  var d=$('vacDest');if(d)d.focus();
}
function flightAskHtml(msg){
  var ask=$('flightAsk');
  if(ask)ask.innerHTML='<div class="note" style="margin-top:10px">❓ '+msg+'</div>';
}
function flightSearchNow(){
  vacFieldSync();
  var v=vacState;
  if(!v)return;
  var origin=(v.origin||'').trim(),dest=(v.dest||'').trim();
  if(!origin){
    flightAskHtml(t('מאיפה טסים? כתוב עיר או שדה תעופה במוצא.','Where from? Type a city or airport in From.','من أين؟ اكتب مدينة أو مطار المغادرة.'));
    var o=$('vacOrigin');if(o)o.focus();return;
  }
  if(!dest){
    flightAskHtml(t('לאן טסים? כתוב את היעד — למשל דובאי.','Where to? Type the destination — e.g. Dubai.','إلى أين؟ اكتب الوجهة — مثلًا دبي.'));
    var d=$('vacDest');if(d)d.focus();return;
  }
  if(normalizeSearch(origin)===normalizeSearch(dest)){
    flightAskHtml(t('המוצא והיעד זהים — בחר יעד אחר או החלף ביניהם.','Origin and destination are the same — pick a different destination.','المغادرة والوجهة متطابقتان.'));
    var d2=$('vacDest');if(d2)d2.focus();return;
  }
  if((v.infants||0)>(v.travelers||0)){
    flightAskHtml(t('מספר התינוקות לא יכול להיות גדול ממספר המבוגרים — תקן את המספרים למעלה.','Infants cannot outnumber adults — fix the numbers above.','لا يمكن أن يزيد عدد الرضّع عن عدد البالغين.'));
    var inf=$('vacInfants');if(inf)inf.focus();return;
  }
  if(!v.from){
    flightAskHtml(t('בחר תאריך יציאה כדי לחפש טיסות.','Pick a departure date to search flights.','اختر تاريخ المغادرة.'));
    var f=$('vacFrom');if(f)f.focus();return;
  }
  if(flightTripType(v)==='round'){
    if(!v.to){
      flightAskHtml(t('בחר תאריך חזרה, או עבור ל״כיוון אחד״.','Pick a return date, or switch to One way.','اختر تاريخ العودة أو بدّل إلى ذهاب فقط.'));
      var to=$('vacTo');if(to)to.focus();return;
    }
    if(v.to<=v.from){
      flightAskHtml(t('תאריך החזרה צריך להיות אחרי תאריך היציאה.','Return date must be after departure date.','يجب أن يكون تاريخ العودة بعد تاريخ المغادرة.'));
      var to2=$('vacTo');if(to2)to2.focus();return;
    }
  }
  /* No authorized flight-provider API is connected yet: keep the
     search inside DO IT and show the honest pending status.
     No external redirect, no dummy results, no invented price. */
  v.flightSearch={origin:origin,dest:dest,tripType:flightTripType(v),
    from:v.from,to:flightTripType(v)==='round'?v.to:'',
    adults:v.travelers||1,children:v.children||0,infants:v.infants||0,
    cabin:v.cabin||'economy',status:'pending-provider',
    at:new Date().toISOString()};
  v.flightResults=[];
  if(plan&&plan.vacation)plan.vacation.dest=v.dest;
  if(typeof vacSave==='function')vacSave();
  renderResults();
  var r=$('flightResults');
  if(r)r.scrollIntoView({behavior:'smooth',block:'start'});
}
function flightPickResult(i){
  var v=vacState;if(!v)return;
  /* Booking gate: re-verify price/availability with the provider,
     show the final offer, get explicit customer approval, book
     with the authorized provider, confirm only on real provider
     confirmation. Until a provider is connected nothing books. */
  v.flightPickNote=t(
    'לפני הזמנה DO IT מאמתת מחדש מחיר וזמינות מול הספק, מציגה הצעה סופית ומבקשת אישור מפורש שלך. אישור הזמנה יינתן רק אחרי אישור אמיתי מהספק — כרגע החיבור לספק עדיין ממתין, ולא בוצעה הזמנה או חיוב.',
    'Before booking, DO IT re-verifies price and availability with the provider, shows a final offer and asks your explicit approval. Confirmation comes only after real provider confirmation — the provider connection is still pending, and nothing was booked or charged.',
    'قبل الحجز تتحقق DO IT من السعر والتوفر لدى المزود وتطلب موافقتك الصريحة. لم يُحجز شيء بعد.');
  renderResults();
  var r=$('flightResults');
  if(r)r.scrollIntoView({behavior:'smooth',block:'start'});
}
function vacOpenFlightCenter(){
  vacFieldSync();
  if(plan){plan.flight=true;plan._flightFormFresh=false;
    if(vacState&&plan._flightFormId)vacState._flightFormId=plan._flightFormId;}
  renderResults();
  window.scrollTo(0,0);
}
