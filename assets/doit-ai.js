/* ===== DO IT CENTRAL AI ENGINE (29.12.2026) =====
   One on-device intent engine for the whole app. It understands a
   free-text request in Hebrew / English / Arabic, detects the right
   center (food, Raider, professionals, health, vacation, shopping,
   orders, account, emergency), extracts entities (destination,
   people, budget, timing, urgency) and routes the user there with
   the query already filled in — reusing the existing centers and
   search, never replacing them.
   Honest scope: this is local rule-based understanding on the
   device. No external AI model is connected, and the UI says so.
   API: window.DoitAI.classify(text) / .plan(text) / .route(text) */
(function(){
  'use strict';
  var CENTERS={
    food:{key:'food',he:'אוכל מהיר',en:'Fast food',icon:'🍔',
      words:'אוכל מסעדה פיצה המבורגר שווארמה סושי קפה מאפה משלוח אוכל מהיר רעב תפריט food restaurant pizza burger sushi coffee delivery hungry menu طعام مطعم بيتزا قهوة توصيل'},
    raider:{key:'raider',he:'Raider — ניווט ונסיעה',en:'Raider — navigation',icon:'🚗',
      words:'ניווט דרך נסיעה מונית הסעה רכב דלק חניה פקק מפה להגיע תחבורה אוטובוס רכבת navigation taxi ride drive route map traffic parking fuel bus train ملاحة سيارة تاكسي طريق خريطة'},
    pros:{key:'pros',he:'בעלי מקצוע',en:'Professionals',icon:'🔧',
      words:'אינסטלטור חשמלאי טכנאי שיפוץ ניקיון מנעולן צבעי נגר מזגן תיקון בעל מקצוע plumber electrician repair cleaning locksmith painter technician سباك كهربائي تصليح تنظيف'},
    health:{key:'health',he:'בריאות',en:'Health',icon:'🏥',
      words:'רופא מרפאה בית מרקחת תרופה כאב שיניים בדיקה חיסון בריאות doctor clinic pharmacy medicine pain dentist health طبيب صيدلية دواء صحة'},
    vacation:{key:'vacation',he:'חופשה',en:'Vacation',icon:'✈️',
      words:'חופשה טיסה מלון דובאי חבילה נופש יעד טיול אטרקציות flight hotel vacation trip travel dubai holiday package رحلة فندق طيران إجازة دبي'},
    shopping:{key:'shopping',he:'קניות',en:'Shopping',icon:'🛍️',
      words:'קנייה לקנות מוצר נעליים בגדים טלפון מחשב מחיר מבצע סל shop buy product shoes clothes phone price deal cart شراء منتج سعر حذاء'},
    orders:{key:'orders',he:'ההזמנות שלי',en:'My orders',icon:'🧾',
      words:'הזמנה שלי הזמנות מעקב ביטול סטטוס הזמנה my order orders tracking cancel status طلباتي تتبع إلغاء'},
    account:{key:'account',he:'החשבון שלי',en:'My account',icon:'👤',
      words:'חשבון פרופיל הגדרות סיסמה כתובת תשלום account profile settings password address payment حساب إعدادات كلمة مرور'},
    emergency:{key:'health',he:'עזרה דחופה',en:'Urgent help',icon:'🆘',
      words:'דחוף חירום עזרה SOS emergency urgent help now طوارئ مساعدة عاجل'}
  };
  function norm(s){return (s||'').toLowerCase().replace(/[.,!?;:"'()]/g,' ').replace(/\s+/g,' ').trim()}
  function entities(text){
    var t=' '+norm(text)+' ',e={};
    var m=t.match(/(\d[\d,]*)\s*(₪|שקל|שקלים|ils|nis|\$|דולר|usd)/);
    if(m)e.budget=m[1].replace(/,/g,'')+' '+(m[2]==='$'||/דולר|usd/.test(m[2])?'$':'₪');
    m=t.match(/(\d+)\s*(מבוגרים|אנשים|נוסעים|אורחים|people|adults|guests|persons)/);
    if(m)e.people=+m[1];
    m=t.match(/(\d+)\s*(לילות|nights)/); if(m)e.nights=+m[1];
    m=t.match(/(\d+)\s*(חדרים|rooms)/); if(m)e.rooms=+m[1];
    if(/מחר|tomorrow|غدا|بكرة/.test(t))e.when='מחר';
    else if(/היום|עכשיו|today|now|اليوم|الآن/.test(t))e.when='היום';
    else if(/סוף שבוע|weekend/.test(t))e.when='סוף שבוע';
    else if(/שבוע הבא|next week/.test(t))e.when='שבוע הבא';
    m=text.match(/(?:^|\s)(?:ב|ל|אל|in|to|في|إلى)\s*([א-תa-zA-Z]{2,})/);
    if(m&&!/^(היום|מחר|בבקשה|the|a|my|for)$/i.test(m[1]))e.place=m[1].trim();
    if(/דחוף|חירום|urgent|emergency|عاجل|طوارئ/.test(t))e.urgent=true;
    return e;
  }
  function classify(text){
    var t=' '+norm(text)+' ',best=null,bestScore=0,scores={};
    Object.keys(CENTERS).forEach(function(id){
      var score=0;
      CENTERS[id].words.split(' ').forEach(function(w){
        if(w&&t.indexOf(w.toLowerCase())>=0)score+=w.length>4?2:1;
      });
      scores[id]=score;
      if(score>bestScore){bestScore=score;best=id}
    });
    var total=Object.keys(scores).reduce(function(a,k){return a+scores[k]},0);
    return {intent:best,center:best?CENTERS[best]:null,score:bestScore,
      confidence:bestScore?Math.round(100*bestScore/Math.max(total,bestScore)):0,
      entities:entities(text),query:(text||'').trim()};
  }
  function plan(text){
    var c=classify(text),he=(document.documentElement.lang||'he').indexOf('he')===0;
    if(!c.center)return {ok:false,classify:c,
      message:he?'לא זיהיתי מרכז מתאים — נסה לנסח אחרת, למשל: "מלון בדובאי ל-2 מבוגרים".':
                 'No matching center found — try rephrasing, e.g. "hotel in Dubai for 2 adults".'};
    var bits=[];
    if(c.entities.place)bits.push((he?'יעד: ':'Place: ')+c.entities.place);
    if(c.entities.people)bits.push(c.entities.people+(he?' אנשים':' people'));
    if(c.entities.nights)bits.push(c.entities.nights+(he?' לילות':' nights'));
    if(c.entities.rooms)bits.push(c.entities.rooms+(he?' חדרים':' rooms'));
    if(c.entities.budget)bits.push((he?'תקציב: ':'Budget: ')+c.entities.budget);
    if(c.entities.when)bits.push(c.entities.when);
    if(c.entities.urgent)bits.push(he?'דחוף':'Urgent');
    return {ok:true,classify:c,bits:bits,
      message:(he?'הבנתי: ':'Understood: ')+c.center.icon+' '+
        (he?c.center.he:c.center.en)+' · '+c.confidence+'%'+
        (bits.length?' · '+bits.join(' · '):'')};
  }
  function route(text){
    var p=plan(text);if(!p.ok)return p;
    var c=p.classify;
    try{
      if(typeof world8Open==='function')world8Open(c.center.key);
    }catch(e){}
    setTimeout(function(){
      var dest=document.getElementById('svDest');
      if(c.intent==='vacation'&&dest&&c.entities.place){
        dest.value=c.entities.place;
        dest.dispatchEvent(new Event('input',{bubbles:true}));
        dest.dispatchEvent(new Event('change',{bubbles:true}));
      }
      var view=document.querySelector('.view.on');
      if(view){
        var input=view.querySelector(
          '.worldSearch input,.searchrow input,input[type="search"],input[id*="earch"]');
        if(input&&!input.value){
          input.value=c.query;
          input.dispatchEvent(new Event('input',{bubbles:true}));
        }
      }
    },350);
    return p;
  }
  var RELATED={vacation:['raider','food'],food:['shopping'],raider:['vacation'],
    pros:['shopping'],health:['shopping'],shopping:['orders'],
    orders:['account'],account:['orders'],emergency:['health','pros']};
  function related(text){
    var c=classify(text);if(!c.intent)return [];
    var t=' '+norm(text)+' ',extra=[];
    if(/מעבר דירה|הובלה|moving|move house/.test(t))extra=['pros','shopping','raider'];
    if(/אירוע|חתונה|יום הולדת|event|wedding|party/.test(t))extra=['food','shopping','pros'];
    if(/חופשה|טיסה|מלון|vacation|flight|hotel/.test(t))extra=['raider','food','shopping'];
    var ids=(RELATED[c.intent]||[]).concat(extra),seen={},out=[];
    ids.forEach(function(id){
      if(id!==c.intent&&!seen[id]&&CENTERS[id]){seen[id]=1;
        out.push({intent:id,center:CENTERS[id]})}
    });
    return out.slice(0,3);
  }
  window.DoitAI={classify:classify,plan:plan,route:route,related:related,centers:CENTERS,
    version:'central-1',externalModelConnected:false};

  /* ---------- compact AI card at the top of the assistant center ---------- */
  function he(){return (document.documentElement.lang||'he').indexOf('he')===0}
  function buildCard(){
    var view=document.getElementById('view-assistant');
    if(!view||document.getElementById('doitAiCard'))return;
    var section=view.querySelector('section')||view;
    var card=document.createElement('div');
    card.className='card';card.id='doitAiCard';
    card.innerHTML=
      '<h3 style="margin-top:0">🧠 <span>'+(he()?'מנוע AI מרכזי':'Central AI engine')+'</span></h3>'+
      '<p class="sub">'+(he()?
        'כתוב מה אתה צריך בשפה חופשית — המנוע יזהה את המרכז הנכון, יחלץ יעד, אנשים ותקציב, ויעביר אותך לשם עם החיפוש מוכן. ניתוח מקומי במכשיר; מודל AI חיצוני עדיין לא מחובר.':
        'Write what you need in free text — the engine detects the right center, extracts place, people and budget, and takes you there with the search ready. On-device analysis; no external AI model is connected yet.')+'</p>'+
      '<div class="searchrow"><input id="doitAiInput" enterkeyhint="go" placeholder="'+
        (he()?'למשל: מלון בדובאי ל-2 מבוגרים עד 8000 ₪':'e.g. hotel in Dubai for 2 adults up to $2000')+
        '" aria-label="'+(he()?'בקשה למנוע ה-AI':'Request for the AI engine')+'">'+
      '<button type="button" class="bigbtn" id="doitAiGo">'+(he()?'בצע':'Do it')+'</button></div>'+
      '<div class="aiChips">'+
        ['✈️ '+(he()?'חופשה בדובאי':'Vacation in Dubai'),
         '🍔 '+(he()?'פיצה קרובה':'Pizza near me'),
         '🔧 '+(he()?'אינסטלטור דחוף':'Urgent plumber'),
         '🛍️ '+(he()?'נעליים עד 300 ₪':'Shoes up to $80'),
         '🚗 '+(he()?'מונית לנתב״ג מחר':'Taxi tomorrow')]
        .map(function(s){return '<button type="button" class="worldChip aiChip">'+s+'</button>'}).join('')+
      '</div><div id="doitAiOut" role="status" aria-live="polite"></div>';
    var firstCard=section.querySelector('.card');
    if(firstCard&&firstCard.parentNode)firstCard.parentNode.insertBefore(card,firstCard);
    else section.appendChild(card);
    var input=card.querySelector('#doitAiInput'),out=card.querySelector('#doitAiOut');
    function run(text){
      var p=plan(text);
      var rel=p.ok?related(text):[];
      out.innerHTML='<p class="sub" style="margin-top:8px">'+p.message+'</p>'+
        (p.ok?'<button type="button" class="bigbtn" id="doitAiOpen">'+
          (he()?'פתח ב':'Open in ')+(he()?p.classify.center.he:p.classify.center.en)+
          ' ←</button>':'')+
        (rel.length?'<p class="sub" style="margin:10px 0 4px">'+
          (he()?'שירותים קשורים להשלמת הבקשה:':'Related services to complete your request:')+
          '</p><div class="aiChips">'+rel.map(function(r){
            return '<button type="button" class="worldChip aiRel" data-key="'+r.center.key+'">'+
              r.center.icon+' '+(he()?r.center.he:r.center.en)+'</button>'}).join('')+'</div>':'');
      out.querySelectorAll('.aiRel').forEach(function(b){
        b.addEventListener('click',function(){
          try{if(typeof world8Open==='function')world8Open(b.dataset.key)}catch(e){}
        });
      });
      var open=out.querySelector('#doitAiOpen');
      if(open)open.addEventListener('click',function(){route(text)});
      if(p.ok&&window.doitToast)window.doitToast(p.message);
    }
    card.querySelector('#doitAiGo').addEventListener('click',function(){
      if(input.value.trim())run(input.value.trim());
    });
    input.addEventListener('keydown',function(ev){
      if(ev.key==='Enter'&&input.value.trim())run(input.value.trim());
    });
    card.querySelectorAll('.aiChip').forEach(function(chip){
      chip.addEventListener('click',function(){
        var text=chip.textContent.replace(/^\S+\s/,'').trim();
        input.value=text;run(text);
      });
    });
  }

  /* ---------- creative touch: rotating example in the home search ---------- */
  function rotatePlaceholder(){
    var el=document.getElementById('splashAsk');
    if(!el||el.dataset.proRot)return;el.dataset.proRot='1';
    var examplesHe=['מה אתה צריך?','מלון בדובאי…','פיצה קרובה…',
      'אינסטלטור דחוף…','נעליים עד 300 ₪…','מונית לנתב״ג…'];
    var examplesEn=['What do you need?','Hotel in Dubai…','Pizza near me…',
      'Urgent plumber…','Shoes up to $80…'];
    var i=0;
    setInterval(function(){
      if(document.activeElement===el||el.value)return;
      var list=he()?examplesHe:examplesEn;
      i=(i+1)%list.length;el.placeholder=list[i];
    },3400);
  }
  /* home Ai button: typed request -> central engine routes it */
  document.addEventListener('click',function(ev){
    var b=ev.target.closest?ev.target.closest('.aiCenter'):null;
    if(!b)return;
    var ask=document.getElementById('splashAsk');
    var q=ask?(ask.value||'').trim():'';
    if(q){var p=route(q);
      if(!p.ok&&window.doitToast)window.doitToast(p.message);}
  },true);
  function init(){buildCard();rotatePlaceholder()}
  if(document.readyState==='loading')
    document.addEventListener('DOMContentLoaded',init);else init();
  new MutationObserver(function(){buildCard()})
    .observe(document.body,{childList:true,subtree:false});
})();
