// DO IT do-it-ai Edge Function — HARDENED replacement (29.12.2026).
// The deployed version answers with CORS "*" (verified live). Deploy
// this file as the `do-it-ai` Edge Function to close that gap:
// exact origin allowlist, body-size cap, per-IP rate limit, action
// allowlist, no secrets, no external AI model (local-server rules).
// Keep Verify JWT enabled. ALLOWED_ORIGINS secret may override the
// default GitHub Pages origin. Never put provider keys in client code.

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") ||
  "https://abdbaz100-star.github.io")
  .split(",").map((x) => x.trim()).filter(Boolean);

const RATE = new Map<string, { n: number; reset: number }>();
const RATE_MAX = 60; // per IP per minute
const RATE_WINDOW_MS = 60_000;

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : "";
  return {
    ...(allowed
      ? { "Access-Control-Allow-Origin": allowed, "Vary": "Origin" }
      : {}),
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}
function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}
function rateLimited(req: Request): boolean {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  const now = Date.now();
  const cur = RATE.get(ip);
  if (!cur || now > cur.reset) {
    RATE.set(ip, { n: 1, reset: now + RATE_WINDOW_MS });
    return false;
  }
  cur.n++;
  return cur.n > RATE_MAX;
}

const LEXICON: Record<string, string> = {
  food: "אוכל מסעדה מסעדות פיצה המבורגר שווארמה סושי קפה קייטרינג משלוח רעב food restaurant pizza burger sushi coffee catering delivery hungry طعام مطعم قهوة",
  raider: "ניווט מונית הסעה רכב דלק חניה פקק מפה אוטובוס רכבת גרר מוסך navigation taxi ride route map traffic parking fuel bus train tow garage تاكسي سيارة طريق",
  pros: "אינסטלטור חשמלאי טכנאי שיפוץ ניקיון מנעולן צבעי נגר מזגן תיקון הובלה גנן plumber electrician repair cleaning locksmith painter technician gardener سباك كهربائي تصليح",
  health: "רופא מרפאה מרקחת תרופה כאב שיניים בדיקה חיסון בריאות וטרינר doctor clinic pharmacy medicine pain dentist health vet طبيب صيدلية دواء",
  vacation: "חופשה טיסה טיסות מלון מלונות דובאי חבילה נופש טיול אטרקציות flight hotel vacation trip travel holiday فندق طيران رحلة إجازة",
  shopping: "קנייה לקנות מוצר נעליים בגדים טלפון מחשב מחיר מבצע סל חנות סופר shop buy product shoes clothes phone price deal store groceries شراء منتج سعر",
  orders: "הזמנות מעקב ביטול סטטוס החזר orders tracking cancel status refund طلباتي تتبع إلغاء",
  account: "חשבון פרופיל הגדרות סיסמה תשלום account profile settings password payment حساب إعدادات",
  legal: "עורך דין משפטי חוזה נוטריון תרגום מסמך lawyer legal contract notary",
  jobs: "עבודה משרה קורות חיים ראיון פרילנס קורס שיעורים job jobs cv interview freelance course lessons",
  kids: "ילדים בייביסיטר מטפלת גן צהרון חוגים kids babysitter kindergarten",
  events: "חתונה אירוע אולם תקליטן צלם יום הולדת הופעה wedding event venue dj photographer birthday concert",
  realestate: "דירה להשכרה למכירה נדלן מתווך משרד apartment rent sale real estate broker",
  gov: "ממשלה משרד הפנים דרכון טופס רישיון זכויות government passport form license rights",
  finance: "ביטוח הלוואה משכנתא בנק מטבע דולר יורו insurance loan mortgage bank currency dollar euro",
  utilities: "חשמל מים אינטרנט גז דוד סולארי electricity water internet gas solar",
  beauty: "מספרה קוסמטיקה ציפורניים עיסוי ספא תספורת hair salon beauty nails massage spa",
  delivery: "משלוח חבילה שליח דואר פרחים מתנות delivery package courier mail flowers gifts",
  community: "תרומות התנדבות מתנדבים קהילה donations volunteering community",
  business: "עסק חנות חשבונית שיווק לקוחות עובדים business invoice marketing customers employees",
  digital: "מחשב טלפון תיקון תוכנה גיבוי ענן אתר computer phone software backup cloud website",
  access: "נגיש נגישות כיסא גלגלים שפת סימנים מלווה accessible wheelchair sign language",
  safety: "חירום סכנה מקלט אבטחה הצלה emergency danger shelter security rescue",
  environment: "מחזור פסולת קומפוסט סביבה recycling waste compost environment",
  agriculture: "גינה צמחים זרעים שתילים השקיה משתלה garden plants seeds irrigation nursery",
};
function norm(s: string): string {
  return s.toLowerCase()
    .replace(/[ךםןףץ]/g, (c) =>
      ({ "ך": "כ", "ם": "מ", "ן": "נ", "ף": "פ", "ץ": "צ" } as
        Record<string, string>)[c])
    .replace(/[.,!?;:"'()\-–—]/g, " ")
    .replace(/\s+/g, " ").trim();
}
function wordHit(q: string, w: string): boolean {
  const n = norm(w);
  if (!n) return false;
  if (q.includes(n)) return true;
  if (n.startsWith("ו") && n.length > 3 &&
      q.includes(n.slice(1))) return true;
  return false;
}
function classify(query: string): { category: string | null; score: number } {
  const q = " " + norm(query) + " ";
  let best: string | null = null, bestScore = 0;
  for (const [id, words] of Object.entries(LEXICON)) {
    let score = 0;
    for (const w of words.split(" ")) {
      if (w && wordHit(q, w)) score += w.length > 4 ? 2 : 1;
    }
    if (score > bestScore) { bestScore = score; best = id; }
  }
  return { category: best, score: bestScore };
}
/* Stage 13 completion: complex multi-need classification.
   One request can carry several needs; each segment is ranked
   separately and the response lists every need with its category
   and score, plus simple entities. This is still a local-server
   RULES engine — ai_provider stays "local-server" and
   external_model_connected stays false until a real external
   model is connected and verified. The on-device DO IT BRAIN
   remains the orchestrator; the server only classifies. */
function segmentsOf(query: string): string[] {
  return query
    .replace(/\s+ו(?=[\u05D0-\u05EA]{3,}(?:\s|$))/g, "\n")
    .split(/[,;\n]|\s+וגם\s+|\s+ואז\s+|\s+and\s+|\s+plus\s+/i)
    .map((x) => x.trim()).filter((x) => x.length > 1);
}
function rankedCategories(query: string) {
  const q = " " + norm(query) + " ";
  const rows: { category: string; score: number }[] = [];
  for (const [id, words] of Object.entries(LEXICON)) {
    let score = 0;
    for (const w of words.split(" ")) {
      if (w && wordHit(q, w)) score += w.length > 4 ? 2 : 1;
    }
    if (score > 0) rows.push({ category: id, score });
  }
  return rows.sort((a, b) => b.score - a.score);
}
function classifyComplex(query: string) {
  const segs = segmentsOf(query);
  const needs: { text: string; category: string | null;
    intent: string | null; score: number }[] = [];
  const seen = new Set<string>();
  for (const seg of segs.length ? segs : [query]) {
    const r = rankedCategories(seg)[0];
    if (!r) continue;
    const key = r.category + "|" + norm(seg);
    if (seen.has(key)) continue;
    seen.add(key);
    needs.push({ text: seg, category: r.category,
      intent: "find_" + r.category, score: r.score });
  }
  /* umbrella words expand to their usual companions, honestly
     labeled as inferred, never as user-stated needs */
  const inferred: string[] = [];
  const cats = needs.map((n) => n.category);
  if (/חופשה|vacation|holiday/.test(query.toLowerCase())) {
    for (const c of ["vacation", "raider", "finance"]) {
      if (!cats.includes(c)) inferred.push(c);
    }
  }
  const budget = query.match(
    /(?:עד|up to|max|budget(?: of| up to)?)\s*([\d,]{2,7})/i);
  const people = query.match(
    /(\d{1,3})\s*(אנשים|מוזמנים|אורחים|people|guests)/);
  const date = query.match(/(\d{1,2})[\/.\-](\d{1,2})/) ||
    (/מחר|tomorrow/.test(query.toLowerCase()) ? ["tomorrow"] : null) ||
    (/היום|today|הערב|tonight/.test(query.toLowerCase())
      ? ["today"] : null);
  return {
    needs, inferred_categories: inferred,
    complex: needs.length > 1,
    entities: {
      budget: budget ? Number(String(budget[1]).replace(/,/g, ""))
        : null,
      people: people ? Number(people[1]) : null,
      date: date ? date[0] : null,
    },
  };
}

export async function handler(req: Request): Promise<Response> {
  const origin = req.headers.get("origin") || "";
  if (origin && !ALLOWED_ORIGINS.includes(origin)) {
    return json(req, { success: false, error: "origin_not_allowed" }, 403);
  }
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req) });
  }
  if (req.method !== "POST") {
    return json(req, { success: false, error: "method_not_allowed" }, 405);
  }
  if (rateLimited(req)) {
    return json(req, { success: false, error: "rate_limited" }, 429);
  }
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > 8192) {
    return json(req, { success: false, error: "body_too_large" }, 413);
  }
  let body: Record<string, unknown> = {};
  try { body = JSON.parse(raw || "{}"); }
  catch { return json(req, { success: false, error: "invalid_json" }, 400); }
  const task = String(body.task || body.action || "classify");
  if (task === "health" || task === "capabilities") {
    return json(req, {
      success: true, service: "do-it-ai",
      capabilities: { classify: true, complexClassify: true,
        externalModel: false, originAllowlist: true,
        rateLimit: true },
      version: "stage13-full-2026-12-30",
    });
  }
  if (task !== "classify") {
    return json(req, { success: false, error: "unknown_task" }, 400);
  }
  const query = String(body.query || "").slice(0, 200);
  if (!query.trim()) {
    return json(req, { success: false, error: "query_required" }, 400);
  }
  const { category, score } = classify(query);
  const complex = classifyComplex(query);
  return json(req, {
    success: true,
    intent: category ? "find_" + category : null,
    category,
    score,
    ranked: rankedCategories(query).slice(0, 8),
    needs: complex.needs,
    inferred_categories: complex.inferred_categories,
    complex: complex.complex,
    entities: complex.entities,
    recommendation: null,
    ai_provider: "local-server",
    external_model_connected: false,
    engine: "local-server-rules-stage13-full",
    version: "stage13-full-2026-12-30",
  });
}

// @ts-ignore Deno global exists in Supabase Edge Functions only.
if (typeof Deno !== "undefined" && Deno.serve) Deno.serve(handler);
