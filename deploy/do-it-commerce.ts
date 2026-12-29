// @ts-nocheck
// DO IT commerce Edge Function.
// Deploy as Supabase Edge Function "do-it-commerce" with JWT verification
// disabled at the gateway ONLY because Stripe/supplier webhooks cannot send
// a Supabase JWT. This function authenticates every non-webhook action
// itself; webhooks require provider signatures. Secrets live in Edge
// Function secrets only. No store/payment success is ever inferred from a
// browser message or a local record.

const enc = new TextEncoder();
const dec = new TextDecoder();

export function env(name) {
  const deno = globalThis.Deno;
  if (deno?.env?.get) return deno.env.get(name) || "";
  return globalThis.process?.env?.[name] || "";
}
function envBool(name) { return env(name).toLowerCase() === "true"; }
function nowIso() { return new Date().toISOString(); }
function clean(v, max = 500) {
  return String(v ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max);
}
function num(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const m = v.replace(/\s/g, "").match(/-?[0-9][0-9.,]*/);
  if (!m) return null;
  let s = m[0].replace(/[.,]+$/, "");
  if (s.includes(",") && s.includes(".")) s = s.replace(/,/g, "");
  else if (s.includes(",")) {
    const p = s.split(",");
    s = p[p.length - 1].length === 3 ? s.replace(/,/g, "") : s.replace(",", ".");
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
export const CURRENCY_DECIMALS = {
  JPY:0, KRW:0, VND:0, CLP:0, ISK:0, HUF:0, TWD:0,
  KWD:3, BHD:3, OMR:3, JOD:3, TND:3, LYD:3, IQD:3,
};
export function currencyDecimals(currency) {
  const c = clean(currency, 3).toUpperCase();
  return Object.prototype.hasOwnProperty.call(CURRENCY_DECIMALS, c)
    ? CURRENCY_DECIMALS[c] : 2;
}
export function toMinor(amount, currency) {
  const n = num(amount);
  if (n === null) return null;
  return Math.round(n * Math.pow(10, currencyDecimals(currency)));
}
export function fromMinor(minor, currency) {
  if (minor === null || minor === undefined || !Number.isFinite(Number(minor))) return null;
  return Number(minor) / Math.pow(10, currencyDecimals(currency));
}
export function roundCurrency(amount, currency) {
  const minor = toMinor(amount, currency);
  return minor === null ? null : fromMinor(minor, currency);
}
export function doItPrice(supplierAmount, currency, markupPct = 10) {
  const n = num(supplierAmount);
  if (n === null) return null;
  return roundCurrency(n * (1 + Number(markupPct || 0) / 100), currency);
}
async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", enc.encode(String(text)));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function hmacHex(secret, text) {
  const key = await crypto.subtle.importKey(
    "raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(String(text)));
  return [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
export function timingSafeEqual(a, b) {
  const x = String(a || ""), y = String(b || "");
  if (x.length !== y.length) return false;
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}
export async function verifyStripeSignature(raw, header, secret, toleranceSec = 300) {
  if (!raw || !header || !secret) return false;
  const parts = {};
  for (const piece of String(header).split(",")) {
    const i = piece.indexOf("=");
    if (i > 0) {
      const k = piece.slice(0, i).trim(), v = piece.slice(i + 1).trim();
      (parts[k] ||= []).push(v);
    }
  }
  const ts = Number(parts.t?.[0]);
  if (!Number.isFinite(ts)) return false;
  if (Math.abs(Math.floor(Date.now() / 1000) - ts) > toleranceSec) return false;
  const expected = await hmacHex(secret, `${ts}.${raw}`);
  return (parts.v1 || []).some((sig) => timingSafeEqual(sig, expected));
}
function redact(value, depth = 0) {
  if (depth > 5) return "[truncated]";
  if (Array.isArray(value)) return value.slice(0, 50).map((v) => redact(v, depth + 1));
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value).slice(0, 80)) {
      out[k] = /secret|token|password|authorization|api[_-]?key|client_secret/i.test(k)
        ? "[redacted]" : redact(v, depth + 1);
    }
    return out;
  }
  return typeof value === "string" ? value.slice(0, 2000) : value;
}

// ---------- CORS ----------
function allowedOrigin(origin) {
  if (!origin) return "";
  const configured = env("ALLOWED_ORIGINS").split(",").map((s) => s.trim())
    .filter((s) => /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(s));
  // Exact allowlist only: no "*" and no subdomain wildcards, ever.
  // Localhost must be added explicitly via ALLOWED_ORIGINS for testing.
  const list = configured.length ? configured
    : ["https://abdbaz100-star.github.io"];
  return list.includes(origin) ? origin : "";
}
export function corsHeaders(req) {
  const origin = req.headers.get("origin") || "";
  const allowed = allowedOrigin(origin);
  return {
    ...(allowed ? { "Access-Control-Allow-Origin": allowed } : {}),
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type, x-retry-count, traceparent, tracestate, baggage",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}
function json(req, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json; charset=utf-8" },
  });
}
function fail(req, status, code, message, extra = {}) {
  return json(req, { success: false, error: code, message, ...extra }, status);
}

// ---------- Supabase REST (service role, server only) ----------
function supabaseBase() { return env("SUPABASE_URL").replace(/\/$/, ""); }
async function db(path, method = "GET", body = undefined, prefer = "") {
  const key = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseBase() || !key) throw new Error("server_secrets_missing");
  const r = await fetch(`${supabaseBase()}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      ...(prefer ? { Prefer: prefer } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!r.ok) {
    const e = new Error(`database_http_${r.status}`);
    e.status = r.status; e.data = redact(data);
    throw e;
  }
  return data;
}
async function dbOne(path) {
  const rows = await db(path);
  return Array.isArray(rows) ? (rows[0] || null) : rows;
}
async function audit(actor, action, entity, entityId, detail = {}) {
  try {
    await db("commerce_audit_log", "POST", {
      actor: actor || null, action, entity, entity_id: entityId || null,
      detail: redact(detail),
    });
  } catch { /* audit failure must not turn a provider answer into success */ }
}
async function rateLimit(bucket, limit, windowSeconds) {
  try {
    const ok = await db("rpc/commerce_rate_limit", "POST", {
      p_bucket: bucket, p_limit: limit, p_window_seconds: windowSeconds,
    });
    return ok === true;
  } catch {
    // Fail closed for mutations/search when the limiter/table is absent.
    return false;
  }
}
async function userFromRequest(req) {
  const auth = req.headers.get("authorization") || "";
  const anon = env("SUPABASE_ANON_KEY");
  if (!auth.startsWith("Bearer ") || !anon || !supabaseBase()) return null;
  const token = auth.slice(7);
  if (token === anon) return null;
  const r = await fetch(`${supabaseBase()}/auth/v1/user`, {
    headers: { apikey: anon, Authorization: auth },
  });
  if (!r.ok) return null;
  const user = await r.json().catch(() => null);
  if (!user?.id) return null;
  // Role allowlist only. Admin comes from app_metadata or the
  // service-role-managed profile row (browser roles have no write
  // grant on commerce_profiles); anything else is a customer.
  let role = ["customer","supplier","admin"].includes(user.app_metadata?.role)
    ? user.app_metadata.role : "customer";
  try {
    const profile = await dbOne(
      `commerce_profiles?id=eq.${encodeURIComponent(user.id)}&select=role`);
    if (["customer","supplier","admin"].includes(profile?.role)) role = profile.role;
  } catch { /* profile table may not be deployed yet */ }
  return { id: user.id, email: user.email || "", role };
}
async function settings() {
  // Kill-switch semantics (v11.1): a payment path is enabled only when
  // BOTH the server Secret flag and the database row allow it. Setting
  // PAYMENT_ENABLED=false / SUPPLIER_PAYMENT_ENABLED=false in Secrets
  // therefore always wins, even if the settings row was flipped on.
  try {
    const row = await dbOne("commerce_settings?id=eq.default&select=*");
    if (row) return {
      markupPct: Number(row.markup_pct ?? 10),
      paymentEnabled: envBool("PAYMENT_ENABLED") &&
        row.payment_enabled === true,
      supplierPaymentEnabled: envBool("SUPPLIER_PAYMENT_ENABLED") &&
        row.supplier_payment_enabled === true,
      source: "database+environment",
    };
  } catch { /* fall through to env/default, still no fake activation */ }
  return {
    markupPct: Number(env("DO_IT_MARKUP_PCT") || 10),
    paymentEnabled: envBool("PAYMENT_ENABLED"),
    supplierPaymentEnabled: envBool("SUPPLIER_PAYMENT_ENABLED"),
    source: "environment",
  };
}
async function recordConnection(id, state, capabilities, error = "", success = false) {
  try {
    await db("commerce_provider_connections?on_conflict=id", "POST", {
      id, state, capabilities: redact(capabilities),
      last_checked_at: nowIso(),
      ...(success ? { last_success_at: nowIso() } : {}),
      last_error: error || null,
    }, "resolution=merge-duplicates,return=minimal");
  } catch { /* health remains based on configuration + this response */ }
}
async function connectionRows() {
  try {
    const rows = await db("commerce_provider_connections?select=*");
    return Object.fromEntries((rows || []).map((r) => [r.id, r]));
  } catch { return {}; }
}
async function fetchJson(url, opts = {}, timeoutMs = 9000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { ...opts, signal: ctrl.signal, redirect: "error" });
    const text = await r.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text.slice(0, 1000) }; }
    return { ok: r.ok, status: r.status, data, headers: r.headers };
  } finally { clearTimeout(timer); }
}
function storeEnvPrefix(store) { return store.toUpperCase().replace(/[^A-Z0-9]/g, "_"); }
function partnerConfig(store) {
  const p = storeEnvPrefix(store);
  return {
    url: env(`${p}_PARTNER_API_URL`),
    token: env(`${p}_PARTNER_API_TOKEN`),
    secret: env(`${p}_PARTNER_API_SECRET`),
  };
}
function configuredStores() {
  return {
    amazon: Boolean(env("AMAZON_CREATORS_CREDENTIAL_ID") &&
      env("AMAZON_CREATORS_CREDENTIAL_SECRET") &&
      env("AMAZON_CREATORS_PARTNER_TAG")),
    aliexpress: Boolean(env("ALIEXPRESS_APP_KEY") &&
      env("ALIEXPRESS_APP_SECRET") && env("ALIEXPRESS_TRACKING_ID")),
    temu: Boolean(partnerConfig("temu").url && partnerConfig("temu").token),
    shein: Boolean(partnerConfig("shein").url && partnerConfig("shein").token),
    doit: Boolean(supabaseBase() && env("SUPABASE_SERVICE_ROLE_KEY")),
  };
}
async function capabilities() {
  const cfg = configuredStores();
  const rows = await connectionRows();
  const s = await settings();
  const stripeKey = env("STRIPE_SECRET_KEY");
  const paymentConfigured = Boolean(stripeKey && env("STRIPE_PUBLISHABLE_KEY") &&
    env("STRIPE_WEBHOOK_SECRET"));
  const storeState = (id, waiting) => {
    const row = rows[id];
    if (row?.state === "active" && row.last_success_at) return "active";
    if (row?.state === "error") return "error";
    return cfg[id] ? "configured_not_verified" : waiting;
  };
  return {
    markupPct: s.markupPct,
    stores: {
      amazon: { state: storeState("amazon", "waiting_key"),
        search: cfg.amazon, order: Boolean(partnerConfig("amazon").url),
        note: "Creators API is affiliate catalog search; in-app ordering needs a separate commercial partner endpoint." },
      aliexpress: { state: storeState("aliexpress", "waiting_key"),
        search: cfg.aliexpress, order: Boolean(partnerConfig("aliexpress").url),
        note: "Affiliate API is catalog search; in-app ordering needs approved dropshipping/commercial permission." },
      temu: { state: storeState("temu", "waiting_agreement"),
        search: cfg.temu, order: cfg.temu,
        note: "No public catalog/checkout API; activates only with a Temu partner endpoint under agreement." },
      shein: { state: storeState("shein", "waiting_agreement"),
        search: cfg.shein, order: cfg.shein,
        note: "No public catalog/checkout API; activates only with a SHEIN partner endpoint under agreement." },
      doit: { state: storeState("doit", "waiting_key"),
        search: cfg.doit, order: cfg.doit,
        note: "DO IT seller products stored in Supabase; empty until sellers publish real products." },
    },
    payment: {
      provider: "stripe",
      state: stripeKey.startsWith("sk_live_") && !envBool("ALLOW_LIVE_PAYMENTS")
        ? "disabled_live_not_allowed"
        : paymentConfigured && s.paymentEnabled
        ? (rows.payment?.state === "active" ? "active" : "configured_not_verified")
        : paymentConfigured ? "disabled" : "waiting_key",
      mode: stripeKey.startsWith("sk_live_") ? "live" :
        stripeKey.startsWith("sk_test_") ? "sandbox" : "not_configured",
      publishableKey: env("STRIPE_PUBLISHABLE_KEY") || "",
      webhookConfigured: Boolean(env("STRIPE_WEBHOOK_SECRET")),
    },
    supplierPayment: {
      state: s.supplierPaymentEnabled ? "configured_not_verified" : "disabled",
      stripeConnect: Boolean(stripeKey),
      partnerEndpoints: ["amazon","aliexpress","temu","shein"]
        .filter((id) => partnerConfig(id).url),
    },
    database: { configured: cfg.doit, settingsSource: s.source },
  };
}

// ---------- Product normalization ----------
function normalizedProduct(store, raw, markupPct) {
  const price = num(raw.price);
  const currency = clean(raw.currency, 3).toUpperCase();
  if (!raw.id || !raw.name) return null;
  return {
    id: clean(raw.id, 200),
    productId: clean(raw.id, 200),
    store,
    source: clean(raw.source || store, 120),
    supplier: clean(raw.supplier || "", 160),
    supplierId: raw.supplierId || null,
    name: clean(raw.name, 300),
    desc: clean(raw.desc || "", 1000),
    image: /^https:\/\//i.test(raw.image || "") ? raw.image : "",
    variant: clean(raw.variant || "", 200),
    price,
    currency: /^[A-Z]{3}$/.test(currency) ? currency : "",
    doitPrice: price === null ? null : doItPrice(price, currency, markupPct),
    markupPct,
    shipping: raw.shipping === null || raw.shipping === undefined ? null : num(raw.shipping),
    taxes: raw.taxes === null || raw.taxes === undefined ? null : num(raw.taxes),
    delivery: clean(raw.delivery || "", 160),
    deliveryDate: raw.deliveryDate || null,
    stock: clean(raw.stock || "", 160),
    stockQuantity: raw.stockQuantity === null || raw.stockQuantity === undefined
      ? null : Number(raw.stockQuantity),
    rating: clean(raw.rating || "", 40),
    terms: clean(raw.terms || "", 500),
    externalUrl: /^https:\/\//i.test(raw.externalUrl || "") ? raw.externalUrl : "",
    updatedAt: raw.updatedAt || nowIso(),
  };
}
function relevance(query, product) {
  const words = clean(query).toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return 1;
  const hay = `${product.name} ${product.desc} ${product.variant}`.toLowerCase();
  return words.every((w) => hay.includes(w)) ? words.length : 0;
}
async function partnerCall(store, action, payload, idempotencyKey = "") {
  const cfg = partnerConfig(store);
  if (!cfg.url || !cfg.token) {
    return { ok: false, status: 0, code: "waiting_agreement",
      message: `${store} partner endpoint is not configured under an authorized agreement.` };
  }
  const body = JSON.stringify({ action, ...payload });
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = cfg.secret ? await hmacHex(cfg.secret, `${ts}.${body}`) : "";
  const r = await fetchJson(cfg.url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${cfg.token}`,
      "X-DO-IT-Timestamp": ts,
      ...(sig ? { "X-DO-IT-Signature": sig } : {}),
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body,
  }, 12000);
  if (!r.ok || r.data?.success === false) {
    return { ok: false, status: r.status, code: r.data?.error || "partner_error",
      message: clean(r.data?.message || `${store} partner API HTTP ${r.status}`),
      data: redact(r.data) };
  }
  return { ok: true, status: r.status, data: r.data };
}

// Amazon Creators API (affiliate catalog; not an ordering API).
let amazonToken = { value: "", expiresAt: 0 };
async function amazonAccessToken() {
  if (amazonToken.value && amazonToken.expiresAt > Date.now() + 60000) {
    return amazonToken.value;
  }
  const version = env("AMAZON_CREATORS_CREDENTIAL_VERSION") || "3.1";
  const host = version === "3.2" ? "api.amazon.co.uk" :
    version === "3.3" ? "api.amazon.co.jp" : "api.amazon.com";
  const r = await fetchJson(`https://${host}/auth/o2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      grant_type: "client_credentials",
      client_id: env("AMAZON_CREATORS_CREDENTIAL_ID"),
      client_secret: env("AMAZON_CREATORS_CREDENTIAL_SECRET"),
      scope: "creatorsapi::default",
    }),
  });
  if (!r.ok || !r.data?.access_token) {
    throw new Error(`amazon_oauth_http_${r.status}`);
  }
  amazonToken = {
    value: r.data.access_token,
    expiresAt: Date.now() + Number(r.data.expires_in || 3600) * 1000,
  };
  return amazonToken.value;
}
async function amazonSearch(query, markupPct) {
  if (!configuredStores().amazon) {
    return { store: "amazon", status: "waiting_key", products: [],
      error: "Amazon Associates/Creators API credentials are not configured." };
  }
  const marketplace = env("AMAZON_MARKETPLACE") || "www.amazon.com";
  const token = await amazonAccessToken();
  const r = await fetchJson("https://creatorsapi.amazon/catalog/v1/searchItems", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "x-marketplace": marketplace,
    },
    body: JSON.stringify({
      keywords: query,
      partnerTag: env("AMAZON_CREATORS_PARTNER_TAG"),
      marketplace,
      itemCount: 10,
      itemPage: 1,
      resources: [
        "images.primary.large", "images.primary.medium",
        "itemInfo.title", "itemInfo.features", "itemInfo.byLineInfo",
        "offersV2.listings.price", "offersV2.listings.availability",
        "offersV2.listings.merchantInfo",
      ],
    }),
  }, 12000);
  if (!r.ok) throw new Error(`amazon_search_http_${r.status}`);
  const items = r.data?.searchResult?.items || r.data?.itemsResult?.items || [];
  const products = items.map((item) => {
    const listing = item.offersV2?.listings?.[0] || {};
    const money = listing.price?.money || listing.price || {};
    return normalizedProduct("amazon", {
      id: item.asin,
      name: item.itemInfo?.title?.displayValue,
      desc: (item.itemInfo?.features?.displayValues || []).join(" "),
      image: item.images?.primary?.large?.url || item.images?.primary?.medium?.url,
      supplier: listing.merchantInfo?.name ||
        item.itemInfo?.byLineInfo?.brand?.displayValue || "Amazon seller",
      price: money.amount ?? money.displayAmount,
      currency: money.currency,
      stock: listing.availability?.message || listing.availability?.type || "",
      stockQuantity: listing.availability?.maxOrderQuantity ?? null,
      externalUrl: item.detailPageURL || "",
      source: "Amazon Creators API",
    }, markupPct);
  }).filter(Boolean);
  return { store: "amazon", status: "active", products,
    evidenceRef: `amazon-search-${Date.now()}` };
}

// AliExpress Affiliate API (catalog search; signed server-side).
async function aliexpressSearch(query, body, markupPct) {
  if (!configuredStores().aliexpress) {
    return { store: "aliexpress", status: "waiting_key", products: [],
      error: "AliExpress partner app key/secret/tracking id are not configured." };
  }
  const timestamp = new Date(Date.now() + 8 * 3600 * 1000)
    .toISOString().slice(0, 19).replace("T", " ");
  const params = {
    method: "aliexpress.affiliate.product.query",
    app_key: env("ALIEXPRESS_APP_KEY"),
    timestamp,
    format: "json",
    v: "2.0",
    sign_method: "sha256",
    simplify: "true",
    keywords: query,
    page_no: "1",
    page_size: "20",
    target_currency: clean(body.currency || "USD", 3).toUpperCase(),
    target_language: clean(body.locale || "EN", 5).toUpperCase().slice(0, 2),
    ship_to_country: clean(body.destinationCountry || "IL", 2).toUpperCase(),
    tracking_id: env("ALIEXPRESS_TRACKING_ID"),
  };
  const base = Object.keys(params).sort().map((k) => `${k}${params[k]}`).join("");
  params.sign = (await hmacHex(env("ALIEXPRESS_APP_SECRET"), base)).toUpperCase();
  const r = await fetchJson("https://api-sg.aliexpress.com/sync", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
    body: new URLSearchParams(params).toString(),
  }, 12000);
  if (!r.ok) throw new Error(`aliexpress_search_http_${r.status}`);
  const root = r.data?.aliexpress_affiliate_product_query_response?.resp_result?.result ||
    r.data?.resp_result?.result || r.data?.result || {};
  const rows = root.products?.product || root.products || [];
  const list = Array.isArray(rows) ? rows : [rows];
  const products = list.map((p) => normalizedProduct("aliexpress", {
    id: p.product_id,
    name: p.product_title,
    desc: p.first_level_category_name || "",
    image: p.product_main_image_url,
    supplier: p.shop_name || "AliExpress seller",
    price: p.target_sale_price ?? p.sale_price,
    currency: p.target_sale_price_currency || p.sale_price_currency || params.target_currency,
    rating: p.evaluate_rate || "",
    stock: "",
    externalUrl: p.product_detail_url || "",
    source: "AliExpress Affiliate API",
  }, markupPct)).filter(Boolean);
  return { store: "aliexpress", status: "active", products,
    evidenceRef: `aliexpress-search-${Date.now()}` };
}

async function doitSearch(query, markupPct) {
  if (!configuredStores().doit) {
    return { store: "doit", status: "waiting_key", products: [],
      error: "Supabase server secrets are not configured." };
  }
  const rows = await db(
    "commerce_products?is_active=eq.true&select=*,commerce_supplier_accounts(display_name)&limit=100");
  const products = (rows || []).map((p) => normalizedProduct("doit", {
    id: p.id,
    supplierId: p.supplier_id,
    supplier: p.commerce_supplier_accounts?.display_name || "DO IT seller",
    name: p.name,
    desc: p.description || "",
    image: p.image_url || "",
    variant: p.variant || "",
    price: fromMinor(p.price_minor, p.currency),
    currency: p.currency,
    shipping: p.shipping_minor === null ? null : fromMinor(p.shipping_minor, p.currency),
    taxes: p.tax_rate_bps === null ? null :
      roundCurrency(fromMinor(p.price_minor, p.currency) * p.tax_rate_bps / 10000, p.currency),
    delivery: p.delivery_days_max === null ? "" :
      `${p.delivery_days_min ?? p.delivery_days_max}-${p.delivery_days_max} days`,
    stock: p.stock_quantity === null ? "" :
      p.stock_quantity > 0 ? `In stock: ${p.stock_quantity}` : "Out of stock",
    stockQuantity: p.stock_quantity,
    terms: p.terms || "",
    source: "DO IT seller catalog",
    updatedAt: p.updated_at,
  }, markupPct)).filter(Boolean);
  return { store: "doit", status: "active",
    products: products.filter((p) => relevance(query, p) > 0),
    evidenceRef: `doit-catalog-${Date.now()}` };
}

async function genericSearch(store, query, body, markupPct) {
  const cfg = partnerConfig(store);
  if (!cfg.url || !cfg.token) {
    return { store, status: "waiting_agreement", products: [],
      error: `${store} has no authorized partner endpoint configured.` };
  }
  const r = await partnerCall(store, "search_products", {
    query, locale: body.locale || "he",
    destinationCountry: body.destinationCountry || "IL",
    currency: body.currency || "ILS",
  });
  if (!r.ok) return { store, status: "error", products: [], error: r.message };
  const products = (r.data.products || [])
    .map((p) => normalizedProduct(store, p, markupPct)).filter(Boolean);
  return { store, status: "active", products,
    evidenceRef: r.data.evidenceRef || `${store}-search-${Date.now()}` };
}

async function searchProducts(body) {
  if (typeof body.query !== "string" || body.query.length > 120) {
    throw new Error("invalid_query");
  }
  const query = clean(body.query, 120);
  if (query.length < 2) throw new Error("query_required");
  for (const [k, max] of [["locale",12],["destinationCountry",2],["currency",3]]) {
    if (body[k] !== undefined && (typeof body[k] !== "string" || body[k].length > max)) {
      throw new Error("invalid_" + k);
    }
  }
  const s = await settings();
  const jobs = [
    ["amazon", () => amazonSearch(query, s.markupPct)],
    ["aliexpress", () => aliexpressSearch(query, body, s.markupPct)],
    ["temu", () => genericSearch("temu", query, body, s.markupPct)],
    ["shein", () => genericSearch("shein", query, body, s.markupPct)],
    ["doit", () => doitSearch(query, s.markupPct)],
  ];
  const stores = await Promise.all(jobs.map(async ([id, fn]) => {
    try {
      const result = await fn();
      const products = (result.products || [])
        .map((p) => ({ ...p, relevance: relevance(query, p) }))
        .filter((p) => p.relevance > 0)
        .sort((a, b) => b.relevance - a.relevance ||
          (a.doitPrice ?? 1e18) - (b.doitPrice ?? 1e18));
      if (result.status === "active") {
        await recordConnection(id, "active",
          { search: true, products: products.length }, "", true);
      }
      return { ...result, products };
    } catch (e) {
      await recordConnection(id, "error", { search: false }, String(e.message || e));
      console.log(JSON.stringify({ event: "do_it_commerce_store_failed",
        store: id, reason: clean(e.message || e, 160) }));
      return { store: id, status: "error", products: [],
        error: "store_search_failed" };
    }
  }));
  const seen = new Set();
  const products = [];
  for (const store of stores) {
    for (const p of store.products) {
      const key = `${p.name.toLowerCase()}|${p.variant.toLowerCase()}|${p.store}|${p.id}`;
      if (!seen.has(key)) { seen.add(key); products.push(p); }
    }
  }
  products.sort((a, b) => b.relevance - a.relevance ||
    (a.doitPrice ?? 1e18) - (b.doitPrice ?? 1e18));
  return { query, searchedAt: nowIso(), markupPct: s.markupPct, stores, products };
}

// ---------- Orders and two-stage state machine ----------
function sanitizeItems(items) {
  if (!Array.isArray(items) || !items.length || items.length > 50) {
    throw new Error("items_required");
  }
  return items.map((x) => {
    if (!x || typeof x !== "object" || Array.isArray(x)) {
      throw new Error("invalid_item");
    }
    const store = clean(x.store || "doit", 40).toLowerCase();
    if (!["amazon","aliexpress","temu","shein","doit"].includes(store)) {
      throw new Error("invalid_store");
    }
    const name = clean(x.name, 300);
    const productId = clean(x.productId || x.id || "", 200);
    if (!name || !productId) throw new Error("invalid_item");
    const qty = x.qty === undefined ? 1 : x.qty;
    if (!Number.isInteger(qty) || qty < 1 || qty > 999) {
      throw new Error("invalid_quantity");
    }
    const currency = clean(x.currency, 3).toUpperCase();
    if (currency && !/^[A-Z]{3}$/.test(currency)) throw new Error("invalid_currency");
    const requestedPrice = num(x.supplierPrice ?? x.price);
    if (requestedPrice !== null && requestedPrice < 0) {
      throw new Error("invalid_price");
    }
    return {
      store, productId,
      supplierId: clean(x.supplierId || "", 80) || null,
      supplier: clean(x.supplier || "", 160),
      name,
      variant: clean([x.variant, x.color, x.size, x.model]
        .filter((v) => typeof v === "string").join(" / "), 250),
      qty, requestedPrice, currency,
      source: clean(x.source || "", 160),
    };
  });
}
async function createOrderRequest(user, body) {
  const items = sanitizeItems(body.items);
  const idempotencyKey = clean(body.idempotencyKey, 160);
  if (!/^[A-Za-z0-9._:-]{8,160}$/.test(idempotencyKey)) {
    throw new Error("idempotency_key_required");
  }
  const existing = await dbOne(
    `commerce_orders?owner=eq.${user.id}&idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&select=*`);
  if (existing) return { order: existing, duplicate: true };
  const reference = `DOIT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  let rows;
  try {
    rows = await db("commerce_orders", "POST", {
      reference, owner: user.id,
      client_order_id: clean(body.clientOrderId, 120) || null,
      idempotency_key: idempotencyKey,
      stage: "request", order_status: "pending_send",
      payment_status: "not_charged",
    }, "return=representation");
  } catch (e) {
    // Concurrent duplicate submit: unique(owner,idempotency_key) won
    // the race — return the existing order instead of a 500/duplicate.
    if (e.status === 409) {
      const raced = await dbOne(
        `commerce_orders?owner=eq.${user.id}&idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&select=*`);
      if (raced) return { order: raced, duplicate: true };
    }
    throw e;
  }
  const order = rows[0];
  await db("commerce_order_items", "POST", items.map((x) => ({
    order_id: order.id,
    supplier_account_id: x.store === "doit" ? x.supplierId : null,
    store_id: x.store,
    product_id: x.productId || null,
    supplier_ref: x.supplier || null,
    name: x.name, variant: x.variant || null, quantity: x.qty,
    requested: x,
  })), "return=minimal");
  await addEvidence(order, user.id, null, "order_request", reference, false,
    "Order request recorded on server. Supplier has not confirmed; customer was not charged.",
    { items: items.length });
  await audit(user.id, "create_order_request", "commerce_order", order.id,
    { reference, items: items.length });
  return { order, duplicate: false };
}
async function loadOrder(user, body) {
  const id = clean(body.orderId || body.serverOrderId, 80);
  const clientId = clean(body.clientOrderId, 120);
  let order = null;
  if (id) order = await dbOne(`commerce_orders?id=eq.${encodeURIComponent(id)}&select=*`);
  if (!order && clientId) {
    order = await dbOne(
      `commerce_orders?owner=eq.${user.id}&client_order_id=eq.${encodeURIComponent(clientId)}&select=*`);
  }
  if (!order) throw new Error("order_not_found");
  if (order.owner !== user.id && user.role !== "admin") throw new Error("forbidden");
  const items = await db(
    `commerce_order_items?order_id=eq.${order.id}&select=*&order=created_at.asc`);
  return { order, items: items || [] };
}
async function patchOrder(id, patch) {
  const rows = await db(`commerce_orders?id=eq.${id}`, "PATCH", patch,
    "return=representation");
  return Array.isArray(rows) ? rows[0] : rows;
}
async function addEvidence(order, owner, store, kind, ref, verified, detail, payload = {}) {
  const safe = redact(payload);
  const hash = await sha256Hex(JSON.stringify(safe));
  await db("commerce_evidence", "POST", {
    order_id: order?.id || null, owner: owner || order?.owner || null,
    store_id: store, kind, external_ref: ref || null, verified,
    detail: clean(detail, 1000), payload: safe, payload_sha256: hash,
  }, "return=minimal");
  return { ref, verified, detail, at: nowIso(), store, payloadSha256: hash };
}
async function verifyDoitItems(items) {
  const out = [];
  for (const item of items) {
    const p = item.product_id ? await dbOne(
      `commerce_products?id=eq.${encodeURIComponent(item.product_id)}&select=*,commerce_supplier_accounts(display_name,payout_account_id,credit_arrangement)`) : null;
    if (!p || !p.is_active) {
      out.push({ itemId: item.id, name: item.name, qty: item.quantity,
        verified: false, reason: "DO IT seller product not found or inactive." });
      continue;
    }
    const currency = p.currency;
    const price = fromMinor(p.price_minor, currency);
    const shipping = p.shipping_minor === null ? null : fromMinor(p.shipping_minor, currency);
    const taxes = p.tax_rate_bps === null ? null :
      roundCurrency(price * item.quantity * p.tax_rate_bps / 10000, currency);
    const stockOk = p.stock_quantity !== null && p.stock_quantity >= item.quantity;
    const deliveryDate = p.delivery_days_max === null ? null :
      new Date(Date.now() + p.delivery_days_max * 86400000).toISOString().slice(0, 10);
    const complete = stockOk && shipping !== null && taxes !== null && deliveryDate;
    out.push({
      itemId: item.id, productId: p.id, supplierId: p.supplier_id,
      name: p.name, qty: item.quantity, verified: Boolean(complete),
      price, currency, shipping, taxes, deliveryDate,
      delivery: deliveryDate ? `By ${deliveryDate}` : "",
      stock: p.stock_quantity === null ? "Stock not confirmed" :
        `Stock ${p.stock_quantity}`,
      terms: p.terms || "",
      hold: "Stock is rechecked before supplier payment; no hold unless seller confirms.",
      reason: complete ? "" :
        "Seller listing lacks confirmed stock, shipping, taxes or delivery date.",
    });
  }
  return out;
}
async function verifyPartnerItems(store, order, items) {
  const r = await partnerCall(store, "verify_supplier", {
    orderReference: order.reference,
    items: items.map((i) => ({
      itemId: i.id, productId: i.product_id, name: i.name,
      variant: i.variant, quantity: i.quantity, requested: i.requested,
    })),
    destinationCountry: "IL",
  }, `verify-${order.id}-${Date.now()}`);
  if (!r.ok) {
    return { verified: false, ref: `WAIT-${store}-${Date.now()}`,
      detail: r.message, items: items.map((i) => ({
        itemId: i.id, name: i.name, qty: i.quantity, verified: false,
        reason: r.message })) };
  }
  const verifiedItems = (r.data.items || []).map((x) => ({
    itemId: x.itemId, productId: x.productId, name: clean(x.name, 300),
    qty: Number(x.qty || x.quantity || 1),
    verified: x.verified === true && num(x.price) > 0 &&
      num(x.shipping) >= 0 && num(x.taxes) >= 0 &&
      /^[A-Z]{3}$/.test(clean(x.currency, 3).toUpperCase()) &&
      Number.isInteger(Number(x.qty || x.quantity || 1)) &&
      Number(x.qty || x.quantity || 1) >= 1 &&
      Boolean(x.deliveryDate || x.delivery) && Boolean(x.stock),
    price: num(x.price), currency: clean(x.currency, 3).toUpperCase(),
    shipping: num(x.shipping), taxes: num(x.taxes),
    delivery: clean(x.delivery || "", 160), deliveryDate: x.deliveryDate || null,
    stock: clean(x.stock || "", 160), terms: clean(x.terms || "", 500),
    hold: clean(x.hold || "", 300),
    reason: x.verified === true ? "" : clean(x.reason || "Supplier did not confirm.", 500),
  }));
  return {
    verified: verifiedItems.length === items.length &&
      verifiedItems.every((x) => x.verified),
    ref: clean(r.data.evidenceRef || r.data.ref || `${store}-${Date.now()}`, 200),
    detail: clean(r.data.detail || "Supplier verification response received.", 1000),
    items: verifiedItems, raw: redact(r.data),
  };
}
export function buildQuote(verifications, markupPct) {
  const byCur = {};
  let delivery = "", terms = [];
  for (const v of verifications) {
    for (const it of v.items || []) {
      if (!it.verified) continue;
      const c = it.currency;
      byCur[c] ||= { product: 0, shipping: 0, taxes: 0, shippingKnown: true, taxesKnown: true };
      byCur[c].product += it.price * it.qty;
      byCur[c].shipping += it.shipping;
      byCur[c].taxes += it.taxes;
      if (it.deliveryDate || it.delivery) delivery = it.deliveryDate || it.delivery;
      if (it.terms && !terms.includes(it.terms)) terms.push(it.terms);
    }
  }
  let complete = Object.keys(byCur).length > 0;
  for (const [c, g] of Object.entries(byCur)) {
    g.product = roundCurrency(g.product, c);
    g.doit = doItPrice(g.product, c, markupPct);
    g.markup = roundCurrency(g.doit - g.product, c);
    g.shipping = roundCurrency(g.shipping, c);
    g.taxes = roundCurrency(g.taxes, c);
    g.final = roundCurrency(g.doit + g.shipping + g.taxes, c);
    g.finalMinor = toMinor(g.final, c);
    g.supplierTotal = roundCurrency(g.product + g.shipping + g.taxes, c);
    g.supplierTotalMinor = toMinor(g.supplierTotal, c);
    if (!g.shippingKnown || !g.taxesKnown) complete = false;
  }
  return { byCur, markupPct, delivery, terms: terms.join(" · "),
    complete, builtAt: nowIso() };
}
async function verifySupplier(user, body) {
  let order, items;
  if (body.orderId || body.serverOrderId) {
    ({ order, items } = await loadOrder(user, body));
  } else {
    const created = await createOrderRequest(user, body);
    order = created.order;
    ({ items } = await loadOrder(user, { orderId: order.id }));
  }
  if (["payment_verified","supplier_paid","confirmed","cancelled"].includes(order.stage)) {
    throw new Error("stage_not_verifiable");
  }
  const groups = {};
  for (const item of items) (groups[item.store_id] ||= []).push(item);
  const verifications = [];
  for (const [store, group] of Object.entries(groups)) {
    let result;
    if (store === "doit") {
      const verifiedItems = await verifyDoitItems(group);
      result = {
        verified: verifiedItems.every((x) => x.verified),
        ref: `DOIT-VERIFY-${Date.now().toString(36).toUpperCase()}`,
        detail: verifiedItems.every((x) => x.verified)
          ? "DO IT seller confirmed stock, price, shipping, taxes and delivery from server catalog."
          : "DO IT seller listing is incomplete or unavailable; no charge request will be sent.",
        items: verifiedItems,
      };
    } else if (partnerConfig(store).url) {
      result = await verifyPartnerItems(store, order, group);
    } else {
      const affiliateOnly = store === "amazon" || store === "aliexpress";
      result = {
        verified: false,
        ref: `WAIT-${store.toUpperCase()}-${Date.now().toString(36).toUpperCase()}`,
        detail: affiliateOnly
          ? `${store} catalog API does not confirm shipping, taxes, delivery or an order. A commercial ordering agreement is required; no charge request was sent.`
          : `${store} has no authorized partner endpoint. Supplier did not confirm stock, price or delivery; no charge request was sent.`,
        items: group.map((i) => ({ itemId: i.id, name: i.name,
          qty: i.quantity, verified: false, reason: "No authorized supplier confirmation." })),
      };
    }
    result.store = store;
    result.at = nowIso();
    verifications.push(result);
    await addEvidence(order, user.id, store, "supplier_verification",
      result.ref, result.verified, result.detail, result);
    for (const vi of result.items) {
      if (vi.itemId) {
        await db(`commerce_order_items?id=eq.${vi.itemId}`, "PATCH",
          { verified: vi }, "return=minimal");
      }
    }
  }
  const allVerified = verifications.length > 0 &&
    verifications.every((v) => v.verified);
  const s = await settings();
  let quote = null, quoteHash = null;
  if (allVerified) {
    quote = buildQuote(verifications, s.markupPct);
    quoteHash = await sha256Hex(JSON.stringify(quote));
    quote.hash = quoteHash;
  }
  const priceChanged = order.quote_hash && quoteHash && order.quote_hash !== quoteHash;
  order = await patchOrder(order.id, {
    stage: allVerified ? "quote_ready" : "awaiting_supplier",
    order_status: allVerified ? "quote_ready" : "awaiting_supplier",
    quote, quote_hash: quoteHash,
    // Any re-verification voids a previous approval: the customer
    // must explicitly approve the current final quote before charge.
    approval: null,
    exception_detail: priceChanged
      ? "Supplier price changed; previous customer approval was voided." : null,
  });
  await audit(user.id, "verify_supplier", "commerce_order", order.id,
    { allVerified, quoteHash });
  return { order, items, verifications, quote, priceChanged: Boolean(priceChanged) };
}
async function approveQuote(user, body) {
  const { order } = await loadOrder(user, body);
  if (body.explicitApproval !== true) throw new Error("explicit_approval_required");
  if (order.stage !== "quote_ready" || !order.quote?.complete) {
    throw new Error("verified_complete_quote_required");
  }
  if (body.quoteHash !== order.quote_hash) throw new Error("quote_changed");
  const approval = { at: nowIso(), quoteHash: order.quote_hash, userId: user.id };
  const updated = await patchOrder(order.id, {
    stage: "quote_approved", order_status: "quote_approved", approval,
  });
  await addEvidence(updated, user.id, null, "customer_approval",
    `APPROVAL-${order.reference}`, true,
    "Customer explicitly approved the final verified quote. No charge yet.", approval);
  await audit(user.id, "approve_quote", "commerce_order", order.id,
    { quoteHash: order.quote_hash });
  return { order: updated, approval };
}

// ---------- Stripe payments (hosted Payment Element; no card data in DO IT) ----------
async function stripeCall(path, params, idempotencyKey = "") {
  const key = env("STRIPE_SECRET_KEY");
  if (!key) throw new Error("payment_waiting_key");
  const form = new URLSearchParams();
  const add = (prefix, value) => {
    if (value === null || value === undefined) return;
    if (Array.isArray(value)) value.forEach((v, i) => add(`${prefix}[${i}]`, v));
    else if (typeof value === "object") {
      for (const [k, v] of Object.entries(value)) add(`${prefix}[${k}]`, v);
    } else form.set(prefix, String(value));
  };
  for (const [k, v] of Object.entries(params || {})) add(k, v);
  const r = await fetchJson(`https://api.stripe.com/v1/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {}),
    },
    body: form.toString(),
  }, 15000);
  if (!r.ok) {
    const e = new Error(clean(r.data?.error?.message || `stripe_http_${r.status}`));
    e.code = r.data?.error?.code || "stripe_error";
    throw e;
  }
  return r.data;
}
async function stripeGet(path) {
  const key = env("STRIPE_SECRET_KEY");
  if (!key) throw new Error("payment_waiting_key");
  const r = await fetchJson(`https://api.stripe.com/v1/${path}`, {
    headers: { Authorization: `Bearer ${key}` },
  }, 15000);
  if (!r.ok) throw new Error(clean(r.data?.error?.message || `stripe_http_${r.status}`));
  return r.data;
}
function singleQuoteCurrency(order) {
  const entries = Object.entries(order.quote?.byCur || {});
  if (entries.length !== 1) throw new Error("single_currency_required");
  return entries[0];
}
function assertStripeModeAllowed() {
  // Sandbox phase guard (v11.1): a live Stripe key must never charge
  // until Live is explicitly approved (KYC + agreements) by setting
  // the separate ALLOW_LIVE_PAYMENTS=true Secret. Test keys pass.
  if (env("STRIPE_SECRET_KEY").startsWith("sk_live_") &&
      !envBool("ALLOW_LIVE_PAYMENTS")) {
    throw new Error("live_payments_not_allowed");
  }
}
async function createPayment(user, body) {
  const { order } = await loadOrder(user, body);
  const s = await settings();
  if (!s.paymentEnabled) throw new Error("payment_disabled");
  assertStripeModeAllowed();
  if (order.stage !== "quote_approved" || !order.approval) {
    throw new Error("customer_approval_required");
  }
  if (!order.quote?.complete || body.quoteHash !== order.quote_hash) {
    throw new Error("quote_changed_or_incomplete");
  }
  const [currency, totals] = singleQuoteCurrency(order);
  let idempotencyKey = `pay-${order.id}-${order.quote_hash.slice(0, 24)}`;
  const existing = await dbOne(
    `commerce_payments?idempotency_key=eq.${encodeURIComponent(idempotencyKey)}&select=*`);
  if (existing && !["requested","processing","verified","failed"].includes(existing.status)) {
    // A cancelled/expired intent cannot be reused and Stripe would
    // replay it under the same key; start a fresh attempt key. The
    // quote hash is unchanged, so this is still one approved charge.
    idempotencyKey = `${idempotencyKey}-${String(existing.id).slice(0, 8)}`;
  }
  if (existing && ["requested","processing","verified","failed"].includes(existing.status)) {
    let resume = {};
    if (existing.external_id && existing.status !== "verified") {
      const intent = await stripeGet(`payment_intents/${existing.external_id}`);
      if (intent.status !== "canceled") {
        resume = { clientSecret: intent.client_secret,
          publishableKey: env("STRIPE_PUBLISHABLE_KEY") };
      }
    }
    return { order, payment: { ...publicPayment(existing), ...resume },
      duplicate: true };
  }
  const intent = await stripeCall("payment_intents", {
    amount: totals.finalMinor,
    currency: currency.toLowerCase(),
    automatic_payment_methods: { enabled: true },
    description: `DO IT order ${order.reference}`,
    metadata: {
      order_id: order.id, reference: order.reference,
      quote_hash: order.quote_hash, owner: user.id,
    },
  }, idempotencyKey);
  const mode = env("STRIPE_SECRET_KEY").startsWith("sk_live_") ? "live" : "sandbox";
  const rows = await db("commerce_payments", "POST", {
    order_id: order.id, owner: user.id, provider: "stripe", mode,
    external_id: intent.id, idempotency_key: idempotencyKey,
    status: intent.status === "succeeded" ? "processing" : "requested",
    amount_minor: totals.finalMinor, currency,
    quote_hash: order.quote_hash, webhook_verified: false,
    payload: { stripeStatus: intent.status },
  }, "return=representation");
  const updated = await patchOrder(order.id, {
    stage: "payment_requested", payment_status: "payment_requested",
  });
  await addEvidence(updated, user.id, null, "payment_request", intent.id, false,
    "Payment request created with licensed processor. Not paid until signed webhook verification.",
    { amountMinor: totals.finalMinor, currency, mode });
  return { order: updated, payment: {
    ...publicPayment(rows[0]),
    clientSecret: intent.client_secret,
    publishableKey: env("STRIPE_PUBLISHABLE_KEY"),
  }, duplicate: false };
}
function publicPayment(p) {
  if (!p) return null;
  return {
    id: p.id, provider: p.provider, mode: p.mode, ref: p.external_id,
    status: p.status, amountMinor: p.amount_minor, currency: p.currency,
    webhookVerified: p.webhook_verified, evidenceRef: p.evidence_ref,
    createdAt: p.created_at, updatedAt: p.updated_at,
  };
}
async function orderBundle(order) {
  const [items, evidence, payments, supplierPayments] = await Promise.all([
    db(`commerce_order_items?order_id=eq.${order.id}&select=*&order=created_at.asc`),
    db(`commerce_evidence?order_id=eq.${order.id}&select=*&order=created_at.desc&limit=50`),
    db(`commerce_payments?order_id=eq.${order.id}&select=*&order=created_at.desc`),
    db(`commerce_supplier_payments?order_id=eq.${order.id}&select=*&order=created_at.desc`),
  ]);
  return { order, items, evidence,
    payments: (payments || []).map(publicPayment),
    supplierPayments: supplierPayments || [] };
}
async function refreshOrder(user, body) {
  const { order } = await loadOrder(user, body);
  return orderBundle(order);
}
async function paySupplier(user, body) {
  const { order, items } = await loadOrder(user, body);
  const s = await settings();
  if (!s.supplierPaymentEnabled) throw new Error("supplier_payment_disabled");
  assertStripeModeAllowed();
  const payment = await dbOne(
    `commerce_payments?order_id=eq.${order.id}&status=eq.verified&webhook_verified=eq.true&select=*&order=created_at.desc`);
  // "exception" is resumable: a multi-store order where one store
  // confirmed and another failed must be retryable without re-charging
  // the customer (confirmed supplier payments are skipped below).
  if (!["payment_verified","exception"].includes(order.stage) || !payment) {
    throw new Error("server_verified_customer_payment_required");
  }
  const [currency, totals] = singleQuoteCurrency(order);
  const groups = {};
  for (const item of items) (groups[item.store_id] ||= []).push(item);
  const results = [];
  for (const [store, group] of Object.entries(groups)) {
    const key = `supplier-${order.id}-${store}-${order.quote_hash.slice(0, 16)}`;
    const groupVerified = group.map((i) => i.verified).filter(Boolean);
    const groupSupplierTotal = roundCurrency(groupVerified.reduce(
      (sum, x) => sum + Number(x.price || 0) * Number(x.qty || 1) +
        Number(x.shipping || 0) + Number(x.taxes || 0), 0), currency);
    const groupSupplierTotalMinor = toMinor(groupSupplierTotal, currency);
    if (!groupVerified.length || groupSupplierTotalMinor === null) {
      throw new Error("verified_supplier_total_missing");
    }
    const existing = await dbOne(
      `commerce_supplier_payments?idempotency_key=eq.${encodeURIComponent(key)}&select=*`);
    if (existing?.status === "confirmed") { results.push(existing); continue; }
    let result;
    try {
      if (store === "doit") {
        const supplierId = group[0].supplier_account_id;
        const supplier = supplierId ? await dbOne(
          `commerce_supplier_accounts?id=eq.${supplierId}&select=*`) : null;
        if (!supplier?.is_active) throw new Error("supplier_account_inactive");
        // Recheck stock immediately before paying/confirming.
        const verified = await verifyDoitItems(group);
        if (!verified.every((x) => x.verified)) {
          throw new Error("supplier_stock_or_price_changed");
        }
        if (supplier.credit_arrangement) {
          result = { provider: "doit_credit", externalId: `CREDIT-${order.reference}`,
            externalOrderId: order.reference, evidenceRef: `CREDIT-${order.reference}`,
            detail: "Supplier confirmed under explicit credit arrangement." };
        } else if (supplier.payout_provider === "stripe_connect" &&
                   supplier.payout_account_id) {
          const transfer = await stripeCall("transfers", {
            amount: groupSupplierTotalMinor,
            currency: currency.toLowerCase(),
            destination: supplier.payout_account_id,
            transfer_group: order.reference,
            metadata: { order_id: order.id, reference: order.reference },
          }, key);
          result = { provider: "stripe_connect", externalId: transfer.id,
            externalOrderId: order.reference, evidenceRef: transfer.id,
            detail: "Supplier paid by Stripe Connect transfer after verified customer payment." };
        } else {
          throw new Error("supplier_payout_account_not_connected");
        }
        for (const item of group) {
          const product = await dbOne(
            `commerce_products?id=eq.${item.product_id}&select=stock_quantity`);
          if (product?.stock_quantity !== null) {
            await db(`commerce_products?id=eq.${item.product_id}`, "PATCH", {
              stock_quantity: Math.max(0, product.stock_quantity - item.quantity),
            }, "return=minimal");
          }
        }
      } else {
        const r = await partnerCall(store, "create_order_and_pay", {
          orderReference: order.reference,
          quoteHash: order.quote_hash,
          amountMinor: groupSupplierTotalMinor,
          currency,
          items: group.map((i) => ({ itemId: i.id, productId: i.product_id,
            name: i.name, variant: i.variant, quantity: i.quantity,
            verified: i.verified })),
          customerPaymentEvidence: payment.evidence_ref || payment.external_id,
        }, key);
        if (!r.ok) throw new Error(r.message);
        if (!r.data.externalOrderId || !r.data.evidenceRef) {
          throw new Error("supplier_confirmation_evidence_missing");
        }
        result = { provider: `${store}_partner`,
          externalId: r.data.paymentRef || r.data.evidenceRef,
          externalOrderId: r.data.externalOrderId,
          evidenceRef: r.data.evidenceRef,
          tracking: r.data.tracking || null,
          detail: clean(r.data.detail || "Supplier order and payment confirmed.", 1000) };
      }
      const rows = await db("commerce_supplier_payments?on_conflict=idempotency_key",
        "POST", {
          order_id: order.id,
          supplier_account_id: group[0].supplier_account_id || null,
          store_id: store, provider: result.provider,
          external_id: result.externalId,
          external_order_id: result.externalOrderId,
          idempotency_key: key, status: "confirmed",
          amount_minor: groupSupplierTotalMinor, currency,
          evidence_ref: result.evidenceRef,
          payload: redact(result),
        }, "resolution=merge-duplicates,return=representation");
      results.push(rows[0]);
      await addEvidence(order, user.id, store, "supplier_payment",
        result.evidenceRef, true, result.detail, result);
      if (result.tracking) {
        await patchOrder(order.id, { tracking: result.tracking });
      }
    } catch (e) {
      const detail = clean(e.message || "supplier_payment_failed", 1000);
      await db("commerce_supplier_payments?on_conflict=idempotency_key", "POST", {
        order_id: order.id,
        supplier_account_id: group[0].supplier_account_id || null,
        store_id: store, provider: store, idempotency_key: key,
        status: "exception", amount_minor: groupSupplierTotalMinor,
        currency, payload: { error: detail },
      }, "resolution=merge-duplicates,return=minimal");
      await addEvidence(order, user.id, store, "supplier_payment_exception",
        `EXCEPTION-${store}-${Date.now()}`, false,
        `Customer payment is verified, but supplier payment/order failed: ${detail}. Order is not completed; refund/exception handling is required.`,
        { error: detail });
      const updated = await patchOrder(order.id, {
        stage: "exception", order_status: "exception",
        exception_detail: detail,
      });
      return { order: updated, supplierPayments: results,
        exception: detail, completed: false };
    }
  }
  const externalIds = results.map((r) => r.external_order_id).filter(Boolean);
  const updated = await patchOrder(order.id, {
    stage: "confirmed", order_status: "confirmed",
    supplier_confirmation: {
      at: nowIso(), externalOrderIds: externalIds,
      evidenceRefs: results.map((r) => r.evidence_ref),
      delivery: order.quote?.delivery || null,
    },
    exception_detail: null,
  });
  await addEvidence(updated, user.id, null, "customer_confirmation",
    order.reference, true,
    "Supplier payment/order confirmed with evidence. Customer confirmation issued.",
    { externalOrderIds: externalIds, delivery: order.quote?.delivery || null });
  return { order: updated, supplierPayments: results, completed: true };
}
async function cancelOrder(user, body) {
  const { order, items } = await loadOrder(user, body);
  if (order.stage === "cancelled") return { order, duplicate: true };
  const paid = await dbOne(
    `commerce_payments?order_id=eq.${order.id}&status=eq.verified&select=*`);
  const supplierPaid = await dbOne(
    `commerce_supplier_payments?order_id=eq.${order.id}&status=eq.confirmed&select=*`);
  if (supplierPaid) {
    const store = supplierPaid.store_id;
    if (store === "doit") {
      // No automatic reversal/stock restore exists for a paid DO IT
      // seller order yet; never mark it cancelled without one.
      throw new Error("supplier_cancel_not_confirmed");
    }
    if (store !== "doit") {
      const r = await partnerCall(store, "cancel_order", {
        orderReference: order.reference,
        externalOrderId: supplierPaid.external_order_id,
        reason: clean(body.reason, 500),
      }, `cancel-${order.id}`);
      if (!r.ok || r.data.cancelled !== true) {
        throw new Error(r.message || "supplier_cancel_not_confirmed");
      }
    }
  }
  const updated = await patchOrder(order.id, {
    stage: "cancelled", order_status: "cancelled",
    cancel_status: "cancel_confirmed",
    refund_status: paid ? "refund_required" : "no_charge_no_refund",
  });
  await audit(user.id, "cancel_order", "commerce_order", order.id,
    { refundRequired: Boolean(paid) });
  await addEvidence(updated, user.id, null, "cancel",
    `CANCEL-${order.reference}`, true,
    paid ? "Order cancelled after verified payment; refund is required."
      : "Order cancelled before verified payment; no refund is due.",
    { reason: clean(body.reason, 500), items: items.length });
  return { order: updated, refundRequired: Boolean(paid) };
}
async function requestRefund(user, body) {
  // Refunds are never blocked by the live guard: returning money to a
  // customer must stay possible even while new live charges are off.
  const { order } = await loadOrder(user, body);
  const payment = await dbOne(
    `commerce_payments?order_id=eq.${order.id}&status=eq.verified&webhook_verified=eq.true&select=*&order=created_at.desc`);
  if (!payment) throw new Error("no_verified_payment_to_refund");
  const key = `refund-${order.id}-${payment.external_id}`;
  const refund = await stripeCall("refunds", {
    payment_intent: payment.external_id,
    reason: "requested_by_customer",
    metadata: { order_id: order.id, reference: order.reference },
  }, key);
  await db(`commerce_payments?id=eq.${payment.id}`, "PATCH", {
    status: refund.status === "succeeded" ? "refunded" : "refund_requested",
    evidence_ref: refund.id,
    payload: { ...(payment.payload || {}), refundStatus: refund.status },
  }, "return=minimal");
  const updated = await patchOrder(order.id, {
    refund_status: refund.status === "succeeded" ? "refunded" : "refund_requested",
    payment_status: refund.status === "succeeded" ? "refunded" : "refund_requested",
  });
  await audit(user.id, "request_refund", "commerce_order", order.id,
    { refundId: refund.id, status: refund.status });
  await addEvidence(updated, user.id, null, "refund", refund.id,
    refund.status === "succeeded",
    refund.status === "succeeded"
      ? "Refund confirmed by payment processor."
      : "Refund requested from processor; final status waits for webhook.",
    { status: refund.status });
  return { order: updated, refund: { id: refund.id, status: refund.status } };
}
async function trackOrder(user, body) {
  const { order, items } = await loadOrder(user, body);
  const supplierPayment = await dbOne(
    `commerce_supplier_payments?order_id=eq.${order.id}&status=eq.confirmed&select=*&order=created_at.desc`);
  if (!supplierPayment) {
    return { order, tracking: order.tracking || null,
      status: "waiting_supplier_confirmation" };
  }
  if (supplierPayment.store_id !== "doit" &&
      partnerConfig(supplierPayment.store_id).url) {
    const r = await partnerCall(supplierPayment.store_id, "track_order", {
      orderReference: order.reference,
      externalOrderId: supplierPayment.external_order_id,
    });
    if (r.ok && r.data.tracking) {
      const updated = await patchOrder(order.id, { tracking: r.data.tracking });
      await addEvidence(updated, user.id, supplierPayment.store_id, "tracking",
        r.data.evidenceRef || supplierPayment.external_order_id, true,
        "Tracking updated from supplier.", r.data.tracking);
      return { order: updated, tracking: r.data.tracking, status: "updated" };
    }
  }
  return { order, tracking: order.tracking || null,
    status: order.tracking ? "available" : "waiting_carrier" };
}

// ---------- Webhooks ----------
async function stripeWebhook(req, raw) {
  const secret = env("STRIPE_WEBHOOK_SECRET");
  const signature = req.headers.get("stripe-signature") || "";
  if (!await verifyStripeSignature(raw, signature, secret)) {
    return fail(req, 400, "invalid_signature", "Stripe webhook signature verification failed.");
  }
  let event;
  try { event = JSON.parse(raw); } catch {
    return fail(req, 400, "invalid_json", "Invalid webhook JSON.");
  }
  if (!event?.id || !event?.type) {
    return fail(req, 400, "invalid_event", "Webhook event id/type required.");
  }
  const hash = await sha256Hex(raw);
  const existing = await dbOne(
    `commerce_webhook_events?id=eq.${encodeURIComponent(event.id)}&select=id`);
  if (existing) return json(req, { success: true, duplicate: true });
  const object = event.data?.object || {};
  const metadata = object.metadata || {};
  const orderId = metadata.order_id || null;
  await db("commerce_webhook_events", "POST", {
    id: event.id, provider: "stripe", event_type: event.type,
    order_id: orderId, payload_sha256: hash,
  }, "return=minimal");
  if (!orderId) return json(req, { success: true, ignored: true });
  const order = await dbOne(`commerce_orders?id=eq.${orderId}&select=*`);
  if (!order) return json(req, { success: true, ignored: true });
  const paymentIntentId = object.object === "payment_intent" ? object.id :
    object.payment_intent || null;
  const payment = paymentIntentId ? await dbOne(
    `commerce_payments?external_id=eq.${encodeURIComponent(paymentIntentId)}&select=*`) : null;
  if (["payment_intent.succeeded"].includes(event.type) && payment) {
    const amountOk = Number(object.amount_received ?? object.amount) ===
      Number(payment.amount_minor);
    const currencyOk = clean(object.currency, 3).toUpperCase() === payment.currency;
    const quoteOk = metadata.quote_hash === payment.quote_hash &&
      metadata.quote_hash === order.quote_hash;
    if (!amountOk || !currencyOk || !quoteOk || object.status !== "succeeded") {
      await patchOrder(order.id, {
        stage: "exception", order_status: "exception",
        exception_detail: "Payment webhook amount/currency/quote mismatch.",
      });
      return json(req, { success: true, exception: true });
    }
    await db(`commerce_payments?id=eq.${payment.id}`, "PATCH", {
      status: "verified", webhook_verified: true,
      evidence_ref: event.id,
      payload: { ...(payment.payload || {}), stripeEvent: event.type },
    }, "return=minimal");
    // A late success on a cancelled order must not resurrect it:
    // the money is real, so flag refund-required exception instead.
    const updated = order.stage === "cancelled"
      ? await patchOrder(order.id, {
          stage: "exception", order_status: "exception",
          payment_status: "paid", refund_status: "refund_required",
          exception_detail: "Payment succeeded after cancellation; refund required.",
        })
      : await patchOrder(order.id, {
          stage: "payment_verified", payment_status: "paid",
        });
    await addEvidence(updated, order.owner, null, "payment_webhook",
      event.id, true,
      "Customer payment verified by signed Stripe webhook. Supplier may now be paid.",
      { paymentIntent: paymentIntentId, amountMinor: payment.amount_minor,
        currency: payment.currency });
  } else if (["payment_intent.payment_failed","payment_intent.canceled"].includes(event.type) && payment) {
    await db(`commerce_payments?id=eq.${payment.id}`, "PATCH", {
      status: event.type.endsWith("canceled") ? "cancelled" : "failed",
      evidence_ref: event.id,
    }, "return=minimal");
    // Never drag a cancelled/confirmed order back to quote_approved.
    if (!["cancelled","confirmed","supplier_paid"].includes(order.stage)) {
      await patchOrder(order.id, {
        stage: "quote_approved", payment_status: "failed",
      });
    }
  } else if (event.type === "charge.refunded" && payment) {
    await db(`commerce_payments?id=eq.${payment.id}`, "PATCH", {
      status: "refunded", evidence_ref: event.id,
    }, "return=minimal");
    await patchOrder(order.id, {
      payment_status: "refunded", refund_status: "refunded",
    });
  }
  return json(req, { success: true, received: true });
}
async function supplierWebhook(req, raw, body) {
  const store = clean(body.store, 40).toLowerCase();
  if (!["amazon","aliexpress","temu","shein","doit"].includes(store)) {
    return fail(req, 400, "invalid_store", "Unknown supplier.");
  }
  const secret = env(`${storeEnvPrefix(store)}_WEBHOOK_SECRET`);
  const ts = req.headers.get("x-do-it-timestamp") || "";
  const sig = req.headers.get("x-do-it-signature") || "";
  if (!secret || !ts || Math.abs(Date.now() / 1000 - Number(ts)) > 300 ||
      !timingSafeEqual(sig, await hmacHex(secret, `${ts}.${raw}`))) {
    return fail(req, 401, "invalid_signature", "Supplier webhook signature verification failed.");
  }
  const eventId = clean(body.eventId || body.id, 200);
  if (!eventId) return fail(req, 400, "event_id_required", "eventId is required.");
  const existing = await dbOne(
    `commerce_webhook_events?id=eq.${encodeURIComponent(eventId)}&select=id`);
  if (existing) return json(req, { success: true, duplicate: true });
  const order = body.orderReference ? await dbOne(
    `commerce_orders?reference=eq.${encodeURIComponent(body.orderReference)}&select=*`) : null;
  await db("commerce_webhook_events", "POST", {
    id: eventId, provider: store, event_type: clean(body.type, 100),
    order_id: order?.id || null, payload_sha256: await sha256Hex(raw),
  }, "return=minimal");
  if (order) {
    // A signed webhook from one store may not touch an order that
    // contains no item/payment from that store.
    const items = await db(
      `commerce_order_items?order_id=eq.${order.id}&select=store_id`);
    if (!(items || []).some((i) => i.store_id === store)) {
      return json(req, { success: true, ignored: true,
        reason: "store_not_on_order" });
    }
  }
  if (order && body.tracking) {
    await patchOrder(order.id, { tracking: redact(body.tracking) });
  }
  if (order) {
    await addEvidence(order, order.owner, store, "supplier_webhook",
      clean(body.evidenceRef || eventId, 200), true,
      clean(body.detail || "Signed supplier webhook received.", 1000), body);
  }
  return json(req, { success: true, received: true });
}
async function sandboxProbe(user, body) {
  if (user.role !== "admin") throw new Error("admin_required");
  const results = [];
  const caps = await capabilities();
  for (const [id, cap] of Object.entries(caps.stores)) {
    results.push({ id, state: cap.state, searchConfigured: cap.search,
      orderConfigured: cap.order });
  }
  let payment = { state: caps.payment.state, mode: caps.payment.mode,
    evidence: null };
  if (env("STRIPE_SECRET_KEY")?.startsWith("sk_test_") &&
      env("STRIPE_PUBLISHABLE_KEY") && env("STRIPE_WEBHOOK_SECRET")) {
    const intent = await stripeCall("payment_intents", {
      amount: 100, currency: "usd",
      automatic_payment_methods: { enabled: true },
      description: "DO IT commerce sandbox probe",
      metadata: { probe: "do-it-commerce", admin: user.id },
    }, `sandbox-probe-${Date.now()}`);
    await stripeCall(`payment_intents/${intent.id}/cancel`, {});
    payment = { state: "sandbox_verified", mode: "sandbox",
      evidence: intent.id,
      detail: "Stripe test PaymentIntent created and cancelled. No charge." };
    await recordConnection("payment", "active",
      { provider: "stripe", mode: "sandbox" }, "", true);
  }
  if (body.searchQuery) {
    const search = await searchProducts({
      query: body.searchQuery, locale: body.locale || "en",
      destinationCountry: body.destinationCountry || "IL",
      currency: body.currency || "USD",
    });
    results.push({ id: "search", stores: search.stores.map((s) => ({
      store: s.store, status: s.status, products: s.products.length,
      error: s.error || null })) });
  }
  await audit(user.id, "sandbox_probe", "commerce", null,
    { paymentState: payment.state });
  return { at: nowIso(), results, payment, capabilities: caps };
}

// ---------- HTTP handler ----------
export async function handleCommerceRequest(req) {
  if (req.method === "OPTIONS") {
    const origin = req.headers.get("origin") || "";
    if (origin && !allowedOrigin(origin)) {
      return new Response("Origin not allowed", { status: 403, headers: corsHeaders(req) });
    }
    return new Response("ok", { status: 200, headers: corsHeaders(req) });
  }
  if (req.method !== "POST") {
    return fail(req, 405, "method_not_allowed", "POST required.");
  }
  const origin = req.headers.get("origin") || "";
  if (origin && !allowedOrigin(origin)) {
    return fail(req, 403, "origin_not_allowed",
      "Origin is not in ALLOWED_ORIGINS.");
  }
  const declared = Number(req.headers.get("content-length") || 0);
  if (declared > 200000) {
    return fail(req, 413, "payload_too_large", "Request body is too large.");
  }
  const raw = await req.text();
  if (enc.encode(raw).length > 200000) {
    return fail(req, 413, "payload_too_large", "Request body is too large.");
  }
  let body = {};
  try { body = raw ? JSON.parse(raw) : {}; }
  catch { return fail(req, 400, "invalid_json", "Invalid JSON."); }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return fail(req, 400, "invalid_body", "JSON object body required.");
  }
  if (body.action !== undefined && typeof body.action !== "string") {
    return fail(req, 400, "invalid_action", "action must be a string.");
  }
  const action = clean(body.action || "health", 60);
  const KNOWN_ACTIONS = ["health","capabilities","search_products",
    "recheck_products","create_order_request","verify_supplier",
    "approve_quote","create_payment","refresh_order","pay_supplier",
    "cancel_order","request_refund","track_order","sandbox_probe",
    "stripe_webhook","supplier_webhook"];
  if (!KNOWN_ACTIONS.includes(action)) {
    return fail(req, 400, "unknown_action", `Unknown action: ${action}`);
  }
  const isWebhook = Boolean(req.headers.get("stripe-signature")) ||
    action === "stripe_webhook" || action === "supplier_webhook";
  if (!isWebhook && !/application\/json/i.test(req.headers.get("content-type") || "")) {
    return fail(req, 415, "unsupported_media_type", "application/json required.");
  }
  try {
    if (req.headers.get("stripe-signature") || action === "stripe_webhook") {
      return await stripeWebhook(req, raw);
    }
    if (action === "supplier_webhook") {
      return await supplierWebhook(req, raw, body);
    }
    const ip = (req.headers.get("cf-connecting-ip") ||
      req.headers.get("x-forwarded-for")?.split(",")[0] || "unknown").trim();
    // Health/search are not public: the DO IT anon key or a signed-in
    // user is required, so provider quotas cannot be drained by anyone.
    const anonKey = env("SUPABASE_ANON_KEY");
    const publishable = env("SUPABASE_PUBLISHABLE_KEY");
    const presented = req.headers.get("apikey") ||
      (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
    const hasAppKey = Boolean((anonKey && presented === anonKey) ||
      (publishable && presented === publishable));
    const user = await userFromRequest(req);
    if (!hasAppKey && !user) {
      return fail(req, 401, "authentication_required",
        "Valid DO IT authorization required.");
    }
    if (action === "health" || action === "capabilities") {
      if (!await rateLimit(`commerce:health:${await sha256Hex(ip)}`, 30, 60)) {
        return fail(req, 429, "rate_limited", "Too many requests.");
      }
      return json(req, { success: true, service: "do-it-commerce",
        at: nowIso(), capabilities: await capabilities() });
    }
    const bucketBase = user?.id || await sha256Hex(ip);
    const isSearch = action === "search_products" || action === "recheck_products";
    if (!await rateLimit(`commerce:${action}:${bucketBase}`,
        isSearch ? 30 : 20, 60)) {
      return fail(req, 429, "rate_limited",
        "Too many requests or rate-limit table is not deployed.");
    }
    if (isSearch) {
      const result = await searchProducts(body);
      return json(req, { success: true, ...result });
    }
    if (!user) {
      return fail(req, 401, "authentication_required",
        "Sign in to DO IT before creating or changing an order.");
    }
    // Role separation: suppliers never run customer order/payment
    // actions (they read assigned orders through RLS); sandbox is
    // admin-only (also enforced inside sandboxProbe).
    const CUSTOMER_ACTIONS = ["create_order_request","verify_supplier",
      "approve_quote","create_payment","refresh_order","pay_supplier",
      "cancel_order","request_refund","track_order"];
    if (CUSTOMER_ACTIONS.includes(action) &&
        !["customer","admin"].includes(user.role)) {
      return fail(req, 403, "forbidden",
        "This action requires a customer or admin account.");
    }
    if (action === "sandbox_probe" && user.role !== "admin") {
      return fail(req, 403, "admin_required", "Admin account required.");
    }
    let result;
    switch (action) {
      case "create_order_request": result = await createOrderRequest(user, body); break;
      case "verify_supplier": result = await verifySupplier(user, body); break;
      case "approve_quote": result = await approveQuote(user, body); break;
      case "create_payment": result = await createPayment(user, body); break;
      case "refresh_order": result = await refreshOrder(user, body); break;
      case "pay_supplier": result = await paySupplier(user, body); break;
      case "cancel_order": result = await cancelOrder(user, body); break;
      case "request_refund": result = await requestRefund(user, body); break;
      case "track_order": result = await trackOrder(user, body); break;
      case "sandbox_probe": result = await sandboxProbe(user, body); break;
      default:
        return fail(req, 400, "unknown_action", `Unknown action: ${action}`);
    }
    return json(req, { success: true, ...result });
  } catch (e) {
    const code = clean(e.code || e.message || "commerce_error", 120);
    const status = code === "forbidden" || code === "admin_required" ? 403 :
      code === "order_not_found" ? 404 :
      code === "authentication_required" ? 401 :
      /required|invalid|changed|incomplete|not_verifiable|single_currency/.test(code) ? 422 :
      /waiting|disabled|not_configured|secrets_missing|live_payments_not_allowed/.test(code) ? 503 : 500;
    return fail(req, status, code,
      clean(e.message || "Commerce request failed.", 500));
  }
}

if (globalThis.Deno?.serve) {
  globalThis.Deno.serve(handleCommerceRequest);
}
