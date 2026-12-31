// C4 public lead submission.
//
// The public site can no longer write to `leads` directly. This function is the
// single public entry point: it validates input, applies lightweight free spam
// protection (honeypot, throttling, field-length limits), derives the INTERNAL
// cost / margin picture server-side, and writes the lead with the service role.
//
// It never returns internal cost, margin or contractor data to the caller.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.58.0";
import { prepareQuote } from "../_shared/project-site.mjs";
import { computeInternalEconomics } from "../_shared/internal-economics.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

/** Field length ceilings — server-side validation, not just UI hints. */
const LIMITS: Record<string, number> = {
  client_name: 120,
  company_name: 160,
  email: 180,
  phone: 40,
  notes: 2000,
  address: 240,
  city: 120,
  state: 120,
  country: 120,
  timeline: 80,
  has_existing_data: 40,
  project_type: 40,
  recommended_method: 160,
  recommended_equipment: 160,
  pricing_mode: 40,
  pricing_formula: 1200,
  lead_source: 120,
  campaign: 160,
  campaign_slug: 120,
  campaign_id: 120,
  landing_variant: 120,
  landing_page: 300,
  utm_source: 160,
  utm_medium: 160,
  utm_campaign: 200,
  utm_content: 200,
  utm_term: 200,
  referrer: 400,
  session_id: 80,
  priority: 20,
  service_interest: 40,
};

/** Columns the public form is allowed to set. Anything else is ignored. */
const ALLOWED = new Set([
  "client_name", "company_name", "email", "phone", "notes", "existing_client",
  "project_type", "deliverables", "size_value", "size_unit", "size_unknown",
  "address", "city", "state", "country", "timeline", "target_date",
  "has_existing_data", "existing_formats", "answers",
  "recommended_method", "recommended_equipment", "recommendation_reasons",
  "recommended_deliverables", "cross_sell",
  "estimate_low", "estimate_high", "estimate_breakdown", "location_review_required",
  "pricing_mode", "pricing_geo_minimum", "pricing_production", "pricing_processing",
  "pricing_calculated", "pricing_formula", "pricing_review_flags",
  "priority", "priority_score", "priority_reasons",
  "session_id", "lead_source", "campaign", "campaign_slug", "campaign_id",
  "landing_variant", "landing_page",
  "utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "referrer",
  "service_interest",
]);

/** Account-level programs: consultative sale, never auto-priced. */
const PROGRAMS: Record<string, string> = {
  PORTFOLIO_CAPTURE: "Portfolio Capture is an account-level engagement — call to discuss program scope. No automatic proposal.",
  PROGRESS_CAPTURE: "Progress Capture needs a schedule and scope discussion — call before any proposal.",
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

// Per-instance throttle bucket (best-effort, free, no infrastructure).
const bucket = new Map<string, number[]>();
const MAX_PER_WINDOW = 5;
const WINDOW_MS = 10 * 60 * 1000;

function throttled(key: string) {
  const now = Date.now();
  const hits = (bucket.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  hits.push(now);
  bucket.set(key, hits);
  return hits.length > MAX_PER_WINDOW;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let body: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 60_000) return json({ error: "Submission too large." }, 413);
    body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  // 1. honeypot — bots fill hidden fields, humans never see them.
  if (typeof body.honeypot === "string" && body.honeypot.trim().length > 0) {
    return json({ ok: true, reference: null });
  }

  const lead = (body.lead ?? {}) as Record<string, unknown>;
  let ctx = (body.pricingContext ?? {}) as Record<string, unknown>;

  // 2. whitelist + length limits + basic validation
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(lead)) {
    if (!ALLOWED.has(k)) continue;
    if (typeof v === "string") {
      const max = LIMITS[k] ?? 300;
      if (v.length > max) return json({ ok: false, error: `The ${k.replace(/_/g, " ")} field is too long.` });
      clean[k] = v.trim() === "" ? null : v.trim();
    } else {
      clean[k] = v;
    }
  }

  const name = typeof clean.client_name === "string" ? clean.client_name : "";
  const email = typeof clean.email === "string" ? clean.email : "";
  if (!name) return json({ ok: false, error: "Please enter your name." });
  if (!EMAIL_RE.test(email)) return json({ ok: false, error: "Please enter a valid email address." });

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown";
  if (throttled(ip) || throttled(email.toLowerCase())) {
    return json({ ok: false, error: "Too many submissions. Please try again in a few minutes." });
  }

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  // 3. persistent throttle — same email cannot flood across function instances.
  const since = new Date(Date.now() - WINDOW_MS).toISOString();
  const { count } = await supabase
    .from("leads")
    .select("id", { count: "exact", head: true })
    .eq("email", email)
    .gte("created_at", since);
  if ((count ?? 0) >= MAX_PER_WINDOW) {
    return json({ ok: false, error: "Too many submissions. Please try again in a few minutes." });
  }

  if (body.projectRequest) {
    const request = body.projectRequest as Record<string, unknown>;
    if (!request || request.name !== name || request.email !== email ||
        typeof request.address !== "string" || (request.notes != null && (typeof request.notes !== "string" || request.notes.length > 2000)))
      return json({error:"Check your project and contact details."},400);
    try {
      const { calculated, context } = await prepareQuote(request,Deno.env.get("C4_ROUTING_URL"));
      // Never trust submitted totals, city coordinates or a client-selected office.
      const attribution = new Set(["utm_source","utm_medium","utm_campaign","utm_content","utm_term",
        "landing_page","landing_variant","campaign","campaign_id","campaign_slug","session_id","referrer"]);
      for (const key of Object.keys(clean)) {
        if (!attribution.has(key) || typeof clean[key] !== "string") delete clean[key];
      }
      Object.assign(clean, calculated);
      ctx = context;
    } catch (e) {
      return json({error: e instanceof Error ? e.message : "Review your project details."},422);
    }
  } else if (clean.pricing_mode === "PROJECT_STUDIO") {
    return json({error:"Missing project details."},400);
  }

  // 4. internal economics — derived here, never in the browser.
  const internal = computeInternalEconomics({
    mode: String(ctx.mode ?? clean.pricing_mode ?? "CUSTOM_REVIEW"),
    market: (ctx.market as string | null) ?? null,
    techPresent: Boolean(ctx.techPresent),
    sf: (ctx.sf as number | null) ?? null,
    acres: (ctx.acres as number | null) ?? null,
    sizeUnit: (ctx.sizeUnit as string | null) ?? null,
    production: Number(clean.pricing_production ?? 0),
    low: (clean.estimate_low as number | null) ?? null,
    high: (clean.estimate_high as number | null) ?? null,
  });

  const program = typeof clean.service_interest === "string" ? PROGRAMS[clean.service_interest] : undefined;
  if (typeof clean.service_interest === "string" && !program) clean.service_interest = null;
  if (program) {
    // Programs never carry a public or automatic price.
    for (const k of ["estimate_low", "estimate_high", "pricing_calculated"]) clean[k] = null;
    clean.pricing_mode = "CUSTOM_REVIEW";
    clean.next_action = "CALL";
    clean.next_action_reason = program;
  }

  const now = new Date().toISOString();
  const reference = `C4-${now.slice(2, 4)}${now.slice(5, 7)}-${crypto
    .randomUUID()
    .replace(/-/g, "")
    .slice(0, 5)
    .toUpperCase()}`;

  const projectId = body.projectRequest ? crypto.randomUUID() : null;
  const { error } = await supabase.from("leads").insert({
    ...clean, ...(projectId ? {id:projectId} : {}),
    reference,
    status: "NEW",
    internal_travel_cost: internal.travelCost,
    internal_bim_cost: internal.bimCost,
    internal_processing_hours: internal.processingHours,
    internal_gross_margin: internal.grossMargin,
  });

  if (error) {
    console.error("lead insert failed", error.message);
    return json({ ok: false, error: "We couldn't save your project. Please try again." });
  }

  if (projectId) {
    let assigned = false, terms: string | undefined;
    // The intake already succeeded. Optional access/terms failures must never cause duplicate submissions.
    try {
      const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
      if (token) {
        const {data:{user}}=await supabase.auth.getUser(token);
        if (user?.email_confirmed_at && user.email?.toLowerCase() === email.toLowerCase()) {
          const grant=await supabase.from("client_project_access").insert({
            lead_id:projectId,member_id:user.id,granted_email:email.toLowerCase(),granted_by:user.id
          });
          assigned=!grant.error;
        }
      }
    } catch { /* Staff can assign the verified account from Lead Detail. */ }
    try {
      const legal=await supabase.from("legal_templates").select("body").eq("locked",true)
        .eq("is_active",true).order("created_at",{ascending:false}).limit(1).maybeSingle();
      if (legal.data?.body) terms=legal.data.body;
    } catch { /* Use the draft footer if no approved copy is available. */ }
    return json({ok:true,reference,assigned,terms});
  }
  return json({ ok: true, reference });
});
