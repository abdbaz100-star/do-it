// DO IT do-it-hotelbeds — Hotelbeds (HBX Group / APItude) Adapter.
// Supabase Edge Function, server-side ONLY (2026-12-29). Deploy as
// Edge Function named "do-it-hotelbeds" only after owner approval,
// backup, hotelbeds.sql, and real Hotelbeds credentials in Secrets.
//
// Official basis (developer.hotelbeds.com, checked 2026-12-29):
// - Registration gives Hotel/Activities/Transfers API keys for the
//   evaluation (test) environment, quota 50 requests/day (403 over).
// - Auth on every call: header Api-key + X-Signature =
//   SHA256(apiKey + secret + unixTimestampSeconds) hex. The secret
//   never leaves the server; the browser never signs anything.
// - Test base https://api.test.hotelbeds.com (bookings there are not
//   real reservations and cards are not charged); production base
//   https://api.hotelbeds.com only after a commercial agreement,
//   certification and LIVE credentials.
// - Booking API: POST /hotel-api/1.0/hotels (availability),
//   POST /hotel-api/1.0/checkrates (mandatory when rateType=RECHECK),
//   POST /hotel-api/1.0/bookings (instant confirmation, no
//   on-request), GET /hotel-api/1.0/bookings/{reference} (detail),
//   DELETE /hotel-api/1.0/bookings/{reference}?cancellationFlag=
//   SIMULATION|CANCELLATION, GET /hotel-api/1.0/status.
// - Content API: GET /hotel-content-api/1.0/hotels,
//   GET /hotel-content-api/1.0/hotels/{codes}/details,
//   GET /hotel-content-api/1.0/locations/destinations.
//   Content is static data; it is NOT availability or a price.
//
// Hard rules enforced here:
// - No credentials in code. Env only: HOTELBEDS_ENV
//   (sandbox|production, default sandbox),
//   HOTELBEDS_SANDBOX_API_KEY / HOTELBEDS_SANDBOX_SECRET,
//   HOTELBEDS_PRODUCTION_API_KEY / HOTELBEDS_PRODUCTION_SECRET
//   (HOTELBEDS_API_KEY / HOTELBEDS_SECRET accepted as fallback for
//   the selected environment), HOTELBEDS_BOOKING_ENABLED,
//   HOTELBEDS_PRODUCTION_BOOKING_ENABLED, HOTELBEDS_SOURCE_MARKET,
//   HOTELBEDS_LANGUAGE, ALLOWED_ORIGINS, SUPABASE_URL,
//   SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY.
// - Booking creation is OFF by default. Production booking needs
//   env=production AND both booking flags true. No production
//   charge/booking happens from a default deployment.
// - Price + availability are rechecked (CheckRate) immediately
//   before every booking creation; if the net price rose beyond
//   the customer-approved tolerance the booking is NOT sent and
//   the new price is returned for fresh approval.
// - A booking is "confirmed" only when Hotelbeds itself returns
//   booking.status === "CONFIRMED". A timeout/network failure on
//   POST /bookings is state "unknown" — never resent blindly,
//   never shown as confirmed; verify via booking detail/list.
// - Duplicate protection: one row per (owner, idempotency_key) in
//   hotel_provider_bookings (hotelbeds.sql), written BEFORE the
//   Hotelbeds call. Booking creation refuses to run without that
//   persistence, in sandbox and production alike.
// - No card data is accepted or forwarded by DO IT (PCI): requests
//   carrying paymentData/card fields are rejected. If a rate
//   requires payment data, that is reported honestly; payment
//   stays with a licensed processor / Hotelbeds secure flow under
//   a signed agreement.
// - auditData (contains an internal token) is stripped from every
//   response; secrets and guest names are never logged.
//
// No external imports: Deno.serve is built in, so the deployed file
// is exactly this file and the handler can be unit-tested locally
// with a mock fetch (hotelbeds-tests.mjs).

const MAX_BODY_BYTES = 65536;
const ACTIONS = [
  "health", "capabilities", "status_check",
  "destinations", "hotel_content", "hotel_details",
  "availability", "room_offers", "price_recheck",
  "booking_create", "booking_confirmation", "booking_details",
  "booking_lookup", "cancellation_quote", "booking_cancel",
];
const hits = new Map<string, number[]>();

function env(name: string): string {
  return (globalThis as any).Deno?.env?.get(name) ||
    (globalThis as any).process?.env?.[name] || "";
}
function hbEnv(): "sandbox" | "production" {
  return env("HOTELBEDS_ENV").trim().toLowerCase() === "production"
    ? "production" : "sandbox";
}
function hbBase(): string {
  return hbEnv() === "production"
    ? "https://api.hotelbeds.com"
    : "https://api.test.hotelbeds.com";
}
function hbCredentials(): { apiKey: string; secret: string } {
  const prefix = hbEnv() === "production"
    ? "HOTELBEDS_PRODUCTION_" : "HOTELBEDS_SANDBOX_";
  return {
    apiKey: env(prefix + "API_KEY") || env("HOTELBEDS_API_KEY"),
    secret: env(prefix + "SECRET") || env("HOTELBEDS_SECRET"),
  };
}
function bookingEnabled(): boolean {
  if (env("HOTELBEDS_BOOKING_ENABLED") !== "true") return false;
  if (hbEnv() === "production" &&
      env("HOTELBEDS_PRODUCTION_BOOKING_ENABLED") !== "true") return false;
  return true;
}
function dbConfigured(): boolean {
  return !!(env("SUPABASE_URL") && env("SUPABASE_SERVICE_ROLE_KEY"));
}
function capabilities() {
  const creds = hbCredentials();
  const configured = !!(creds.apiKey && creds.secret);
  return {
    provider: "hotelbeds",
    environment: hbEnv(),
    credentialsConfigured: configured,
    // Honest state: configured credentials are not a live-verified
    // connection. Only a successful status_check proves access,
    // and only for the environment the keys belong to.
    connectionState: configured
      ? "credentials_configured_unverified"
      : "waiting_credentials",
    content: configured,
    availability: configured,
    priceRecheck: configured,
    bookingCreate: configured && bookingEnabled() && dbConfigured(),
    bookingEnabled: bookingEnabled(),
    persistenceConfigured: dbConfigured(),
    cancellation: configured,
    cardPaymentAcceptedByDoIt: false,
  };
}
function allowedOrigins(): string[] {
  const configured = env("ALLOWED_ORIGINS").split(",").map((x) => x.trim())
    .filter((x) => /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(x));
  return configured.length ? configured : ["https://abdbaz100-star.github.io"];
}
function corsHeaders(req: Request) {
  const origin = req.headers.get("origin") || "";
  const allowed = allowedOrigins().includes(origin) ? origin : "";
  return {
    ...(allowed ? { "Access-Control-Allow-Origin": allowed, "Vary": "Origin" } : {}),
    "Access-Control-Allow-Headers": "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
}
function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json",
      "Cache-Control": "no-store" },
  });
}
function rateLimited(key: string, limit = 30, windowMs = 60000): boolean {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  return arr.length > limit;
}
function logEvent(event: string, detail: Record<string, unknown>) {
  // Structured, secret-free: no keys, no signature, no guest names,
  // no rateKey (it embeds pricing internals), reference masked.
  console.log(JSON.stringify({ service: "do-it-hotelbeds", event,
    environment: hbEnv(), ...detail }));
}
function maskRef(ref: string): string {
  return ref.length > 4 ? ref.slice(0, 2) + "***" + ref.slice(-2) : "***";
}
async function userFromRequest(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const anon = env("SUPABASE_ANON_KEY"), url = env("SUPABASE_URL");
  if (!auth.startsWith("Bearer ") || !anon || !url) return null;
  const r = await fetch(url + "/auth/v1/user",
    { headers: { apikey: anon, Authorization: auth } });
  if (!r.ok) return null;
  const u = await r.json();
  // The public anon key is not a user: require a real account id.
  // Hotelbeds evaluation quota is 50 requests/day in total, so
  // provider calls are authenticated-only (abuse protection).
  return u && u.id && u.role === "authenticated" ? u : null;
}
async function rest(path: string, method: string, body?: unknown,
  prefer = "return=representation") {
  const url = env("SUPABASE_URL"), key = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("server_secrets_missing");
  const r = await fetch(url + "/rest/v1/" + path, {
    method,
    headers: { apikey: key, Authorization: "Bearer " + key,
      "Content-Type": "application/json", Prefer: prefer },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    const code = data && typeof data.code === "string" ? data.code : "";
    throw new Error("database_http_" + r.status + (code ? "_" + code : ""));
  }
  return data;
}

// ---------- Hotelbeds signed transport ----------
export async function hotelbedsSignature(apiKey: string, secret: string,
  timestampSeconds: number): Promise<string> {
  const data = new TextEncoder().encode(apiKey + secret + timestampSeconds);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0")).join("");
}
class HbError extends Error {
  status: number; code: string; retryable: boolean; unknownState: boolean;
  constructor(status: number, code: string, message: string,
    retryable = false, unknownState = false) {
    super(message);
    this.status = status; this.code = code;
    this.retryable = retryable; this.unknownState = unknownState;
  }
}
interface HbCallOpts {
  method?: string; body?: unknown; timeoutMs?: number;
  // Retries are allowed only for idempotent reads and for
  // availability/checkrate (safe to repeat, costs quota).
  // Booking creation and cancellation are NEVER auto-retried.
  retries?: number; nonIdempotent?: boolean;
}
async function hbCall(path: string, opts: HbCallOpts = {}): Promise<any> {
  const { apiKey, secret } = hbCredentials();
  if (!apiKey || !secret) {
    throw new HbError(501, "waiting_credentials",
      "Hotelbeds credentials are not configured on the server");
  }
  const method = opts.method || "GET";
  const timeoutMs = opts.timeoutMs || 10000;
  const maxAttempts = 1 + Math.max(0, Math.min(2, opts.retries || 0));
  let lastError: HbError | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const started = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const signature = await hotelbedsSignature(apiKey, secret,
        Math.floor(Date.now() / 1000));
      const r = await fetch(hbBase() + path, {
        method,
        headers: {
          "Api-key": apiKey,
          "X-Signature": signature,
          "Accept": "application/json",
          "Accept-Encoding": "gzip",
          ...(opts.body ? { "Content-Type": "application/json" } : {}),
        },
        body: opts.body ? JSON.stringify(opts.body) : undefined,
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      const data = await r.json().catch(() => null);
      const hbErr = data && data.error ? data.error : null;
      logEvent("hotelbeds_call", { path: path.split("?")[0], method,
        status: r.status, attempt, ms: Date.now() - started,
        errorCode: hbErr && hbErr.code ? String(hbErr.code).slice(0, 40) : null });
      if (r.ok && !hbErr) return data;
      const code = hbErr && hbErr.code ? String(hbErr.code) : "http_" + r.status;
      const message = hbErr && hbErr.message
        ? String(hbErr.message).slice(0, 300)
        : "Hotelbeds HTTP " + r.status;
      // 429 / 5xx / 503 are transient; 400/401/403/406/410/415 are not.
      // 403 also fires when the evaluation daily quota is exhausted.
      const retryable = r.status === 429 || r.status >= 500;
      lastError = new HbError(r.status, code, message, retryable);
      if (!retryable || attempt === maxAttempts) throw lastError;
      const retryAfter = Number(r.headers.get("retry-after") || 0);
      await sleep(Math.min(3000, retryAfter > 0 ? retryAfter * 1000
        : 400 * attempt + Math.random() * 300));
    } catch (e) {
      clearTimeout(timer);
      if (e instanceof HbError) throw e;
      const aborted = (e as Error).name === "AbortError";
      logEvent("hotelbeds_call_failed", { path: path.split("?")[0], method,
        attempt, ms: Date.now() - started,
        reason: aborted ? "timeout" : "network" });
      // For a non-idempotent call (booking create / cancel) a
      // timeout or network drop means the outcome is UNKNOWN:
      // Hotelbeds may have completed it. Never claim failure.
      lastError = new HbError(502, aborted ? "timeout" : "network_error",
        aborted ? "Hotelbeds did not answer in time"
          : "Network error reaching Hotelbeds",
        true, !!opts.nonIdempotent);
      if (attempt === maxAttempts) throw lastError;
      await sleep(400 * attempt + Math.random() * 300);
    }
  }
  throw lastError || new HbError(502, "network_error", "Hotelbeds call failed");
}
function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------- validation ----------
function isDateStr(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(v + "T00:00:00Z");
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
function nightsBetween(checkIn: string, checkOut: string): number {
  return Math.round((Date.parse(checkOut + "T00:00:00Z") -
    Date.parse(checkIn + "T00:00:00Z")) / 86400000);
}
function intIn(v: unknown, min: number, max: number): number | null {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
}
function text(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}
function languageOf(body: any): string {
  const wanted = text(body.language, 3).toUpperCase();
  // Hotelbeds language codes (ENG, CAS, ...). Hebrew descriptions
  // are not guaranteed; default ENG and let the client label it.
  return /^[A-Z]{3}$/.test(wanted) ? wanted
    : (text(env("HOTELBEDS_LANGUAGE"), 3).toUpperCase() || "ENG");
}
interface Occupancy { rooms: number; adults: number; children: number;
  paxes?: { type: string; age: number }[] }
function parseOccupancies(body: any): Occupancy[] | null {
  const list = Array.isArray(body.occupancies) && body.occupancies.length
    ? body.occupancies
    : [{ rooms: body.rooms ?? 1, adults: body.adults ?? 2,
        children: body.children ?? 0, childAges: body.childAges }];
  if (list.length > 4) return null;
  const out: Occupancy[] = [];
  let totalRooms = 0;
  for (const o of list) {
    const rooms = intIn(o.rooms ?? 1, 1, 8);
    const adults = intIn(o.adults ?? 2, 1, 8);
    const children = intIn(o.children ?? 0, 0, 6);
    if (rooms === null || adults === null || children === null) return null;
    totalRooms += rooms;
    const occ: Occupancy = { rooms, adults, children };
    if (children > 0) {
      const ages = Array.isArray(o.childAges) ? o.childAges
        : Array.isArray(o.paxes)
          ? o.paxes.filter((p: any) => p && p.type === "CH").map((p: any) => p.age)
          : [];
      if (ages.length !== children) return null; // ages are mandatory
      occ.paxes = [];
      for (const age of ages) {
        const a = intIn(age, 0, 17);
        if (a === null) return null;
        occ.paxes.push({ type: "CH", age: a });
      }
    }
    out.push(occ);
  }
  return totalRooms <= 8 ? out : null;
}
function parseStay(body: any): { checkIn: string; checkOut: string } | null {
  if (!isDateStr(body.checkIn) || !isDateStr(body.checkOut)) return null;
  const nights = nightsBetween(body.checkIn, body.checkOut);
  if (nights < 1 || nights > 60) return null;
  const today = new Date().toISOString().slice(0, 10);
  if (body.checkIn < today) return null;
  return { checkIn: body.checkIn, checkOut: body.checkOut };
}
function parseHotelCodes(v: unknown, max = 200): number[] | null {
  if (!Array.isArray(v) || !v.length || v.length > max) return null;
  const codes: number[] = [];
  for (const c of v) {
    const n = intIn(c, 1, 99999999);
    if (n === null) return null;
    if (!codes.includes(n)) codes.push(n);
  }
  return codes;
}
function hasCardData(body: any): boolean {
  const raw = JSON.stringify(body || {});
  return /paymentData|paymentCard|cardNumber|cardCVC|cvv/i.test(raw);
}

// ---------- normalization (one DO IT shape, source preserved) ----------
function arr(v: any): any[] { return Array.isArray(v) ? v : v ? [v] : []; }
function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : parseFloat(String(v ?? ""));
  return Number.isFinite(n) ? n : null;
}
export function normalizeRate(rate: any, currency: string) {
  const taxes = rate.taxes || {};
  return {
    rateKey: text(rate.rateKey, 2000),
    rateClass: text(rate.rateClass, 20),
    // BOOKABLE = can book directly; RECHECK = CheckRate mandatory.
    rateType: text(rate.rateType, 20),
    boardCode: text(rate.boardCode, 10),
    boardName: text(rate.boardName, 80),
    // net = wholesale amount DO IT would owe Hotelbeds. It is NOT
    // automatically the customer price: markup/packaging is a
    // commercial decision under the agreement. sellingRate, when
    // Hotelbeds returns it, is the customer-facing amount.
    net: num(rate.net),
    sellingRate: num(rate.sellingRate),
    currency: text(rate.currency, 3) || currency,
    paymentType: text(rate.paymentType, 20), // AT_WEB | AT_HOTEL
    packaging: rate.packaging === true,
    allotment: intIn(rate.allotment, 0, 9999),
    rooms: intIn(rate.rooms, 1, 99),
    adults: intIn(rate.adults, 0, 99),
    children: intIn(rate.children, 0, 99),
    cancellationPolicies: arr(rate.cancellationPolicies).map((p: any) => ({
      amount: num(p.amount), from: text(p.from, 40),
    })),
    taxes: {
      allIncluded: taxes.allIncluded === true,
      items: arr(taxes.taxes).map((t: any) => ({
        included: t.included === true, amount: num(t.amount),
        currency: text(t.currency, 3), type: text(t.type, 30),
      })),
    },
    // Mandatory customer information (certification): keep as-is.
    rateComments: text(rate.rateComments, 4000),
    offers: arr(rate.offers).map((o: any) => ({
      code: text(o.code, 40), name: text(o.name, 200),
      amount: num(o.amount),
    })),
    promotions: arr(rate.promotions).map((p: any) => ({
      code: text(p.code, 40), name: text(p.name, 200),
      remark: text(p.remark, 500),
    })),
  };
}
export function normalizeHotel(hotel: any) {
  const currency = text(hotel.currency, 3);
  return {
    provider: "hotelbeds",
    hotelCode: intIn(hotel.code, 1, 99999999),
    name: text(hotel.name, 200),
    categoryCode: text(hotel.categoryCode, 20),
    categoryName: text(hotel.categoryName, 60),
    destinationCode: text(hotel.destinationCode, 10),
    destinationName: text(hotel.destinationName, 120),
    zoneName: text(hotel.zoneName, 120),
    latitude: num(hotel.latitude), longitude: num(hotel.longitude),
    checkIn: text(hotel.checkIn, 10), checkOut: text(hotel.checkOut, 10),
    currency,
    minRate: num(hotel.minRate), maxRate: num(hotel.maxRate),
    totalNet: num(hotel.totalNet),
    paymentDataRequired: hotel.paymentDataRequired === true,
    rooms: arr(hotel.rooms || hotel.room).map((room: any) => ({
      code: text(room.code, 40), name: text(room.name, 200),
      rates: arr(room.rates || room.rate).map((r: any) =>
        normalizeRate(r, currency)),
    })).filter((r: any) => r.rates.length),
  };
}
function hotelsFromAvailability(data: any): any[] {
  const wrap = data && data.hotels ? data.hotels : {};
  return arr(wrap.hotels || wrap.hotel).map(normalizeHotel)
    .filter((h: any) => h.hotelCode && h.rooms.length);
}
function hotelFromCheckRate(data: any) {
  const hotel = data && (data.hotel || data.hotels);
  return hotel && !Array.isArray(hotel) ? normalizeHotel(hotel) : null;
}
export function normalizeBooking(booking: any) {
  if (!booking || typeof booking !== "object") return null;
  const hotel = booking.hotel || {};
  const status = text(booking.status, 30).toUpperCase();
  return {
    provider: "hotelbeds",
    reference: text(booking.reference, 40),
    clientReference: text(booking.clientReference, 20),
    cancellationReference: text(booking.cancellationReference, 40),
    // CONFIRMED only from Hotelbeds itself; anything else is
    // reported verbatim and never upgraded by DO IT.
    status,
    confirmed: status === "CONFIRMED",
    cancelled: status === "CANCELLED",
    creationDate: text(booking.creationDate, 30),
    holder: booking.holder ? {
      name: text(booking.holder.name, 80),
      surname: text(booking.holder.surname, 80),
    } : null,
    hotel: {
      hotelCode: intIn(hotel.code, 1, 99999999),
      name: text(hotel.name, 200),
      categoryName: text(hotel.categoryName, 60),
      destinationName: text(hotel.destinationName, 120),
      checkIn: text(hotel.checkIn, 10), checkOut: text(hotel.checkOut, 10),
      rooms: arr(hotel.rooms || hotel.room).map((room: any) => ({
        code: text(room.code, 40), name: text(room.name, 200),
        status: text(room.status, 30),
        supplierReference: text(room.supplierReference, 60),
        rates: arr(room.rates || room.rate).map((r: any) =>
          normalizeRate(r, text(booking.currency, 3))),
      })),
      cancellationAmount: num(hotel.cancellationAmount),
    },
    totalNet: num(booking.totalNet),
    pendingAmount: num(booking.pendingAmount),
    currency: text(booking.currency, 3),
    remark: text(booking.remark, 2000),
    modificationPolicies: booking.modificationPolicies || null,
  };
}
function normalizeContentHotel(h: any) {
  const address = h.address && typeof h.address === "object"
    ? text(h.address.content, 300) : text(h.address, 300);
  const description = h.description && typeof h.description === "object"
    ? text(h.description.content, 4000) : text(h.description, 4000);
  return {
    provider: "hotelbeds",
    hotelCode: intIn(h.code, 1, 99999999),
    name: text(h.name && typeof h.name === "object" ? h.name.content : h.name, 200),
    description,
    categoryCode: text(h.categoryCode, 20),
    destinationCode: text(h.destinationCode, 10),
    zoneCode: intIn(h.zoneCode, 0, 999999),
    latitude: num(h.coordinates && h.coordinates.latitude),
    longitude: num(h.coordinates && h.coordinates.longitude),
    address,
    city: text(h.city && typeof h.city === "object" ? h.city.content : h.city, 120),
    postalCode: text(h.postalCode, 20),
    countryCode: text(h.countryCode, 3),
    phones: arr(h.phones).map((p: any) => ({
      type: text(p.phoneType, 30), number: text(p.phoneNumber, 40),
    })).filter((p: any) => p.number),
    // Only images Hotelbeds itself returns (licensed content);
    // path is relative to the Hotelbeds image base in the docs.
    images: arr(h.images).slice(0, 20).map((im: any) => ({
      path: text(im.path, 500), typeCode: text(im.imageTypeCode, 20),
      order: intIn(im.order, 0, 9999),
    })).filter((im: any) => im.path),
    facilities: arr(h.facilities).slice(0, 100).map((f: any) => ({
      code: intIn(f.facilityCode, 0, 999999),
      groupCode: intIn(f.facilityGroupCode, 0, 999999),
      number: intIn(f.number, 0, 9999),
    })),
    boards: arr(h.boards).map((b: any) => ({
      code: text(b.code, 10),
      name: text(b.description && typeof b.description === "object"
        ? b.description.content : b.description, 120),
    })),
    rooms: arr(h.rooms).slice(0, 50).map((r: any) => ({
      code: text(r.roomCode, 40),
      description: text(r.description, 300),
      minPax: intIn(r.minPax, 0, 99), maxPax: intIn(r.maxPax, 0, 99),
    })),
  };
}

// ---------- operations ----------
function availabilityRequest(body: any, forcedCodes?: number[]) {
  const stay = parseStay(body);
  const occupancies = parseOccupancies(body);
  if (!stay || !occupancies) return null;
  const rq: Record<string, unknown> = { stay, occupancies };
  const codes = forcedCodes || (body.hotelCodes !== undefined
    ? parseHotelCodes(body.hotelCodes) : null);
  if (body.hotelCodes !== undefined && !codes && !forcedCodes) return null;
  if (codes && codes.length) {
    rq.hotels = { hotel: codes };
  } else if (typeof body.destinationCode === "string" &&
      /^[A-Za-z0-9]{2,10}$/.test(body.destinationCode.trim())) {
    rq.destination = { code: body.destinationCode.trim().toUpperCase() };
  } else if (body.geolocation && typeof body.geolocation === "object") {
    const lat = num(body.geolocation.latitude);
    const lng = num(body.geolocation.longitude);
    const radius = num(body.geolocation.radius) ?? 20;
    if (lat === null || lng === null || lat < -90 || lat > 90 ||
        lng < -180 || lng > 180 || radius < 1 || radius > 50) return null;
    rq.geolocation = { latitude: lat, longitude: lng,
      radius, unit: "km" };
  } else {
    return null; // one of hotelCodes / destinationCode / geolocation
  }
  const filter: Record<string, unknown> = {
    maxHotels: intIn(body.maxHotels, 1, 50) ?? 20,
    maxRatesPerRoom: intIn(body.maxRatesPerRoom, 1, 5) ?? 3,
  };
  const minCategory = intIn(body.minCategory, 1, 5);
  if (minCategory !== null) filter.minCategory = minCategory;
  const maxRate = num(body.maxRate);
  if (maxRate !== null && maxRate > 0) filter.maxRate = maxRate;
  rq.filter = filter;
  if (body.breakfastOnly === true) {
    rq.boards = { included: true, board: ["BB"] };
  }
  const market = text(body.sourceMarket, 2).toUpperCase() ||
    text(env("HOTELBEDS_SOURCE_MARKET"), 2).toUpperCase();
  if (/^[A-Z]{2}$/.test(market)) rq.sourceMarket = market;
  rq.language = languageOf(body);
  return rq;
}
async function runAvailability(body: any, forcedCodes?: number[]) {
  const rq = availabilityRequest(body, forcedCodes);
  if (!rq) throw new HbError(400, "invalid_availability_fields",
    "checkIn/checkOut, occupancies (with child ages) and one of " +
    "hotelCodes/destinationCode/geolocation are required");
  const data = await hbCall("/hotel-api/1.0/hotels",
    { method: "POST", body: rq, timeoutMs: 12000, retries: 1 });
  return {
    environment: hbEnv(),
    checkIn: (rq.stay as any).checkIn, checkOut: (rq.stay as any).checkOut,
    hotels: hotelsFromAvailability(data),
    // Availability prices are live at search time only; they must
    // be rechecked before booking (price_recheck / booking_create).
    priceState: "live_at_search_recheck_required_before_booking",
    at: new Date().toISOString(),
  };
}
function parseRateKeys(body: any): string[] | null {
  const list = Array.isArray(body.rateKeys) ? body.rateKeys
    : body.rateKey ? [body.rateKey]
    : Array.isArray(body.rooms)
      ? body.rooms.map((r: any) => r && r.rateKey) : [];
  if (!list.length || list.length > 8) return null;
  const keys: string[] = [];
  for (const k of list) {
    const key = text(k, 2000);
    if (!key || key.length < 20) return null;
    keys.push(key);
  }
  return keys;
}
async function runPriceRecheck(body: any, rateKeys?: string[]) {
  const keys = rateKeys || parseRateKeys(body);
  if (!keys) throw new HbError(400, "invalid_rate_keys",
    "rateKeys (from availability) are required");
  const data = await hbCall("/hotel-api/1.0/checkrates", {
    method: "POST", timeoutMs: 12000, retries: 1,
    body: { rooms: keys.map((rateKey) => ({ rateKey })),
      upselling: body.upselling === true, language: languageOf(body) },
  });
  const hotel = hotelFromCheckRate(data);
  if (!hotel) throw new HbError(502, "empty_checkrate_response",
    "Hotelbeds CheckRate returned no hotel rate");
  const rates = hotel.rooms.flatMap((r: any) => r.rates);
  if (!rates.length || rates.some((r: any) => r.net === null || !r.rateKey)) {
    throw new HbError(502, "empty_checkrate_response",
      "Hotelbeds CheckRate returned no bookable rate");
  }
  const totalNet = rates.reduce((s: number, r: any) => s + r.net, 0);
  const acceptedNet = num(body.acceptedNet);
  return {
    environment: hbEnv(), hotel, rates,
    // The rateKeys to book with are the RECHECKED ones, in order.
    rateKeys: rates.map((r: any) => r.rateKey),
    totalNet: Math.round(totalNet * 100) / 100,
    currency: hotel.currency || rates[0].currency,
    acceptedNet,
    priceChanged: acceptedNet !== null
      ? Math.abs(totalNet - acceptedNet) > 0.01 : null,
    priceIncrease: acceptedNet !== null
      ? Math.round((totalNet - acceptedNet) * 100) / 100 : null,
    at: new Date().toISOString(),
  };
}

// ---------- booking persistence (duplicate protection + audit) ----------
async function ownBookingRow(userId: string, idempotencyKey: string) {
  const rows = await rest("hotel_provider_bookings?owner=eq." +
    encodeURIComponent(userId) + "&idempotency_key=eq." +
    encodeURIComponent(idempotencyKey) + "&select=*", "GET");
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}
async function bookingRowByReference(userId: string, reference: string) {
  const rows = await rest("hotel_provider_bookings?owner=eq." +
    encodeURIComponent(userId) + "&provider_reference=eq." +
    encodeURIComponent(reference) + "&select=*", "GET");
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}
async function updateBookingRow(id: string, patch: Record<string, unknown>) {
  await rest("hotel_provider_bookings?id=eq." + encodeURIComponent(id),
    "PATCH", { ...patch, updated_at: new Date().toISOString() });
}
async function bookingEvent(bookingId: string, owner: string,
  event: string, detail: Record<string, unknown>) {
  await rest("hotel_provider_events", "POST",
    { booking_id: bookingId, owner, event, detail }).catch(() => null);
}
function publicRow(row: any) {
  if (!row) return null;
  return {
    id: row.id, environment: row.environment, status: row.status,
    providerReference: row.provider_reference,
    clientReference: row.client_reference,
    currency: row.currency, totalNet: row.total_net,
    hotelCode: row.hotel_code, hotelName: row.hotel_name,
    checkIn: row.check_in, checkOut: row.check_out,
    confirmed: row.status === "confirmed",
    createdAt: row.created_at, updatedAt: row.updated_at,
  };
}

export async function handler(req: Request): Promise<Response> {
  const origin = req.headers.get("origin") || "";
  if (origin && !allowedOrigins().includes(origin)) {
    return json(req, { success: false, error: "origin_not_allowed" }, 403);
  }
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(req) });
  }
  if (req.method !== "POST") {
    return json(req, { success: false, error: "method_not_allowed" }, 405);
  }
  const ip = req.headers.get("x-forwarded-for") || "unknown";
  if (rateLimited("ip:" + ip, 60)) {
    return json(req, { success: false, error: "rate_limited" }, 429);
  }
  const raw = await req.text();
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return json(req, { success: false, error: "body_too_large" }, 413);
  }
  let body: any = {};
  try { body = JSON.parse(raw || "{}"); } catch {
    return json(req, { success: false, error: "invalid_json" }, 400);
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return json(req, { success: false, error: "invalid_body" }, 400);
  }
  const action = typeof body.action === "string" ? body.action : "health";
  if (!ACTIONS.includes(action)) {
    return json(req, { success: false, error: "unknown_action" }, 400);
  }
  if (hasCardData(body)) {
    // DO IT never receives, stores or forwards card data.
    return json(req, { success: false, error: "card_data_not_accepted",
      message: "Card data must never be sent to DO IT; payment runs " +
        "through a licensed processor / Hotelbeds secure flow." }, 400);
  }
  if (action === "health" || action === "capabilities") {
    return json(req, { success: true, service: "do-it-hotelbeds",
      capabilities: capabilities() });
  }

  const user = await userFromRequest(req);
  if (!user) {
    return json(req, { success: false, error: "authentication_required" }, 401);
  }
  if (rateLimited("user:" + user.id, 30)) {
    return json(req, { success: false, error: "rate_limited" }, 429);
  }
  const creds = hbCredentials();
  if (!creds.apiKey || !creds.secret) {
    // Honest pending state: adapter exists, access does not (yet).
    return json(req, { success: false, error: "waiting_credentials",
      state: "pending_integration", environment: hbEnv(),
      message: "Hotelbeds adapter is built, but no Hotelbeds API " +
        "key/secret is configured on the server. Register at the " +
        "Hotelbeds developer portal, then set the Secrets. No " +
        "price, availability or confirmation is available until then.",
      capabilities: capabilities() }, 501);
  }

  try {
    if (action === "status_check") {
      const data = await hbCall("/hotel-api/1.0/status",
        { timeoutMs: 8000, retries: 1 });
      return json(req, { success: true, environment: hbEnv(),
        // Only a real 200 from Hotelbeds proves access.
        connectionVerified: true,
        status: text(data && data.status, 40) || "ok",
        at: new Date().toISOString() });
    }
    if (action === "destinations") {
      const params = new URLSearchParams({
        language: languageOf(body), from: "1",
        to: String(intIn(body.limit, 1, 1000) ?? 100),
      });
      const country = text(body.countryCode, 2).toUpperCase();
      if (/^[A-Z]{2}$/.test(country)) params.set("countryCodes", country);
      const data = await hbCall(
        "/hotel-content-api/1.0/locations/destinations?" + params,
        { timeoutMs: 12000, retries: 1 });
      const list = arr(data && (data.destinations || data.destination));
      return json(req, { success: true, environment: hbEnv(),
        destinations: list.map((d: any) => ({
          code: text(d.code, 10),
          name: text(d.name && typeof d.name === "object"
            ? d.name.content : d.name, 160),
          countryCode: text(d.countryCode, 3),
          zones: arr(d.zones).slice(0, 50).map((z: any) => ({
            zoneCode: intIn(z.zoneCode, 0, 999999),
            name: text(z.name, 160),
          })),
        })).filter((d: any) => d.code) });
    }
    if (action === "hotel_content") {
      const params = new URLSearchParams({
        language: languageOf(body), from: "1",
        to: String(intIn(body.limit, 1, 1000) ?? 100),
      });
      const dest = text(body.destinationCode, 10).toUpperCase();
      const country = text(body.countryCode, 2).toUpperCase();
      const codes = body.hotelCodes !== undefined
        ? parseHotelCodes(body.hotelCodes, 1000) : null;
      if (body.hotelCodes !== undefined && !codes) {
        return json(req, { success: false, error: "invalid_hotel_codes" }, 400);
      }
      if (codes) params.set("codes", codes.join(","));
      else if (/^[A-Z0-9]{2,10}$/.test(dest)) params.set("destinationCode", dest);
      else if (/^[A-Z]{2}$/.test(country)) params.set("countryCode", country);
      else {
        return json(req, { success: false,
          error: "destination_or_codes_required" }, 400);
      }
      const data = await hbCall("/hotel-content-api/1.0/hotels?" + params,
        { timeoutMs: 15000, retries: 1 });
      const list = arr(data && (data.hotels || data.hotel));
      return json(req, { success: true, environment: hbEnv(),
        // Static content only — not availability, not a price.
        contentOnly: true,
        hotels: list.map(normalizeContentHotel)
          .filter((h: any) => h.hotelCode) });
    }
    if (action === "hotel_details") {
      const codes = parseHotelCodes(body.hotelCodes, 50);
      if (!codes) {
        return json(req, { success: false, error: "invalid_hotel_codes" }, 400);
      }
      const params = new URLSearchParams({ language: languageOf(body) });
      const data = await hbCall("/hotel-content-api/1.0/hotels/" +
        codes.join(",") + "/details?" + params,
        { timeoutMs: 15000, retries: 1 });
      const list = arr(data && (data.hotels || data.hotel));
      return json(req, { success: true, environment: hbEnv(),
        contentOnly: true,
        hotels: list.map(normalizeContentHotel)
          .filter((h: any) => h.hotelCode) });
    }
    if (action === "availability") {
      const result = await runAvailability(body);
      return json(req, { success: true, ...result });
    }
    if (action === "room_offers") {
      // Room offers for ONE hotel: availability scoped to its code,
      // so every offer carries a live rateKey for recheck/booking.
      const code = intIn(body.hotelCode, 1, 99999999);
      if (code === null) {
        return json(req, { success: false, error: "invalid_hotel_code" }, 400);
      }
      const result = await runAvailability(body, [code]);
      const hotel = result.hotels.find((h: any) => h.hotelCode === code) ||
        result.hotels[0] || null;
      return json(req, { success: true, environment: result.environment,
        checkIn: result.checkIn, checkOut: result.checkOut,
        hotel, offers: hotel ? hotel.rooms : [],
        priceState: result.priceState, at: result.at });
    }
    if (action === "price_recheck") {
      const result = await runPriceRecheck(body);
      return json(req, { success: true, ...result });
    }

    if (action === "booking_create") {
      if (!bookingEnabled()) {
        return json(req, { success: false, error: "booking_disabled",
          state: "pending_integration", environment: hbEnv(),
          message: hbEnv() === "production"
            ? "Production booking is disabled. It requires a signed " +
              "Hotelbeds agreement, certification, LIVE credentials " +
              "and explicit owner enablement."
            : "Sandbox booking is disabled on the server " +
              "(HOTELBEDS_BOOKING_ENABLED). No booking was sent.",
          confirmed: false, charged: false }, 501);
      }
      if (!dbConfigured()) {
        return json(req, { success: false,
          error: "persistence_not_configured", confirmed: false,
          message: "Booking persistence (hotelbeds.sql + service " +
            "role) is required before any booking, for duplicate " +
            "protection and audit. No booking was sent." }, 501);
      }
      const idem = text(body.idempotencyKey, 128);
      const clientReference = text(body.clientReference, 20);
      const holderName = text(body.holder && body.holder.name, 80);
      const holderSurname = text(body.holder && body.holder.surname, 80);
      const acceptedNet = num(body.acceptedNet);
      const tolerance = num(body.tolerance) ?? 0;
      const roomsIn = Array.isArray(body.rooms) ? body.rooms : [];
      const paxOk = roomsIn.length >= 1 && roomsIn.length <= 8 &&
        roomsIn.every((r: any) => r && text(r.rateKey, 2000).length >= 20 &&
          Array.isArray(r.paxes) && r.paxes.length >= 1 &&
          r.paxes.length <= 12 && r.paxes.every((p: any) => p &&
            (p.type === "AD" || p.type === "CH") &&
            text(p.name, 80) && text(p.surname, 80) &&
            intIn(p.roomId ?? 1, 1, 8) !== null));
      if (!idem || !/^[A-Za-z0-9_-]{1,20}$/.test(clientReference) ||
          !holderName || !holderSurname || acceptedNet === null ||
          acceptedNet <= 0 || tolerance < 0 || tolerance > 5 || !paxOk ||
          body.customerApproved !== true) {
        return json(req, { success: false, error: "invalid_booking_fields",
          message: "idempotencyKey, clientReference (<=20 chars), " +
            "holder name/surname, rooms with rateKey+paxes, " +
            "acceptedNet, tolerance 0-5 and explicit " +
            "customerApproved=true are required.",
          confirmed: false }, 400);
      }
      // Duplicate protection: the row exists BEFORE Hotelbeds is
      // called, so a retry can never create a second booking.
      let row = await ownBookingRow(user.id, idem);
      if (row && (row.status === "confirmed" || row.status === "cancelled")) {
        return json(req, { success: true, duplicate: true,
          booking: publicRow(row), confirmed: row.status === "confirmed" });
      }
      if (row && (row.status === "creating" || row.status === "unknown")) {
        return json(req, { success: false,
          error: "booking_state_unknown_verify_first",
          booking: publicRow(row), confirmed: false,
          message: "A previous attempt with this idempotency key " +
            "has an unknown outcome. Verify it (booking_details / " +
            "Hotelbeds list by clientReference) before any new " +
            "attempt; it is never resent automatically." }, 409);
      }
      const stay = parseStay(body);
      if (!row) {
        try {
          const rows = await rest("hotel_provider_bookings", "POST", {
            owner: user.id, idempotency_key: idem,
            client_reference: clientReference, environment: hbEnv(),
            provider: "hotelbeds", status: "creating",
            currency: text(body.currency, 3) || null,
            total_net: acceptedNet,
            hotel_code: intIn(body.hotelCode, 1, 99999999),
            hotel_name: text(body.hotelName, 200) || null,
            check_in: stay ? stay.checkIn : null,
            check_out: stay ? stay.checkOut : null,
            payload: { acceptedNet, tolerance,
              rooms: roomsIn.length },
          });
          row = Array.isArray(rows) ? rows[0] : rows;
        } catch (e) {
          const raced = await ownBookingRow(user.id, idem).catch(() => null);
          if (!raced) throw e;
          return json(req, { success: false,
            error: "booking_state_unknown_verify_first",
            booking: publicRow(raced), confirmed: false }, 409);
        }
      } else {
        // Definite earlier failure (price changed / provider error /
        // recheck failure): no booking exists, retry is safe.
        await updateBookingRow(row.id, { status: "creating",
          client_reference: clientReference, total_net: acceptedNet });
        row = { ...row, status: "creating" };
      }
      await bookingEvent(row.id, user.id, "booking_create_started",
        { environment: hbEnv(), clientReference });
      // 1) Mandatory fresh price + availability recheck.
      let recheck;
      try {
        recheck = await runPriceRecheck(
          { ...body, acceptedNet },
          roomsIn.map((r: any) => text(r.rateKey, 2000)));
      } catch (e) {
        await updateBookingRow(row.id, { status: "failed_recheck" });
        await bookingEvent(row.id, user.id, "price_recheck_failed",
          { code: e instanceof HbError ? e.code : "error" });
        throw e;
      }
      const increasePct = acceptedNet > 0
        ? ((recheck.totalNet - acceptedNet) / acceptedNet) * 100 : 0;
      if (increasePct > tolerance) {
        await updateBookingRow(row.id, { status: "failed_price_changed",
          total_net: recheck.totalNet, currency: recheck.currency });
        await bookingEvent(row.id, user.id, "price_changed",
          { acceptedNet, currentNet: recheck.totalNet, tolerance });
        return json(req, { success: false, error: "price_changed",
          confirmed: false, charged: false,
          acceptedNet, currentNet: recheck.totalNet,
          currency: recheck.currency, tolerance,
          recheck, booking: publicRow({ ...row,
            status: "failed_price_changed" }),
          message: "The live price rose beyond the approved " +
            "tolerance. No booking was sent; fresh customer " +
            "approval of the new price is required." }, 409);
      }
      if (recheck.rates.some((r: any) => r.paymentType === "AT_HOTEL") &&
          body.acceptPayAtHotel !== true) {
        await updateBookingRow(row.id, { status: "failed_recheck" });
        return json(req, { success: false, error: "pay_at_hotel_not_accepted",
          confirmed: false, recheck,
          message: "This rate is pay-at-hotel; explicit customer " +
            "acceptance (acceptPayAtHotel) is required." }, 409);
      }
      // 2) Book with the RECHECKED rateKeys, in the same order.
      const bookingRq = {
        holder: { name: holderName, surname: holderSurname },
        rooms: roomsIn.map((r: any, i: number) => ({
          rateKey: recheck.rateKeys[i] || text(r.rateKey, 2000),
          paxes: r.paxes.map((p: any) => ({
            roomId: intIn(p.roomId ?? 1, 1, 8), type: p.type,
            name: text(p.name, 80), surname: text(p.surname, 80),
          })),
        })),
        clientReference,
        remark: text(body.remark, 2000),
        tolerance,
        language: languageOf(body),
      };
      let data;
      try {
        data = await hbCall("/hotel-api/1.0/bookings",
          { method: "POST", body: bookingRq, timeoutMs: 30000,
            retries: 0, nonIdempotent: true });
      } catch (e) {
        const unknown = e instanceof HbError && e.unknownState;
        await updateBookingRow(row.id,
          { status: unknown ? "unknown" : "failed_provider" });
        await bookingEvent(row.id, user.id,
          unknown ? "booking_outcome_unknown" : "booking_provider_error",
          { code: e instanceof HbError ? e.code : "error" });
        if (unknown) {
          return json(req, { success: false,
            error: "booking_state_unknown", confirmed: false,
            booking: publicRow({ ...row, status: "unknown" }),
            message: "Hotelbeds did not answer; the booking may " +
              "or may not exist. It is NOT confirmed and must be " +
              "verified by clientReference before any retry." }, 502);
        }
        throw e;
      }
      const booking = normalizeBooking(data && data.booking);
      if (!booking || !booking.reference) {
        await updateBookingRow(row.id, { status: "unknown" });
        return json(req, { success: false, error: "booking_state_unknown",
          confirmed: false,
          message: "Hotelbeds answered without a booking reference; " +
            "verify by clientReference before any retry." }, 502);
      }
      const finalStatus = booking.confirmed ? "confirmed"
        : booking.cancelled ? "cancelled" : "provider_" +
          booking.status.toLowerCase();
      await updateBookingRow(row.id, { status: finalStatus,
        provider_reference: booking.reference,
        total_net: booking.totalNet, currency: booking.currency,
        hotel_code: booking.hotel.hotelCode,
        hotel_name: booking.hotel.name || null,
        check_in: booking.hotel.checkIn || null,
        check_out: booking.hotel.checkOut || null });
      await bookingEvent(row.id, user.id, "booking_provider_answered",
        { status: booking.status,
          reference: maskRef(booking.reference) });
      return json(req, { success: true, environment: hbEnv(),
        // Confirmed ONLY on Hotelbeds' own CONFIRMED status.
        confirmed: booking.confirmed, charged: false,
        paymentState: booking.hotel.rooms.some((r: any) =>
          r.rates.some((x: any) => x.paymentType === "AT_HOTEL"))
          ? "pay_at_hotel" : "pending_payment_provider",
        booking,
        record: publicRow({ ...row, status: finalStatus,
          provider_reference: booking.reference,
          total_net: booking.totalNet, currency: booking.currency }) },
        booking.confirmed ? 201 : 200);
    }

    if (action === "booking_lookup") {
      // Verify an unknown-outcome attempt by OUR clientReference
      // (Hotelbeds booking list), instead of ever resending it.
      const clientReference = text(body.clientReference, 20);
      if (!/^[A-Za-z0-9_-]{1,20}$/.test(clientReference)) {
        return json(req, { success: false,
          error: "invalid_client_reference" }, 400);
      }
      let row = null;
      if (dbConfigured()) {
        const rows = await rest("hotel_provider_bookings?owner=eq." +
          encodeURIComponent(user.id) + "&client_reference=eq." +
          encodeURIComponent(clientReference) + "&select=*", "GET");
        row = Array.isArray(rows) && rows.length ? rows[0] : null;
        if (!row) {
          return json(req, { success: false,
            error: "booking_not_found_for_user" }, 404);
        }
      }
      const end = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const start = new Date(Date.now() - 30 * 86400000)
        .toISOString().slice(0, 10);
      const params = new URLSearchParams({ filterType: "CREATION",
        status: "ALL", from: "1", to: "10", start, end, clientReference });
      const data = await hbCall("/hotel-api/1.0/bookings?" + params,
        { timeoutMs: 15000, retries: 1 });
      const wrap = data && data.bookings ? data.bookings : {};
      const list = arr(wrap.bookings || wrap.booking)
        .map(normalizeBooking).filter(Boolean);
      const booking = list.find((b: any) =>
        b.clientReference === clientReference) || null;
      if (row && booking) {
        const finalStatus = booking.confirmed ? "confirmed"
          : booking.cancelled ? "cancelled" : "provider_" +
            booking.status.toLowerCase();
        await updateBookingRow(row.id, { status: finalStatus,
          provider_reference: booking.reference,
          total_net: booking.totalNet, currency: booking.currency });
        await bookingEvent(row.id, user.id, "booking_lookup_verified",
          { status: booking.status,
            reference: maskRef(booking.reference) });
        row = { ...row, status: finalStatus,
          provider_reference: booking.reference };
      }
      return json(req, { success: true, environment: hbEnv(),
        found: !!booking, confirmed: !!(booking && booking.confirmed),
        booking, record: publicRow(row),
        message: booking ? undefined
          : "No Hotelbeds booking exists for this clientReference " +
            "in the last 30 days; the earlier attempt did not " +
            "create a booking." });
    }
    if (action === "booking_confirmation" ||
        action === "booking_details" ||
        action === "cancellation_quote" ||
        action === "booking_cancel") {
      const reference = text(body.reference, 40);
      if (!/^[A-Za-z0-9-]{3,40}$/.test(reference)) {
        return json(req, { success: false, error: "invalid_reference" }, 400);
      }
      // Ownership: when persistence is configured, a customer may
      // only touch their own Hotelbeds bookings.
      let row = null;
      if (dbConfigured()) {
        row = await bookingRowByReference(user.id, reference);
        if (!row && action !== "booking_details") {
          return json(req, { success: false,
            error: "booking_not_found_for_user" }, 404);
        }
        if (!row && body.allowUnowned !== true) {
          return json(req, { success: false,
            error: "booking_not_found_for_user" }, 404);
        }
      }
      const lang = languageOf(body);
      if (action === "booking_details" || action === "booking_confirmation") {
        const data = await hbCall("/hotel-api/1.0/bookings/" +
          encodeURIComponent(reference) + "?language=" + lang,
          { timeoutMs: 12000, retries: 1 });
        const booking = normalizeBooking(data && data.booking);
        if (!booking) {
          return json(req, { success: false,
            error: "booking_not_found" }, 404);
        }
        let reconfirmation = null;
        if (action === "booking_confirmation") {
          // Supplier/hotel confirmation numbers, when Hotelbeds
          // has them. Absence is reported, never invented.
          try {
            const rec = await hbCall(
              "/hotel-api/1.0/bookings/reconfirmations?from=1&to=10" +
              "&references=" + encodeURIComponent(reference),
              { timeoutMs: 12000, retries: 1 });
            const list = arr(rec && (rec.reconfirmations ||
              rec.reconfirmation));
            const mine = list.find((x: any) =>
              text(x.reference, 40) === reference) || list[0];
            if (mine) {
              reconfirmation = {
                reference: text(mine.reference, 40),
                supplierConfirmationCode:
                  text(mine.supplierConfirmationCode, 80),
                hotelConfirmationCode:
                  text(mine.hotelConfirmationCode, 80),
              };
            }
          } catch (e) {
            logEvent("reconfirmation_unavailable",
              { code: e instanceof HbError ? e.code : "error" });
          }
          if (row && booking.confirmed && row.status !== "confirmed") {
            await updateBookingRow(row.id, { status: "confirmed",
              total_net: booking.totalNet, currency: booking.currency });
            await bookingEvent(row.id, user.id, "booking_confirmed_verified",
              { reference: maskRef(reference) });
          }
        }
        return json(req, { success: true, environment: hbEnv(),
          confirmed: booking.confirmed, booking, reconfirmation,
          record: publicRow(row) });
      }
      // Cancellation: simulation (fee quote) is always separate
      // from the real cancellation, and the real one needs
      // explicit customer confirmation of the quoted fee.
      const flag = action === "cancellation_quote"
        ? "SIMULATION" : "CANCELLATION";
      if (action === "booking_cancel" && body.customerApproved !== true) {
        return json(req, { success: false,
          error: "customer_approval_required", cancelled: false,
          message: "Run cancellation_quote first and get explicit " +
            "customer approval of the fee." }, 400);
      }
      if (action === "booking_cancel") {
        const acceptedFee = num(body.acceptedCancellationAmount);
        if (acceptedFee === null || acceptedFee < 0) {
          return json(req, { success: false,
            error: "accepted_cancellation_amount_required",
            cancelled: false }, 400);
        }
        // Re-quote immediately before cancelling; if the fee rose
        // beyond what the customer approved, stop.
        const sim = await hbCall("/hotel-api/1.0/bookings/" +
          encodeURIComponent(reference) +
          "?cancellationFlag=SIMULATION&language=" + lang,
          { method: "DELETE", timeoutMs: 20000, retries: 0 });
        const simBooking = normalizeBooking(sim && sim.booking);
        const fee = simBooking ? simBooking.hotel.cancellationAmount : null;
        if (fee !== null && fee > acceptedFee + 0.01) {
          return json(req, { success: false,
            error: "cancellation_fee_changed", cancelled: false,
            acceptedCancellationAmount: acceptedFee,
            currentCancellationAmount: fee,
            currency: simBooking ? simBooking.currency : null,
            message: "The cancellation fee is higher than approved. " +
              "Nothing was cancelled; fresh approval is required." }, 409);
        }
      }
      let data;
      try {
        data = await hbCall("/hotel-api/1.0/bookings/" +
          encodeURIComponent(reference) + "?cancellationFlag=" + flag +
          "&language=" + lang,
          { method: "DELETE", timeoutMs: 20000, retries: 0,
            nonIdempotent: action === "booking_cancel" });
      } catch (e) {
        if (e instanceof HbError && e.unknownState) {
          return json(req, { success: false,
            error: "cancellation_state_unknown", cancelled: false,
            message: "Hotelbeds did not answer; verify with " +
              "booking_details before assuming cancellation." }, 502);
        }
        throw e;
      }
      const booking = normalizeBooking(data && data.booking);
      if (!booking) {
        return json(req, { success: false, error: "empty_cancellation_response",
          cancelled: false }, 502);
      }
      if (action === "cancellation_quote") {
        return json(req, { success: true, environment: hbEnv(),
          simulation: true, cancelled: false,
          cancellationAmount: booking.hotel.cancellationAmount,
          currency: booking.currency, booking,
          message: "Simulation only — the booking is still active." });
      }
      if (row && booking.cancelled) {
        await updateBookingRow(row.id, { status: "cancelled" });
        await bookingEvent(row.id, user.id, "booking_cancelled",
          { reference: maskRef(reference),
            cancellationAmount: booking.hotel.cancellationAmount });
      }
      return json(req, { success: true, environment: hbEnv(),
        // Cancelled ONLY on Hotelbeds' own CANCELLED status.
        cancelled: booking.cancelled,
        cancellationAmount: booking.hotel.cancellationAmount,
        cancellationReference: booking.cancellationReference,
        currency: booking.currency, booking,
        refundState: "pending_payment_provider",
        record: publicRow(row ? { ...row,
          status: booking.cancelled ? "cancelled" : row.status } : null) });
    }
  } catch (e) {
    if (e instanceof HbError) {
      const status = e.status === 501 ? 501
        : e.status === 400 ? 400
        : e.status === 401 || e.status === 403 ? 502
        : e.status === 404 ? 404
        : e.status === 410 ? 410
        : e.status === 429 ? 429 : 502;
      return json(req, { success: false, error: e.code,
        providerStatus: e.status, environment: hbEnv(),
        message: e.status === 403
          ? "Hotelbeds refused the call (403): credentials, " +
            "permissions or the evaluation daily quota (50/day)."
          : e.message,
        confirmed: false, cancelled: false }, status);
    }
    logEvent("adapter_error",
      { reason: String((e as Error).message || e).slice(0, 160) });
    return json(req, { success: false, error: "internal_error",
      confirmed: false, cancelled: false }, 500);
  }
  return json(req, { success: false, error: "unknown_action" }, 400);
}

if ((globalThis as any).Deno?.serve) (globalThis as any).Deno.serve(handler);
