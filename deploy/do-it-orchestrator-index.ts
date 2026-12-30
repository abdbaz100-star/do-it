// DO IT Stage 15 — do-it-orchestrator Supabase Edge Function.
// STATUS 30.12.2026: deploy-ready code, NOT deployed yet (no
// Supabase deploy access in the build environment). Deploy only
// after stage15-orchestration.sql and explicit owner approval,
// then prove it with a live POST quoting SERVER_VERSION.
// Secrets stay server-side (SUPABASE_SERVICE_ROLE_KEY). Provider
// dispatch and payment are OFF: this function plans and tracks,
// it never confirms a booking or charges without an authorized
// provider integration.

const SERVER_VERSION = "stage15-2026-12-30";
const MAX_BODY_BYTES = 8192;
const ALLOWED_ORIGINS = new Set([
  "https://abdbaz100-star.github.io",
]);

type Step = {
  id: string; domain: string; title: string; kind: string;
  depends_on: string[]; provider_state: string; status: string;
};

const DOMAINS: Array<{ id: string; keys: string[]; deps: string[];
  kind: string; state: string }> = [
  { id: "flight", keys: ["טיסה", "טיסות", "flight", "חופשה", "vacation"],
    deps: [], kind: "booking", state: "waiting_integration" },
  { id: "hotel", keys: ["מלון", "hotel", "לינה", "חופשה", "vacation"],
    deps: ["flight"], kind: "booking", state: "waiting_integration" },
  { id: "rental", keys: ["השכרת רכב", "car rental", "חופשה", "vacation"],
    deps: ["flight"], kind: "request", state: "waiting_integration" },
  { id: "transfer", keys: ["מונית", "taxi", "הסעה", "חופשה", "vacation"],
    deps: ["flight"], kind: "request", state: "info_only" },
  { id: "insurance", keys: ["ביטוח", "insurance", "חופשה", "vacation"],
    deps: ["flight"], kind: "request", state: "info_only" },
  { id: "food", keys: ["מסעדה", "restaurant", "אוכל", "חופשה", "vacation"],
    deps: ["hotel"], kind: "request", state: "info_only" },
  { id: "attractions", keys: ["אטרקציות", "attractions", "חופשה", "vacation"],
    deps: ["hotel"], kind: "info", state: "info_only" },
  { id: "kids", keys: ["ילדים", "kids", "משפחת", "family"],
    deps: ["hotel"], kind: "info", state: "info_only" },
  { id: "movers", keys: ["הובלה", "מעבר דירה", "movers", "moving"],
    deps: [], kind: "request", state: "info_only" },
  { id: "cleaning", keys: ["ניקיון", "cleaning"],
    deps: ["movers"], kind: "request", state: "info_only" },
  { id: "storage", keys: ["אחסון", "storage"],
    deps: ["movers"], kind: "request", state: "info_only" },
  { id: "handyman", keys: ["אינסטלטור", "חשמלאי", "הנדימן", "plumber",
    "electrician", "handyman"],
    deps: [], kind: "request", state: "info_only" },
];

function planFor(query: string): { steps: Step[]; waves: string[][] } {
  const low = query.toLowerCase();
  const found = DOMAINS.filter((d) =>
    d.keys.some((k) => low.includes(k)));
  const ids = new Set(found.map((d) => d.id));
  const steps: Step[] = found.map((d) => ({
    id: "s15-" + d.id, domain: d.id, title: d.id, kind: d.kind,
    depends_on: d.deps.filter((x) => ids.has(x))
      .map((x) => "s15-" + x),
    provider_state: d.state, status: "new",
  }));
  if (steps.some((s) => s.kind === "request" || s.kind === "booking")) {
    steps.push({ id: "s15-payment", domain: "payment",
      title: "payment", kind: "payment",
      depends_on: steps.filter((s) => s.kind !== "info")
        .map((s) => s.id),
      provider_state: "waiting_agreement", status: "new" });
  }
  const depth = new Map<string, number>();
  const byId = new Map(steps.map((s) => [s.id, s]));
  const dep = (s: Step): number => {
    if (depth.has(s.id)) return depth.get(s.id)!;
    const ds = s.depends_on.filter((id) => byId.has(id));
    const v = ds.length
      ? 1 + Math.max(...ds.map((id) => dep(byId.get(id)!))) : 0;
    depth.set(s.id, v); return v;
  };
  const waves: string[][] = [];
  for (const s of steps) {
    const d = dep(s);
    (waves[d] = waves[d] || []).push(s.id);
  }
  return { steps, waves };
}

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  return {
    "Access-Control-Allow-Origin":
      ALLOWED_ORIGINS.has(origin) ? origin : "null",
    "Access-Control-Allow-Headers":
      "authorization, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
  };
}

Deno.serve(async (req: Request) => {
  const started = Date.now();
  const headers = cors(req);
  if (req.method === "OPTIONS")
    return new Response(null, { status: 204, headers });
  if (req.method !== "POST")
    return new Response(JSON.stringify({ success: false,
      error: "method_not_allowed", version: SERVER_VERSION }),
      { status: 405, headers });
  const raw = await req.text();
  if (raw.length > MAX_BODY_BYTES)
    return new Response(JSON.stringify({ success: false,
      error: "body_too_large", version: SERVER_VERSION }),
      { status: 413, headers });
  let body: Record<string, unknown> = {};
  try { body = JSON.parse(raw || "{}"); } catch {
    return new Response(JSON.stringify({ success: false,
      error: "bad_json", version: SERVER_VERSION }),
      { status: 400, headers });
  }
  const task = String(body.task || "health");
  if (task === "health") {
    return new Response(JSON.stringify({
      success: true, version: SERVER_VERSION,
      capabilities: { orchestrate: true, workflow: true,
        providerMatcher: true, priceEngine: "real_prices_only",
        personalAgent: true, dashboard: true,
        dispatch: false, payment: false,
        externalModel: false },
      elapsed_ms: Date.now() - started,
    }), { headers });
  }
  if (task === "orchestrate") {
    const query = String(body.query || "").slice(0, 500);
    if (!query.trim())
      return new Response(JSON.stringify({ success: false,
        error: "query_required", version: SERVER_VERSION }),
        { status: 400, headers });
    const { steps, waves } = planFor(query);
    return new Response(JSON.stringify({
      success: true, version: SERVER_VERSION, query,
      intent: steps.length > 1 ? "multi_service"
        : steps.length === 1 ? "single_service" : "unclear",
      steps, waves,
      dispatch_enabled: false, payment_enabled: false,
      external_model_connected: false,
      note: "Plan only. No provider dispatch, no confirmation, " +
        "no charge until authorized agreements exist.",
      elapsed_ms: Date.now() - started,
    }), { headers });
  }
  return new Response(JSON.stringify({ success: false,
    error: "unknown_task", version: SERVER_VERSION }),
    { status: 400, headers });
});
