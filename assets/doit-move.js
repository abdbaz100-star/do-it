/* ===== DO IT WORLD — MOVE, TRAVEL & EXPERIENCE (29.12.2026, stage 1) =====
   The owner's MOVE TRAVEL spec, stage 1: build all 18 departments and
   add their services to the registry, inside the existing DO IT WORLD
   center — no separate app, nothing deleted or reduced. The 15
   centers, the 621-service registry, the 16 WORLD departments and
   their 221 services, search, the global cart and the booking engine
   all stay untouched; MOVE connects into them (world cart, universal
   booking engine, local search, Raider, vacation planner, SOS).

   The 18 departments are the spec's 16 service departments
   (sections 3–18) plus DO IT SMART TRIP (section 19) and
   DO IT GLOBAL CART (section 23).

   Honesty rules from the spec: no provider is shown as connected
   before an agreement, permission and a real API test (Pango and
   Cello are candidates for review only); no price, availability,
   parking vacancy, toll tariff or booking confirmation is invented;
   no automatic booking or charge without explicit customer approval. */

/* ---------- catalog: 18 departments ----------
   [id, icon, he, en, ar, form, route, localQuery, descHe, descEn, services]
   route: where the real, working action lives today —
   vacation / local / raider / sos / smart / cart / none. */
var MOVE_DEPTS=[
['mv-flights','✈️','טיסות','Flights','رحلات جوية','travel','vacation','טיסות',
 'טיסות בינלאומיות ופנים, מחלקות, כבודה, מושבים, צ׳ק-אין ומעקב בזמן אמת.',
 'International and domestic flights, classes, baggage, seats, check-in and live tracking.',
 [['טיסות בינלאומיות','International flights'],['טיסות פנים','Domestic flights'],
  ['השוואת חברות תעופה','Airline comparison'],['טיסות ישירות','Direct flights'],
  ['טיסות עם עצירות ביניים','Flights with stopovers'],['מחלקת תיירים','Economy class'],
  ['Business Class','Business Class'],['First Class','First Class'],
  ['כבודה','Baggage'],['בחירת מושבים','Seat selection'],
  ['שדרוג כרטיסים','Ticket upgrades'],['צ׳ק-אין','Check-in'],
  ['שינוי טיסות','Flight changes'],['ביטול טיסות','Flight cancellations'],
  ['מעקב טיסות בזמן אמת','Real-time flight tracking'],
  ['התראות על עיכובים','Delay alerts'],['התראות על ביטולים','Cancellation alerts'],
  ['טיסות פרטיות','Private flights'],['טיסות צ׳רטר','Charter flights'],
  ['השוואת מחירי כרטיסים','Ticket price comparison']]],
['mv-hotels','🏨','מלונות ולינה','Hotels & Stays','فنادق وإقامة','stay','vacation','מלון',
 'מלונות, דירות נופש, וילות וריזורטים — גם ליד שדות תעופה, אצטדיונים ומרכזי ערים.',
 'Hotels, vacation apartments, villas and resorts — also near airports, stadiums and city centers.',
 [['מלונות','Hotels'],['מלונות יוקרה','Luxury hotels'],['מלונות בוטיק','Boutique hotels'],
  ['מלונות משפחתיים','Family hotels'],['מלונות עסקים','Business hotels'],
  ['דירות נופש','Vacation apartments'],['וילות','Villas'],['צימרים','Guesthouses'],
  ['אכסניות','Hostels'],['אתרי קמפינג','Campsites'],['בקתות נופש','Vacation cabins'],
  ['ריזורטים','Resorts'],['מלונות ספא','Spa hotels'],
  ['מלונות ליד שדות תעופה','Hotels near airports'],
  ['מלונות ליד אצטדיונים','Hotels near stadiums'],
  ['מלונות ליד מרכזי ערים','Hotels near city centers'],
  ['השוואת מחירים','Price comparison'],['הזמנת חדרים','Room booking'],
  ['שדרוג חדרים','Room upgrades'],['ביטולים ושינויים','Cancellations & changes']]],
['mv-buses','🚌','אוטובוסים ורכבות','Buses & Trains','حافلات وقطارات','travel','local','תחבורה ציבורית',
 'אוטובוסים עירוניים, בינעירוניים ובינלאומיים, רכבות מהירות ורכבות לילה, לוחות זמנים וכרטיסים דיגיטליים.',
 'City, intercity and international buses, high-speed and night trains, timetables and digital tickets.',
 [['אוטובוסים עירוניים','City buses'],['אוטובוסים בינעירוניים','Intercity buses'],
  ['אוטובוסים בינלאומיים','International buses'],
  ['כרטיסי תחבורה ציבורית','Public transport tickets'],['רכבות','Trains'],
  ['רכבות מהירות','High-speed trains'],['רכבות בינלאומיות','International trains'],
  ['רכבות לילה','Night trains'],['השוואת מחירים','Price comparison'],
  ['לוחות זמנים','Timetables'],['זמינות מושבים','Seat availability'],
  ['כרטיסים דיגיטליים','Digital tickets'],['שינוי כרטיסים','Ticket changes'],
  ['ביטול כרטיסים','Ticket cancellations'],['מעקב נסיעות','Trip tracking']]],
['mv-sports','⚽','משחקי ספורט','Sports Tickets','تذاكر مباريات','tickets','none','',
 'כדורגל, ליגת האלופות, מונדיאל, NBA, טניס, פורמולה 1, חבילות VIP ומשחק + מלון + טיסה.',
 'Football, Champions League, World Cup, NBA, tennis, Formula 1, VIP and match + hotel + flight packages.',
 [['משחקי כדורגל','Football matches'],['ליגות אירופיות','European leagues'],
  ['ליגת האלופות','Champions League'],['מונדיאל','World Cup'],
  ['משחקי נבחרות','National team matches'],['משחקי כדורסל','Basketball games'],
  ['NBA','NBA'],['יורוליג','EuroLeague'],['טניס','Tennis'],['פורמולה 1','Formula 1'],
  ['מרוצי אופנועים','Motorcycle racing'],['בייסבול','Baseball'],
  ['פוטבול אמריקאי','American football'],['הוקי קרח','Ice hockey'],
  ['UFC','UFC'],['אגרוף','Boxing'],['כדורעף','Volleyball'],
  ['משחקים מקומיים','Local matches'],['כרטיסי VIP','VIP tickets'],
  ['חבילות משחק + מלון + טיסה','Match + hotel + flight packages']]],
['mv-concerts','🎤','הופעות וכרטיסים','Concerts & Events','حفلات وتذاكر','tickets','none','',
 'הופעות, פסטיבלים, תיאטרון, מחזות זמר, קולנוע, תערוכות וכנסים בכל העולם.',
 'Concerts, festivals, theatre, musicals, cinema, exhibitions and conferences worldwide.',
 [['הופעות מוזיקה','Music concerts'],
  ['הופעות זמרים בינלאומיים','International artist concerts'],['פסטיבלים','Festivals'],
  ['סטנדאפ','Stand-up'],['תיאטרון','Theatre'],['מחזות זמר','Musicals'],
  ['אופרה','Opera'],['מופעי מחול','Dance shows'],['מופעי קסמים','Magic shows'],
  ['מופעי קרקס','Circus shows'],['מופעי ילדים','Kids shows'],
  ['אירועי בידור','Entertainment events'],['כרטיסי VIP','VIP tickets'],
  ['מפגשים עם אמנים','Meet the artists'],['אירועי תרבות','Cultural events'],
  ['כרטיסים לקולנוע','Cinema tickets'],['אירועים מיוחדים','Special events'],
  ['ירידים','Fairs'],['תערוכות','Exhibitions'],['כנסים','Conferences']]],
['mv-toll','🛣️','כבישי אגרה','Toll Roads','طرق برسوم','travel','raider','',
 'איתור כבישי אגרה, חישוב עלויות, השוואת מסלול עם אגרה וללא אגרה, חיובים וחשבוניות — רק תעריפים מאומתים.',
 'Find toll roads, calculate costs, compare toll vs free routes, charges and invoices — verified tariffs only.',
 [['איתור כבישי אגרה','Find toll roads'],['חישוב עלויות אגרה','Toll cost calculation'],
  ['כבישי אגרה בישראל','Toll roads in Israel'],['כבישי אגרה באירופה','Toll roads in Europe'],
  ['כבישי אגרה בארה״ב','Toll roads in the USA'],['מנהרות בתשלום','Paid tunnels'],
  ['גשרים בתשלום','Paid bridges'],['בדיקת מסלולים עם אגרה','Check routes with tolls'],
  ['השוואת מסלול עם אגרה וללא אגרה','Compare toll vs free route'],
  ['ניהול חיובים','Charge management'],['הצגת חשבוניות','Invoices'],
  ['התראות על חיובים','Charge alerts'],
  ['תשלום אגרות דרך ספקים מורשים','Pay tolls via authorized providers'],
  ['ניהול תגי כבישי אגרה','Toll tag management'],
  ['הצגת הוצאות נסיעה','Trip expense summary']]],
['mv-parking','🅿️','חניה חכמה','Smart Parking','مواقف ذكية','local','local','חניה',
 'חיפוש חניה לפי מיקום ויעד, חניונים, חניה בשדות תעופה וליד אצטדיונים והופעות, הזמנה מראש ותשלום.',
 'Parking by location and destination, lots, airport, stadium and concert parking, advance booking and payment.',
 [['חיפוש חניה לפי מיקום','Parking search by location'],
  ['חיפוש חניה לפי יעד','Parking search by destination'],
  ['חניונים ציבוריים','Public parking lots'],['חניונים פרטיים','Private parking lots'],
  ['חניה ברחוב','Street parking'],['חניה בתשלום','Paid parking'],
  ['חניה חינם','Free parking'],['הזמנת חניה מראש','Advance parking booking'],
  ['תשלום חניה','Parking payment'],['הארכת זמן חניה','Extend parking time'],
  ['חניה בשדות תעופה','Airport parking'],['חניה ליד אצטדיונים','Stadium parking'],
  ['חניה ליד הופעות','Concert parking'],['חניה ליד מלונות','Hotel parking'],
  ['חניות נכים','Accessible parking'],['חניות לרכבים חשמליים','EV parking'],
  ['איתור מקומות פנויים','Find available spots'],
  ['השוואת מחירי חניה','Parking price comparison'],
  ['ניהול היסטוריית חניה','Parking history'],
  ['התראות לפני סיום חניה','Parking expiry alerts']]],
['mv-taxi','🚕','מוניות והסעות','Taxi & Rides','تاكسي ونقل','local','local','מונית',
 'מונית לשדה התעופה וממנו, בין ערים, למשפחות ונגישה, נהג פרטי ו-VIP, הזמנה מראש ומעקב.',
 'Airport and intercity taxis, family and accessible rides, private and VIP drivers, advance booking and tracking.',
 [['הזמנת מונית','Book a taxi'],['מונית לשדה התעופה','Taxi to the airport'],
  ['מונית משדה התעופה','Taxi from the airport'],['מונית בין ערים','Intercity taxi'],
  ['מונית למשפחות','Family taxi'],['מונית גדולה','Large taxi'],
  ['מונית נגישה','Accessible taxi'],['נהג פרטי','Private driver'],
  ['נהג VIP','VIP driver'],['הזמנה מראש','Advance booking'],
  ['מעקב אחר הנהג','Driver tracking'],['הערכת מחיר','Price estimate'],
  ['השוואת מחירים','Price comparison'],['תשלום דיגיטלי','Digital payment'],
  ['היסטוריית נסיעות','Ride history'],['הסעות קבוצתיות','Group transfers'],
  ['שירותי נהג לפי שעה','Driver by the hour']]],
['mv-car','🚗','השכרת רכבים','Car Rental','تأجير سيارات','travel','local','השכרת רכב',
 'השכרת רכב בישראל ובחו״ל, יוקרה, חשמליים, משפחתיים, מסחריים ושטח — גם בשדות תעופה.',
 'Car rental in Israel and abroad, luxury, electric, family, commercial and off-road — including at airports.',
 [['השכרת רכב בישראל','Car rental in Israel'],['השכרת רכב בחו״ל','Car rental abroad'],
  ['רכבי יוקרה','Luxury cars'],['רכבים חשמליים','Electric cars'],
  ['רכבים משפחתיים','Family cars'],['רכבים מסחריים','Commercial vehicles'],
  ['רכבי שטח','Off-road vehicles'],['השכרה בשדות תעופה','Airport rental'],
  ['השכרה לטווח קצר','Short-term rental'],['השכרה לטווח ארוך','Long-term rental'],
  ['השוואת מחירים','Price comparison'],['הזמנה','Booking'],
  ['שינוי הזמנה','Booking change'],['ביטול הזמנה','Booking cancellation']]],
['mv-fuel','⛽','דלק וטעינה','Fuel & EV','وقود وشحن','local','local','תחנת דלק',
 'איתור תחנות דלק ועמדות טעינה, השוואת מחירים, זמינות, תשלום ותכנון מסלול עם תחנות טעינה.',
 'Find fuel stations and chargers, compare prices, availability, payment and route planning with charging stops.',
 [['איתור תחנות דלק','Find fuel stations'],['השוואת מחירי דלק','Fuel price comparison'],
  ['איתור עמדות טעינה','Find charging stations'],
  ['בדיקת זמינות עמדות','Charger availability'],
  ['עמדות טעינה מהירות','Fast chargers'],['עמדות טעינה רגילות','Regular chargers'],
  ['תשלום טעינה','Charging payment'],['הצגת עלויות טעינה','Charging costs'],
  ['תכנון מסלול עם תחנות טעינה','Route planning with charging stops'],
  ['התראות על תחנות קרובות','Nearby station alerts']]],
['mv-roadside','🛠️','סיוע בדרכים','Roadside Assistance','مساعدة على الطريق','local','sos','גרר',
 'גרירה, החלפת גלגל, התנעה, תיקון תקרים, מנעולן לרכב, חילוץ, מכונאי ומשלוח דלק.',
 'Towing, wheel change, jump-start, puncture repair, car locksmith, rescue, mechanic and fuel delivery.',
 [['גרירת רכב','Car towing'],['החלפת גלגל','Wheel change'],
  ['התנעת רכב','Jump-start'],['שירותי דרך','Roadside services'],
  ['תיקון תקרים','Puncture repair'],['שירות מנעולן לרכב','Car locksmith'],
  ['חילוץ רכב','Vehicle rescue'],['שירותי מכונאי','Mechanic services'],
  ['משלוח דלק','Fuel delivery'],['הזמנת שירות חירום','Emergency service booking']]],
['mv-airport','🛫','שירותי שדות תעופה','Airport Services','خدمات المطارات','travel','local','שדה תעופה',
 'חניה, טרקליני VIP, Fast Track, ליווי, מזוודות, הסעות, מעקב טיסות ושערי יציאה.',
 'Parking, VIP lounges, Fast Track, escort, luggage, transfers, flight tracking and departure gates.',
 [['חניה בשדה התעופה','Airport parking'],['טרקליני VIP','VIP lounges'],
  ['Fast Track','Fast Track'],['שירותי ליווי','Escort services'],
  ['העברת מזוודות','Luggage transfer'],['אחסון מזוודות','Luggage storage'],
  ['הסעות לשדה','Airport transfers'],['מעקב טיסות','Flight tracking'],
  ['מידע על שערי יציאה','Departure gate info'],['שירותי נגישות','Accessibility services'],
  ['שירותי מפגש וקבלת פנים','Meet & greet'],['שירותי VIP','VIP services']]],
['mv-cruises','🚢','הפלגות ומעבורות','Cruises & Ferries','رحلات بحرية وعبّارات','travel','none','',
 'הפלגות נופש, קרוזים, כרטיסי מעבורת, יאכטות וסירות, השוואת מחירים והזמנת מקומות.',
 'Vacation cruises, ferry tickets, yachts and boats, price comparison and seat booking.',
 [['הפלגות נופש','Vacation cruises'],['קרוזים','Cruises'],
  ['כרטיסי מעבורת','Ferry tickets'],['השכרת יאכטות','Yacht rental'],
  ['השכרת סירות','Boat rental'],['השוואת מחירים','Price comparison'],
  ['הזמנת מקומות','Seat booking'],['הפלגות פרטיות','Private cruises']]],
['mv-attractions','🎡','אטרקציות ובילויים','Attractions','معالم وترفيه','tickets','local','אטרקציות',
 'פארקים, מוזיאונים, גני חיות, סיורים, חדרי בריחה, צלילה, סקי וחוויות מקומיות.',
 'Parks, museums, zoos, tours, escape rooms, diving, ski and local experiences.',
 [['פארקי שעשועים','Amusement parks'],['פארקי מים','Water parks'],
  ['מוזיאונים','Museums'],['גני חיות','Zoos'],['אקווריומים','Aquariums'],
  ['סיורים מודרכים','Guided tours'],['סיורי אוכל','Food tours'],
  ['חדרי בריחה','Escape rooms'],['אטרקציות לילדים','Kids attractions'],
  ['טיולי טבע','Nature trips'],['ספורט אתגרי','Adventure sports'],
  ['צלילה','Diving'],['שייט תיירותי','Tourist cruises'],
  ['כדורים פורחים','Hot-air balloons'],['סקי','Ski'],
  ['חוויות מקומיות','Local experiences']]],
['mv-restaurants','🍽️','מסעדות','Restaurants','مطاعم','local','local','מסעדה',
 'הזמנת שולחן, מסעדות בקרבת מקום, יוקרה, משפחתיות וכשרות, בתי קפה, ברים ומשלוחי אוכל.',
 'Table booking, nearby, fine-dining, family and kosher restaurants, cafés, bars and food delivery.',
 [['הזמנת שולחן','Table booking'],['מסעדות בקרבת מקום','Restaurants near you'],
  ['מסעדות יוקרה','Fine dining'],['מסעדות משפחתיות','Family restaurants'],
  ['מסעדות כשרות','Kosher restaurants'],['בתי קפה','Cafés'],['ברים','Bars'],
  ['משלוחי אוכל','Food delivery'],['סדנאות בישול','Cooking workshops'],
  ['חוויות קולינריות','Culinary experiences']]],
['mv-insurance','🛡️','ביטוחים ותקשורת בחו״ל','Insurance & Connectivity','تأمين واتصال بالخارج','generic','none','',
 'ביטוח נסיעות, רכב, ביטול טיסה, כבודה ורפואי, eSIM, חבילות גלישה ושיחות והשוואת ספקים.',
 'Travel, car, cancellation, baggage and medical insurance, eSIM, data and call packages, provider comparison.',
 [['ביטוח נסיעות','Travel insurance'],['ביטוח רכב','Car insurance'],
  ['ביטוח ביטול טיסה','Flight cancellation insurance'],
  ['ביטוח כבודה','Baggage insurance'],['ביטוח רפואי בחו״ל','Medical insurance abroad'],
  ['רכישת eSIM','Buy eSIM'],['חבילות גלישה','Data packages'],
  ['חבילות שיחות','Call packages'],
  ['השוואת ספקי תקשורת','Connectivity provider comparison'],
  ['הפעלת חבילה לפני הנסיעה','Activate package before the trip']]],
['mv-smart','🧳','תכנון נסיעה חכם','Smart Trip','رحلة ذكية','travel','smart','',
 'כל המחלקות במסע אחד: יעד ותאריכים, טיסות, מלונות, משחקים, מוניות וחניות — כל רכיב ניתן לשינוי בנפרד.',
 'Every department in one journey: destination and dates, flights, hotels, matches, taxis and parking — each part editable separately.',
 [['זיהוי יעד ותאריכים','Destination & date detection'],['חיפוש טיסות','Flight search'],
  ['השוואת מלונות','Hotel comparison'],['חיפוש משחקים ואירועים','Match & event search'],
  ['בדיקת כרטיסים','Ticket check'],['חיפוש מוניות והסעות','Taxi & transfer search'],
  ['בדיקת חניות','Parking check'],['הצגת עלויות מאומתות','Verified cost summary'],
  ['הצגת מסלול אחד','One itinerary view'],
  ['שינוי כל רכיב בנפרד','Edit each component separately']]],
['mv-cart','🧺','סל הזמנות מרכזי','Global Cart','سلة الحجوزات','generic','cart','',
 'טיסה, מלון, תחבורה, רכב, משחקים, הופעות, חניה ואטרקציות בסל אחד — כל הזמנה נשלחה לספק שלה בנפרד.',
 'Flight, hotel, transport, car, matches, concerts, parking and attractions in one cart — each order goes to its own provider.',
 [['טיסה בסל','Flight in cart'],['מלון בסל','Hotel in cart'],
  ['תחבורה בסל','Transport in cart'],['רכב בסל','Car in cart'],
  ['כרטיסי משחקים בסל','Match tickets in cart'],
  ['כרטיסי הופעות בסל','Concert tickets in cart'],['חניה בסל','Parking in cart'],
  ['אטרקציות בסל','Attractions in cart'],
  ['מחיר, מטבע, מסים ועמלות לכל רכיב','Price, currency, taxes & fees per component'],
  ['סטטוס הזמנה ותשלום לכל רכיב','Booking & payment status per component']]]
];

/* Normalize to the WORLD department shape so the existing cart,
   booking engine, orders and admin render MOVE items unchanged.
   Service numbers start at 1001 so they never collide with the
   original WORLD numbering 1–221. */
var MOVE_SERVICES=[];
MOVE_DEPTS=MOVE_DEPTS.map(function(a){
  var d={id:a[0],ic:a[1],he:a[2],en:a[3],ar:a[4],form:a[5],route:a[6],
    q:a[7],dHe:a[8],dEn:a[9],move:true,services:[]};
  a[10].forEach(function(s){
    var svc={n:1001+MOVE_SERVICES.length,he:s[0],en:s[1],dept:d.id,move:true};
    d.services.push(svc);MOVE_SERVICES.push(svc);
  });
  return d;
});
function moveDept(id){
  return MOVE_DEPTS.filter(function(d){return d.id===id;})[0]||null;
}
function moveSvc(n){
  return MOVE_SERVICES.filter(function(s){return s.n===n;})[0]||null;
}

/* Parking candidates for Israel (spec section 9): candidates for
   review only — no official API connection, agreement or permission
   exists yet, and the UI says exactly that. */
if(typeof WORLD_PROVIDERS!=='undefined'){
  WORLD_PROVIDERS.push(
   {name:'Pango',dept:'mv-parking',typeHe:'חניה בישראל',typeEn:'Parking in Israel',
    status:'candidate',
    noteHe:'מועמד לבדיקת חיבור API רשמי, הרשאות והסכם — לא מחובר',
    noteEn:'Candidate for an official API connection, permissions and agreement — not connected'},
   {name:'Cello',dept:'mv-parking',typeHe:'חניה בישראל',typeEn:'Parking in Israel',
    status:'candidate',
    noteHe:'מועמד לבדיקת חיבור API רשמי, הרשאות והסכם — לא מחובר',
    noteEn:'Candidate for an official API connection, permissions and agreement — not connected'});
}

/* BRAIN: new intents so one search understands MOVE requests and
   activates only the relevant department. */
if(typeof WORLD_INTENTS!=='undefined'){
  WORLD_INTENTS.push(
   {dept:'mv-parking',words:['חניה','חניון','חניונים','parking','פנגו','pango','סלו','cello']},
   {dept:'mv-toll',words:['כביש אגרה','כבישי אגרה','אגרה','toll road','toll']},
   {dept:'mv-fuel',words:['תחנת דלק','דלק','עמדת טעינה','טעינת רכב','fuel','charging station']},
   {dept:'mv-roadside',words:['גרר','גרירת רכב','תקר','פנצ׳ר','התנעת רכב','חילוץ רכב','towing','roadside']},
   {dept:'mv-airport',words:['טרקלין','fast track','שער יציאה','airport lounge']},
   {dept:'mv-insurance',words:['ביטוח ביטול','ביטוח כבודה','חבילת גלישה','esim']});
}

/* ---------- rendering (reuses the WORLD components) ---------- */
var moveState={dept:null,svcN:null,q:'',deptQ:''};
function moveOpen(deptId){
  worldState.tab='move';worldState.dept=null;worldState.svcN=null;
  moveState.dept=deptId||null;moveState.svcN=null;moveState.deptQ='';
  if(typeof closeSplash==='function')closeSplash();
  if(typeof go==='function')go('world');else renderWorld();
  window.scrollTo({top:0,behavior:'smooth'});
}
function moveOpenDept(id){
  worldState.tab='move';moveState.dept=id;moveState.svcN=null;
  moveState.deptQ='';renderWorld();
  window.scrollTo({top:0,behavior:'smooth'});
}
function moveOpenSvc(n){
  var s=moveSvc(n);if(!s)return;
  worldState.tab='move';moveState.dept=s.dept;moveState.svcN=n;
  renderWorld();
  var p=document.getElementById('moveSvcPanel');
  if(p)p.scrollIntoView({behavior:'smooth',block:'start'});
}
function moveStatus(d){
  if(d.route==='sos')
    return t('עזרה דחופה וספקי דרך מקומיים פעילים עכשיו דרך SOS; הזמנה בינלאומית ממתינה לחיבור ספק מורשה',
      'Urgent help and local roadside providers are active now via SOS; international booking waits for an authorized provider',
      'المساعدة العاجلة ومزودو الطريق المحليون نشطون الآن عبر SOS');
  if(d.route==='smart')
    return t('מתכנן הנסיעה החכם פעיל עכשיו; כל רכיב יוזמן בנפרד רק אחרי הצעה מאומתת ואישור מפורש שלך',
      'Smart Trip planner is active now; each component is booked separately only after a verified quote and your explicit approval',
      'مخطط الرحلة الذكي نشط الآن؛ كل مكوّن يُحجز منفصلًا بعد عرض موثّق وموافقتك');
  if(d.route==='cart')
    return t('הסל העולמי פעיל עכשיו; מחיר, מסים ועמלות יוצגו רק אחרי אימות מול ספק מחובר',
      'The global cart is active now; price, taxes and fees appear only after verification with a connected provider',
      'السلة العالمية نشطة الآن؛ السعر والضرائب تظهر بعد التحقق مع مزود متصل');
  if(d.id==='mv-parking')
    return t('חיפוש חניה מקומי אמיתי פעיל עכשיו; Pango ו-Cello מועמדים לבדיקה בלבד — אין הצגת מקום פנוי או תשלום לפני אימות מול מקור מתאים',
      'Real local parking search is active now; Pango and Cello are candidates for review only — no vacancy or payment is shown before verification with a suitable source',
      'بحث المواقف المحلي نشط الآن؛ Pango وCello مرشحان للفحص فقط');
  if(d.id==='mv-toll')
    return t('Raider פעיל עכשיו לניווט; תעריפי אגרה יוצגו רק כשהם מאומתים לפי סוג הרכב והמסלול — אין תעריף מומצא',
      'Raider navigation is active now; toll tariffs appear only when verified by vehicle type and route — no invented tariff',
      'Raider نشط الآن؛ تعريفات الرسوم تظهر فقط عند التحقق منها');
  return worldDeptStatus(d);
}
function moveSvcChipHtml(s){
  var d=moveDept(s.dept);
  return '<button type="button" class="worldSvc'+
    (moveState.svcN===s.n?' on':'')+'" onclick="moveOpenSvc('+s.n+')">'+
    worldEsc(worldSvcName(s))+'<small>'+(d?d.ic+' '+worldEsc(worldDeptName(d)):'')+
    '</small></button>';
}
function moveSearchServices(q){
  var norm=worldNorm(q);
  if(!norm)return [];
  var words=norm.split(' ').filter(function(w){return w.length>1;});
  return MOVE_SERVICES.map(function(s){
    var d=moveDept(s.dept);
    var hay=worldNorm(s.he+' '+s.en+' '+(d?d.he+' '+d.en:''));
    var score=0;
    if(hay.indexOf(norm)>-1)score+=10;
    words.forEach(function(w){if(hay.indexOf(w)>-1)score+=3;});
    return {svc:s,score:score};
  }).filter(function(r){return r.score>0;})
    .sort(function(a,b){return b.score-a.score||a.svc.n-b.svc.n;})
    .slice(0,24).map(function(r){return r.svc;});
}
function moveSvcPanelHtml(s){
  var d=moveDept(s.dept);
  var fields=worldFormFields(d).map(function(f){
    return '<label>'+worldEsc(f[1])+
      '<input id="worldF_'+f[0]+'" type="'+f[2]+'"'+
      (f[2]==='number'?' min="1" value="1"':'')+'></label>';
  }).join('');
  var realBtn='';
  if(d.route==='vacation')
    realBtn='<button type="button" class="bigbtn" onclick="moveRouteReal(\''+d.id+'\')">'+
      t('✈️ פתח מתכנן חופשה','✈️ Open vacation planner','✈️ افتح مخطط الإجازة')+'</button>';
  else if(d.route==='raider')
    realBtn='<button type="button" class="bigbtn" onclick="moveRouteReal(\''+d.id+'\')">'+
      t('🚗 פתח Raider','🚗 Open Raider','🚗 افتح Raider')+'</button>';
  else if(d.route==='sos')
    realBtn='<button type="button" class="bigbtn" onclick="moveRouteReal(\''+d.id+'\')">'+
      t('🆘 פתח SOS — עזרה דחופה','🆘 Open SOS — urgent help','🆘 افتح SOS')+'</button>';
  else if(d.route==='smart')
    realBtn='<button type="button" class="bigbtn" onclick="moveRouteReal(\''+d.id+'\')">'+
      t('🧳 פתח תכנון נסיעה חכם','🧳 Open Smart Trip','🧳 افتح الرحلة الذكية')+'</button>';
  else if(d.route==='cart')
    realBtn='<button type="button" class="bigbtn" onclick="moveRouteReal(\''+d.id+'\')">'+
      t('🧺 פתח את הסל העולמי','🧺 Open the global cart','🧺 افتح السلة العالمية')+'</button>';
  else if(d.route==='local')
    realBtn='<button type="button" class="bigbtn" onclick="moveRouteReal(\''+d.id+'\')">'+
      t('🔎 חיפוש אמיתי בקרבתך','🔎 Real search near you','🔎 بحث حقيقي بالقرب منك')+'</button>';
  return '<div class="worldPanel" id="moveSvcPanel">'+
    '<h3>'+d.ic+' '+worldEsc(worldSvcName(s))+'</h3>'+
    '<p class="sub" style="margin:0">'+worldEsc(worldDeptName(d))+' · '+
      '<span dir="ltr">MOVE, TRAVEL &amp; EXPERIENCE</span></p>'+
    '<p style="margin:10px 0 0"><span class="worldPill">'+
      t('ממתין לחיבור ספק מורשה','Waiting for authorized provider','بانتظار مزود مصرح')+
      '</span></p>'+
    '<p class="sub" style="margin:8px 0 0">'+worldEsc(moveStatus(d))+' '+
      t('אפשר להשאיר בקשת הזמנה מלאה עכשיו — היא תישמר בתוך DO IT ותישלח לספק רק אחרי חיבור מורשה ואישור מפורש שלך על הצעה סופית. אין חיוב, אין הזמנה אוטומטית ואין אישור מדומה.',
        'You can leave a full booking request now — it is kept inside DO IT and sent to a provider only after an authorized connection and your explicit approval of a final quote. No charge, no automatic booking, no fake approval.',
        'يمكنك ترك طلب حجز كامل الآن — يُحفظ داخل DO IT ويُرسل لمزود فقط بعد اتصال مصرح وموافقتك الصريحة. بلا خصم وبلا حجز تلقائي.')+
    '</p>'+
    '<div class="worldForm">'+fields+
      '<label>'+t('הערות','Notes','ملاحظات')+
      '<input id="worldF_notes" type="text"></label></div>'+
    '<div class="worldActions">'+realBtn+
      '<button type="button" class="ghost" onclick="moveAddSvcToCart('+s.n+')">'+
        t('🧺 הוסף לסל העולמי','🧺 Add to global cart','🧺 أضف إلى السلة العالمية')+'</button>'+
      '<button type="button" class="mini" onclick="moveRequestSvc('+s.n+')">'+
        t('📋 שלח בקשת הזמנה','📋 Send booking request','📋 أرسل طلب حجز')+'</button>'+
    '</div></div>';
}
function moveAddSvcToCart(n){
  var s=moveSvc(n);if(s)worldAddToCart(s,worldReadForm());
}
function moveRequestSvc(n){
  var s=moveSvc(n);if(!s)return;
  var r=worldCreateOrder(s,worldReadForm());
  if(!r){toast(t('מנוע ההזמנות לא זמין כרגע','Booking engine unavailable now','محرك الحجز غير متاح الآن'));return;}
  if(r.duplicate)
    toast(t('⛔ כבר קיימת בקשה זהה: ','⛔ Identical request exists: ','⛔ يوجد طلب مطابق: ')+r.order.id);
  else
    toast('🌍 '+t('הבקשה נרשמה: ','Request recorded: ','سُجّل الطلب: ')+r.order.id+' · '+
      t('ממתינה לספק מורשה, בלי חיוב','waiting for an authorized provider, no charge','بانتظار مزود مصرح، بلا خصم'));
  worldState.tab='orders';worldState.dept=null;worldState.svcN=null;
  moveState.dept=null;moveState.svcN=null;
  renderWorld();
}
function moveRouteReal(deptId){
  var d=moveDept(deptId);if(!d)return;
  var det=worldReadForm();
  if(d.route==='raider'){if(typeof go==='function')go('raider');return;}
  if(d.route==='sos'){if(typeof openSos==='function')openSos();return;}
  if(d.route==='smart'){worldGoTab('smart');return;}
  if(d.route==='cart'){worldGoTab('cart');return;}
  var q=d.q||d.he;
  if(d.route==='vacation')
    q=det.dest?t('תארגן לי חופשה ב','organize my vacation in ')+det.dest
              :t('תארגן לי חופשה','organize my vacation');
  else if(det.dest)q=q+' '+det.dest;
  if(typeof hubSearch==='function')hubSearch(q);
}
function moveDeptHtml(d){
  var q=worldNorm(moveState.deptQ);
  var svcs=d.services.filter(function(s){
    return !q||worldNorm(s.he+' '+s.en).indexOf(q)>-1;
  });
  var provs=worldDeptProviders(d.id);
  var provHtml=provs.length?'<p class="sub" style="margin:10px 0 0">'+
    t('ספקים במחלקה (סטטוס אמיתי): ','Department providers (real status): ','مزودو القسم (حالة حقيقية): ')+
    provs.map(function(p){
      return '<b>'+worldEsc(p.name)+'</b> — '+worldEsc(worldProviderStatus(p));
    }).join(' · ')+'</p>':'';
  var sel=moveState.svcN?moveSvc(moveState.svcN):null;
  return '<button type="button" class="mini worldBack" onclick="moveOpen()">'+
      t('← כל 18 המחלקות','← All 18 departments','← كل الأقسام الـ18')+'</button>'+
    '<h2 style="margin:0">'+d.ic+' '+worldEsc(worldDeptName(d))+
      ' <span dir="ltr" style="font-size:15px;color:var(--muted)">'+worldEsc(d.en)+'</span></h2>'+
    '<p class="sub" style="margin:6px 0 0">'+worldEsc(t(d.dHe,d.dEn))+'</p>'+
    '<p style="margin:10px 0 0"><span class="worldPill info">'+
      d.services.length+' '+t('שירותים','services','خدمات')+'</span> '+
      '<span class="worldPill">'+worldEsc(moveStatus(d))+'</span></p>'+
    provHtml+
    '<div class="worldSearch"><input id="moveDeptQ" type="search" value="'+
      worldEsc(moveState.deptQ)+'" placeholder="'+
      t('חיפוש בתוך המחלקה…','Search in this department…','بحث في القسم…')+
      '" oninput="moveDeptFilter(this.value)"></div>'+
    '<div class="worldSvcGrid">'+svcs.map(moveSvcChipHtml).join('')+'</div>'+
    (svcs.length?'':'<p class="sub">'+t('אין שירות תואם במחלקה.','No matching service in this department.','لا خدمة مطابقة في القسم.')+'</p>')+
    (sel&&sel.dept===d.id?moveSvcPanelHtml(sel):'');
}
function moveDeptFilter(v){
  moveState.deptQ=v;
  var root=document.getElementById('worldRoot');
  var d=moveDept(moveState.dept);
  if(root&&d){
    var pos=null,el=document.getElementById('moveDeptQ');
    if(el)pos=el.selectionStart;
    root.innerHTML=worldTabsHtml()+moveDeptHtml(d);
    var n=document.getElementById('moveDeptQ');
    if(n){n.focus();if(pos!=null)try{n.setSelectionRange(pos,pos);}catch(e){}}
  }
}
function moveFilter(v){
  moveState.q=v;
  var root=document.getElementById('worldRoot');
  if(root){
    var pos=null,el=document.getElementById('moveQ');
    if(el)pos=el.selectionStart;
    root.innerHTML=worldTabsHtml()+moveHomeHtml();
    var n=document.getElementById('moveQ');
    if(n){n.focus();if(pos!=null)try{n.setSelectionRange(pos,pos);}catch(e){}}
  }
}
function moveReportHtml(){
  var tests=moveRunTests();
  var passed=tests.filter(function(r){return r.ok;}).length;
  return '<div class="worldPanel"><h3>🧭 '+
    t('דוח שלב 1 — MOVE, TRAVEL & EXPERIENCE','Stage 1 report — MOVE, TRAVEL & EXPERIENCE','تقرير المرحلة 1')+'</h3>'+
    '<div class="kv"><span>'+t('בוצע','Done','تم')+'</span><b>'+
      t('18 מחלקות, '+MOVE_SERVICES.length+' שירותים במאגר, חיפוש אחד, חיבור לסל העולמי, למנוע ההזמנות, לחיפוש המקומי, ל-Raider, למתכנן החופשה ול-SOS',
        '18 departments, '+MOVE_SERVICES.length+' services in the registry, one search, connected to the global cart, booking engine, local search, Raider, vacation planner and SOS',
        '18 قسمًا، '+MOVE_SERVICES.length+' خدمة، بحث واحد، اتصال بالسلة العالمية ومحرك الحجز')+
    '</b></div>'+
    '<div class="kv"><span>'+t('מחובר','Connected','متصل')+'</span><b>'+
      t('חיפוש מקומי אמיתי, Raider, מתכנן חופשה, SOS, סל עולמי ומנוע הזמנות קיימים',
        'Existing real local search, Raider, vacation planner, SOS, global cart and booking engine',
        'البحث المحلي وRaider ومخطط الإجازة وSOS والسلة ومحرك الحجز الحاليون')+
    '</b></div>'+
    '<div class="kv"><span>'+t('ממתין','Waiting','بانتظار')+'</span><b>'+
      t('הסכמי ספקים ובדיקות API: טיסות ומלונות (שלב 2), אוטובוסים, רכבות ומוניות (שלב 3), חניה Pango/Cello וכבישי אגרה (שלב 4), ספורט והופעות (שלב 5)',
        'Provider agreements and API tests: flights & hotels (stage 2), buses, trains & taxis (stage 3), Pango/Cello parking & toll roads (stage 4), sports & concerts (stage 5)',
        'اتفاقات مزودين وفحوصات API للمراحل التالية')+
    '</b></div>'+
    '<div class="kv"><span>'+t('לא בוצע','Not done','لم يتم')+'</span><b>'+
      t('חיפוש חי, מחירים, זמינות, מקומות חניה פנויים, תעריפי אגרה, הזמנה ותשלום מול ספקים — שלבים 2–9',
        'Live search, prices, availability, free parking spots, toll tariffs, booking and payment with providers — stages 2–9',
        'بحث حي وأسعار وتوفر وحجز ودفع مع مزودين — المراحل 2–9')+
    '</b></div>'+
    '<div class="kv"><span>'+t('בדיקות','Tests','فحوصات')+'</span><b>'+
      passed+'/'+tests.length+' '+t('עברו','passed','نجحت')+'</b></div></div>';
}
function moveHomeHtml(){
  var results=moveState.q?moveSearchServices(moveState.q):[];
  var h='<div class="worldHero">'+
    '<h2 style="margin:0" dir="ltr">🧭 MOVE, TRAVEL &amp; EXPERIENCE</h2>'+
    '<p class="sub" style="margin:6px 0 0">'+
      t('כל פעולות הנסיעה, התחבורה, החניה, הבילוי וההזמנות במקום אחד בתוך DO IT WORLD: טיסות, מלונות, אוטובוסים ורכבות, משחקים, הופעות, כבישי אגרה, חניה חכמה, מוניות, רכבים, דלק וטעינה, סיוע בדרכים, שדות תעופה, הפלגות, אטרקציות, מסעדות, ביטוחים ותקשורת.',
        'Every travel, transport, parking, leisure and booking action in one place inside DO IT WORLD: flights, hotels, buses and trains, matches, concerts, toll roads, smart parking, taxis, cars, fuel and charging, roadside help, airports, cruises, attractions, restaurants, insurance and connectivity.',
        'كل إجراءات السفر والنقل والمواقف والترفيه والحجز في مكان واحد داخل DO IT WORLD.')+
    '</p>'+
    '<div class="worldStats">'+
      '<div class="worldStat"><b>18</b><span>'+t('מחלקות','Departments','أقسام')+'</span></div>'+
      '<div class="worldStat"><b>'+MOVE_SERVICES.length+'</b><span>'+t('שירותים במאגר','Services in registry','خدمات')+'</span></div>'+
      '<div class="worldStat"><b>2</b><span>'+t('מועמדי חניה לבדיקה: Pango · Cello','Parking candidates: Pango · Cello','مرشحا مواقف')+'</span></div>'+
      '<div class="worldStat"><b>0</b><span>'+t('ספקים מחוברים לפני הסכם ובדיקת API','Providers connected before agreement & API test','مزودون متصلون قبل اتفاق')+'</span></div>'+
    '</div>'+
    '<div class="worldSearch"><input id="moveQ" type="search" value="'+
      worldEsc(moveState.q)+'" placeholder="'+
      t('מה אתה צריך לנסיעה? למשל: חניה ליד אצטדיון, מונית לשדה, כביש אגרה',
        'What do you need for the trip? e.g. stadium parking, airport taxi, toll road',
        'ماذا تحتاج للرحلة؟ مثلًا: موقف قرب ملعب، تاكسي للمطار')+
      '" aria-label="MOVE TRAVEL search" oninput="moveFilter(this.value)"></div></div>';
  if(moveState.q){
    h+='<h3 style="margin:14px 0 0">'+t('תוצאות','Results','النتائج')+
      ' · '+results.length+'</h3>'+
      (results.length
        ?'<div class="worldSvcGrid">'+results.map(moveSvcChipHtml).join('')+'</div>'
        :'<p class="sub">'+t('לא נמצא שירות תואם ב-18 המחלקות. נסה ניסוח אחר או בחר מחלקה למטה.',
            'No matching service in the 18 departments. Try other wording or pick a department below.',
            'لا خدمة مطابقة. جرّب صياغة أخرى أو اختر قسمًا بالأسفل.')+'</p>');
  }
  h+='<div class="worldDeptGrid">'+MOVE_DEPTS.map(function(d){
    return '<button type="button" class="worldDept" onclick="moveOpenDept(\''+d.id+'\')">'+
      '<span class="wdIc" aria-hidden="true">'+d.ic+'</span>'+
      '<b>'+worldEsc(worldDeptName(d))+'</b>'+
      '<small>'+worldEsc(t(d.dHe,d.dEn))+'</small>'+
      '<span class="wdCount">'+d.services.length+' '+t('שירותים','services','خدمات')+'</span>'+
      '</button>';
  }).join('')+'</div>';
  h+=moveReportHtml();
  return h;
}
function moveHtml(){
  var d=moveState.dept?moveDept(moveState.dept):null;
  return d?moveDeptHtml(d):moveHomeHtml();
}

/* ---------- tests ---------- */
function moveRunTests(){
  var rows=[];
  function check(name,ok,detail){
    rows.push({name:name,ok:!!ok,detail:String(detail||'')});
  }
  check(t('MOVE: 18 מחלקות בדיוק','MOVE: exactly 18 departments','MOVE: 18 قسمًا'),
    MOVE_DEPTS.length===18,MOVE_DEPTS.length+'/18');
  check(t('MOVE: כל השירותים מהמפרט במאגר','MOVE: all spec services in registry'),
    MOVE_SERVICES.length===257,MOVE_SERVICES.length+'/257');
  var nums=MOVE_SERVICES.map(function(s){return s.n;});
  var uniq={};nums.forEach(function(n){uniq[n]=1;});
  check(t('MOVE: בלי כפילויות ובלי התנגשות עם 221 שירותי WORLD',
      'MOVE: no duplicates, no clash with the 221 WORLD services'),
    Object.keys(uniq).length===MOVE_SERVICES.length&&
    Math.min.apply(null,nums)>221);
  check(t('MOVE: כל שירות שייך למחלקה קיימת','MOVE: every service in a real department'),
    MOVE_SERVICES.every(function(s){return !!moveDept(s.dept);}));
  check(t('MOVE: Pango ו-Cello מועמדים בלבד, לא מחוברים',
      'MOVE: Pango & Cello candidates only, not connected'),
    ['Pango','Cello'].every(function(name){
      var p=WORLD_PROVIDERS.filter(function(x){return x.name===name;})[0];
      return p&&p.status==='candidate'&&p.dept==='mv-parking';
    }));
  check(t('MOVE: חיפוש חניה וכביש אגרה מחזיר שירותים',
      'MOVE: parking & toll search returns services'),
    moveSearchServices('חניה ליד אצטדיונים').length>0&&
    moveSearchServices('כבישי אגרה').length>0);
  var p=worldParse('חניה ליד אצטדיון ומונית לשדה התעופה');
  check(t('BRAIN: חניה מזוהה כמחלקת MOVE','BRAIN: parking recognized as MOVE department'),
    p.depts.indexOf('mv-parking')>-1,p.depts.join(','));
  check(t('הקיים נשמר: 16 מחלקות WORLD ו-221 שירותים',
      'Existing preserved: 16 WORLD departments and 221 services'),
    WORLD_DEPTS.length===16&&WORLD_SERVICES.length===221,
    WORLD_DEPTS.length+' · '+WORLD_SERVICES.length);
  return rows;
}

/* ---------- wiring: additive wraps only ---------- */
if(typeof worldDept==='function'){
  var _moveWorldDept=worldDept;
  worldDept=function(id){
    return _moveWorldDept(id)||moveDept(id);
  };
}
if(typeof worldSvc==='function'){
  var _moveWorldSvc=worldSvc;
  worldSvc=function(n){
    return _moveWorldSvc(n)||moveSvc(n);
  };
}
if(typeof worldTabsHtml==='function'){
  var _moveTabs=worldTabsHtml;
  worldTabsHtml=function(){
    var h=_moveTabs();
    var btn='<button type="button" class="worldChip'+
      (worldState.tab==='move'?' on':'')+'" onclick="moveOpen()">🧭 '+
      t('MOVE TRAVEL · 18 מחלקות','MOVE TRAVEL · 18 departments','MOVE TRAVEL · 18 قسمًا')+
      '</button>';
    var i=h.indexOf('</button>');
    return i>-1?h.slice(0,i+9)+btn+h.slice(i+9):h+btn;
  };
}
if(typeof renderWorld==='function'){
  var _moveRenderWorld=renderWorld;
  renderWorld=function(){
    if(worldState.tab==='move'){
      var root=document.getElementById('worldRoot');
      if(root){root.innerHTML=worldTabsHtml()+moveHtml();return;}
    }
    return _moveRenderWorld.apply(this,arguments);
  };
}
if(typeof worldHomeHtml==='function'){
  var _moveWorldHome=worldHomeHtml;
  worldHomeHtml=function(){
    return '<button type="button" class="worldBanner" style="margin:0 0 14px" '+
      'onclick="moveOpen()" aria-label="MOVE, TRAVEL &amp; EXPERIENCE">'+
      '<span class="wbIc" aria-hidden="true">🧭</span>'+
      '<span><b dir="ltr">MOVE, TRAVEL &amp; EXPERIENCE</b><small>'+
      t('18 מחלקות · '+MOVE_SERVICES.length+' שירותים — חניה, כבישי אגרה, מוניות, טיסות, משחקים ועוד',
        '18 departments · '+MOVE_SERVICES.length+' services — parking, toll roads, taxis, flights, matches and more',
        '18 قسمًا · '+MOVE_SERVICES.length+' خدمة')+
      '</small></span><span class="wbGo" aria-hidden="true">‹</span></button>'+
      _moveWorldHome();
  };
}
if(typeof worldSearchServices==='function'){
  var _moveWorldSearch=worldSearchServices;
  worldSearchServices=function(q){
    var base=_moveWorldSearch(q);
    var extra=moveSearchServices(q).filter(function(s){
      return !base.some(function(b){return b.n===s.n;});
    });
    return base.concat(extra).slice(0,24);
  };
}
if(typeof worldSvcChipHtml==='function'){
  var _moveChip=worldSvcChipHtml;
  worldSvcChipHtml=function(s){
    return s&&s.move?moveSvcChipHtml(s):_moveChip(s);
  };
}
if(typeof worldOpenSvc==='function'){
  var _moveOpenSvc=worldOpenSvc;
  worldOpenSvc=function(n){
    if(moveSvc(n)){moveOpenSvc(n);return;}
    return _moveOpenSvc.apply(this,arguments);
  };
}
if(typeof worldSmartHtml==='function'){
  var _moveSmartHtml=worldSmartHtml;
  worldSmartHtml=function(){
    var ids=['mv-parking','mv-taxi','mv-toll','mv-fuel','mv-airport','mv-buses'];
    return _moveSmartHtml()+
      '<div class="worldPanel"><h3>🧭 '+
      t('מרכיבי MOVE TRAVEL למסע','MOVE TRAVEL trip components','مكونات MOVE TRAVEL')+'</h3>'+
      '<p class="sub" style="margin:0 0 8px">'+
      t('חניה, מונית, כבישי אגרה, דלק וטעינה, שדה תעופה ואוטובוסים — מצטרפים לאותה תוכנית ולאותו סל.',
        'Parking, taxi, toll roads, fuel & charging, airport and buses — join the same plan and cart.',
        'مواقف وتاكسي وطرق برسوم ووقود ومطار وحافلات — في نفس الخطة والسلة.')+
      '</p><div class="worldChips">'+ids.map(function(id){
        var d=moveDept(id);
        return '<button type="button" class="worldChip'+
          (worldSmart.parts.indexOf(id)>-1?' on':'')+
          '" onclick="worldSmartToggle(\''+id+'\')">'+d.ic+' '+
          worldEsc(worldDeptName(d))+'</button>';
      }).join('')+'</div></div>';
  };
}
if(typeof worldRunTests==='function'){
  var _moveWorldTests=worldRunTests;
  worldRunTests=function(){
    var rows=_moveWorldTests();
    moveRunTests().forEach(function(r){rows.push(r);});
    return rows;
  };
}
if(typeof renderWorldAdmin==='function'){
  var _moveAdmin=renderWorldAdmin;
  renderWorldAdmin=function(){
    var r=_moveAdmin.apply(this,arguments);
    try{
      var root=document.getElementById('worldAdmin');
      if(root){
        var tests=moveRunTests();
        var passed=tests.filter(function(x){return x.ok;}).length;
        root.innerHTML+='<div class="card" style="margin-top:14px">'+
          '<h3 style="margin-top:0" dir="ltr">🧭 MOVE, TRAVEL &amp; EXPERIENCE — ADMIN</h3>'+
          '<div class="kv"><span>'+t('מחלקות / שירותים','Departments / services','أقسام / خدمات')+
          '</span><b>'+MOVE_DEPTS.length+' / '+MOVE_SERVICES.length+'</b></div>'+
          '<div class="kv"><span>'+t('מועמדי חניה','Parking candidates','مرشحو مواقف')+
          '</span><b>Pango · Cello — '+
          t('ממתינים להסכם ובדיקת API','waiting for agreement & API test','بانتظار اتفاق')+
          '</b></div>'+
          '<div class="kv"><span>'+t('בדיקות MOVE','MOVE tests','فحوصات MOVE')+
          '</span><b>'+passed+'/'+tests.length+'</b></div>'+
          '<div class="worldActions"><button type="button" class="bigbtn" onclick="moveOpen()">🧭 '+
          t('פתח MOVE TRAVEL','Open MOVE TRAVEL','افتح MOVE TRAVEL')+'</button></div></div>';
      }
    }catch(e){}
    return r;
  };
}
/* Main search: explicit MOVE intents open the new center; every
   existing search keeps its exact previous behavior. */
if(typeof doIt==='function'){
  var _moveDoIt=doIt;
  doIt=function(){
    try{
      var el=document.getElementById('ask');
      var q=el?el.value:'';
      if(/move[ ,]+travel|מוב טרוול/i.test(q)){moveOpen();return;}
      if(/כבישי? אגרה|toll roads?/i.test(q)){moveOpen('mv-toll');return;}
      if(/(פנגו|pango|סלו|cello)/i.test(q)){moveOpen('mv-parking');return;}
    }catch(e){}
    return _moveDoIt.apply(this,arguments);
  };
}
(function moveInit(){
  try{renderWorld();renderWorldAdmin();}catch(e){}
})();

/* ---------- flights + hotels tests (owner request 29.12.2026) ----------
   Dedicated checks for the two stage-2 departments, in both MOVE
   TRAVEL and DO IT WORLD: catalog completeness, search, BRAIN
   parsing, request forms, honest provider status and no invented
   price/availability/approval. Read-only: no cart or order is
   created by the tests. */
function moveFlightsHotelsTests(){
  var rows=[];
  function check(name,ok,detail){
    rows.push({name:name,ok:!!ok,detail:String(detail||'')});
  }
  var mf=moveDept('mv-flights'),mh=moveDept('mv-hotels');
  var wf=worldDept('flights'),wh=worldDept('hotels');
  function has(dept,he){
    return !!dept&&dept.services.some(function(s){return s.he===he;});
  }
  check(t('טיסות MOVE: 20 שירותים','Flights MOVE: 20 services'),
    mf&&mf.services.length===20,mf?mf.services.length+'/20':'—');
  check(t('טיסות MOVE: צ׳ק-אין, Business, מעקב, צ׳רטר קיימים',
      'Flights MOVE: check-in, Business, tracking, charter present'),
    has(mf,'צ׳ק-אין')&&has(mf,'Business Class')&&
    has(mf,'מעקב טיסות בזמן אמת')&&has(mf,'טיסות צ׳רטר'));
  check(t('מלונות MOVE: 20 שירותים','Hotels MOVE: 20 services'),
    mh&&mh.services.length===20,mh?mh.services.length+'/20':'—');
  check(t('מלונות MOVE: ליד שדה תעופה, אצטדיון ומרכז עיר קיימים',
      'Hotels MOVE: near airport, stadium, city center present'),
    has(mh,'מלונות ליד שדות תעופה')&&has(mh,'מלונות ליד אצטדיונים')&&
    has(mh,'מלונות ליד מרכזי ערים'));
  check(t('WORLD נשמר: טיסות 14 + מלונות 19 שירותים',
      'WORLD preserved: flights 14 + hotels 19 services'),
    wf&&wh&&wf.services.length===14&&wh.services.length===19,
    (wf?wf.services.length:'—')+' · '+(wh?wh.services.length:'—'));
  check(t('חיפוש: טיסות בינלאומיות + מלונות ליד אצטדיונים',
      'Search: international flights + stadium hotels'),
    moveSearchServices('טיסות בינלאומיות').some(function(s){return s.dept==='mv-flights';})&&
    moveSearchServices('מלונות ליד אצטדיונים').some(function(s){return s.dept==='mv-hotels';}));
  var p=worldParse('אני רוצה לטוס ללונדון ומלון ליד האצטדיון, שני נוסעים');
  check(t('BRAIN: טיסה + מלון + יעד + כמות',
      'BRAIN: flight + hotel + destination + count'),
    p.depts.indexOf('flights')>-1&&p.depts.indexOf('hotels')>-1&&
    p.dest==='לונדון'&&p.count===2,
    p.depts.join(',')+' · '+p.dest+' · '+p.count);
  check(t('טופס טיסות: יעד, יציאה, חזרה, נוסעים',
      'Flights form: destination, departure, return, travelers'),
    worldFormFields(mf).map(function(f){return f[0];}).join(',')==='dest,date,to,count');
  check(t('טופס מלונות: יעד, צ׳ק-אין, צ׳ק-אאוט, אורחים',
      'Hotels form: destination, check-in, check-out, guests'),
    worldFormFields(mh).map(function(f){return f[0];}).join(',')==='dest,date,to,count');
  check(t('ספקי טיסות/מלונות מועמדים בלבד, לא מחוברים',
      'Flight/hotel providers candidates only, not connected'),
    ['Amadeus','Duffel','Hotelbeds','Expedia'].every(function(name){
      var pr=WORLD_PROVIDERS.filter(function(x){return x.name===name;})[0];
      return pr&&pr.status==='candidate';
    }));
  check(t('טיסות ומלונות מחוברים למתכנן החופשה האמיתי',
      'Flights & hotels connect to the real vacation planner'),
    mf.route==='vacation'&&mh.route==='vacation');
  var panel=moveSvcPanelHtml(mf.services[0])+moveSvcPanelHtml(mh.services[0]);
  check(t('פאנל בקשה: סל + בקשת הזמנה, בלי מחיר או אישור מומצא',
      'Request panel: cart + booking request, no invented price/approval'),
    panel.indexOf('moveAddSvcToCart')>-1&&panel.indexOf('moveRequestSvc')>-1&&
    !/₪\d|\$\d|אושרה מהספק|זמין עכשיו/.test(panel));
  check(t('מנוע הזמנות וסל עולמי זמינים לטיסות ומלונות',
      'Booking engine & global cart available for flights & hotels'),
    typeof worldCreateOrder==='function'&&typeof worldAddToCart==='function'&&
    typeof worldCheckout==='function');
  return rows;
}
function moveFlightsHotelsPanelHtml(){
  var tests=moveFlightsHotelsTests();
  var passed=tests.filter(function(r){return r.ok;}).length;
  return '<div class="worldPanel"><h3>✈️🏨 '+
    t('בדיקות טיסות + מלונות','Flights + hotels tests','فحوصات الرحلات والفنادق')+
    ' · '+passed+'/'+tests.length+' '+t('עברו','passed','نجحت')+'</h3>'+
    tests.map(function(r){
      return '<div class="kv"><span>'+(r.ok?'✅':'❌')+' '+worldEsc(r.name)+
        '</span><b>'+worldEsc(r.detail||'')+'</b></div>';
    }).join('')+
    '<p class="sub" style="margin:10px 0 0">'+
    t('שלב 2 ממתין להסכמי ספקים ובדיקות API (Amadeus / Duffel לטיסות, Hotelbeds / Expedia למלונות) — עד אז אין מחירים, זמינות או אישורים מומצאים, ובקשות נשמרות בתוך DO IT.',
      'Stage 2 waits for provider agreements and API tests (Amadeus / Duffel for flights, Hotelbeds / Expedia for hotels) — until then no invented prices, availability or approvals, and requests are kept inside DO IT.',
      'المرحلة 2 تنتظر اتفاقات مزودين وفحوصات API.')+'</p></div>';
}
/* Show the flights+hotels tests inside both departments, and count
   them in the MOVE stage-1 report and admin. */
if(typeof moveDeptHtml==='function'){
  var _fhMoveDeptHtml=moveDeptHtml;
  moveDeptHtml=function(d){
    var h=_fhMoveDeptHtml(d);
    if(d&&(d.id==='mv-flights'||d.id==='mv-hotels'))
      h+=moveFlightsHotelsPanelHtml();
    return h;
  };
}
if(typeof moveRunTests==='function'){
  var _fhMoveTests=moveRunTests;
  moveRunTests=function(){
    var rows=_fhMoveTests();
    moveFlightsHotelsTests().forEach(function(r){rows.push(r);});
    return rows;
  };
}
(function moveFlightsHotelsInit(){
  try{renderWorld();}catch(e){}
})();
