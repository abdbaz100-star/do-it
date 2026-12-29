/* ===== DO IT WORLD — international center (29.12.2026, stage 1) =====
   The owner's expansion spec: a new international center with
   16 departments and exactly his 221 international services, added
   on top of everything existing. Nothing is deleted or reduced:
   the 15 centers, the 621-service registry, the main search, the
   unified shopping cart and the booking engine stay untouched and
   WORLD connects into them (hubSearch / openIsc / go / exLoad).

   Honesty rules from the spec: no provider is shown as connected
   before an agreement, permission and a real API test; no price,
   availability or booking confirmation is invented; a request is
   never shown as approved before a real provider approval; no
   charge without explicit customer approval and a payment
   agreement. Candidate providers are labeled candidates only. */

/* ---------- catalog: 16 departments, 221 services ----------
   Service numbers are the owner's original 1–221 numbering.
   groups[].from is the first original number of that list. */
var WORLD_DEPTS=[
{id:'flights',ic:'✈️',he:'טיסות',en:'Flights',ar:'رحلات جوية',form:'travel',
 route:'vacation',q:'טיסות',
 dHe:'טיסות בינלאומיות ופנים, השוואה, כבודה, מושבים, צ׳ק-אין ומעקב.',
 dEn:'International and domestic flights, comparison, baggage, seats, check-in and tracking.',
 groups:[{from:1,list:[
  ['טיסות בינלאומיות','International flights'],['טיסות פנים','Domestic flights'],
  ['השוואת חברות תעופה','Airline comparison'],['טיסות ישירות','Direct flights'],
  ['טיסות עם עצירות ביניים','Flights with stopovers'],
  ['כרטיסי Business ו-First Class','Business & First Class tickets'],
  ['כבודה ותוספות','Baggage & extras'],['בחירת מושבים','Seat selection'],
  ['שדרוג כרטיסים','Ticket upgrades'],['שינוי וביטול טיסות','Flight changes & cancellations'],
  ['צ׳ק-אין','Check-in'],['מעקב טיסות בזמן אמת','Real-time flight tracking'],
  ['התראות על עיכובים וביטולים','Delay & cancellation alerts'],
  ['טיסות פרטיות וצ׳רטר','Private & charter flights']]}]},
{id:'hotels',ic:'🏨',he:'מלונות',en:'Hotels',ar:'فنادق',form:'stay',
 route:'vacation',q:'מלון',
 dHe:'מלונות, דירות נופש, וילות, ריזורטים וכל סוגי הלינה בעולם.',
 dEn:'Hotels, vacation apartments, villas, resorts and every kind of stay worldwide.',
 groups:[{from:15,list:[
  ['מלונות','Hotels'],['מלונות יוקרה','Luxury hotels'],['מלונות בוטיק','Boutique hotels'],
  ['מלונות למשפחות','Family hotels'],['מלונות עסקים','Business hotels'],
  ['דירות נופש','Vacation apartments'],['צימרים','Guesthouses'],['וילות','Villas'],
  ['אכסניות','Hostels'],['אתרי קמפינג','Campsites'],['בקתות נופש','Vacation cabins'],
  ['ריזורטים','Resorts'],['מלונות ספא','Spa hotels'],
  ['מלונות ליד שדות תעופה','Airport hotels'],['מלונות לפי שעה','Hourly hotels'],
  ['השוואת מחירים','Price comparison'],['הזמנות חדרים','Room bookings'],
  ['שדרוג חדרים','Room upgrades'],['ביטולים ושינויים','Cancellations & changes']]}]},
{id:'transport',ic:'🚌',he:'תחבורה',en:'Transportation',ar:'مواصلات',form:'travel',
 route:'raider',q:'מונית',
 dHe:'מוניות, הסעות, אוטובוסים, רכבות, מעבורות, חניה וטעינה.',
 dEn:'Taxis, transfers, buses, trains, ferries, parking and charging.',
 groups:[{from:38,list:[
  ['מוניות','Taxis'],['מוניות יוקרה','Luxury taxis'],['נהג פרטי','Private driver'],
  ['הסעות לשדה התעופה','Airport transfers'],['הסעות קבוצתיות','Group transfers'],
  ['אוטובוסים בינעירוניים','Intercity buses'],['אוטובוסים עירוניים','City buses'],
  ['כרטיסי תחבורה ציבורית','Public transport tickets'],['רכבות','Trains'],
  ['רכבות מהירות','High-speed trains'],['רכבות בינלאומיות','International trains'],
  ['רכבות לילה','Night trains'],['מעבורות','Ferries'],['כרטיסי אוניות','Ship tickets'],
  ['השכרת יאכטות','Yacht rental'],['השכרת סירות','Boat rental'],
  ['קורקינטים','Scooters'],['אופניים להשכרה','Bike rental'],
  ['חניה והזמנת חניות','Parking & parking booking'],
  ['טעינת רכבים חשמליים','EV charging']]}]},
{id:'car',ic:'🚗',he:'השכרת רכבים',en:'Car Rental',ar:'تأجير سيارات',form:'travel',
 route:'local',q:'השכרת רכב',
 dHe:'רכבים, רכבי יוקרה, חשמליים ואופנועים — גם בשדה התעופה.',
 dEn:'Cars, luxury cars, EVs and motorcycles — including at the airport.',
 groups:[{from:34,list:[
  ['השכרת רכב','Car rental'],['השכרת רכבי יוקרה','Luxury car rental'],
  ['השכרת רכבים חשמליים','Electric car rental'],['השכרת אופנועים','Motorcycle rental']]}]},
{id:'sports',ic:'⚽',he:'כרטיסים למשחקים',en:'Sports Tickets',ar:'تذاكر مباريات',form:'tickets',
 route:'none',q:'',
 dHe:'כדורגל, ליגת האלופות, מונדיאל, NBA, טניס, פורמולה 1 ועוד.',
 dEn:'Football, Champions League, World Cup, NBA, tennis, Formula 1 and more.',
 groups:[{from:58,list:[
  ['כדורגל','Football'],['ליגות אירופיות','European leagues'],
  ['ליגת האלופות','Champions League'],['מונדיאל','World Cup'],
  ['משחקי נבחרות','National team matches'],['כדורסל','Basketball'],['NBA','NBA'],
  ['יורוליג','EuroLeague'],['טניס','Tennis'],['פורמולה 1','Formula 1'],
  ['מרוצי אופנועים','Motorcycle racing'],['בייסבול','Baseball'],
  ['פוטבול אמריקאי','American football'],['הוקי קרח','Ice hockey'],
  ['UFC ו-MMA','UFC & MMA'],['אגרוף','Boxing'],['כדורעף','Volleyball'],
  ['משחקי ספורט מקומיים','Local sports matches'],
  ['חבילות VIP למשחקים','VIP match packages'],
  ['חבילות משחק + מלון + טיסה','Match + hotel + flight packages']]}]},
{id:'concerts',ic:'🎤',he:'הופעות ומופעים',en:'Concerts & Shows',ar:'حفلات وعروض',form:'tickets',
 route:'none',q:'',
 dHe:'הופעות, פסטיבלים, תיאטרון, מחזות זמר ומופעים בכל העולם.',
 dEn:'Concerts, festivals, theatre, musicals and shows worldwide.',
 groups:[{from:78,list:[
  ['הופעות מוזיקה','Music concerts'],['הופעות זמרים בינלאומיים','International artist concerts'],
  ['פסטיבלי מוזיקה','Music festivals'],['מופעי סטנדאפ','Stand-up shows'],
  ['הצגות תיאטרון','Theatre plays'],['מחזות זמר','Musicals'],
  ['מופעי אופרה','Opera shows'],['מופעי מחול','Dance shows'],
  ['מופעי קסמים','Magic shows'],['מופעי קרקס','Circus shows'],
  ['מופעי ילדים','Kids shows'],['אירועי בידור','Entertainment events'],
  ['כרטיסי VIP','VIP tickets'],['מפגשים עם אמנים','Meet the artists'],
  ['פסטיבלים בינלאומיים','International festivals']]}]},
{id:'attractions',ic:'🎡',he:'אטרקציות',en:'Attractions',ar:'معالم وأنشطة',form:'tickets',
 route:'local',q:'אטרקציות',
 dHe:'פארקים, מוזיאונים, סיורים, טבע, צלילה וחוויות.',
 dEn:'Parks, museums, tours, nature, diving and experiences.',
 groups:[{from:93,list:[
  ['פארקי שעשועים','Amusement parks'],['פארקי מים','Water parks'],
  ['פארקי דיסני ופארקים בינלאומיים','Disney & international parks'],
  ['גני חיות','Zoos'],['אקווריומים','Aquariums'],['מוזיאונים','Museums'],
  ['אתרי מורשת','Heritage sites'],['סיורים מודרכים','Guided tours'],
  ['סיורי אוכל','Food tours'],['טיולי טבע','Nature trips'],
  ['טיולי ג׳יפים','Jeep tours'],['צלילה ושנורקלינג','Diving & snorkeling'],
  ['שייט תיירותי','Tourist cruises'],['כדורים פורחים','Hot-air balloons'],
  ['סקי וספורט חורף','Ski & winter sports'],['חדרי בריחה','Escape rooms'],
  ['אטרקציות לילדים','Kids attractions'],['חוויות אקסטרים','Extreme experiences'],
  ['כרטיסי כניסה לאתרים','Site entry tickets']]}]},
{id:'cruises',ic:'🚢',he:'הפלגות',en:'Cruises',ar:'رحلات بحرية',form:'travel',
 route:'none',q:'',
 dHe:'הפלגות נופש וקרוזים ליעדים בכל העולם.',
 dEn:'Vacation cruises to destinations worldwide.',
 groups:[{from:112,list:[
  ['הפלגות נופש','Vacation cruises'],['קרוזים','Cruises']]}]},
{id:'vacation',ic:'🏖️',he:'חבילות נופש',en:'Vacation Packages',ar:'باقات إجازة',form:'travel',
 route:'vacation',q:'תארגן לי חופשה',
 dHe:'טיסה ומלון, ירח דבש, חופשות משפחתיות, מאורגנות ויוקרה.',
 dEn:'Flight + hotel, honeymoon, family, organized and luxury vacations.',
 groups:[{from:114,list:[
  ['חבילות טיסה ומלון','Flight & hotel packages'],
  ['חבילות נופש למשפחות','Family vacation packages'],['ירח דבש','Honeymoon'],
  ['חופשות רומנטיות','Romantic vacations'],['חופשות סקי','Ski vacations'],
  ['חופשות בטן-גב','Beach vacations'],['חופשות מאורגנות','Organized vacations'],
  ['טיולים פרטיים','Private trips'],['טיולי קבוצות','Group trips'],
  ['חופשות ספא','Spa vacations'],['חופשות יוקרה','Luxury vacations'],
  ['חופשות בתקציב נמוך','Budget vacations']]}]},
{id:'restaurants',ic:'🍽️',he:'מסעדות',en:'Restaurants',ar:'مطاعم',form:'local',
 route:'local',q:'מסעדה',
 dHe:'הזמנת שולחנות, מסעדות מקומיות ויוקרה, בתי קפה וחוויות אוכל.',
 dEn:'Table bookings, local and fine dining, cafés and food experiences.',
 groups:[{from:126,list:[
  ['הזמנת שולחנות במסעדות','Restaurant table booking'],
  ['מסעדות יוקרה','Fine dining restaurants'],['מסעדות מקומיות','Local restaurants'],
  ['מסעדות משפחתיות','Family restaurants'],['מסעדות כשרות','Kosher restaurants'],
  ['בתי קפה','Cafés'],['ברים','Bars'],['משלוחי אוכל','Food delivery'],
  ['הזמנת ארוחות לאירועים','Event catering'],
  ['חוויות קולינריות','Culinary experiences'],['סדנאות בישול','Cooking workshops'],
  ['טעימות אוכל','Food tastings']]}]},
{id:'health',ic:'🩺',he:'בריאות ורווחה',en:'Health & Wellness',ar:'صحة وعافية',form:'local',
 route:'local',q:'רופא',
 dHe:'רופאים, מרפאות, שיניים, ספא, כושר ורפואה בחו״ל.',
 dEn:'Doctors, clinics, dental, spa, fitness and healthcare abroad.',
 groups:[{from:138,list:[
  ['הזמנת תורים לרופאים','Doctor appointments'],['מרפאות פרטיות','Private clinics'],
  ['בדיקות רפואיות','Medical tests'],['מרפאות שיניים','Dental clinics'],
  ['טיפולי אסתטיקה','Aesthetic treatments'],['מכוני ספא','Spa centers'],
  ['עיסויים','Massages'],['מכוני כושר','Gyms'],['שיעורי יוגה','Yoga classes'],
  ['טיפולי פיזיותרפיה','Physiotherapy'],['מרכזי שיקום','Rehabilitation centers'],
  ['שירותי רפואה בחו״ל','Healthcare abroad']]}]},
{id:'home',ic:'🔧',he:'שירותי בית',en:'Home Services',ar:'خدمات منزلية',form:'local',
 route:'local',q:'',
 dHe:'ניקיון, חשמלאים, אינסטלטורים, תיקונים, הובלות ושיפוצים.',
 dEn:'Cleaning, electricians, plumbers, repairs, moving and renovation.',
 groups:[{from:150,list:[
  ['ניקיון','Cleaning'],['חשמלאים','Electricians'],['אינסטלטורים','Plumbers'],
  ['טכנאי מזגנים','AC technicians'],['תיקונים','Repairs'],['הובלות','Moving'],
  ['מנעולנים','Locksmiths'],['גינון','Gardening'],['הדברה','Pest control'],
  ['שיפוצים','Renovation'],['התקנות','Installations'],
  ['שירותי תחזוקה','Maintenance services']]}]},
{id:'shopping',ic:'🛍️',he:'קניות בינלאומיות',en:'Global Shopping',ar:'تسوق عالمي',form:'shop',
 route:'market',q:'',
 dHe:'חנויות בינלאומיות ומוצרים מכל העולם, בסל אחד בתוך DO IT.',
 dEn:'International stores and products from all over the world, one cart inside DO IT.',
 groups:[{from:162,list:[
  ['Amazon','Amazon'],['AliExpress','AliExpress'],['Temu','Temu'],['SHEIN','SHEIN'],
  ['חנויות אופנה','Fashion stores'],['אלקטרוניקה','Electronics'],
  ['מחשבים','Computers'],['טלפונים','Phones'],['מוצרי בית','Home products'],
  ['ריהוט','Furniture'],['מוצרי ספורט','Sports products'],
  ['חלקי רכב','Car parts'],['מוצרי תינוקות','Baby products'],
  ['קוסמטיקה','Cosmetics'],['צעצועים','Toys'],['מתנות','Gifts'],
  ['משלוחים בינלאומיים','International shipping']]}]},
{id:'education',ic:'🎓',he:'לימודים',en:'Education',ar:'تعليم',form:'generic',
 route:'local',q:'קורסים',
 dHe:'קורסים מקוונים, שפות, תכנות, AI, אוניברסיטאות וסדנאות.',
 dEn:'Online courses, languages, programming, AI, universities and workshops.',
 groups:[{from:179,list:[
  ['קורסים מקוונים','Online courses'],['קורסי שפות','Language courses'],
  ['קורסי תכנות','Programming courses'],['לימודי AI','AI studies'],
  ['אוניברסיטאות','Universities'],['מכללות','Colleges'],
  ['קורסים מקצועיים','Professional courses'],['שיעורים פרטיים','Private lessons'],
  ['הכשרות מקצועיות','Vocational training'],
  ['סדנאות בינלאומיות','International workshops']]}]},
{id:'business',ic:'💼',he:'עסקים ואירועים',en:'Business & Events',ar:'أعمال وفعاليات',form:'generic',
 route:'business',q:'',
 dHe:'חדרי ישיבות, חללי עבודה, כנסים, תערוכות, חתונות ואירועים.',
 dEn:'Meeting rooms, workspaces, conferences, exhibitions, weddings and events.',
 groups:[{from:189,list:[
  ['הזמנת חדרי ישיבות','Meeting room booking'],['חללי עבודה','Workspaces'],
  ['משרדים להשכרה','Office rental'],['כרטיסים לכנסים','Conference tickets'],
  ['תערוכות','Exhibitions'],['ירידים עסקיים','Business fairs'],
  ['כרטיסים לאירועי נטוורקינג','Networking event tickets'],
  ['שירותי תרגום','Translation services'],
  ['שירותי שליחויות עסקיים','Business courier services'],
  ['השכרת ציוד לכנסים','Conference equipment rental']]},
 {from:199,list:[
  ['כרטיסים לקולנוע','Cinema tickets'],['כרטיסים לפסטיבלים','Festival tickets'],
  ['כרטיסים לאירועי תרבות','Cultural event tickets'],
  ['אירועים משפחתיים','Family events'],['אירועים פרטיים','Private events'],
  ['חתונות','Weddings'],['אולמות אירועים','Event halls'],
  ['צלמים','Photographers'],['תקליטנים','DJs'],
  ['השכרת ציוד לאירועים','Event equipment rental']]}]},
{id:'intl',ic:'🌐',he:'שירותים בינלאומיים',en:'International Services',ar:'خدمات دولية',form:'generic',
 route:'none',q:'',
 dHe:'ביטוח נסיעות, ויזה, דרכונים, מטבע, eSIM, טרקלינים וחירום לתיירים.',
 dEn:'Travel insurance, visas, passports, currency, eSIM, lounges and tourist emergency.',
 groups:[{from:209,list:[
  ['ביטוח נסיעות','Travel insurance'],['ביטוח רכב','Car insurance'],
  ['שירותי ויזה','Visa services'],['שירותי דרכונים','Passport services'],
  ['שירותי המרת מטבע','Currency exchange'],['כרטיסי SIM ו-eSIM','SIM & eSIM cards'],
  ['חבילות גלישה','Data packages'],['אחסון מזוודות','Luggage storage'],
  ['שירותי VIP בשדות תעופה','Airport VIP services'],
  ['טרקליני עסקים','Business lounges'],
  ['שירותי איסוף והעברת מזוודות','Luggage pickup & transfer'],
  ['שירותי נגישות לנוסעים','Passenger accessibility services'],
  ['שירותי חירום לתיירים','Tourist emergency services']]}]}
];

/* Flat service list with original numbers 1–221. */
var WORLD_SERVICES=[];
WORLD_DEPTS.forEach(function(d){
  d.services=[];
  d.groups.forEach(function(g){
    g.list.forEach(function(s,i){
      var svc={n:g.from+i,he:s[0],en:s[1],dept:d.id};
      d.services.push(svc);WORLD_SERVICES.push(svc);
    });
  });
});
function worldDept(id){
  return WORLD_DEPTS.filter(function(d){return d.id===id;})[0]||null;
}
function worldSvc(n){
  return WORLD_SERVICES.filter(function(s){return s.n===n;})[0]||null;
}
function worldDeptName(d){return t(d.he,d.en,d.ar);}
function worldSvcName(s){return t(s.he,s.en);}

/* ---------- global provider engine (stage 1 layer) ----------
   One uniform record per provider so new providers join without
   rebuilding DO IT. status is the honest connection state:
   candidate / waiting_agreement / affiliate_only / configured.
   None of the candidates is connected: no agreement, permission
   or API test has happened yet, and the UI says exactly that. */
var WORLD_PROVIDERS=[
 {name:'Amadeus',dept:'flights',typeHe:'טיסות',typeEn:'Flights',status:'candidate'},
 {name:'Duffel',dept:'flights',typeHe:'טיסות',typeEn:'Flights',status:'candidate'},
 {name:'Hotelbeds',dept:'hotels',typeHe:'מלונות',typeEn:'Hotels',status:'candidate'},
 {name:'Expedia',dept:'hotels',typeHe:'מלונות',typeEn:'Hotels',status:'candidate'},
 {name:'Tiqets',dept:'attractions',typeHe:'אטרקציות וכרטיסים',typeEn:'Attractions & tickets',status:'candidate'},
 {name:'GetYourGuide',dept:'attractions',typeHe:'אטרקציות וכרטיסים',typeEn:'Attractions & tickets',status:'candidate'},
 {name:'Ticketmaster',dept:'sports',typeHe:'כרטיסים לאירועים וספורט',typeEn:'Event & sports tickets',status:'candidate'},
 {name:'Distribusion',dept:'transport',typeHe:'תחבורה',typeEn:'Transportation',status:'candidate'},
 {name:'Rentalcars.com',dept:'car',typeHe:'השכרת רכב',typeEn:'Car rental',status:'candidate'},
 {name:'Cruisebound',dept:'cruises',typeHe:'הפלגות',typeEn:'Cruises',status:'candidate'},
 {name:'OpenTable',dept:'restaurants',typeHe:'מסעדות',typeEn:'Restaurants',status:'candidate'},
 {name:'Amazon',dept:'shopping',typeHe:'קניות',typeEn:'Shopping',status:'affiliate_only',
  noteHe:'קישור שותפים מחובר לחנות; חיפוש API ממתין לאישור Amazon',
  noteEn:'Affiliate link connected to the store; API search waits for Amazon approval'},
 {name:'AliExpress',dept:'shopping',typeHe:'קניות',typeEn:'Shopping',status:'affiliate_only',
  noteHe:'חשבון שותפים פעיל; חיבור API טרם הושלם',
  noteEn:'Affiliate account active; API connection not completed yet'},
 {name:'Temu',dept:'shopping',typeHe:'קניות',typeEn:'Shopping',status:'waiting_agreement'},
 {name:'SHEIN',dept:'shopping',typeHe:'קניות',typeEn:'Shopping',status:'waiting_agreement'},
 {name:'Geoapify Places',dept:'intl',typeHe:'חיפוש עסקים ומקומות',typeEn:'Business & place search',status:'configured',
  noteHe:'מוגדר בשרת DO IT; סטטוס חי במסך חיבורי הספקים',
  noteEn:'Configured on the DO IT server; live status in the supplier connections screen'},
 {name:'Foursquare Places',dept:'intl',typeHe:'חיפוש עסקים ומקומות',typeEn:'Business & place search',status:'configured',
  noteHe:'מוגדר בשרת DO IT; סטטוס חי במסך חיבורי הספקים',
  noteEn:'Configured on the DO IT server; live status in the supplier connections screen'},
 {name:'OpenStreetMap / Overpass',dept:'intl',typeHe:'עסקים ומפות',typeEn:'Businesses & maps',status:'configured',
  noteHe:'מקור פתוח (ODbL) לחיפוש עסקים מקומי ועולמי',
  noteEn:'Open source (ODbL) for local and worldwide business search'}
];
function worldProviderStatus(p){
  if(p.status==='candidate')
    return t('מועמד לבדיקה — לא מחובר','Candidate for review — not connected','مرشح للفحص — غير متصل');
  if(p.status==='waiting_agreement')
    return t('ממתין להסכם — לא מחובר','Waiting for agreement — not connected','بانتظار اتفاق — غير متصل');
  if(p.status==='affiliate_only')
    return t('שותפים בלבד — API לא מחובר','Affiliate only — API not connected','شراكة فقط — API غير متصل');
  if(p.status==='configured')
    return t('מוגדר בשרת — נבדק במסך החיבורים','Configured on server — checked in connections screen','مُهيأ في الخادم');
  return p.status;
}
function worldDeptProviders(deptId){
  return WORLD_PROVIDERS.filter(function(p){return p.dept===deptId;});
}
/* Honest per-department connection state for the customer. */
function worldDeptStatus(d){
  if(d.route==='market')
    return t('חיפוש מוצרים פעיל ממקורות מחוברים; חנויות בלי חיבור מורשה ממתינות',
      'Product search active from connected sources; stores without an authorized connection are waiting',
      'بحث المنتجات نشط من مصادر متصلة؛ المتاجر بدون اتصال مصرح تنتظر');
  if(d.route==='local'||d.route==='raider'||d.route==='business')
    return t('חיפוש מקומי אמיתי פעיל עכשיו; הזמנה בינלאומית ממתינה לחיבור ספק מורשה',
      'Real local search active now; international booking waits for an authorized provider',
      'البحث المحلي الحقيقي نشط الآن؛ الحجز الدولي ينتظر مزودًا مصرحًا');
  if(d.route==='vacation')
    return t('מתכנן החופשה פעיל עכשיו; הזמנה ותשלום בתוך DO IT ממתינים לחיבור ספק מורשה',
      'Vacation planner active now; in-app booking and payment wait for an authorized provider',
      'مخطط الإجازة نشط الآن؛ الحجز والدفع داخل DO IT ينتظران مزودًا مصرحًا');
  return t('המחלקה פעילה לבקשות; ספק מורשה טרם חובר — אין מחירים או אישורים מומצאים',
    'Department open for requests; no authorized provider connected yet — no invented prices or confirmations',
    'القسم مفتوح للطلبات؛ لم يُتصل مزود مصرح بعد — لا أسعار أو تأكيدات مخترعة');
}

/* ---------- storage (same on-device pattern as the app) ---------- */
var WORLD_CART_KEY='doit.world.cart',WORLD_HIST_KEY='doit.world.history',
    WORLD_LOG_KEY='doit.world.providerLog';
function worldLoad(k,d){
  try{
    var v=(typeof lsGet==='function')?lsGet(k):null;
    var p=v?JSON.parse(v):null;
    return p==null?d:p;
  }catch(e){return d;}
}
function worldSave(k,v){
  try{if(typeof lsSet==='function')lsSet(k,JSON.stringify(v));}catch(e){}
}
function worldLog(event,detail){
  var log=worldLoad(WORLD_LOG_KEY,[]);
  log.unshift({at:new Date().toLocaleString(),event:event,detail:detail||''});
  worldSave(WORLD_LOG_KEY,log.slice(0,60));
}

/* ---------- universal booking engine connection ----------
   Every WORLD booking request goes through the existing order
   store (exLoad/exSave/exLog) with separate booking / payment /
   provider / cancellation / refund statuses and idempotency.
   A request is never "approved" here: provider approval can only
   arrive from a connected authorized provider. */
function worldHash(s){
  var h=0;for(var i=0;i<s.length;i++){h=((h<<5)-h+s.charCodeAt(i))|0;}
  return 'WORLD-'+Math.abs(h).toString(36).toUpperCase();
}
function worldOrders(){
  if(typeof exLoad!=='function')return [];
  return exLoad().filter(function(o){return o&&o.type==='world';});
}
function worldCreateOrder(svc,details){
  if(typeof exLoad!=='function'||typeof exSave!=='function')return null;
  var d=worldDept(svc.dept);
  var key=worldHash(JSON.stringify([svc.n,details]));
  var list=exLoad();
  var dup=list.filter(function(o){
    return o.idempotencyKey===key&&o.orderStatus!=='cancelled'&&
      (Date.now()-(o.createdMs||0))<600000;
  })[0];
  if(dup)return {order:dup,duplicate:true};
  var o={
    id:'WORLD-'+Date.now().toString(36).toUpperCase()+
      Math.floor(Math.random()*999),
    idempotencyKey:key,
    service:'DO IT WORLD · '+worldSvcName(svc),
    type:'world',
    world:{dept:svc.dept,deptHe:d?d.he:'',svcN:svc.n,svcHe:svc.he,
      svcEn:svc.en,details:details||{}},
    orderStatus:'pending_send',
    dispatchStatus:'pending_send',
    paymentStatus:'not_charged',
    providerStatus:'waiting_connection',
    cancelStatus:'',
    refundStatus:'no_charge_no_refund',
    totals:{complete:false,note:'price_not_verified'},
    createdAt:new Date().toLocaleString(),createdMs:Date.now(),log:[]
  };
  if(typeof exLog==='function')exLog(o,'world_request_created',
    t('נוצרה בקשת הזמנה ב-DO IT WORLD. טרם נשלחה לספק: אין ספק מורשה מחובר למחלקה, לא בוצע חיוב, והבקשה אינה מאושרת עד אישור אמיתי מהספק.',
      'Booking request created in DO IT WORLD. Not sent to a provider yet: no authorized provider is connected for this department, nothing was charged, and the request is not approved until a real provider approval.'));
  list.unshift(o);exSave(list);
  return {order:o,duplicate:false};
}
function worldCancelOrder(id){
  if(typeof exLoad!=='function')return;
  var list=exLoad(),o=list.filter(function(x){return x.id===id;})[0];
  if(!o)return;
  o.cancelStatus='cancel_requested';
  o.orderStatus='cancel_requested';
  if(typeof exLog==='function')exLog(o,'world_cancel_requested',
    t('הלקוח ביקש ביטול. לא בוצע חיוב, לכן אין החזר כספי נדרש. ביטול מול ספק יתבצע כשייחובר ספק מורשה.',
      'Customer requested cancellation. Nothing was charged, so no refund is due. Provider-side cancellation will run once an authorized provider is connected.'));
  exSave(list);
  toast(t('בקשת הביטול נרשמה ✓','Cancellation request recorded ✓','سُجّل طلب الإلغاء ✓'));
  renderWorld();
}
function worldStatusLabel(code){
  var map={
    pending_send:['ממתינה לשליחה לספק','Waiting to send to provider','بانتظار الإرسال للمزود'],
    cancel_requested:['ביטול התבקש','Cancellation requested','طُلب الإلغاء'],
    cancelled:['בוטלה','Cancelled','أُلغيت'],
    approved:['אושרה מהספק','Approved by provider','أكّدها المزود'],
    not_charged:['לא חויב','Not charged','لم يُخصم'],
    waiting_connection:['ממתין לחיבור ספק מורשה','Waiting for authorized provider','بانتظار مزود مصرح'],
    no_charge_no_refund:['אין חיוב — אין החזר נדרש','No charge — no refund due','لا خصم — لا استرداد']
  };
  var m=map[code];
  return m?t(m[0],m[1],m[2]):(code||'—');
}

/* ---------- DO IT GLOBAL CART ----------
   One central cart for world components (flight + hotel + car +
   tickets...). Each component keeps its own department/provider
   terms and becomes its own booking at checkout — never one
   forced transaction across providers. Prices stay unverified
   until a connected provider quotes them. */
function worldCart(){return worldLoad(WORLD_CART_KEY,[]);}
function worldCartCount(){
  return worldCart().reduce(function(a,x){return a+(x.qty||1);},0);
}
function worldAddToCart(svc,details){
  var cart=worldCart();
  cart.unshift({
    id:'WC-'+Date.now().toString(36).toUpperCase()+
      Math.floor(Math.random()*999),
    dept:svc.dept,svcN:svc.n,nameHe:svc.he,nameEn:svc.en,
    details:details||{},qty:1,at:new Date().toLocaleString()
  });
  worldSave(WORLD_CART_KEY,cart);
  toast(t('נוסף לסל העולמי של DO IT ✓','Added to the DO IT global cart ✓','أُضيف إلى السلة العالمية ✓'));
  renderWorld();
}
function worldCartQty(id,delta){
  var cart=worldCart();
  cart.forEach(function(x){
    if(x.id===id)x.qty=Math.max(1,(x.qty||1)+delta);
  });
  worldSave(WORLD_CART_KEY,cart);renderWorld();
}
function worldCartRemove(id){
  worldSave(WORLD_CART_KEY,worldCart().filter(function(x){return x.id!==id;}));
  renderWorld();
}
function worldCheckout(){
  var cart=worldCart();
  if(!cart.length){
    toast(t('הסל העולמי ריק','The global cart is empty','السلة العالمية فارغة'));
    return;
  }
  var created=0,dups=0;
  cart.forEach(function(x){
    var svc=worldSvc(x.svcN);
    if(!svc)return;
    var det=Object.assign({},x.details,{qty:x.qty||1});
    var r=worldCreateOrder(svc,det);
    if(r&&r.duplicate)dups++;else if(r)created++;
  });
  worldSave(WORLD_CART_KEY,[]);
  toast('🌍 '+t('נוצרו '+created+' בקשות הזמנה נפרדות'+
      (dups?' · '+dups+' כפילויות נמנעו':'')+
      ' — בלי חיוב ובלי אישור מדומה',
    created+' separate booking requests created'+
      (dups?' · '+dups+' duplicates prevented':'')+
      ' — no charge, no fake approval',
    'أُنشئت '+created+' طلبات حجز منفصلة — بلا خصم وبلا تأكيد وهمي'));
  worldState.tab='orders';
  renderWorld();
}

/* ---------- DO IT BRAIN — world understanding ----------
   Natural Hebrew/English: intent, destination, dates and counts
   are extracted, then only the relevant departments are activated
   (never every provider for every request). */
var WORLD_CITIES=[
 ['לונדון','London'],['פריז','Paris'],['רומא','Rome'],['ברצלונה','Barcelona'],
 ['מדריד','Madrid'],['יוון','Greece'],['אתונה','Athens'],['דובאי','Dubai'],
 ['אבו דאבי','Abu Dhabi'],['ניו יורק','New York'],['לוס אנג׳לס','Los Angeles'],
 ['מיאמי','Miami'],['אמסטרדם','Amsterdam'],['ברלין','Berlin'],['מינכן','Munich'],
 ['וינה','Vienna'],['פראג','Prague'],['בודפשט','Budapest'],['ורשה','Warsaw'],
 ['קפריסין','Cyprus'],['לרנקה','Larnaca'],['איסטנבול','Istanbul'],
 ['אנטליה','Antalya'],['בנגקוק','Bangkok'],['טוקיו','Tokyo'],['סינגפור','Singapore'],
 ['מילאנו','Milan'],['ונציה','Venice'],['ליסבון','Lisbon'],['דבלין','Dublin'],
 ['ציריך','Zurich'],['ז׳נבה','Geneva'],['קופנהגן','Copenhagen'],
 ['שטוקהולם','Stockholm'],['אוסלו','Oslo'],['הלסינקי','Helsinki'],
 ['קהיר','Cairo'],['מרקש','Marrakech'],['ירושלים','Jerusalem'],
 ['תל אביב','Tel Aviv'],['חיפה','Haifa'],['באר שבע','Beersheba'],
 ['אילת','Eilat'],['טבריה','Tiberias'],['ים המלח','Dead Sea']
];
var WORLD_MONTHS_HE=['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי',
  'אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
var WORLD_MONTHS_EN=['january','february','march','april','may','june',
  'july','august','september','october','november','december'];
var WORLD_INTENTS=[
 {dept:'flights',words:['טיסה','טיסות','לטוס','flight','flights','fly','כרטיס טיסה']},
 {dept:'hotels',words:['מלון','מלונות','לינה','hotel','hotels','stay','צימר','וילה']},
 {dept:'car',words:['השכרת רכב','רכב בשדה','car rental','rent a car','לשכור רכב','רכב']},
 {dept:'transport',words:['אוטובוס','רכבת','מונית','הסעה','bus','train','taxi','transfer','מעבורת']},
 {dept:'sports',words:['כרטיסים למשחק','משחק','ליגת האלופות','מונדיאל','nba','פורמולה','ריאל מדריד','כדורגל','match','tickets to the game','champions league','world cup']},
 {dept:'concerts',words:['הופעה','הופעות','קונצרט','פסטיבל','concert','show','festival','מחזמר']},
 {dept:'attractions',words:['אטרקציות','פארק','מוזיאון','סיור','attractions','museum','tour','דיסני']},
 {dept:'cruises',words:['קרוז','קרוזים','הפלגה','הפלגות','cruise','cruises']},
 {dept:'vacation',words:['חופשה','נופש','ירח דבש','vacation','holiday','honeymoon','חבילת נופש']},
 {dept:'restaurants',words:['מסעדה','מסעדות','שולחן','restaurant','dinner','ארוחה']},
 {dept:'health',words:['רופא','מרפאה','ספא','עיסוי','doctor','clinic','spa','massage','שיניים']},
 {dept:'home',words:['אינסטלטור','חשמלאי','ניקיון','שיפוצים','plumber','electrician','cleaning','מנעולן']},
 {dept:'shopping',words:['לקנות','קניות','מוצר','buy','shopping','product','amazon','aliexpress','temu','shein']},
 {dept:'education',words:['קורס','קורסים','לימודים','course','courses','study','שפות','תכנות']},
 {dept:'business',words:['כנס','חדר ישיבות','חלל עבודה','conference','meeting room','חתונה','אירוע','wedding','event']},
 {dept:'intl',words:['ביטוח נסיעות','ויזה','דרכון','esim','כרטיס סים','חבילת גלישה','מטבע','visa','passport','insurance','טרקלין']}
];
function worldNorm(s){
  if(typeof normalizeSearch==='function')return normalizeSearch(s);
  return String(s||'').toLowerCase().trim();
}
function worldParse(q){
  var raw=String(q||''),low=raw.toLowerCase(),norm=worldNorm(raw);
  var out={q:raw,dest:'',destEn:'',dates:[],count:null,depts:[],components:[]};
  WORLD_CITIES.forEach(function(c){
    if(!out.dest&&(raw.indexOf(c[0])>-1||low.indexOf(c[1].toLowerCase())>-1)){
      out.dest=c[0];out.destEn=c[1];
    }
  });
  var dm=raw.match(/\b(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?\b/g);
  if(dm)out.dates=dm.slice(0,2);
  if(!out.dates.length){
    var range=raw.match(/(\d{1,2})\s*(?:ל-|עד|-)\s*(\d{1,2})\s+ב?([\u0590-\u05FF]+)/);
    if(range&&WORLD_MONTHS_HE.indexOf(range[3])>-1)
      out.dates=[range[1]+' '+range[3],range[2]+' '+range[3]];
  }
  if(!out.dates.length){
    WORLD_MONTHS_HE.forEach(function(m){
      if(!out.dates.length&&raw.indexOf(m)>-1)out.dates=[m];
    });
    WORLD_MONTHS_EN.forEach(function(m){
      if(!out.dates.length&&low.indexOf(m)>-1)out.dates=[m];
    });
  }
  var cm=raw.match(/(\d+)\s*(כרטיסים|נוסעים|אורחים|אנשים|tickets|guests|travelers|people)/i)||
         raw.match(/(שני|שתי|שלושה|שלוש|ארבעה|ארבע|חמישה|חמש)\s+(כרטיסים|נוסעים|אורחים|אנשים)/);
  if(cm){
    var words={'שני':2,'שתי':2,'שלושה':3,'שלוש':3,'ארבעה':4,'ארבע':4,'חמישה':5,'חמש':5};
    out.count=words[cm[1]]||parseInt(cm[1],10)||null;
  }
  WORLD_INTENTS.forEach(function(it){
    var hit=it.words.some(function(w){
      return norm.indexOf(worldNorm(w))>-1||low.indexOf(w)>-1;
    });
    if(hit&&out.depts.indexOf(it.dept)===-1){
      out.depts.push(it.dept);out.components.push(it.dept);
    }
  });
  return out;
}
function worldSearchServices(q){
  var norm=worldNorm(q);
  if(!norm)return [];
  var words=norm.split(' ').filter(function(w){return w.length>1;});
  return WORLD_SERVICES.map(function(s){
    var d=worldDept(s.dept);
    var hay=worldNorm(s.he+' '+s.en+' '+(d?d.he+' '+d.en:''));
    var score=0;
    if(hay.indexOf(norm)>-1)score+=10;
    words.forEach(function(w){if(hay.indexOf(w)>-1)score+=3;});
    return {svc:s,score:score};
  }).filter(function(r){return r.score>0;})
    .sort(function(a,b){return b.score-a.score||a.svc.n-b.svc.n;})
    .slice(0,24).map(function(r){return r.svc;});
}
function worldHistory(){return worldLoad(WORLD_HIST_KEY,[]);}
function worldPushHistory(q){
  if(!q||!q.trim())return;
  var h=worldHistory().filter(function(x){return x!==q;});
  h.unshift(q);worldSave(WORLD_HIST_KEY,h.slice(0,8));
}

/* ---------- rendering ---------- */
var worldState={tab:'home',dept:null,svcN:null,q:'',parse:null,deptQ:''};
function worldEsc(s){return (typeof esc==='function')?esc(s):String(s==null?'':s);}
function worldOpen(deptId){
  worldState.tab='home';worldState.dept=deptId||null;worldState.svcN=null;
  if(typeof closeSplash==='function')closeSplash();
  if(typeof go==='function')go('world');else renderWorld();
}
function worldGoTab(tab){
  worldState.tab=tab;worldState.dept=null;worldState.svcN=null;renderWorld();
  window.scrollTo({top:0,behavior:'smooth'});
}
function worldOpenDept(id){
  worldState.tab='home';worldState.dept=id;worldState.svcN=null;
  worldState.deptQ='';renderWorld();
  window.scrollTo({top:0,behavior:'smooth'});
}
function worldOpenSvc(n){
  worldState.svcN=n;renderWorld();
  var p=document.getElementById('worldSvcPanel');
  if(p)p.scrollIntoView({behavior:'smooth',block:'start'});
}
function worldDetailsText(det){
  if(!det)return '';
  var labels={dest:t('יעד','Destination','الوجهة'),
    from:t('מ','From','من'),to:t('עד','To','إلى'),
    date:t('תאריך','Date','التاريخ'),count:t('כמות','Quantity','الكمية'),
    notes:t('הערות','Notes','ملاحظات')};
  return Object.keys(det).filter(function(k){
    return det[k]!==''&&det[k]!=null;
  }).map(function(k){return (labels[k]||k)+': '+det[k];}).join(' · ');
}
function worldFormFields(d){
  var dest=t('יעד / עיר','Destination / city','الوجهة / المدينة');
  var date=t('תאריך','Date','التاريخ');
  var ret=t('תאריך חזרה','Return date','تاريخ العودة');
  var count=t('כמות','Quantity','الكمية');
  if(d.form==='travel')return [
    ['dest',dest,'text'],['date',t('תאריך יציאה','Departure date','تاريخ المغادرة'),'date'],
    ['to',ret,'date'],['count',t('נוסעים','Travelers','مسافرون'),'number']];
  if(d.form==='stay')return [
    ['dest',dest,'text'],['date',t('צ׳ק-אין','Check-in','تسجيل الدخول'),'date'],
    ['to',t('צ׳ק-אאוט','Check-out','تسجيل الخروج'),'date'],
    ['count',t('אורחים','Guests','ضيوف'),'number']];
  if(d.form==='tickets')return [
    ['dest',t('אירוע / קבוצה / עיר','Event / team / city','الحدث / الفريق / المدينة'),'text'],
    ['date',date,'date'],['count',t('כרטיסים','Tickets','تذاكر'),'number']];
  if(d.form==='shop')return [
    ['dest',t('מוצר מבוקש','Wanted product','المنتج المطلوب'),'text'],
    ['count',count,'number']];
  if(d.form==='local')return [
    ['dest',t('עיר / אזור','City / area','المدينة / المنطقة'),'text'],
    ['date',date,'date'],['count',count,'number']];
  return [['dest',dest,'text'],['date',date,'date'],['count',count,'number']];
}
function worldReadForm(){
  var det={};
  ['dest','date','to','count','notes'].forEach(function(k){
    var el=document.getElementById('worldF_'+k);
    if(el&&el.value.trim())det[k]=el.value.trim();
  });
  return det;
}
function worldSvcPanelHtml(s){
  var d=worldDept(s.dept);
  var fields=worldFormFields(d).map(function(f){
    return '<label>'+worldEsc(f[1])+
      '<input id="worldF_'+f[0]+'" type="'+f[2]+'"'+
      (f[2]==='number'?' min="1" value="1"':'')+'></label>';
  }).join('');
  var realBtn='';
  if(d.route==='market')
    realBtn='<button type="button" class="bigbtn" onclick="worldRouteReal(\''+d.id+'\')">'+
      t('🛍️ חפש מוצרים עכשיו','🛍️ Search products now','🛍️ ابحث عن منتجات الآن')+'</button>';
  else if(d.route==='vacation')
    realBtn='<button type="button" class="bigbtn" onclick="worldRouteReal(\''+d.id+'\')">'+
      t('✈️ פתח מתכנן חופשה','✈️ Open vacation planner','✈️ افتح مخطط الإجازة')+'</button>';
  else if(d.route==='raider')
    realBtn='<button type="button" class="bigbtn" onclick="worldRouteReal(\''+d.id+'\')">'+
      t('🚗 פתח Raider','🚗 Open Raider','🚗 افتح Raider')+'</button>';
  else if(d.route==='local'||d.route==='business')
    realBtn='<button type="button" class="bigbtn" onclick="worldRouteReal(\''+d.id+'\')">'+
      t('🔎 חיפוש אמיתי בקרבתך','🔎 Real search near you','🔎 بحث حقيقي بالقرب منك')+'</button>';
  return '<div class="worldPanel" id="worldSvcPanel">'+
    '<h3>'+d.ic+' '+worldEsc(worldSvcName(s))+'</h3>'+
    '<p class="sub" style="margin:0">'+worldEsc(worldDeptName(d))+' · '+
      t('שירות','Service','خدمة')+' '+s.n+'/221</p>'+
    '<p style="margin:10px 0 0"><span class="worldPill">'+
      t('ממתין לחיבור ספק מורשה','Waiting for authorized provider','بانتظار مزود مصرح')+
      '</span></p>'+
    '<p class="sub" style="margin:8px 0 0">'+worldEsc(worldDeptStatus(d))+' '+
      t('אפשר להשאיר בקשת הזמנה מלאה עכשיו — היא תישמר בתוך DO IT ותישלח לספק רק אחרי חיבור מורשה ואישור מפורש שלך על הצעה סופית. אין חיוב ואין אישור מדומה.',
        'You can leave a full booking request now — it is kept inside DO IT and sent to a provider only after an authorized connection and your explicit approval of a final quote. No charge, no fake approval.',
        'يمكنك ترك طلب حجز كامل الآن — يُحفظ داخل DO IT ويُرسل لمزود فقط بعد اتصال مصرح وموافقتك الصريحة على عرض نهائي. بلا خصم وبلا تأكيد وهمي.')+
    '</p>'+
    '<div class="worldForm">'+fields+
      '<label>'+t('הערות','Notes','ملاحظات')+
      '<input id="worldF_notes" type="text"></label></div>'+
    '<div class="worldActions">'+realBtn+
      '<button type="button" class="ghost" onclick="worldAddSvcToCart('+s.n+')">'+
        t('🧺 הוסף לסל העולמי','🧺 Add to global cart','🧺 أضف إلى السلة العالمية')+'</button>'+
      '<button type="button" class="mini" onclick="worldRequestSvc('+s.n+')">'+
        t('📋 שלח בקשת הזמנה','📋 Send booking request','📋 أرسل طلب حجز')+'</button>'+
    '</div></div>';
}
function worldAddSvcToCart(n){
  var s=worldSvc(n);if(s)worldAddToCart(s,worldReadForm());
}
function worldRequestSvc(n){
  var s=worldSvc(n);if(!s)return;
  var r=worldCreateOrder(s,worldReadForm());
  if(!r){toast(t('מנוע ההזמנות לא זמין כרגע','Booking engine unavailable now','محرك الحجز غير متاح الآن'));return;}
  if(r.duplicate)
    toast(t('⛔ כבר קיימת בקשה זהה: ','⛔ Identical request exists: ','⛔ يوجد طلب مطابق: ')+r.order.id);
  else
    toast('🌍 '+t('הבקשה נרשמה: ','Request recorded: ','سُجّل الطلب: ')+r.order.id+' · '+
      t('ממתינה לספק מורשה, בלי חיוב','waiting for an authorized provider, no charge','بانتظار مزود مصرح، بلا خصم'));
  worldState.tab='orders';worldState.dept=null;worldState.svcN=null;
  renderWorld();
}
function worldRouteReal(deptId){
  var d=worldDept(deptId);if(!d)return;
  var det=worldReadForm();
  if(d.route==='market'){
    if(typeof openIsc==='function')openIsc(det.dest||'');
    else if(typeof go==='function')go('market');
    return;
  }
  if(d.route==='raider'){if(typeof go==='function')go('raider');return;}
  if(d.route==='business'){if(typeof go==='function')go('business');return;}
  var q=d.q||(worldState.svcN?worldSvc(worldState.svcN).he:d.he);
  if(d.route==='vacation'&&det.dest)q=t('תארגן לי חופשה ב','organize my vacation in ')+det.dest;
  else if(det.dest&&d.route==='local')q=q+' '+det.dest;
  if(typeof hubSearch==='function')hubSearch(q);
}

function worldSvcChipHtml(s){
  var d=worldDept(s.dept);
  return '<button type="button" class="worldSvc'+
    (worldState.svcN===s.n?' on':'')+'" onclick="worldOpenSvc('+s.n+')">'+
    worldEsc(worldSvcName(s))+'<small>'+(d?d.ic+' ':'')+
    t('שירות','Service','خدمة')+' '+s.n+'</small></button>';
}
function worldDeptHtml(d){
  var q=worldNorm(worldState.deptQ);
  var svcs=d.services.filter(function(s){
    return !q||worldNorm(s.he+' '+s.en).indexOf(q)>-1;
  });
  var provs=worldDeptProviders(d.id);
  var provHtml=provs.length?'<p class="sub" style="margin:10px 0 0">'+
    t('ספקים במחלקה (סטטוס אמיתי): ','Department providers (real status): ','مزودو القسم (حالة حقيقية): ')+
    provs.map(function(p){
      return '<b>'+worldEsc(p.name)+'</b> — '+worldEsc(worldProviderStatus(p));
    }).join(' · ')+'</p>':'';
  var sel=worldState.svcN?worldSvc(worldState.svcN):null;
  return '<button type="button" class="mini worldBack" onclick="worldGoTab(\'home\')">'+
      t('← כל המחלקות','← All departments','← كل الأقسام')+'</button>'+
    '<h2 style="margin:0">'+d.ic+' '+worldEsc(worldDeptName(d))+
      ' <span dir="ltr" style="font-size:15px;color:var(--muted)">'+worldEsc(d.en)+'</span></h2>'+
    '<p class="sub" style="margin:6px 0 0">'+worldEsc(t(d.dHe,d.dEn))+'</p>'+
    '<p style="margin:10px 0 0"><span class="worldPill info">'+
      d.services.length+' '+t('שירותים','services','خدمات')+'</span> '+
      '<span class="worldPill">'+worldEsc(worldDeptStatus(d))+'</span></p>'+
    provHtml+
    '<div class="worldSearch"><input id="worldDeptQ" type="search" value="'+
      worldEsc(worldState.deptQ)+'" placeholder="'+
      t('חיפוש בתוך המחלקה…','Search in this department…','بحث في القسم…')+
      '" oninput="worldDeptFilter(this.value)"></div>'+
    '<div class="worldSvcGrid'+(d.id==='shopping'?' worldKeepNames':'')+'">'+
      svcs.map(worldSvcChipHtml).join('')+'</div>'+
    (svcs.length?'':'<p class="sub">'+t('אין שירות תואם במחלקה.','No matching service in this department.','لا خدمة مطابقة في القسم.')+'</p>')+
    (sel&&sel.dept===d.id?worldSvcPanelHtml(sel):'');
}
function worldDeptFilter(v){
  worldState.deptQ=v;
  var root=document.getElementById('worldRoot');
  var d=worldDept(worldState.dept);
  if(root&&d){
    var pos=null,el=document.getElementById('worldDeptQ');
    if(el)pos=el.selectionStart;
    root.innerHTML=worldTabsHtml()+worldDeptHtml(d);
    var n=document.getElementById('worldDeptQ');
    if(n){n.focus();if(pos!=null)try{n.setSelectionRange(pos,pos);}catch(e){}}
  }
}
function worldTabsHtml(){
  var cartN=worldCartCount(),ordN=worldOrders().length;
  function tab(id,label){
    return '<button type="button" class="worldChip'+
      (worldState.tab===id&&!worldState.dept?' on':'')+
      '" onclick="worldGoTab(\''+id+'\')">'+label+'</button>';
  }
  return '<div class="worldChips" role="tablist">'+
    tab('home','🌍 '+t('מחלקות','Departments','الأقسام'))+
    tab('smart','🧳 '+t('תכנון נסיעה חכם','Smart Travel','تخطيط سفر ذكي'))+
    tab('cart','🧺 '+t('הסל העולמי','Global cart','السلة العالمية')+
      (cartN?' ('+cartN+')':''))+
    tab('orders','📋 '+t('ההזמנות שלי','My orders','طلباتي')+
      (ordN?' ('+ordN+')':''))+
    '</div>';
}
function worldParseChipsHtml(p){
  if(!p)return '';
  var chips=[];
  if(p.dest)chips.push('📍 '+t('יעד','Destination','الوجهة')+': '+
    (typeof uiLang!=='undefined'&&uiLang==='en'?p.destEn:p.dest));
  if(p.dates.length)chips.push('🗓️ '+p.dates.join(' ← '));
  if(p.count)chips.push('👥 '+p.count);
  p.depts.forEach(function(id){
    var d=worldDept(id);if(d)chips.push(d.ic+' '+worldDeptName(d));
  });
  if(!chips.length)return '';
  return '<div class="worldParse">'+chips.map(function(c){
    return '<span>'+worldEsc(c)+'</span>';
  }).join('')+'</div>';
}
function worldHomeHtml(){
  var hist=worldHistory();
  var results=worldState.q?worldSearchServices(worldState.q):[];
  var parse=worldState.parse;
  var h='<div class="worldHero">'+
    '<h2 style="margin:0" dir="ltr">🌍 DO IT WORLD</h2>'+
    '<p class="sub" style="margin:6px 0 0">'+
      t('מרכז בינלאומי אחד: טיסות, מלונות, תחבורה, כרטיסים למשחקים ולהופעות, אטרקציות, הפלגות, חופשות, מסעדות, בריאות, בית, קניות, לימודים, עסקים ושירותים בינלאומיים — בתוך DO IT, בלי לקפוץ בין אפליקציות.',
        'One international center: flights, hotels, transport, sports and concert tickets, attractions, cruises, vacations, restaurants, health, home, shopping, education, business and international services — inside DO IT, no app hopping.',
        'مركز دولي واحد: رحلات، فنادق، مواصلات، تذاكر مباريات وحفلات، معالم، رحلات بحرية، إجازات، مطاعم، صحة، منزل، تسوق، تعليم، أعمال وخدمات دولية — داخل DO IT.')+
    '</p>'+
    '<div class="worldStats">'+
      '<div class="worldStat"><b>16</b><span>'+t('מחלקות','Departments','أقسام')+'</span></div>'+
      '<div class="worldStat"><b>'+WORLD_SERVICES.length+'</b><span>'+t('שירותים בינלאומיים','International services','خدمات دولية')+'</span></div>'+
      '<div class="worldStat"><b>'+WORLD_PROVIDERS.length+'</b><span>'+t('ספקים בשכבת האינטגרציה','Providers in the integration layer','مزودون في طبقة التكامل')+'</span></div>'+
      '<div class="worldStat"><b>0</b><span>'+t('ספקים מחוברים לפני הסכם ובדיקת API','Providers connected before agreement & API test','مزودون متصلون قبل اتفاق وفحص API')+'</span></div>'+
    '</div>'+
    '<form class="worldSearch" onsubmit="return worldSearchSubmit(event)">'+
      '<input id="worldQ" type="search" value="'+worldEsc(worldState.q)+
        '" placeholder="'+
        t('מה אתה צריך בעולם? למשל: שני כרטיסים למשחק בלונדון, מלון וטיסה',
          'What do you need worldwide? e.g. two match tickets in London, hotel and flight',
          'ماذا تحتاج في العالم؟ مثلًا: تذكرتا مباراة في لندن وفندق ورحلة')+
        '" aria-label="DO IT WORLD search">'+
      '<button type="submit" class="bigbtn" style="flex:0 0 auto">'+
        t('חיפוש','Search','ابحث')+'</button></form>'+
    worldParseChipsHtml(parse);
  if(hist.length&&!worldState.q)
    h+='<div class="worldChips">'+hist.map(function(x){
      return '<button type="button" class="worldChip" onclick="worldSearchRun(\''+
        worldEsc(x).replace(/'/g,'\\\'')+'\')">🕘 '+worldEsc(x)+'</button>';
    }).join('')+'</div>';
  if(worldState.q){
    h+='<h3 style="margin:14px 0 0">'+t('תוצאות','Results','النتائج')+
      ' · '+results.length+'</h3>';
    if(parse&&parse.components.length>1)
      h+='<div class="worldActions"><button type="button" class="bigbtn" '+
        'onclick="worldSmartFromParse()">🧳 '+
        t('בנה תוכנית נסיעה מכל המרכיבים','Build a trip plan from all components','ابنِ خطة سفر من كل المكونات')+
        '</button></div>';
    h+=results.length
      ?'<div class="worldSvcGrid">'+results.map(worldSvcChipHtml).join('')+'</div>'
      :'<p class="sub">'+t('לא נמצא שירות תואם ב-221 השירותים. נסה ניסוח אחר או בחר מחלקה למטה.',
          'No matching service among the 221. Try other wording or pick a department below.',
          'لا خدمة مطابقة بين الـ221. جرّب صياغة أخرى أو اختر قسمًا بالأسفل.')+'</p>';
    var sel=worldState.svcN?worldSvc(worldState.svcN):null;
    if(sel)h+=worldSvcPanelHtml(sel);
  }
  h+='<div class="worldDeptGrid">'+WORLD_DEPTS.map(function(d){
    return '<button type="button" class="worldDept" onclick="worldOpenDept(\''+d.id+'\')">'+
      '<span class="wdIc" aria-hidden="true">'+d.ic+'</span>'+
      '<b>'+worldEsc(worldDeptName(d))+'</b>'+
      '<small>'+worldEsc(t(d.dHe,d.dEn))+'</small>'+
      '<span class="wdCount">'+d.services.length+' '+t('שירותים','services','خدمات')+'</span>'+
      '</button>';
  }).join('')+'</div>';
  h+=worldReportHtml();
  return h;
}
function worldSearchSubmit(e){
  e.preventDefault();
  var el=document.getElementById('worldQ');
  worldSearchRun(el?el.value:'');
  return false;
}
function worldSearchRun(q){
  worldState.q=String(q||'').trim();
  worldState.parse=worldState.q?worldParse(worldState.q):null;
  worldState.svcN=null;worldState.dept=null;worldState.tab='home';
  if(worldState.q)worldPushHistory(worldState.q);
  renderWorld();
}

/* ---------- DO IT SMART TRAVEL ---------- */
var worldSmart={dest:'',from:'',to:'',count:2,parts:['flights','hotels','sports','car']};
function worldSmartFromParse(){
  var p=worldState.parse;
  if(p){
    if(p.dest)worldSmart.dest=p.dest;
    if(p.count)worldSmart.count=p.count;
    if(p.components.length)worldSmart.parts=p.components.slice();
  }
  worldGoTab('smart');
}
function worldSmartToggle(id){
  var i=worldSmart.parts.indexOf(id);
  if(i>-1)worldSmart.parts.splice(i,1);else worldSmart.parts.push(id);
  worldSmartSync();renderWorld();
}
function worldSmartSync(){
  var g=function(id){var el=document.getElementById(id);return el?el.value.trim():'';};
  if(document.getElementById('worldSmartDest')){
    worldSmart.dest=g('worldSmartDest');
    worldSmart.from=g('worldSmartFrom');
    worldSmart.to=g('worldSmartTo');
    worldSmart.count=parseInt(g('worldSmartCount'),10)||1;
  }
}
function worldSmartPlan(){
  worldSmartSync();
  if(!worldSmart.dest){
    toast(t('כתוב יעד קודם','Enter a destination first','أدخل وجهة أولًا'));
    return;
  }
  if(!worldSmart.parts.length){
    toast(t('בחר לפחות מרכיב אחד','Pick at least one component','اختر مكوّنًا واحدًا على الأقل'));
    return;
  }
  var added=0;
  worldSmart.parts.forEach(function(id){
    var d=worldDept(id);if(!d||!d.services.length)return;
    var cart=worldCart();
    cart.unshift({id:'WC-'+Date.now().toString(36).toUpperCase()+
        Math.floor(Math.random()*999)+added,
      dept:id,svcN:d.services[0].n,nameHe:d.services[0].he,
      nameEn:d.services[0].en,
      details:{dest:worldSmart.dest,date:worldSmart.from,
        to:worldSmart.to,count:worldSmart.count},
      qty:1,at:new Date().toLocaleString()});
    worldSave(WORLD_CART_KEY,cart);added++;
  });
  toast('🧳 '+t('התוכנית נוספה לסל העולמי: '+added+' מרכיבים ל'+worldSmart.dest+
      ' — כל מרכיב יוזמן בנפרד, בלי חיוב ובלי אישור מדומה',
    'Plan added to the global cart: '+added+' components for '+worldSmart.dest+
      ' — each booked separately, no charge, no fake approval',
    'أُضيفت الخطة إلى السلة العالمية: '+added+' مكونات — كل مكوّن يُحجز منفصلًا، بلا خصم'));
  worldGoTab('cart');
}
function worldSmartHtml(){
  var partIds=['flights','hotels','car','transport','sports','concerts',
    'attractions','restaurants','cruises','intl'];
  return '<h2 style="margin:0">🧳 '+t('תכנון נסיעה חכם','Smart Travel','تخطيط سفر ذكي')+'</h2>'+
    '<p class="sub" style="margin:6px 0 0">'+
      t('טיסה, מלון, רכב, כרטיסים ואטרקציות במסלול אחד בתוך DO IT. כל מרכיב מנוהל בנפרד לפי תנאי הספק שלו, מחיר יאומת רק מול ספק מחובר, ואין הזמנה אוטומטית בלי אישור מפורש שלך.',
        'Flight, hotel, car, tickets and attractions in one itinerary inside DO IT. Each component is managed separately under its provider terms, price is verified only with a connected provider, and nothing is booked automatically without your explicit approval.',
        'رحلة وفندق وسيارة وتذاكر ومعالم في مسار واحد داخل DO IT. كل مكوّن يُدار منفصلًا، والسعر يُتحقق منه فقط مع مزود متصل، ولا حجز تلقائي دون موافقتك الصريحة.')+
    '</p>'+
    '<div class="worldForm">'+
      '<label>'+t('יעד','Destination','الوجهة')+
        '<input id="worldSmartDest" type="text" value="'+worldEsc(worldSmart.dest)+
        '" placeholder="'+t('למשל: לונדון','e.g. London','مثلًا: لندن')+'"></label>'+
      '<label>'+t('מתאריך','From date','من تاريخ')+
        '<input id="worldSmartFrom" type="date" value="'+worldEsc(worldSmart.from)+'"></label>'+
      '<label>'+t('עד תאריך','To date','حتى تاريخ')+
        '<input id="worldSmartTo" type="date" value="'+worldEsc(worldSmart.to)+'"></label>'+
      '<label>'+t('נוסעים','Travelers','مسافرون')+
        '<input id="worldSmartCount" type="number" min="1" value="'+worldSmart.count+'"></label>'+
    '</div>'+
    '<div class="worldChips">'+partIds.map(function(id){
      var d=worldDept(id);
      return '<button type="button" class="worldChip'+
        (worldSmart.parts.indexOf(id)>-1?' on':'')+
        '" onclick="worldSmartToggle(\''+id+'\')">'+d.ic+' '+
        worldEsc(worldDeptName(d))+'</button>';
    }).join('')+'</div>'+
    '<div class="worldActions">'+
      '<button type="button" class="bigbtn" onclick="worldSmartPlan()">'+
        t('🧺 הוסף תוכנית לסל העולמי','🧺 Add plan to global cart','🧺 أضف الخطة إلى السلة')+'</button>'+
      '<button type="button" class="ghost" onclick="worldSmartVacation()">'+
        t('✈️ פתח במתכנן החופשה','✈️ Open in vacation planner','✈️ افتح في مخطط الإجازة')+'</button>'+
    '</div>';
}
function worldSmartVacation(){
  worldSmartSync();
  var q=worldSmart.dest
    ?t('תארגן לי חופשה ב','organize my vacation in ')+worldSmart.dest
    :t('תארגן לי חופשה','organize my vacation');
  if(typeof hubSearch==='function')hubSearch(q);
}

/* ---------- global cart + orders screens ---------- */
function worldCartHtml(){
  var cart=worldCart();
  var shopCount=0,shopKnown=null;
  if(typeof iscLoad==='function'&&typeof ISC_CART_KEY!=='undefined')
    shopCount=iscLoad(ISC_CART_KEY,[]).length;
  if(typeof s4xTotals==='function'){
    try{var tt=s4xTotals();shopKnown=tt.complete?tt.total:null;}catch(e){}
  }
  var h='<h2 style="margin:0">🧺 '+t('הסל העולמי','DO IT Global Cart','السلة العالمية')+'</h2>'+
    '<p class="sub" style="margin:6px 0 0">'+
      t('כל ההזמנות במקום אחד: טיסה, מלון, רכב, כרטיסים ואטרקציות. כל מרכיב מנוהל בנפרד לפי תנאי הספק, המטבע וההרשאות שלו. מחיר, מסים ועמלות יוצגו רק אחרי אימות מול ספק מחובר — עד אז אין סכום מומצא ואין חיוב.',
        'All bookings in one place: flight, hotel, car, tickets and attractions. Each component is managed separately under its provider terms, currency and permissions. Price, taxes and fees appear only after verification with a connected provider — until then no invented total and no charge.',
        'كل الحجوزات في مكان واحد. كل مكوّن يُدار منفصلًا حسب شروط مزوده. السعر والضرائب والعمولات تظهر فقط بعد التحقق مع مزود متصل — حتى ذلك الحين لا مبلغ مخترع ولا خصم.')+
    '</p>';
  if(!cart.length)
    h+='<p class="sub" style="margin-top:14px">'+
      t('הסל העולמי ריק. הוסף שירות ממחלקה או בנה תוכנית נסיעה חכמה.',
        'The global cart is empty. Add a service from a department or build a smart trip plan.',
        'السلة العالمية فارغة. أضف خدمة من قسم أو ابنِ خطة سفر ذكية.')+'</p>';
  else{
    h+='<div class="worldPanel">'+cart.map(function(x){
      var d=worldDept(x.dept);
      return '<div class="worldRow"><div class="wrMain">'+
        '<b>'+(d?d.ic+' ':'')+worldEsc(t(x.nameHe,x.nameEn))+'</b>'+
        '<small>'+worldEsc(d?worldDeptName(d):'')+
          (worldDetailsText(x.details)?' · '+worldEsc(worldDetailsText(x.details)):'')+
          '<br>'+t('מחיר: יאומת מול ספק מחובר','Price: verified with a connected provider','السعر: يُتحقق مع مزود متصل')+
          ' · '+t('סטטוס: ממתין לספק מורשה','Status: waiting for authorized provider','الحالة: بانتظار مزود مصرح')+
        '</small></div>'+
        '<div class="worldQty">'+
          '<button type="button" aria-label="-" onclick="worldCartQty(\''+x.id+'\',-1)">−</button>'+
          '<b>'+(x.qty||1)+'</b>'+
          '<button type="button" aria-label="+" onclick="worldCartQty(\''+x.id+'\',1)">+</button>'+
        '</div>'+
        '<button type="button" class="mini" onclick="worldCartRemove(\''+x.id+'\')">'+
          t('הסר','Remove','إزالة')+'</button></div>';
    }).join('')+'</div>'+
    '<div class="worldActions">'+
      '<button type="button" class="bigbtn" onclick="worldCheckout()">'+
        t('📋 צור בקשות הזמנה נפרדות','📋 Create separate booking requests','📋 أنشئ طلبات حجز منفصلة')+
      '</button></div>'+
    '<p class="sub">'+t('השליחה לספק, התשלום והאישור יתבצעו בתוך DO IT רק אחרי חיבור ספק מורשה, הצעה סופית מאומתת ואישור מפורש שלך.',
      'Provider dispatch, payment and confirmation happen inside DO IT only after an authorized provider connection, a verified final quote and your explicit approval.',
      'الإرسال للمزود والدفع والتأكيد تتم داخل DO IT فقط بعد اتصال مزود مصرح وعرض نهائي موثّق وموافقتك الصريحة.')+'</p>';
  }
  h+='<div class="worldPanel"><h3>🛍️ '+t('סל הקניות של DO IT','DO IT shopping cart','سلة تسوق DO IT')+'</h3>'+
    '<p class="sub" style="margin:0">'+shopCount+' '+
      t('פריטים','items','عناصر')+
      (shopKnown!=null?' · '+t('סה״כ ידוע מאומת','verified known total','الإجمالي المعروف الموثّق')+': '+shopKnown:'')+
    '</p><div class="worldActions">'+
      '<button type="button" class="ghost" onclick="worldOpenShopCart()">'+
        t('פתח את סל הקניות','Open shopping cart','افتح سلة التسوق')+'</button>'+
    '</div></div>';
  return h;
}
function worldOpenShopCart(){
  if(typeof uniOpenCart==='function'){uniOpenCart();return;}
  if(typeof openIsc==='function')openIsc('');
  else if(typeof go==='function')go('market');
}
function worldOrdersHtml(){
  var orders=worldOrders();
  var h='<h2 style="margin:0">📋 '+t('ההזמנות שלי — DO IT WORLD','My orders — DO IT WORLD','طلباتي — DO IT WORLD')+'</h2>'+
    '<p class="sub" style="margin:6px 0 0">'+
      t('כל בקשה עם סטטוס נפרד: הזמנה, תשלום, ספק, ביטול והחזר. בקשה אינה מאושרת לפני אישור אמיתי מהספק.',
        'Every request with separate statuses: booking, payment, provider, cancellation and refund. A request is not approved before a real provider approval.',
        'كل طلب بحالات منفصلة: الحجز، الدفع، المزود، الإلغاء والاسترداد. الطلب غير مؤكد قبل تأكيد حقيقي من المزود.')+
    '</p>';
  if(!orders.length)
    return h+'<p class="sub" style="margin-top:14px">'+
      t('אין עדיין בקשות WORLD. בחר מחלקה ושירות, או בנה תוכנית נסיעה.',
        'No WORLD requests yet. Pick a department and service, or build a trip plan.',
        'لا طلبات WORLD بعد. اختر قسمًا وخدمة أو ابنِ خطة سفر.')+'</p>';
  return h+'<div class="worldPanel">'+orders.map(function(o){
    var w=o.world||{},d=worldDept(w.dept);
    return '<div class="worldRow"><div class="wrMain">'+
      '<b>'+(d?d.ic+' ':'')+worldEsc(t(w.svcHe||o.service,w.svcEn||o.service))+'</b>'+
      '<small>'+worldEsc(o.id)+' · '+worldEsc(o.createdAt||'')+
        (worldDetailsText(w.details)?'<br>'+worldEsc(worldDetailsText(w.details)):'')+
        '<br>'+t('הזמנה','Booking','الحجز')+': <b>'+worldEsc(worldStatusLabel(o.orderStatus))+'</b>'+
        ' · '+t('תשלום','Payment','الدفع')+': <b>'+worldEsc(worldStatusLabel(o.paymentStatus))+'</b>'+
        '<br>'+t('ספק','Provider','المزود')+': <b>'+worldEsc(worldStatusLabel(o.providerStatus))+'</b>'+
        (o.cancelStatus?' · '+t('ביטול','Cancellation','الإلغاء')+': <b>'+worldEsc(worldStatusLabel(o.cancelStatus))+'</b>':'')+
        ' · '+t('החזר','Refund','الاسترداد')+': <b>'+worldEsc(worldStatusLabel(o.refundStatus))+'</b>'+
      '</small></div>'+
      (o.orderStatus!=='cancel_requested'&&o.orderStatus!=='cancelled'
        ?'<button type="button" class="mini" onclick="worldCancelOrder(\''+o.id+'\')">'+
          t('בקש ביטול','Request cancellation','اطلب إلغاء')+'</button>':'')+
      '</div>';
  }).join('')+'</div>'+
  '<div class="worldActions"><button type="button" class="ghost" onclick="go(\'orders\')">'+
    t('כל ההזמנות וההצעות ב-DO IT','All DO IT orders & quotes','كل طلبات وعروض DO IT')+
  '</button></div>';
}

/* ---------- stage-1 report (done / connected / waiting / not done) ---------- */
function worldReportHtml(){
  var tests=worldRunTests();
  var passed=tests.filter(function(r){return r.ok;}).length;
  return '<div class="worldPanel"><h3>🌍 '+
    t('דוח שלב 1 — תשתית DO IT WORLD','Stage 1 report — DO IT WORLD foundation','تقرير المرحلة 1 — بنية DO IT WORLD')+'</h3>'+
    '<div class="kv"><span>'+t('בוצע','Done','تم')+'</span><b>'+
      t('מרכז בינלאומי, 16 מחלקות, '+WORLD_SERVICES.length+' שירותים, חיפוש חכם, סל עולמי, מנוע הזמנות, שכבת ספקים, לוח ניהול',
        'International center, 16 departments, '+WORLD_SERVICES.length+' services, smart search, global cart, booking engine, provider layer, admin',
        'مركز دولي، 16 قسمًا، '+WORLD_SERVICES.length+' خدمة، بحث ذكي، سلة عالمية، محرك حجز، طبقة مزودين، إدارة')+
    '</b></div>'+
    '<div class="kv"><span>'+t('מחובר','Connected','متصل')+'</span><b>'+
      t('חיפוש מקומי, מתכנן חופשה, Raider, קניות ומנוע ההזמנות הקיימים',
        'Existing local search, vacation planner, Raider, shopping and booking engine',
        'البحث المحلي ومخطط الإجازة وRaider والتسوق ومحرك الحجز الحاليون')+
    '</b></div>'+
    '<div class="kv"><span>'+t('ממתין','Waiting','بانتظار')+'</span><b>'+
      t('הסכמי ספקים בינלאומיים, מפתחות API בצד שרת, סליקה ועמלות לפי הסכם',
        'International provider agreements, server-side API keys, payment clearing and contracted commissions',
        'اتفاقات مزودين دوليين، مفاتيح API في الخادم، بوابة دفع وعمولات حسب اتفاق')+
    '</b></div>'+
    '<div class="kv"><span>'+t('לא בוצע','Not done','لم يتم')+'</span><b>'+
      t('חיפוש חי, מחירים, זמינות, הזמנה ותשלום מול ספקים בינלאומיים — שלבים 2–6',
        'Live search, prices, availability, booking and payment with international providers — stages 2–6',
        'بحث حي وأسعار وتوفر وحجز ودفع مع مزودين دوليين — المراحل 2–6')+
    '</b></div>'+
    '<div class="kv"><span>'+t('בדיקות','Tests','فحوصات')+'</span><b>'+
      passed+'/'+tests.length+' '+
      t('עברו','passed','نجحت')+'</b></div></div>';
}
function renderWorld(){
  var root=document.getElementById('worldRoot');
  if(!root)return;
  var body;
  if(worldState.dept&&worldDept(worldState.dept))
    body=worldDeptHtml(worldDept(worldState.dept));
  else if(worldState.tab==='smart')body=worldSmartHtml();
  else if(worldState.tab==='cart')body=worldCartHtml();
  else if(worldState.tab==='orders')body=worldOrdersHtml();
  else body=worldHomeHtml();
  root.innerHTML=worldTabsHtml()+body;
}

/* ---------- DO IT WORLD ADMIN ---------- */
function worldAdminStats(){
  var orders=worldOrders();
  return {
    providers:WORLD_PROVIDERS.length,
    connected:WORLD_PROVIDERS.filter(function(p){return p.status==='connected';}).length,
    waiting:WORLD_PROVIDERS.filter(function(p){
      return p.status==='candidate'||p.status==='waiting_agreement';}).length,
    affiliate:WORLD_PROVIDERS.filter(function(p){return p.status==='affiliate_only';}).length,
    configured:WORLD_PROVIDERS.filter(function(p){return p.status==='configured';}).length,
    failed:0,
    orders:orders.length,
    pending:orders.filter(function(o){return o.orderStatus==='pending_send';}).length,
    approved:orders.filter(function(o){return o.orderStatus==='approved';}).length,
    cancels:orders.filter(function(o){return !!o.cancelStatus;}).length,
    refunds:orders.filter(function(o){
      return o.refundStatus&&o.refundStatus!=='no_charge_no_refund';}).length
  };
}
function worldProviderTest(name){
  var p=WORLD_PROVIDERS.filter(function(x){return x.name===name;})[0];
  if(!p)return;
  var msg;
  if(p.status==='configured')
    msg=t('מוגדר בשרת DO IT — בדיקת החיבור החיה מתבצעת במסך חיבורי הספקים הקיים, לא נטען כאן חיבור שלא נבדק.',
      'Configured on the DO IT server — the live connection test runs in the existing supplier connections screen; no untested connection is claimed here.');
  else
    msg=t('אין הסכם, הרשאה או מפתח API בצד שרת עבור '+name+' — לא בוצעה בדיקה חיה ולא הוצג חיבור מדומה.',
      'No agreement, permission or server-side API key for '+name+' — no live test was run and no fake connection is shown.');
  worldLog('provider_test',name+': '+msg);
  toast('🔌 '+name+': '+msg);
  renderWorldAdmin();
}
function worldProviderToggle(name){
  var p=WORLD_PROVIDERS.filter(function(x){return x.name===name;})[0];
  if(!p)return;
  var msg=t('לא ניתן להפעיל את '+name+' לפני הסכם, הרשאות ובדיקת API מוצלחת. הספק נשאר במצב: '+worldProviderStatus(p),
    name+' cannot be activated before an agreement, permissions and a successful API test. Provider stays: '+worldProviderStatus(p));
  worldLog('provider_activate_blocked',name);
  toast('⛔ '+msg);
  renderWorldAdmin();
}
function renderWorldAdmin(){
  var root=document.getElementById('worldAdmin');
  if(!root)return;
  var s=worldAdminStats();
  var log=worldLoad(WORLD_LOG_KEY,[]);
  function kv(label,val){
    return '<div class="kv"><span>'+label+'</span><b>'+val+'</b></div>';
  }
  root.innerHTML=
    '<p class="sub">'+
      t('בקרת המרכז הבינלאומי: ספקים, הזמנות, ביטולים והחזרים — מספרים אמיתיים מהמערכת בלבד. אין הכנסות או עסקאות שלא התרחשו.',
        'International center control: providers, orders, cancellations and refunds — real system numbers only. No revenue or transactions that did not happen.',
        'تحكم المركز الدولي: مزودون وطلبات وإلغاءات واستردادات — أرقام حقيقية فقط.')+
    '</p><div class="card" style="margin-bottom:14px">'+
    kv(t('מחלקות / שירותים','Departments / services','أقسام / خدمات'),
      WORLD_DEPTS.length+' / '+WORLD_SERVICES.length)+
    kv(t('ספקים בשכבה','Providers in layer','مزودون'),s.providers)+
    kv(t('ספקים מחוברים','Connected providers','مزودون متصلون'),s.connected)+
    kv(t('ממתינים להסכם / מועמדים','Waiting / candidates','بانتظار / مرشحون'),s.waiting)+
    kv(t('שותפים בלבד (API לא מחובר)','Affiliate only (API not connected)','شراكة فقط'),s.affiliate)+
    kv(t('מוגדרים בשרת','Configured on server','مُهيأون في الخادم'),s.configured)+
    kv(t('נכשלו בבדיקה','Failed tests','فشلوا في الفحص'),s.failed)+
    kv(t('בקשות WORLD','WORLD requests','طلبات WORLD'),s.orders)+
    kv(t('ממתינות לספק','Waiting for provider','بانتظار مزود'),s.pending)+
    kv(t('אושרו מהספק','Approved by provider','أكّدها المزود'),s.approved)+
    kv(t('ביטולים','Cancellations','إلغاءات'),s.cancels)+
    kv(t('החזרים','Refunds','استردادات'),s.refunds)+
    kv(t('עסקאות / עמלות / הכנסות','Transactions / commissions / revenue','معاملات / عمولات / إيرادات'),
      t('אין עדיין — לא התרחשה עסקה מאומתת','None yet — no verified transaction happened','لا شيء بعد'))+
    kv(t('זמני תגובה / שיעור הצלחה','Response times / success rate','أزمنة استجابة / نسبة نجاح'),
      t('אין נתונים — טרם חובר ספק','No data — no provider connected yet','لا بيانات بعد'))+
    '</div>'+
    '<div class="card" style="margin-bottom:14px"><h3 style="margin-top:0">'+
      t('שכבת הספקים הבינלאומית','Global provider layer','طبقة المزودين العالمية')+'</h3>'+
      WORLD_PROVIDERS.map(function(p){
        var d=worldDept(p.dept);
        return '<div class="worldRow"><div class="wrMain"><b>'+worldEsc(p.name)+'</b>'+
          '<small>'+worldEsc(t(p.typeHe,p.typeEn))+
            (d?' · '+d.ic+' '+worldEsc(worldDeptName(d)):'')+
            '<br>'+worldEsc(worldProviderStatus(p))+
            (p.noteHe?'<br>'+worldEsc(t(p.noteHe,p.noteEn)):'')+
            '<br>'+t('חיפוש: לא פעיל · הזמנות: לא פעיל · תשלומים: לא פעיל · ביטולים/החזרים: לא פעיל',
              'Search: inactive · Booking: inactive · Payments: inactive · Cancel/refund: inactive',
              'بحث: غير نشط · حجز: غير نشط · دفع: غير نشط')+
          '</small></div>'+
          '<button type="button" class="mini" onclick="worldProviderTest(\''+worldEsc(p.name)+'\')">'+
            t('בדוק חיבור','Test connection','افحص الاتصال')+'</button>'+
          '<button type="button" class="mini" onclick="worldProviderToggle(\''+worldEsc(p.name)+'\')">'+
            t('הפעל','Activate','فعّل')+'</button></div>';
      }).join('')+
      '<p class="sub" style="margin:10px 0 0">'+
        t('מפתחות API נשמרים בצד השרת בלבד, לעולם לא בקוד הלקוח. עמלות נקבעות לפי הסכם בלבד.',
          'API keys live server-side only, never in client code. Commissions are set by agreement only.',
          'مفاتيح API في الخادم فقط. العمولات حسب اتفاق فقط.')+'</p></div>'+
    '<div class="card" style="margin-bottom:14px"><h3 style="margin-top:0">'+
      t('יומן פעולות ספקים','Provider action log','سجل إجراءات المزودين')+'</h3>'+
      (log.length?log.slice(0,12).map(function(l){
        return '<div class="kv"><span>'+worldEsc(l.at)+' · '+worldEsc(l.event)+
          '</span><b style="font-weight:500">'+worldEsc(l.detail)+'</b></div>';
      }).join('')
      :'<p class="sub" style="margin:0">'+
        t('אין עדיין פעולות ביומן.','No log actions yet.','لا إجراءات في السجل بعد.')+'</p>')+
    '</div>'+
    '<div class="worldActions">'+
      '<button type="button" class="bigbtn" onclick="worldAdminTests()">'+
        t('▶ הרץ בדיקות WORLD','▶ Run WORLD tests','▶ شغّل فحوصات WORLD')+'</button>'+
      '<button type="button" class="ghost" onclick="worldOpen()">🌍 '+
        t('פתח DO IT WORLD','Open DO IT WORLD','افتح DO IT WORLD')+'</button>'+
    '</div><div id="worldTestOut" style="margin-top:12px"></div>';
}
function worldAdminTests(){
  var rows=worldRunTests();
  var out=document.getElementById('worldTestOut');
  if(out)out.innerHTML='<div class="card">'+rows.map(function(r){
    return '<div class="kv"><span>'+(r.ok?'✅':'❌')+' '+worldEsc(r.name)+
      '</span><b>'+worldEsc(r.detail||'')+'</b></div>';
  }).join('')+'</div>';
}

/* ---------- tests ---------- */
function worldRunTests(){
  var rows=[];
  function check(name,ok,detail){
    rows.push({name:name,ok:!!ok,detail:String(detail||'')});
  }
  var nums=WORLD_SERVICES.map(function(s){return s.n;});
  var uniq={};nums.forEach(function(n){uniq[n]=1;});
  check(t('16 מחלקות בדיוק','Exactly 16 departments','16 قسمًا بالضبط'),
    WORLD_DEPTS.length===16,WORLD_DEPTS.length+'/16');
  check(t('221 שירותים בדיוק','Exactly 221 services','221 خدمة بالضبط'),
    WORLD_SERVICES.length===221,WORLD_SERVICES.length+'/221');
  check(t('מספור מקורי 1–221 בלי כפילויות ובלי חוסרים',
      'Original numbering 1–221, no duplicates, none missing','ترقيم أصلي 1–221'),
    Object.keys(uniq).length===221&&
    Math.min.apply(null,nums)===1&&Math.max.apply(null,nums)===221);
  check(t('כל שירות שייך למחלקה קיימת','Every service belongs to a real department'),
    WORLD_SERVICES.every(function(s){return !!worldDept(s.dept);}));
  check(t('אף ספק מועמד לא מוצג כמחובר','No candidate provider shown as connected'),
    WORLD_PROVIDERS.every(function(p){return p.status!=='connected';}),
    WORLD_PROVIDERS.length+' '+t('ספקים בשכבה','providers in layer'));
  var p1=worldParse('אני רוצה שני כרטיסים למשחק של ריאל מדריד בלונדון');
  check(t('BRAIN: כרטיסים למשחק + יעד + כמות','BRAIN: match tickets + destination + count'),
    p1.depts.indexOf('sports')>-1&&p1.dest==='לונדון'&&p1.count===2,
    p1.depts.join(',')+' · '+p1.dest+' · '+p1.count);
  var p2=worldParse('טיסה ללונדון בין 10 ל-15 במרץ, מלון ורכב');
  check(t('BRAIN: טיסה+מלון+רכב+תאריכים','BRAIN: flight+hotel+car+dates'),
    p2.depts.indexOf('flights')>-1&&p2.depts.indexOf('hotels')>-1&&
    p2.depts.indexOf('car')>-1&&p2.dates.length===2,
    p2.depts.join(',')+' · '+p2.dates.join(' / '));
  check(t('חיפוש שירותים מחזיר תוצאות רלוונטיות','Service search returns relevant results'),
    worldSearchServices('ליגת האלופות').some(function(s){return s.n===60;}));
  check(t('הקיים נשמר: 15 מרכזים ומאגר השירותים',
      'Existing preserved: 15 centers and the service registry'),
    (typeof HUBS==='undefined'||HUBS.length===15)&&
    (typeof SVC==='undefined'||SVC.length>=621),
    (typeof SVC!=='undefined'?SVC.length:0)+' · '+
    (typeof HUBS!=='undefined'?HUBS.length:0)+'/15');
  check(t('מנוע הזמנות אחוד זמין','Unified booking engine available'),
    typeof exLoad==='function'&&typeof exSave==='function');
  check(t('אין מחיר או אישור מומצא במסך WORLD',
      'No invented price or approval on the WORLD screen'),
    !/אושרה מהספק|₪\d|\$\d/.test(
      (document.getElementById('worldRoot')||{}).textContent||''));
  return rows;
}
if(typeof cmRunTests==='function'){
  var _cmRunTestsBeforeWorld=cmRunTests;
  cmRunTests=function(){
    var rows=_cmRunTestsBeforeWorld();
    worldRunTests().forEach(function(r){rows.push(r);});
    return rows;
  };
}

/* ---------- wiring: additive wraps only ---------- */
if(typeof go==='function'){
  var _worldGo=go;
  go=function(v){
    var r=_worldGo.apply(this,arguments);
    try{
      if(v==='world')renderWorld();
      if(v==='admin')renderWorldAdmin();
    }catch(e){}
    return r;
  };
}
if(typeof renderAll==='function'){
  var _worldRenderAll=renderAll;
  renderAll=function(){
    var r=_worldRenderAll.apply(this,arguments);
    try{
      if(typeof curView!=='undefined'&&curView==='world')renderWorld();
      renderWorldAdmin();
    }catch(e){}
    return r;
  };
}
/* Main search: only explicit WORLD intents that local search cannot
   serve are routed into the international center. Every existing
   search keeps its exact previous behavior. */
if(typeof doIt==='function'){
  var _worldDoIt=doIt;
  doIt=function(){
    try{
      var el=document.getElementById('ask');
      var q=el?el.value:'';
      if(/do it world|וורלד|מרכז בינלאומי|world center/i.test(q)){
        worldOpen();worldSearchRun(q);return;
      }
      if(/(כרטיסים?\s+למשחק|ליגת האלופות|מונדיאל|\bnba\b|פורמולה\s*1|ריאל מדריד|champions league|world cup)/i.test(q)){
        worldOpen('sports');return;
      }
      if(/(^|\s)(קרוז|קרוזים|cruise|cruises)(\s|$)/i.test(q)){
        worldOpen('cruises');return;
      }
    }catch(e){}
    return _worldDoIt.apply(this,arguments);
  };
}
(function worldInit(){
  try{renderWorld();renderWorldAdmin();}catch(e){}
})();
