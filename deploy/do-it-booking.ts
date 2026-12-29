// DO IT do-it-booking — Supabase Edge Function (version 11.2, 2026-12-29).
// Single booking server for DO IT: request, customer approval, change,
// cancel and tracking. Deploy as Edge Function named "do-it-booking"
// only after owner approval + backup + booking.sql. Secrets stay
// server-side: SUPABASE_URL, SUPABASE_ANON_KEY,
// SUPABASE_SERVICE_ROLE_KEY, PAYMENT_WEBHOOK_SECRET, ALLOWED_ORIGINS.
// Dispatch to providers and payment stay DISABLED until signed
// agreements, adapters and sandbox tests exist; nothing is marked
// sent/confirmed/paid without a real provider answer or a signed
// webhook. Live payments stay off until explicit approval + KYC.

// No external imports: Deno.serve is built in, so the deployed file is
// exactly this file and the handler can be unit-tested locally.

const MAX_BODY_BYTES = 32768;
const ACTIONS = ["health", "capabilities", "create_order",
  "customer_approve", "change_order", "cancel_order", "track_order",
  "list_orders", "create_payment", "payment_webhook",
  "sync_legacy_orders"];
// Legacy public.orders sync (v11.2): the client may only describe its
// own request. Order status beyond these client-safe states, provider
// confirmation and any payment state are server-owned: a client claim
// of confirmed/paid/done is stored as a claim, never as fact.
const LEGACY_CLIENT_STATUSES = ["draft", "created", "pending_send",
  "waiting", "cancelled"];
const hits = new Map<string, number[]>();

function env(name: string) {
  return (globalThis as any).Deno?.env?.get(name) ||
    (globalThis as any).process?.env?.[name] || "";
}
function allowedOrigins() {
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
    headers: { ...corsHeaders(req), "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}
function rateLimited(key: string, limit = 60, windowMs = 60000) {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  return arr.length > limit;
}
async function userFromRequest(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const anon = env("SUPABASE_ANON_KEY"), url = env("SUPABASE_URL");
  if (!auth.startsWith("Bearer ") || !anon || !url) return null;
  const r = await fetch(url + "/auth/v1/user", { headers: { apikey: anon, Authorization: auth } });
  if (!r.ok) return null;
  const u = await r.json();
  // The public anon key is not a user: require a real account id.
  return u && u.id && u.role === "authenticated" ? u : null;
}
async function rest(path: string, method: string, body?: unknown) {
  const url = env("SUPABASE_URL"), key = env("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !key) throw new Error("server_secrets_missing");
  const r = await fetch(url + "/rest/v1/" + path, {
    method,
    headers: {
      apikey: key, Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      Prefer: "return=representation,resolution=merge-duplicates",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error("database_http_" + r.status);
  return data;
}
async function logEvent(orderId: string, owner: string, event: string, detail: unknown) {
  await rest("booking_events", "POST", { order_id: orderId, owner, event, detail });
}
async function ownOrder(userId: string, reference: string) {
  const rows = await rest(
    "booking_orders?owner=eq." + encodeURIComponent(userId) +
    "&reference=eq." + encodeURIComponent(reference) + "&select=*", "GET");
  return Array.isArray(rows) && rows.length ? rows[0] : null;
}
async function verifyWebhook(req: Request, raw: string) {
  const secret = env("PAYMENT_WEBHOOK_SECRET");
  const sig = req.headers.get("x-do-it-signature") || "";
  if (!secret || !sig) return false;
  const key = await crypto.subtle.importKey("raw",
    new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw));
  const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, "0")).join("");
  // Constant-time comparison: a plain === leaks signature bytes by timing.
  if (sig.length !== hex.length) return false;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= sig.charCodeAt(i) ^ hex.charCodeAt(i);
  return diff === 0;
}

export async function handler(req: Request) {
  const origin = req.headers.get("origin") || "";
  // Blocked origins are rejected even on preflight, and never receive
  // an Access-Control-Allow-Origin header (exact allowlist, no "*").
  if (origin && !allowedOrigins().includes(origin)) {
    return json(req, { success: false, error: "origin_not_allowed" }, 403);
  }
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders(req) });
  if (req.method !== "POST") return json(req, { success: false, error: "method_not_allowed" }, 405);
  const ip = req.headers.get("x-forwarded-for") || "unknown";
  if (rateLimited("ip:" + ip)) return json(req, { success: false, error: "rate_limited" }, 429);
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
  if (!ACTIONS.includes(action)) return json(req, { success: false, error: "unknown_action" }, 400);
  const dispatchEnabled = env("BOOKING_DISPATCH_ENABLED") === "true";
  const paymentEnabled = env("PAYMENT_ENABLED") === "true";

  if (action === "health" || action === "capabilities") {
    return json(req, {
      success: true, service: "do-it-booking",
      capabilities: {
        request: true, customerApproval: true, change: true,
        cancel: true, tracking: true,
        dispatch: dispatchEnabled, payment: paymentEnabled,
        legacyOrderSync: true,
        providerConfirmation: false,
      },
    });
  }
  if (action === "payment_webhook") {
    if (!(await verifyWebhook(req, raw))) {
      return json(req, { success: false, error: "invalid_signature" }, 401);
    }
    // Only a signed webhook may move a payment state; the order is
    // never marked paid from a client call.
    await rest("booking_events", "POST", {
      order_id: body.orderId || null, owner: body.owner || null,
      event: "payment_webhook_verified",
      detail: { provider: body.provider || null, status: body.status || null },
    }).catch(() => null);
    return json(req, { success: true, verified: true });
  }

  const user = await userFromRequest(req);
  if (!user) return json(req, { success: false, error: "authentication_required" }, 401);
  if (rateLimited("user:" + user.id, 120)) {
    return json(req, { success: false, error: "rate_limited" }, 429);
  }

  try {
    if (action === "create_order") {
      const service = typeof body.service === "string" ? body.service.trim() : "";
      const idem = typeof body.idempotencyKey === "string" ? body.idempotencyKey.trim() : "";
      if (!service || service.length > 200 || !idem || idem.length > 128 ||
          (body.providerId !== undefined && body.providerId !== null &&
            (typeof body.providerId !== "string" || body.providerId.length > 128)) ||
          (body.payload !== undefined &&
            (typeof body.payload !== "object" || body.payload === null ||
             Array.isArray(body.payload)))) {
        return json(req, { success: false, error: "invalid_order_fields" }, 400);
      }
      body = { ...body, service, idempotencyKey: idem };
      // Idempotent: same owner + idempotency key returns the same order.
      const existing = await rest(
        "booking_orders?owner=eq." + encodeURIComponent(user.id) +
        "&idempotency_key=eq." + encodeURIComponent(String(body.idempotencyKey)) +
        "&select=*", "GET");
      if (Array.isArray(existing) && existing.length) {
        return json(req, { success: true, order: existing[0], duplicate: true,
          sent: false, confirmed: false }, 200);
      }
      const reference = "DOIT-" + crypto.randomUUID().slice(0, 8).toUpperCase();
      let rows;
      try {
        rows = await rest("booking_orders", "POST", {
          owner: user.id, reference,
          idempotency_key: body.idempotencyKey,
          provider_id: body.providerId || null,
          service: body.service,
          status: "pending_send", payload: body.payload || {},
        });
      } catch (e) {
        // Concurrent duplicate: the unique (owner, idempotency_key)
        // constraint rejected the second insert. Return the first
        // order instead of an error or a duplicate.
        const again = await rest(
          "booking_orders?owner=eq." + encodeURIComponent(user.id) +
          "&idempotency_key=eq." + encodeURIComponent(body.idempotencyKey) +
          "&select=*", "GET").catch(() => null);
        if (Array.isArray(again) && again.length) {
          return json(req, { success: true, order: again[0], duplicate: true,
            sent: false, confirmed: false }, 200);
        }
        throw e;
      }
      const order = Array.isArray(rows) ? rows[0] : rows;
      await logEvent(order.id, user.id, "created", { reference });
      if (!dispatchEnabled) {
        return json(req, { success: true, order,
          state: "waiting_provider_connection", sent: false, confirmed: false }, 202);
      }
      return json(req, { success: false, error: "provider_adapter_not_implemented",
        order, sent: false, confirmed: false }, 501);
    }
    if (action === "sync_legacy_orders") {
      const list = body.orders;
      const text = (v: unknown, max: number) =>
        typeof v === "string" ? v.trim().slice(0, max) : "";
      if (!Array.isArray(list) || !list.length || list.length > 50 ||
          list.some((o) => !o || typeof o !== "object" ||
            Array.isArray(o) || !text(o.orderId, 128))) {
        return json(req, { success: false,
          error: "invalid_legacy_orders" }, 400);
      }
      // Preserve a server-granted confirmation: a later client sync
      // must never downgrade provider_confirmed or a confirmed status.
      const ids = list.map((o) => text(o.orderId, 128));
      const existing = await rest("orders?owner=eq." +
        encodeURIComponent(user.id) + "&order_id=in.(" +
        ids.map((i) => '"' + i.replace(/"/g, "") + '"').join(",") +
        ")&select=order_id,status,provider_confirmed", "GET")
        .catch(() => []);
      const kept = new Map((Array.isArray(existing) ? existing : [])
        .filter((r: any) => r.provider_confirmed)
        .map((r: any) => [r.order_id, r]));
      const rows = list.map((o: any) => {
        const orderId = text(o.orderId, 128);
        const claimed = text(o.status, 32);
        const server = kept.get(orderId);
        return {
          // Real live orders schema (29.12.2026): id/customer_id/
          // business_id/service_id are uuid. customer_id is the
          // authenticated customer, same as owner; business_id and
          // service_id stay null (no verified uuid to write), and
          // total_amount is never invented from client price text.
          owner: user.id, customer_id: user.id, order_id: orderId,
          biz: text(o.biz, 200), what: text(o.what, 500),
          when_text: text(o.when, 200),
          status: server ? server.status
            : (LEGACY_CLIENT_STATUSES.includes(claimed)
              ? claimed : "waiting"),
          provider_confirmed: !!server,
          payload: {
            biz: text(o.biz, 200), what: text(o.what, 500),
            when: text(o.when, 200), price: text(o.price, 100),
            location: text(o.location, 200),
            client_claimed_status: claimed || null,
            synced_via: "do-it-booking",
          },
          updated_at: new Date().toISOString(),
        };
      });
      const saved = await rest("orders?on_conflict=owner,order_id",
        "POST", rows);
      const savedIds = (Array.isArray(saved) ? saved : [])
        .map((r: any) => r.order_id);
      return json(req, { success: true, synced: savedIds,
        providerConfirmed: false, charged: false });
    }
    if (action === "list_orders") {
      const rows = await rest("booking_orders?owner=eq." +
        encodeURIComponent(user.id) + "&select=*&order=created_at.desc&limit=50", "GET");
      return json(req, { success: true, orders: rows || [] });
    }
    const reference = typeof body.reference === "string" ? body.reference.trim() : "";
    if (!reference || reference.length > 64) {
      return json(req, { success: false, error: "reference_required" }, 400);
    }
    const order = await ownOrder(user.id, reference);
    if (!order) return json(req, { success: false, error: "order_not_found" }, 404);

    if (action === "track_order") {
      const events = await rest("booking_events?order_id=eq." + order.id +
        "&select=event,detail,created_at&order=created_at.asc", "GET");
      return json(req, { success: true, order, events: events || [] });
    }
    if (action === "customer_approve") {
      if (order.status !== "quote_ready") {
        return json(req, { success: false, error: "no_quote_to_approve",
          status: order.status }, 409);
      }
      const rows = await rest("booking_orders?id=eq." + order.id, "PATCH",
        { status: "customer_approved", updated_at: new Date().toISOString() });
      await logEvent(order.id, user.id, "customer_approved", {});
      return json(req, { success: true, order: Array.isArray(rows) ? rows[0] : rows,
        charged: false });
    }
    if (action === "change_order") {
      if (body.changes !== undefined &&
          (typeof body.changes !== "object" || body.changes === null ||
           Array.isArray(body.changes))) {
        return json(req, { success: false, error: "invalid_changes" }, 400);
      }
      if (["cancelled", "confirmed"].includes(order.status)) {
        return json(req, { success: false, error: "order_not_changeable",
          status: order.status }, 409);
      }
      const rows = await rest("booking_orders?id=eq." + order.id, "PATCH", {
        payload: { ...(order.payload || {}), ...(body.changes || {}) },
        status: "change_requested", updated_at: new Date().toISOString(),
      });
      await logEvent(order.id, user.id, "change_requested", body.changes || {});
      return json(req, { success: true, order: Array.isArray(rows) ? rows[0] : rows,
        providerConfirmed: false });
    }
    if (action === "cancel_order") {
      if (order.status === "cancelled") {
        return json(req, { success: true, order, duplicate: true });
      }
      const rows = await rest("booking_orders?id=eq." + order.id, "PATCH",
        { status: "cancel_requested", updated_at: new Date().toISOString() });
      await logEvent(order.id, user.id, "cancel_requested", {});
      // Cancellation is final only after provider/payment confirmation.
      return json(req, { success: true, order: Array.isArray(rows) ? rows[0] : rows,
        state: "cancel_requested", refunded: false });
    }
    if (action === "create_payment") {
      if (!paymentEnabled) {
        return json(req, { success: false, state: "waiting_payment_provider",
          charged: false }, 501);
      }
      if (order.status !== "customer_approved") {
        return json(req, { success: false, error: "customer_approval_required",
          charged: false }, 409);
      }
      return json(req, { success: false, error: "payment_adapter_not_implemented",
        charged: false }, 501);
    }
  } catch (e) {
    // Never leak database/internal detail to the client.
    console.log(JSON.stringify({ event: "do_it_booking_error",
      reason: String((e as Error).message || e).slice(0, 160) }));
    return json(req, { success: false, error: "internal_error" }, 500);
  }
  return json(req, { success: false, error: "unknown_action" }, 400);
}

if ((globalThis as any).Deno?.serve) (globalThis as any).Deno.serve(handler);
