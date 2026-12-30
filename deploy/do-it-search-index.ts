// DO IT business search — hardened Supabase Edge Function.
// Deploy only after search-security.sql and explicit owner approval.
// Secrets stay server-side: GEOAPIFY_API_KEY, FOURSQUARE_API_KEY,
// SUPABASE_SERVICE_ROLE_KEY. Never put them in index.html or GitHub.

type Place = {
  name: string; address: string; city: string; country: string;
  phone: string; lat: number; lon: number; distance_m: number;
  source: string; updated_at: string; verification_status: "external_unverified";
};
type Auth = { role: "anon" | "authenticated" | "admin"; userId: string };

const MAX_BODY_BYTES = 8192;
const MAX_QUERY = 80;
const MAX_LIMIT = 20;
const MAX_RADIUS = 50000;
const DEADLINE_MS = 8000;
// Stage 5 (30.12.2026): every response carries this marker so the
// deployed version can be proven from a live POST, not assumed.
// Bump it on every server change; the app/report quote it verbatim.
const SERVER_VERSION = "stage7-2026-12-30";
const cache = new Map<string, { at: number; ttl: number; body: unknown }>();
let activeProviderCalls = 0;
const MAX_PROVIDER_CALLS = 12;

function env(name: string) { return (globalThis as any).Deno?.env?.get(name) || (globalThis as any).process?.env?.[name] || ""; }
export function allowedOrigins() {
  // Exact https origins only: a misconfigured "*", "*.domain" or
  // non-https entry is ignored, never widened into an allow-all.
  const configured = env("ALLOWED_ORIGINS").split(",").map((x) => x.trim())
    .filter((x) => /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(x));
  // Production default is the DO IT origin only. Localhost must be
  // added explicitly through ALLOWED_ORIGINS for local testing.
  return configured.length ? configured : ["https://abdbaz100-star.github.io"];
}
export function corsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";
  const allowed = allowedOrigins().includes(origin) ? origin : "";
  return {
    ...(allowed ? { "Access-Control-Allow-Origin": allowed, "Vary": "Origin" } : {}),
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
  };
}
function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...corsHeaders(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
function fail(req: Request, status: number, code: string, message: string) {
  return json(req, { success: false, code, message }, status);
}
export function cleanText(value: unknown, max: number) {
  return String(value ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}
const SEARCH_FIELDS = new Set(["action","query","lat","lon","radius_m","limit","type","lang","country","city"]);
function isNum(v: unknown) { return typeof v === "number" && Number.isFinite(v); }
export function validateSearch(body: any) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return { error: "invalid_body" };
  for (const k of Object.keys(body)) if (!SEARCH_FIELDS.has(k)) return { error: "unknown_field" };
  if (body.action !== undefined && typeof body.action !== "string") return { error: "invalid_action" };
  if (body.query !== undefined && typeof body.query !== "string") return { error: "invalid_query" };
  for (const [k, max] of [["type",40],["lang",12],["country",60],["city",80]] as const) {
    if (body[k] !== undefined && (typeof body[k] !== "string" || body[k].length > max)) return { error: "invalid_" + k };
  }
  if (body.lang && !/^[a-zA-Z-]{2,12}$/.test(body.lang)) return { error: "invalid_lang" };
  const action = cleanText(body?.action || "search", 20);
  if (!["search", "health", "capabilities"].includes(action)) return { error: "invalid_action" };
  const query = cleanText(body?.query || (action !== "search" ? "restaurant" : ""), MAX_QUERY + 1);
  if (query.length < 2 || query.length > MAX_QUERY) return { error: "invalid_query" };
  const hasLat = body?.lat !== undefined && body?.lat !== null;
  const hasLon = body?.lon !== undefined && body?.lon !== null;
  if (action === "search" && (!hasLat || !hasLon)) return { error: "coordinates_required" };
  if (hasLat !== hasLon) return { error: "coordinates_incomplete" };
  // Strict JSON numbers only: booleans/strings such as true or "" must
  // never coerce into coordinates (true->1, ""->0).
  if (hasLat && !isNum(body.lat)) return { error: "invalid_latitude" };
  if (hasLon && !isNum(body.lon)) return { error: "invalid_longitude" };
  const lat = hasLat ? body.lat : null;
  const lon = hasLon ? body.lon : null;
  if (lat !== null && (lat < -90 || lat > 90)) return { error: "invalid_latitude" };
  if (lon !== null && (lon < -180 || lon > 180)) return { error: "invalid_longitude" };
  if (body?.radius_m !== undefined && !isNum(body.radius_m)) return { error: "invalid_radius" };
  const radius = body?.radius_m === undefined ? MAX_RADIUS : body.radius_m;
  if (radius < 100 || radius > MAX_RADIUS) return { error: "invalid_radius" };
  if (body?.limit !== undefined && !isNum(body.limit)) return { error: "invalid_limit" };
  const limit = body?.limit === undefined ? MAX_LIMIT : body.limit;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) return { error: "invalid_limit" };
  return {
    action, query, lat, lon, radius: Math.round(radius), limit,
    type: cleanText(body?.type, 40), lang: cleanText(body?.lang, 12),
    country: cleanText(body?.country, 60), city: cleanText(body?.city, 80),
  };
}
async function authenticate(req: Request): Promise<Auth | null> {
  const auth = req.headers.get("authorization") || "";
  const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  const apiKey = req.headers.get("apikey") || "";
  const anon = env("SUPABASE_ANON_KEY");
  const publishable = env("SUPABASE_PUBLISHABLE_KEY");
  if ((anon && (token === anon || apiKey === anon)) ||
      (publishable && (token === publishable || apiKey === publishable))) {
    return { role: "anon", userId: "anon" };
  }
  if (!token || !env("SUPABASE_URL") || !anon) return null;
  try {
    const r = await fetch(`${env("SUPABASE_URL")}/auth/v1/user`, {
      headers: { Authorization: `Bearer ${token}`, apikey: anon },
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) return null;
    const user = await r.json();
    if (!user?.id) return null;
    const role = user.app_metadata?.role === "admin" ? "admin" : "authenticated";
    return { role, userId: String(user.id) };
  } catch { return null; }
}
async function sha256Hex(text: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function clientIp(req: Request) {
  return cleanText(req.headers.get("cf-connecting-ip") ||
    (req.headers.get("x-forwarded-for") || "").split(",")[0] || "unknown", 80);
}
async function rateLimit(bucket: string, limit: number, windowSeconds: number) {
  if (env("SEARCH_RATE_LIMIT_MODE") === "memory") {
    const now = Date.now(), key = `${bucket}:${Math.floor(now / (windowSeconds * 1000))}`;
    const current = Number((globalThis as any).__doitRate?.[key] || 0) + 1;
    (globalThis as any).__doitRate = { ...((globalThis as any).__doitRate || {}), [key]: current };
    return current <= limit;
  }
  const url = env("SUPABASE_URL"), key = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) return false; // fail closed until SQL + secrets are deployed
  try {
    const r = await fetch(`${url}/rest/v1/rpc/search_rate_limit`, {
      method: "POST",
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_bucket: bucket, p_limit: limit, p_window_seconds: windowSeconds }),
      signal: AbortSignal.timeout(3000),
    });
    return r.ok && (await r.json()) === true;
  } catch { return false; }
}
function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371000, dLat = (lat2 - lat1) * Math.PI / 180, dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * Math.PI / 180) *
    Math.cos(lat2 * Math.PI / 180) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}
const CATEGORIES: Array<[RegExp, string, string]> = [
  [/shawarma|שווארמה|شاورما|kebab|קבב/i, "catering.fast_food,catering.restaurant", 'nw["cuisine"="shawarma"];nw["cuisine"="kebab"];'],
  [/restaurant|מסעד|مطعم|food|אוכל/i, "catering.restaurant,catering.fast_food", 'nw["amenity"="restaurant"];nw["amenity"="fast_food"];'],
  [/pizza|פיצה|بيتزا/i, "catering.restaurant.pizza,catering.fast_food.pizza", 'nw["cuisine"="pizza"];'],
  [/burger|המבורגר|برغر/i, "catering.fast_food.burger,catering.restaurant", 'nw["cuisine"="burger"];'],
  [/cafe|coffee|קפה|مقهى/i, "catering.cafe", 'nw["amenity"="cafe"];'],
  [/pharmacy|בית מרקחת|صيدلية/i, "healthcare.pharmacy", 'nw["amenity"="pharmacy"];'],
  [/hospital|בית חולים|مستشفى/i, "healthcare.hospital", 'nw["amenity"="hospital"];'],
  [/clinic|doctor|מרפא|عيادة|רופא/i, "healthcare.clinic_or_praxis", 'nw["amenity"="clinic"];nw["amenity"="doctors"];'],
  [/dentist|שיניים|أسنان/i, "healthcare.dentist", 'nw["amenity"="dentist"];'],
  [/supermarket|grocery|סופר|מכולת|بقالة/i, "commercial.supermarket", 'nw["shop"="supermarket"];nw["shop"="convenience"];'],
  [/bakery|מאפי|مخبز/i, "commercial.food_and_drink.bakery", 'nw["shop"="bakery"];'],
  [/barber|hair|מספרה|תספורת|حلاقة/i, "service.beauty.hairdresser", 'nw["shop"="hairdresser"];'],
  [/gym|fitness|כושר|رياضة/i, "sport.fitness", 'nw["leisure"="fitness_centre"];'],
  [/hotel|מלון|فندق/i, "accommodation.hotel", 'nw["tourism"="hotel"];'],
  [/gas|fuel|דלק|بنزين/i, "service.vehicle.fuel", 'nw["amenity"="fuel"];'],
  [/car repair|garage|מוסך|كراج/i, "service.vehicle.repair", 'nw["shop"="car_repair"];'],
  [/school|בית ספר|مدرسة/i, "education.school", 'nw["amenity"="school"];'],
  [/bank|בנק|بنك/i, "service.financial.bank", 'nw["amenity"="bank"];'],
  [/atm|כספומט/i, "service.financial.atm", 'nw["amenity"="atm"];'],
  [/parking|חני/i, "parking", 'nw["amenity"="parking"];'],
];
function matchCategory(query: string) { return CATEGORIES.find(([re]) => re.test(query)) || null; }
export function escapeOverpassRegex(s: string) {
  // Escape regex metacharacters, quotes and backslashes. The value is
  // inserted only inside a fixed quoted Overpass template.
  return cleanText(s, MAX_QUERY).replace(/[.*+?^${}()|[\]\\"]/g, "\\$&");
}
function overpassClauses(query: string, radius: number, lat: number, lon: number) {
  const around = `(around:${radius},${lat},${lon})`;
  const cat = matchCategory(query);
  const templates = cat ? cat[2].split(";").filter(Boolean) : [
    `nw["name"~"${escapeOverpassRegex(query)}",i]["amenity"]`,
    `nw["name"~"${escapeOverpassRegex(query)}",i]["shop"]`,
  ];
  return templates.map((t) => `${t}${around};`).join("");
}
async function providerFetch(url: string, init: RequestInit, timeoutMs: number, counted = true, extraSignal?: AbortSignal) {
  // Stage 5: Overpass races mirrors for ONE logical provider; counting
  // each mirror separately exhausted the capacity cap under parallel
  // searches and made every provider fail (measured 30.12.2026: one of
  // three parallel searches returned count=0, all providers failed).
  if (counted && activeProviderCalls >= MAX_PROVIDER_CALLS) throw new Error("provider_capacity");
  if (counted) activeProviderCalls++;
  try {
    const timeout = AbortSignal.timeout(Math.max(250, timeoutMs));
    const signal = extraSignal && typeof (AbortSignal as any).any === "function"
      ? (AbortSignal as any).any([timeout, extraSignal]) : timeout;
    return await fetch(url, { ...init, signal });
  } finally { if (counted) activeProviderCalls--; }
}
function place(base: Omit<Place, "updated_at" | "verification_status">): Place {
  return { ...base, updated_at: new Date().toISOString(), verification_status: "external_unverified" };
}
async function fetchOverpass(query: string, radius: number, lat: number, lon: number, timeoutMs: number, limit: number): Promise<Place[]> {
  // Stage 6 diagnosis (30.12.2026, live probes): the old mirror set
  // raced overpass-api.de + overpass.kumi.systems +
  // overpass.private.coffee simultaneously; kumi and private.coffee
  // answer HTTP 504, and overpass-api.de intermittently rejects the
  // shared Supabase egress IP (5 of 6 live searches failed fast,
  // ~1s — an HTTP rejection, not a timeout). The client diagnosed
  // the same dead mirrors on 27.12.2026. Fix: the four mirrors that
  // answer HTTP 200 (overpass-api.de, lz4, z, maps.mail.ru), hedged
  // with a stagger instead of a simultaneous race (less rate-limit
  // pressure), POST form body as Overpass recommends, the QL
  // timeout kept below the fetch budget, and an Overpass
  // "runtime error" remark treated as failure, never empty success.
  const qlTimeout = Math.max(2, Math.min(7, Math.floor(timeoutMs / 1000) - 1));
  const ql = `[out:json][timeout:${qlTimeout}];(${overpassClauses(query, radius, lat, lon)});out center ${Math.min(30, limit * 2)};`;
  const endpoints = [
    "https://overpass-api.de/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
    "https://z.overpass-api.de/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
  ];
  if (activeProviderCalls >= MAX_PROVIDER_CALLS) throw new Error("provider_capacity");
  activeProviderCalls++;
  try {
    const data: any = await new Promise((resolve, reject) => {
      let done = false, next = 0, settled = 0;
      const errors: string[] = [];
      const ctrls: AbortController[] = [];
      const timers: ReturnType<typeof setTimeout>[] = [];
      const finish = (fn: () => void) => {
        if (done) return; done = true;
        timers.forEach(clearTimeout);
        ctrls.forEach((c) => { try { c.abort(); } catch { /* already settled */ } });
        fn();
      };
      const launch = () => {
        if (done || next >= endpoints.length) return;
        const i = next++;
        const ctrl = new AbortController(); ctrls.push(ctrl);
        const budget = Math.max(800, timeoutMs - i * 1200);
        providerFetch(endpoints[i], {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/x-www-form-urlencoded",
            "User-Agent": "DO-IT-Search/2.1 (+https://abdbaz100-star.github.io/do-it/)",
          },
          body: "data=" + encodeURIComponent(ql),
        }, budget, false, ctrl.signal)
          .then(async (res) => {
            if (!res.ok) throw new Error(`overpass_http_${res.status}`);
            const body = await res.json();
            if (!Array.isArray(body.elements)) throw new Error("overpass_bad_response");
            if (body.remark && /runtime error/i.test(String(body.remark))) {
              throw new Error("overpass_runtime_error");
            }
            return body;
          })
          .then((body) => finish(() => resolve(body)))
          .catch((e) => {
            settled++;
            errors.push(`${new URL(endpoints[i]).hostname}:${cleanText(e?.message || e, 60)}`);
            if (!done && settled >= endpoints.length) {
              finish(() => reject(new Error("overpass_all_mirrors_failed:" + errors.join(","))));
            } else if (!done && settled >= next && next < endpoints.length) {
              // Every launched mirror already failed: start the next
              // one now instead of waiting out its stagger.
              launch();
            }
          });
      };
      launch();
      for (let i = 1; i < endpoints.length; i++) {
        timers.push(setTimeout(launch, i * 1200));
      }
    });
    return data.elements.flatMap((el: any) => {
      const pLat = el.lat ?? el.center?.lat, pLon = el.lon ?? el.center?.lon, tags = el.tags || {};
      const name = cleanText(tags.name || tags["name:he"] || tags["name:en"] || tags["name:ar"], 160);
      if (!name || !Number.isFinite(pLat) || !Number.isFinite(pLon)) return [];
      const city = cleanText(tags["addr:city"] || tags["addr:town"] || tags["addr:village"], 80);
      const street = [tags["addr:street"], tags["addr:housenumber"]].filter(Boolean).join(" ");
      return [place({
        name, address: cleanText([street, city].filter(Boolean).join(", "), 240), city,
        country: cleanText(tags["addr:country"], 60),
        phone: cleanText(tags.phone || tags["contact:phone"], 60),
        lat: pLat, lon: pLon, distance_m: haversine(lat, lon, pLat, pLon), source: "Overpass",
      })];
    });
  } finally { activeProviderCalls--; }
}
async function fetchGeoapify(query: string, radius: number, lat: number, lon: number, timeoutMs: number, limit: number): Promise<Place[]> {
  const key = env("GEOAPIFY_API_KEY");
  if (!key) throw new Error("missing_geoapify_key");
  const cat = matchCategory(query);
  const categories = cat ? cat[1] : "catering,commercial,service";
  const url = `https://api.geoapify.com/v2/places?categories=${encodeURIComponent(categories)}` +
    `&filter=circle:${lon},${lat},${radius}&bias=proximity:${lon},${lat}` +
    `&limit=${Math.min(30, limit * 2)}&lang=en&apiKey=${encodeURIComponent(key)}`;
  const res = await providerFetch(url, { headers: { Accept: "application/json" } }, timeoutMs);
  if (!res.ok) throw new Error(`geoapify_http_${res.status}`);
  const data = await res.json();
  return (data.features || []).flatMap((f: any) => {
    const p = f.properties || {}, coords = f.geometry?.coordinates || [];
    const pLat = typeof p.lat === "number" ? p.lat : coords[1];
    const pLon = typeof p.lon === "number" ? p.lon : coords[0];
    const name = cleanText(p.name, 160);
    if (!name || !Number.isFinite(pLat) || !Number.isFinite(pLon)) return [];
    return [place({
      name, address: cleanText(p.address_line2 || p.formatted, 240),
      city: cleanText(p.city, 80), country: cleanText(p.country, 60),
      phone: cleanText(p.contact?.phone || p.datasource?.raw?.phone, 60),
      lat: pLat, lon: pLon, distance_m: haversine(lat, lon, pLat, pLon), source: "Geoapify",
    })];
  });
}
async function fetchFoursquare(query: string, radius: number, lat: number, lon: number, timeoutMs: number, limit: number): Promise<Place[]> {
  const key = env("FOURSQUARE_API_KEY");
  if (!key) throw new Error("missing_foursquare_key");
  const url = "https://places-api.foursquare.com/places/search?" + new URLSearchParams({
    query, ll: `${lat},${lon}`, radius: String(radius), limit: String(Math.min(30, limit * 2)),
  });
  const res = await providerFetch(url, {
    headers: {
      Accept: "application/json", Authorization: `Bearer ${key}`,
      "X-Places-Api-Version": env("FOURSQUARE_API_VERSION") || "2025-06-17",
    },
  }, timeoutMs);
  if (!res.ok) throw new Error(`foursquare_http_${res.status}`);
  const data = await res.json();
  return (data.results || []).flatMap((p: any) => {
    const pLat = p.latitude ?? p.geocodes?.main?.latitude;
    const pLon = p.longitude ?? p.geocodes?.main?.longitude;
    const name = cleanText(p.name, 160);
    if (!name || !Number.isFinite(pLat) || !Number.isFinite(pLon)) return [];
    const loc = p.location || {};
    return [place({
      name, address: cleanText(loc.formatted_address || loc.address, 240),
      city: cleanText(loc.locality, 80), country: cleanText(loc.country, 60),
      phone: cleanText(p.tel, 60), lat: pLat, lon: pLon,
      distance_m: haversine(lat, lon, pLat, pLon), source: "Foursquare",
    })];
  });
}
async function fetchPhoton(query: string, lat: number, lon: number, timeoutMs: number, limit: number, lang: string): Promise<Place[]> {
  // Photon (OpenStreetMap) needs no key; it is the fourth source and
  // its rows merge/dedupe with Geoapify, Foursquare and Overpass.
  // Stage 7 fix (30.12.2026, live probes): the request now sends
  // ONLY q, limit, lang — lat/lon/bbox were removed. Measured from
  // the build network: the old lat/lon/bbox form timed out (12s),
  // while q/limit/lang answered HTTP 200 in ~5.7s; rapid repeat
  // calls then throttled into 12s timeouts (public demo instance,
  // light use, datacenter egress). So: one Photon call per search
  // (reused across radius steps, never re-asked), a 6s budget
  // inside the 8s deadline, and local distance filtering after the
  // results arrive (the handler keeps only rows within the current
  // radius; distance_m is computed here). The query text already
  // carries the city word from the app, which is what localises a
  // bias-free Photon search. PHOTON_BASE_URL still lets the owner
  // point at a self-hosted Photon without a code change. Photon is
  // reported "failed" until a live server call actually succeeds —
  // never marked active on configuration alone, and the app also
  // queries Photon directly from the user's device and merges there.
  const base = (env("PHOTON_BASE_URL") || "https://photon.komoot.io").replace(/\/+$/, "");
  // Photon only supports these result languages; anything else
  // (e.g. he/ar from the app) falls back to en instead of erroring.
  const photonLang = ["en", "de", "fr", "it"].includes(lang) ? lang : "en";
  const url = base + "/api/?" + new URLSearchParams({
    q: query,
    limit: String(Math.min(50, Math.max(20, limit * 2))),
    lang: photonLang,
  });
  const res = await providerFetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "DO-IT-Search/2.1 (+https://abdbaz100-star.github.io/do-it/)",
    },
  }, timeoutMs);
  if (!res.ok) throw new Error(`photon_http_${res.status}`);
  const data = await res.json();
  return (data.features || []).flatMap((f: any) => {
    const p = f.properties || {}, coords = f.geometry?.coordinates || [];
    const pLat = coords[1], pLon = coords[0];
    const name = cleanText(p.name, 160);
    if (!name || !Number.isFinite(pLat) || !Number.isFinite(pLon)) return [];
    // No radius cut here: the handler filters locally per radius
    // step, so one Photon answer serves every step of the search.
    const distance = haversine(lat, lon, pLat, pLon);
    const street = [p.street, p.housenumber].filter(Boolean).join(" ");
    return [place({
      name, address: cleanText([street, p.city].filter(Boolean).join(", "), 240),
      city: cleanText(p.city, 80), country: cleanText(p.country, 60),
      phone: "", lat: pLat, lon: pLon, distance_m: distance, source: "Photon",
    })];
  });
}
function normBizName(name: string) {
  return name.toLocaleLowerCase().normalize("NFKD")
    .replace(/[\u0300-\u036f"'׳״.,()\-]/g, " ").replace(/\s+/g, " ").trim();
}
function dedupeSort(places: Place[], limit: number) {
  // Same business from several providers: identical normalized name
  // within 150 m, or identical phone within 500 m. Distinct branches
  // of one chain farther apart stay separate.
  const kept: Place[] = [];
  for (const p of places) {
    const prev = kept.find((k) =>
      (normBizName(k.name) === normBizName(p.name) &&
        haversine(k.lat, k.lon, p.lat, p.lon) <= 150) ||
      (k.phone && p.phone &&
        k.phone.replace(/\D/g, "") === p.phone.replace(/\D/g, "") &&
        haversine(k.lat, k.lon, p.lat, p.lon) <= 500));
    if (!prev) { kept.push(p); continue; }
    if (!prev.source.includes(p.source)) prev.source += ` + ${p.source}`;
    for (const field of ["address", "city", "country", "phone"] as const) {
      if (!prev[field] && p[field]) prev[field] = p[field];
    }
    prev.distance_m = Math.min(prev.distance_m, p.distance_m);
  }
  return kept.sort((a, b) => a.distance_m - b.distance_m).slice(0, limit);
}
async function handler(req: Request) {
  const started = Date.now();
  const origin = req.headers.get("origin") || "";
  if (origin && !allowedOrigins().includes(origin)) return fail(req, 403, "origin_not_allowed", "Origin not allowed");
  if (req.method === "OPTIONS") return new Response("ok", { status: 200, headers: corsHeaders(req) });
  if (req.method !== "POST") return fail(req, 405, "method_not_allowed", "POST required");
  const auth = await authenticate(req);
  if (!auth) return fail(req, 401, "unauthorized", "Valid DO IT authorization required");
  if (!/application\/json/i.test(req.headers.get("content-type") || "")) {
    return fail(req, 415, "unsupported_media_type", "application/json required");
  }
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > MAX_BODY_BYTES) return fail(req, 413, "body_too_large", "Request body too large");
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) return fail(req, 413, "body_too_large", "Request body too large");
  let body: any;
  try { body = JSON.parse(raw || "{}"); } catch { return fail(req, 400, "invalid_json", "JSON body required"); }
  const input = validateSearch(body);
  if ((input as any).error) return fail(req, 400, (input as any).error, "Invalid search request");
  const v = input as Exclude<ReturnType<typeof validateSearch>, { error: string }>;
  // Health/capabilities answer before the rate-limit RPC: warm-up
  // pings from the app must be fast and must not consume the user's
  // search budget. Auth above still applies, and provider detail
  // stays admin-only. (30.12.2026: cold first POST measured >30s,
  // warm health ~1s — the app now warms the function on load.)
  if ((v.action === "health" || v.action === "capabilities") && v.lat === null) {
    // Provider configuration detail is admin-only; anonymous and
    // regular signed-in health only proves the function answers.
    const detail = auth.role === "admin";
    return json(req, {
      success: true, service: "do-it-search", action: v.action,
      version: SERVER_VERSION, elapsed_ms: Date.now() - started,
      results: [], count: 0, radius_m: null,
      capabilities: {
        actions: ["health", "capabilities", "search"],
        maxQueryLength: MAX_QUERY, maxResults: MAX_LIMIT,
        maxRadiusM: MAX_RADIUS, deadlineMs: DEADLINE_MS,
        rateLimit: true, originAllowlist: true,
      },
      providers: detail ? {
        geoapify: env("GEOAPIFY_API_KEY") ? "configured" : "missing_key",
        foursquare: env("FOURSQUARE_API_KEY") ? "configured" : "missing_key",
        overpass: "configured", photon: "configured",
      } : { search: "ok" },
    });
  }
  const ip = clientIp(req);
  // Anonymous callers share the public anon key, so they are limited
  // per IP only (a shared "anon" bucket would let one abuser lock out
  // everyone). Signed-in users also get their own bucket.
  // Rate-limit buckets store hashes only, never a raw IP or user id.
  const ipHash = await sha256Hex(ip);
  const checks = [rateLimit(`search:ip:${ipHash}`, auth.role === "anon" ? 30 : 60, 60)];
  if (auth.role !== "anon") {
    checks.push(rateLimit(`search:user:${await sha256Hex(auth.userId)}`, 120, 60));
  }
  const [ipOk, userOk = true] = await Promise.all(checks);
  if (!userOk || !ipOk) return fail(req, 429, "rate_limited", "Too many searches; try again shortly");
  const cacheKey = [v.query.toLocaleLowerCase(), v.lat?.toFixed(3), v.lon?.toFixed(3),
    v.radius, v.limit, v.type, v.lang, v.country.toLocaleLowerCase(),
    v.city.toLocaleLowerCase()].join("|");
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < cached.ttl) return json(req, cached.body);
  const providers: Record<string, string> = { geoapify: "skipped", foursquare: "skipped", overpass: "skipped", photon: "skipped" };
  let results: Place[] = [], radiusUsed: number | null = null;
  const radii = [5000, 10000, 25000, 50000].filter((r) => r <= v.radius);
  if (!radii.length || radii[radii.length - 1] !== v.radius) radii.push(v.radius);
  // Stage 7: Photon is asked ONCE per search (q/limit/lang only, 6s
  // budget inside the 8s deadline — it measured ~5.7s to answer
  // from a datacenter IP and throttles rapid repeats). The same
  // answer is re-filtered locally at each radius step instead of
  // re-calling Photon per step.
  let photonCall: Promise<Place[]> | null = null;
  const photonState = { settled: false, ok: false, value: [] as Place[], error: null as unknown };
  for (const radius of radii) {
    const remaining = DEADLINE_MS - (Date.now() - started);
    if (remaining < 500) break;
    radiusUsed = radius;
    if (!photonCall) {
      photonCall = fetchPhoton(v.query, v.lat!, v.lon!, Math.min(6000, remaining), v.limit, v.lang);
      photonCall.then(
        (value) => { photonState.settled = true; photonState.ok = true; photonState.value = value; },
        (error) => { photonState.settled = true; photonState.error = error; },
      );
    }
    const calls: Array<[string, Promise<Place[]>]> = [
      ["geoapify", fetchGeoapify(v.query, radius, v.lat!, v.lon!, Math.min(5000, remaining), v.limit)],
      ["foursquare", fetchFoursquare(v.query, radius, v.lat!, v.lon!, Math.min(5000, remaining), v.limit)],
      ["overpass", fetchOverpass(v.query, radius, v.lat!, v.lon!, Math.min(6500, remaining), v.limit)],
    ];
    const settled = await Promise.allSettled(calls.map(([, p]) => p));
    // Soft wait for Photon: it runs in parallel from the start, but
    // a throttled Photon must not hold a full page of real results
    // hostage — when the other sources already filled the page, wait
    // for Photon only until 4s from search start; when results are
    // scarce, wait for its full budget (still inside the 8s target).
    if (!photonState.settled) {
      let provisional = results;
      settled.forEach((result) => {
        if (result.status === "fulfilled") {
          provisional = dedupeSort([...provisional, ...result.value], v.limit);
        }
      });
      const waitUntil = provisional.length >= v.limit
        ? started + 4000
        : started + DEADLINE_MS - 500;
      const waitMs = waitUntil - Date.now();
      if (waitMs > 0) {
        await Promise.race([
          photonCall.catch(() => undefined),
          new Promise((resolve) => setTimeout(resolve, waitMs)),
        ]);
      }
    }
    settled.forEach((result, i) => {
      const name = calls[i][0];
      if (result.status === "fulfilled") {
        providers[name] = "ok";
        results = dedupeSort([...results, ...result.value], v.limit);
      } else if (providers[name] !== "ok") {
        // Never leak provider/config detail (e.g. missing_key) to clients.
        providers[name] = "failed";
        console.log(JSON.stringify({ event: "do_it_search_provider_failed", provider: name,
          reason: cleanText(result.reason?.message || result.reason, 120) }));
      }
    });
    if (photonState.settled && photonState.ok) {
      providers.photon = "ok";
      // Photon rows arrive unfiltered (no lat/lon/bbox was sent):
      // keep only those inside the current radius, locally.
      results = dedupeSort(
        [...results, ...photonState.value.filter((p) => p.distance_m <= radius)],
        v.limit,
      );
    } else if (providers.photon !== "ok") {
      // Settled-and-failed, or still hanging past the soft wait:
      // either way Photon did not contribute to this reply and is
      // honestly reported failed, never active.
      providers.photon = "failed";
      console.log(JSON.stringify({ event: "do_it_search_provider_failed", provider: "photon",
        reason: photonState.settled
          ? cleanText((photonState.error as any)?.message || photonState.error, 120)
          : "photon_soft_timeout" }));
    }
    if (results.length >= Math.min(6, v.limit)) break;
  }
  // Stage 5 honesty: a reply where some providers failed is PARTIAL
  // and says so; a reply where every provider failed is a failure,
  // never an empty "success" (measured live 30.12.2026).
  const failedProviders = Object.keys(providers).filter((k) => providers[k] === "failed");
  const anyOk = Object.values(providers).includes("ok");
  const elapsedMs = Date.now() - started;
  const response = {
    success: anyOk, action: v.action, results, count: results.length,
    radius_m: radiusUsed, providers,
    partial: failedProviders.length > 0,
    complete: failedProviders.length === 0,
    failed_providers: failedProviders,
    deadline_ms: DEADLINE_MS,
    over_deadline: elapsedMs > DEADLINE_MS,
    version: SERVER_VERSION,
    ...(anyOk ? {} : { code: "all_providers_failed",
      message: "All search providers failed; try again shortly" }),
    scope: { country: v.country || null, city: v.city || null },
    elapsed_ms: elapsedMs,
  };
  // Cache only answers at least one provider actually produced, so a
  // transient outage is not replayed for a minute. Stage 6: a
  // PARTIAL answer (some provider failed) is cached for 10s only —
  // replaying it for 60s made a recovered Overpass keep reporting
  // "failed" (measured live 30.12.2026 in parallel searches).
  if (anyOk) cache.set(cacheKey, {
    at: Date.now(), ttl: failedProviders.length ? 10000 : 60000, body: response,
  });
  if (cache.size > 200) cache.delete(cache.keys().next().value);
  console.log(JSON.stringify({ event: "do_it_search", role: auth.role, count: results.length, providers, elapsed_ms: response.elapsed_ms }));
  return json(req, response);
}
if (import.meta.main) Deno.serve(handler);
export { handler };
