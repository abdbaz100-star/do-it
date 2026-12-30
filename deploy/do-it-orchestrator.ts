// DO IT Stage 15 — do-it-orchestrator Supabase Edge Function.
//
// Persistence is implemented in this file against the existing
// Stage 15 tables only:
//   public.doit_plans
//   public.doit_plan_steps
//   public.doit_audit_log
// No SQL is run by this function and no table is created here.
//
// Security model:
// - health is public and returns configuration/capability state only.
// - orchestrate and get_plan require a real Supabase user JWT.
//   The JWT is verified server-side through /auth/v1/user; the
//   public anon/publishable key is never accepted as a user.
// - Database writes/reads use the server-only service-role key.
//   Because service role bypasses RLS, every plan, step and audit
//   query below is additionally filtered by the authenticated
//   user's id. A user_id supplied in the request body is ignored.
// - orchestrate returns success and a plan_id only after the plan,
//   its steps, its waves (stored in the plan_created audit detail,
//   because the existing schema has no waves table/column) and the
//   audit record have been written and then read back from Supabase.
// - Provider dispatch and payment remain OFF. This function plans,
//   persists and retrieves; it never confirms a booking or charges.

const SERVER_VERSION = "stage15-2026-12-30";
const MAX_BODY_BYTES = 8192;
const MAX_QUERY_CHARS = 500;
const DEFAULT_ALLOWED_ORIGINS = ["https://abdbaz100-star.github.io"];
const TABLES = {
  plans: "doit_plans",
  steps: "doit_plan_steps",
  audit: "doit_audit_log",
} as const;

type Step = {
  id: string;
  domain: string;
  title: string;
  kind: string;
  depends_on: string[];
  provider_state: string;
  status: string;
  order_status?: string;
  payment_status?: string;
  provider_confirmed?: boolean;
  retries?: number;
};

type PlanRow = {
  id: string;
  user_id: string;
  request: string;
  status: string;
  idempotency_key: string;
  created_at?: string;
  updated_at?: string;
};

type StepRow = {
  id: string;
  plan_id: string;
  user_id: string;
  step_key: string;
  domain: string;
  title: string;
  kind: string;
  provider_state: string;
  order_status: string;
  payment_status: string;
  provider_confirmed: boolean;
  retries: number;
  idempotency_key: string;
  created_at?: string;
};

type AuditRow = {
  id: number;
  user_id: string;
  plan_id: string | null;
  event: string;
  detail: string | null;
  created_at?: string;
};

type AuditDetail = {
  version?: string;
  intent?: string;
  waves?: string[][];
  depends_on?: Record<string, string[]>;
  step_keys?: string[];
};

type StoredPlan = {
  plan: PlanRow;
  steps: Step[];
  stepRows: StepRow[];
  waves: string[][];
  wavesSource: "database_audit" | "derived_from_persisted_steps";
  audit: AuditRow | null;
  auditDetail: AuditDetail;
};

class ApiError extends Error {
  status: number;
  code: string;
  dbCode?: string;

  constructor(status: number, code: string, dbCode?: string) {
    super(code);
    this.status = status;
    this.code = code;
    this.dbCode = dbCode;
  }
}

const DOMAINS: Array<{
  id: string;
  keys: string[];
  deps: string[];
  kind: string;
  state: string;
}> = [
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

function env(name: string): string {
  const runtime = globalThis as any;
  return runtime.Deno?.env?.get(name) ||
    runtime.process?.env?.[name] || "";
}

function supabaseConfig() {
  return {
    url: env("SUPABASE_URL").replace(/\/$/, ""),
    anonKey: env("SUPABASE_ANON_KEY"),
    serviceRoleKey: env("SUPABASE_SERVICE_ROLE_KEY"),
  };
}

function persistenceConfigured(): boolean {
  const cfg = supabaseConfig();
  return Boolean(cfg.url && cfg.anonKey && cfg.serviceRoleKey);
}

function allowedOrigins(): string[] {
  const configured = env("ALLOWED_ORIGINS").split(",")
    .map((value) => value.trim())
    .filter((value) => /^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(value));
  return configured.length ? configured : DEFAULT_ALLOWED_ORIGINS;
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") || "";
  const allowed = allowedOrigins().includes(origin) ? origin : "";
  return {
    ...(allowed
      ? { "Access-Control-Allow-Origin": allowed, "Vary": "Origin" }
      : {}),
    "Access-Control-Allow-Headers":
      "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "86400",
  };
}

function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(req),
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function fail(
  req: Request,
  status: number,
  error: string,
  extra: Record<string, unknown> = {},
): Response {
  return json(req, {
    success: false,
    error,
    version: SERVER_VERSION,
    ...extra,
  }, status);
}

async function fetchWithTimeout(
  input: string,
  init: RequestInit,
  timeoutMs = 15000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function wavesFor(steps: Step[]): string[][] {
  const depth = new Map<string, number>();
  const byId = new Map(steps.map((step) => [step.id, step]));
  const visit = (step: Step, seen = new Set<string>()): number => {
    if (depth.has(step.id)) return depth.get(step.id)!;
    if (seen.has(step.id)) return 0;
    seen.add(step.id);
    const dependencies = step.depends_on.filter((id) => byId.has(id));
    const value = dependencies.length
      ? 1 + Math.max(...dependencies.map((id) => visit(byId.get(id)!, seen)))
      : 0;
    depth.set(step.id, value);
    return value;
  };
  const waves: string[][] = [];
  for (const step of steps) {
    const level = visit(step);
    (waves[level] = waves[level] || []).push(step.id);
  }
  return waves;
}

function planFor(query: string): { steps: Step[]; waves: string[][] } {
  const low = query.toLowerCase();
  const found = DOMAINS.filter((domain) =>
    domain.keys.some((key) => low.includes(key)));
  const ids = new Set(found.map((domain) => domain.id));
  const steps: Step[] = found.map((domain) => ({
    id: "s15-" + domain.id,
    domain: domain.id,
    title: domain.id,
    kind: domain.kind,
    depends_on: domain.deps.filter((id) => ids.has(id))
      .map((id) => "s15-" + id),
    provider_state: domain.state,
    status: "new",
    order_status: "new",
    payment_status: "not_started",
    provider_confirmed: false,
    retries: 0,
  }));
  if (steps.some((step) => step.kind === "request" || step.kind === "booking")) {
    steps.push({
      id: "s15-payment",
      domain: "payment",
      title: "payment",
      kind: "payment",
      depends_on: steps
        .filter((step) => step.kind === "request" || step.kind === "booking")
        .map((step) => step.id),
      provider_state: "waiting_agreement",
      status: "new",
      order_status: "new",
      payment_status: "not_started",
      provider_confirmed: false,
      retries: 0,
    });
  }
  return { steps, waves: wavesFor(steps) };
}

function intentFor(steps: Step[]): string {
  return steps.length > 1
    ? "multi_service"
    : steps.length === 1
    ? "single_service"
    : "unclear";
}

function normalizeQuery(query: string): string {
  return query.toLowerCase().replace(/\s+/g, " ").trim();
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
    .test(value);
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function idempotencyKeyFor(
  body: Record<string, unknown>,
  userId: string,
  query: string,
): Promise<string> {
  const supplied = body.idempotency_key ?? body.idempotencyKey;
  if (supplied !== undefined && supplied !== null && supplied !== "") {
    if (typeof supplied !== "string" ||
        !/^[A-Za-z0-9._:-]{8,128}$/.test(supplied)) {
      throw new ApiError(400, "invalid_idempotency_key");
    }
    return supplied;
  }
  // Deterministic default: repeating the same authenticated request
  // returns the same persisted plan instead of creating a duplicate.
  const hash = await sha256Hex(
    [SERVER_VERSION, userId, normalizeQuery(query)].join("\n"),
  );
  return "stage15-" + hash.slice(0, 48);
}

async function requireUser(req: Request): Promise<{ id: string }> {
  const cfg = supabaseConfig();
  if (!cfg.url || !cfg.anonKey || !cfg.serviceRoleKey) {
    throw new ApiError(503, "server_not_configured");
  }
  const authorization = req.headers.get("authorization") || "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim() || "";
  if (!token || token === cfg.anonKey || token === cfg.serviceRoleKey) {
    throw new ApiError(401, "authentication_required");
  }

  let response: Response;
  try {
    response = await fetchWithTimeout(cfg.url + "/auth/v1/user", {
      method: "GET",
      headers: {
        apikey: cfg.anonKey,
        Authorization: "Bearer " + token,
      },
    });
  } catch {
    throw new ApiError(503, "auth_unavailable");
  }
  if (response.status === 401 || response.status === 403) {
    throw new ApiError(401, "authentication_required");
  }
  if (!response.ok) throw new ApiError(503, "auth_unavailable");

  const user = await response.json().catch(() => null);
  if (!user || typeof user.id !== "string" || !isUuid(user.id) ||
      (user.role !== "authenticated" && user.aud !== "authenticated")) {
    throw new ApiError(401, "authentication_required");
  }
  return { id: user.id };
}

function eq(column: string, value: string): string {
  return column + "=eq." + encodeURIComponent(value);
}

async function db(
  path: string,
  method: string,
  body?: unknown,
  prefer = "return=representation",
): Promise<any> {
  const cfg = supabaseConfig();
  if (!cfg.url || !cfg.serviceRoleKey) {
    throw new ApiError(503, "server_not_configured");
  }

  let response: Response;
  try {
    response = await fetchWithTimeout(cfg.url + "/rest/v1/" + path, {
      method,
      headers: {
        apikey: cfg.serviceRoleKey,
        Authorization: "Bearer " + cfg.serviceRoleKey,
        "Content-Type": "application/json",
        Prefer: prefer,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(502, "persistence_unavailable");
  }

  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const dbCode = data && typeof data.code === "string" ? data.code : "";
    if (["42P01", "42703", "PGRST204", "PGRST205"].includes(dbCode)) {
      throw new ApiError(503, "persistence_schema_missing", dbCode);
    }
    if (response.status === 409 || dbCode === "23505") {
      throw new ApiError(409, "persistence_conflict", dbCode || undefined);
    }
    // Do not return PostgREST details or credentials to the client.
    throw new ApiError(502, "persistence_failed", dbCode || undefined);
  }
  return data;
}

function rows<T>(data: unknown): T[] {
  return Array.isArray(data) ? data as T[] : [];
}

function parseAuditDetail(detail: string | null): AuditDetail {
  if (!detail) return {};
  try {
    const parsed = JSON.parse(detail);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as AuditDetail
      : {};
  } catch {
    return {};
  }
}

function dependenciesFromRows(stepRows: StepRow[]): Record<string, string[]> {
  const byDomain = new Map(stepRows.map((row) => [row.domain, row.step_key]));
  const result: Record<string, string[]> = {};
  for (const row of stepRows) {
    if (row.domain === "payment") {
      result[row.step_key] = stepRows
        .filter((step) => step.kind === "request" || step.kind === "booking")
        .map((step) => step.step_key);
      continue;
    }
    const domain = DOMAINS.find((item) => item.id === row.domain);
    result[row.step_key] = (domain?.deps || [])
      .map((dependency) => byDomain.get(dependency))
      .filter((value): value is string => Boolean(value));
  }
  return result;
}

function validWaves(waves: unknown, stepKeys: string[]): waves is string[][] {
  if (!Array.isArray(waves)) return false;
  const flattened: string[] = [];
  for (const wave of waves) {
    if (!Array.isArray(wave) ||
        wave.some((stepKey) => typeof stepKey !== "string")) return false;
    flattened.push(...wave);
  }
  return flattened.length === stepKeys.length &&
    new Set(flattened).size === flattened.length &&
    stepKeys.every((stepKey) => flattened.includes(stepKey));
}

function domainOrder(domain: string): number {
  if (domain === "payment") return DOMAINS.length;
  const index = DOMAINS.findIndex((item) => item.id === domain);
  return index < 0 ? DOMAINS.length - 0.5 : index;
}

async function fetchStoredPlan(
  userId: string,
  planId: string,
): Promise<StoredPlan | null> {
  const planRows = rows<PlanRow>(await db(
    TABLES.plans + "?" + eq("id", planId) + "&" + eq("user_id", userId) +
      "&select=id,user_id,request,status,idempotency_key,created_at,updated_at&limit=1",
    "GET",
  ));
  const plan = planRows[0];
  if (!plan) return null;

  const [stepData, auditData] = await Promise.all([
    db(
      TABLES.steps + "?" + eq("plan_id", plan.id) + "&" +
        eq("user_id", userId) +
        "&select=id,plan_id,user_id,step_key,domain,title,kind,provider_state,order_status,payment_status,provider_confirmed,retries,idempotency_key,created_at",
      "GET",
    ),
    db(
      TABLES.audit + "?" + eq("plan_id", plan.id) + "&" +
        eq("user_id", userId) + "&" + eq("event", "plan_created") +
        "&select=id,user_id,plan_id,event,detail,created_at&order=id.desc&limit=1",
      "GET",
    ),
  ]);

  const audit = rows<AuditRow>(auditData)[0] || null;
  const auditDetail = parseAuditDetail(audit?.detail || null);
  const stepRows = rows<StepRow>(stepData).sort((a, b) => {
    const order = auditDetail.step_keys || [];
    const aIndex = order.indexOf(a.step_key);
    const bIndex = order.indexOf(b.step_key);
    if (aIndex >= 0 || bIndex >= 0) {
      return (aIndex < 0 ? Number.MAX_SAFE_INTEGER : aIndex) -
        (bIndex < 0 ? Number.MAX_SAFE_INTEGER : bIndex);
    }
    return domainOrder(a.domain) - domainOrder(b.domain);
  });
  const derivedDependencies = dependenciesFromRows(stepRows);
  const steps: Step[] = stepRows.map((row) => ({
    id: row.step_key,
    domain: row.domain,
    title: row.title,
    kind: row.kind,
    depends_on: auditDetail.depends_on?.[row.step_key] ||
      derivedDependencies[row.step_key] || [],
    provider_state: row.provider_state,
    status: row.order_status,
    order_status: row.order_status,
    payment_status: row.payment_status,
    provider_confirmed: row.provider_confirmed,
    retries: row.retries,
  }));
  const stepKeys = steps.map((step) => step.id);
  const storedWaves = validWaves(auditDetail.waves, stepKeys)
    ? auditDetail.waves
    : null;

  return {
    plan,
    steps,
    stepRows,
    waves: storedWaves || wavesFor(steps),
    wavesSource: storedWaves
      ? "database_audit"
      : "derived_from_persisted_steps",
    audit,
    auditDetail,
  };
}

async function findPlanByIdempotency(
  userId: string,
  idempotencyKey: string,
): Promise<PlanRow | null> {
  const planRows = rows<PlanRow>(await db(
    TABLES.plans + "?" + eq("user_id", userId) + "&" +
      eq("idempotency_key", idempotencyKey) +
      "&select=id,user_id,request,status,idempotency_key,created_at,updated_at&limit=1",
    "GET",
  ));
  return planRows[0] || null;
}

async function ensurePersistedPlan(
  userId: string,
  plan: PlanRow,
  generated: { steps: Step[]; waves: string[][] },
): Promise<StoredPlan> {
  if (generated.steps.length) {
    await db(
      TABLES.steps + "?on_conflict=plan_id,idempotency_key",
      "POST",
      generated.steps.map((step) => ({
        plan_id: plan.id,
        user_id: userId,
        step_key: step.id,
        domain: step.domain,
        title: step.title,
        kind: step.kind,
        provider_state: step.provider_state,
        order_status: "new",
        payment_status: "not_started",
        provider_confirmed: false,
        retries: 0,
        idempotency_key: step.id,
      })),
      // Ignore duplicates so an idempotent retry completes a partial
      // write without resetting order/payment progress on saved steps.
      "resolution=ignore-duplicates,return=representation",
    );
  }

  const existingAudit = rows<AuditRow>(await db(
    TABLES.audit + "?" + eq("plan_id", plan.id) + "&" +
      eq("user_id", userId) + "&" + eq("event", "plan_created") +
      "&select=id,user_id,plan_id,event,detail,created_at&limit=1",
    "GET",
  ));
  const existingDetail = parseAuditDetail(existingAudit[0]?.detail || null);
  const auditHasWaves = validWaves(
    existingDetail.waves,
    generated.steps.map((step) => step.id),
  );
  if (!existingAudit.length || !auditHasWaves) {
    const detail: AuditDetail = {
      version: SERVER_VERSION,
      intent: intentFor(generated.steps),
      waves: generated.waves,
      depends_on: Object.fromEntries(
        generated.steps.map((step) => [step.id, step.depends_on]),
      ),
      step_keys: generated.steps.map((step) => step.id),
    };
    await db(TABLES.audit, "POST", {
      user_id: userId,
      plan_id: plan.id,
      event: "plan_created",
      detail: JSON.stringify(detail),
    });
  }

  // Read back from Supabase before success is reported. This catches
  // partial writes and proves the returned plan is the stored plan.
  const stored = await fetchStoredPlan(userId, plan.id);
  const storedKeys = new Set(stored?.steps.map((step) => step.id) || []);
  if (!stored || stored.plan.user_id !== userId || !stored.audit ||
      generated.steps.some((step) => !storedKeys.has(step.id))) {
    throw new ApiError(502, "persistence_verification_failed");
  }
  return stored;
}

function storedPlanResponse(
  stored: StoredPlan,
  started: number,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return {
    success: true,
    version: SERVER_VERSION,
    plan_id: stored.plan.id,
    plan: {
      id: stored.plan.id,
      request: stored.plan.request,
      status: stored.plan.status,
      idempotency_key: stored.plan.idempotency_key,
      created_at: stored.plan.created_at || null,
      updated_at: stored.plan.updated_at || null,
    },
    query: stored.plan.request,
    intent: stored.auditDetail.intent || intentFor(stored.steps),
    steps: stored.steps,
    waves: stored.waves,
    persistence: {
      saved: true,
      retrieved_from: "supabase",
      verified_by_retrieval: true,
      tables: [TABLES.plans, TABLES.steps, TABLES.audit],
      waves_source: stored.wavesSource,
      audit_event: stored.audit?.event || null,
      audit_id: stored.audit?.id || null,
    },
    dispatch_enabled: false,
    payment_enabled: false,
    external_model_connected: false,
    note: "Persisted plan only. No provider dispatch, no confirmation, " +
      "no charge until authorized agreements exist.",
    elapsed_ms: Date.now() - started,
    ...extra,
  };
}

async function orchestrate(
  req: Request,
  body: Record<string, unknown>,
  started: number,
): Promise<Response> {
  const user = await requireUser(req);
  if (typeof body.query !== "string" || !body.query.trim()) {
    return fail(req, 400, "query_required");
  }
  const query = body.query.trim();
  if (query.length > MAX_QUERY_CHARS) {
    return fail(req, 400, "query_too_long");
  }

  const idempotencyKey = await idempotencyKeyFor(body, user.id, query);
  let plan = await findPlanByIdempotency(user.id, idempotencyKey);
  let duplicate = Boolean(plan);

  if (plan && normalizeQuery(plan.request) !== normalizeQuery(query)) {
    return fail(req, 409, "idempotency_conflict");
  }

  if (!plan) {
    const planId = crypto.randomUUID();
    try {
      const inserted = rows<PlanRow>(await db(TABLES.plans, "POST", {
        id: planId,
        user_id: user.id,
        request: query,
        status: "new",
        idempotency_key: idempotencyKey,
      }));
      plan = inserted[0] || null;
      if (!plan) throw new ApiError(502, "persistence_verification_failed");
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 409) throw error;
      // A concurrent request with the same idempotency key won the
      // insert. Retrieve that plan; do not create a second one.
      plan = await findPlanByIdempotency(user.id, idempotencyKey);
      duplicate = true;
      if (!plan) throw error;
      if (normalizeQuery(plan.request) !== normalizeQuery(query)) {
        return fail(req, 409, "idempotency_conflict");
      }
    }
  }

  // Generate from the stored request on an idempotent retry so a
  // partial earlier write is completed with the same step graph.
  const generated = planFor(plan.request);
  const stored = await ensurePersistedPlan(user.id, plan, generated);
  return json(
    req,
    storedPlanResponse(stored, started, {
      duplicate,
      idempotency_key: idempotencyKey,
    }),
    duplicate ? 200 : 201,
  );
}

async function getPlan(
  req: Request,
  body: Record<string, unknown>,
  started: number,
): Promise<Response> {
  const user = await requireUser(req);
  const planId = body.plan_id ?? body.planId;
  if (typeof planId !== "string" || !isUuid(planId)) {
    return fail(req, 400, "invalid_plan_id");
  }
  const stored = await fetchStoredPlan(user.id, planId);
  if (!stored) return fail(req, 404, "plan_not_found");
  return json(req, storedPlanResponse(stored, started));
}

export async function handler(req: Request): Promise<Response> {
  const started = Date.now();
  const origin = req.headers.get("origin") || "";
  if (origin && !allowedOrigins().includes(origin)) {
    return fail(req, 403, "origin_not_allowed");
  }
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  }
  if (req.method !== "POST") {
    return fail(req, 405, "method_not_allowed");
  }

  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
      return fail(req, 413, "body_too_large");
    }
    let body: unknown = {};
    try {
      body = JSON.parse(raw || "{}");
    } catch {
      return fail(req, 400, "bad_json");
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return fail(req, 400, "invalid_body");
    }
    const record = body as Record<string, unknown>;
    const task = typeof record.task === "string" ? record.task : "health";

    if (task === "health") {
      const configured = persistenceConfigured();
      return json(req, {
        success: true,
        version: SERVER_VERSION,
        capabilities: {
          orchestrate: configured,
          get_plan: configured,
          persistence: configured,
          workflow: true,
          providerMatcher: true,
          priceEngine: "real_prices_only",
          personalAgent: true,
          dashboard: true,
          dispatch: false,
          payment: false,
          externalModel: false,
        },
        persistence_configured: persistenceConfigured(),
        auth_required_for_plans: true,
        tables: [TABLES.plans, TABLES.steps, TABLES.audit],
        elapsed_ms: Date.now() - started,
      });
    }
    if (task === "orchestrate") return await orchestrate(req, record, started);
    if (task === "get_plan") return await getPlan(req, record, started);
    return fail(req, 400, "unknown_task");
  } catch (error) {
    if (error instanceof ApiError) {
      return fail(req, error.status, error.code, {
        ...(error.dbCode ? { database_code: error.dbCode } : {}),
        persistence: { saved: false },
      });
    }
    console.error("do-it-orchestrator internal error", error);
    return fail(req, 500, "internal_error", {
      persistence: { saved: false },
    });
  }
}

const runtime = globalThis as any;
if (runtime.Deno?.serve) runtime.Deno.serve(handler);
