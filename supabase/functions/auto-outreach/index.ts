/**
 * Automatic outreach: approving an opportunity (READY_TO_SEND) is the only human step.
 * 1. Writes any missing sales draft.  2. Attaches the best researched email contact automatically.
 * 3. Sends up to DAILY_CAP approved emails per day (domain warm-up) through send-outreach,
 *    which keeps the pricing, demo, duplicate-recipient and already-sent guards.
 * Auth: x-c4-cron-token or staff JWT.
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const SENDABLE = ["VERIFIED", "PUBLIC_VERIFIED", "INFERRED_VERIFIED", "PUBLIC_UNVERIFIED"];
const RANK: Record<string, number> = { VERIFIED: 0, PUBLIC_VERIFIED: 1, INFERRED_VERIFIED: 2, PUBLIC_UNVERIFIED: 3 };
const DAILY_CAP = 25;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  const url = Deno.env.get("SUPABASE_URL")!;
  const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  let tok = req.headers.get("x-c4-cron-token");
  if (tok) {
    const { data } = await db.rpc("verify_acquisition_cron_token", { _token: tok });
    if (!data) return json({ error: "Unauthorized" }, 401);
  } else {
    const { data: u } = await db.auth.getUser((req.headers.get("authorization") ?? "").replace("Bearer ", ""));
    if (!u?.user) return json({ error: "Unauthorized" }, 401);
    const { data: r } = await db.from("user_roles").select("role").eq("user_id", u.user.id);
    if (!(r ?? []).some((x: any) => ["admin", "staff"].includes(x.role))) return json({ error: "Forbidden" }, 403);
    const { data: t } = await db.from("internal_tokens").select("token").eq("name", "acquisition_cron").single();
    tok = t?.token ?? null;
  }
  const body = await req.json().catch(() => ({}));
  const sendLimit = Math.max(0, Math.min(Number(body.sendLimit ?? DAILY_CAP), 50));
  const call = async (fn: string, payload: unknown) => {
    const res = await fetch(`${url}/functions/v1/${fn}`, { method: "POST", headers: { "Content-Type": "application/json", "x-c4-cron-token": tok! }, body: JSON.stringify(payload) });
    return res.ok ? await res.json() : { error: `[${res.status}] ${(await res.text()).slice(0, 200)}` };
  };
  const out: any = { drafts: 0, attached: 0, sent: 0, skipped: 0, failed: 0 };

  // 1. Missing drafts (small chunks; the writer times out on large batches).
  for (let i = 0; i < 4; i++) {
    const r = await call("outreach-v3-rollout", { mode: "generate", limit: 25 });
    if (r.error) { out.draftError = r.error; break; }
    out.drafts += Number(r.generated ?? 0);
    if (!r.generated || !r.remaining) break;
  }

  // 2. Auto-attach the best email contact to approved opportunities without one.
  const { data: cands } = await db.from("contact_candidates")
    .select("id,opportunity_id,email,email_kind,person_name,person_title,source_url,result_state,opportunities!inner(outreach_status,contact_approved_at,outreach_sent_at,is_demo)")
    .eq("review_status", "PENDING").not("email", "is", null).in("result_state", SENDABLE)
    .eq("opportunities.outreach_status", "READY_TO_SEND").is("opportunities.contact_approved_at", null).is("opportunities.outreach_sent_at", null).limit(1000);
  const best = new Map<string, any>();
  for (const c of cands ?? []) {
    const p = best.get(c.opportunity_id);
    const score = (x: any) => RANK[x.result_state] * 2 + (x.email_kind === "GENERAL" ? 1 : 0);
    if (!p || score(c) < score(p)) best.set(c.opportunity_id, c);
  }
  const now = new Date().toISOString();
  for (const c of best.values()) {
    const { error } = await db.from("opportunities").update({
      email: c.email, contact_name: c.email_kind === "GENERAL" ? null : c.person_name, contact_title: c.email_kind === "GENERAL" ? "Company contact" : c.person_title,
      contact_source: c.source_url, contact_confidence: c.result_state, contact_approved_at: now, contact_candidate_id: c.id,
    }).eq("id", c.opportunity_id);
    if (error) continue;
    await db.from("contact_candidates").update({ review_status: "APPROVED", reviewed_at: now }).eq("id", c.id);
    out.attached++;
  }

  // 3. Send, capped per UTC day.
  const day = new Date(); day.setUTCHours(0, 0, 0, 0);
  const { count: sentToday } = await db.from("opportunities").select("id", { count: "exact", head: true }).gte("outreach_sent_at", day.toISOString());
  const room = Math.max(0, sendLimit - (sentToday ?? 0));
  out.sentEarlierToday = sentToday ?? 0;
  if (room > 0) {
    const { data: ready } = await db.from("opportunities").select("id")
      .eq("outreach_status", "READY_TO_SEND").eq("is_demo", false).is("outreach_sent_at", null)
      .not("contact_approved_at", "is", null).not("email", "is", null).is("outreach_send_error", null)
      .order("priority_score", { ascending: false, nullsFirst: false }).limit(room);
    if (ready?.length) {
      const r = await call("send-outreach", { ids: ready.map((x) => x.id) });
      if (r.error) out.sendError = r.error; else { out.sent = r.sent; out.skipped = r.skipped; out.failed = r.failed; out.skipReasons = [...new Set((r.results ?? []).filter((x: any) => x.reason).map((x: any) => x.reason))];
        // Park permanently-unsendable records so they don't occupy tomorrow's slots.
        for (const x of r.results ?? []) if (x.status === "skipped") await db.from("opportunities").update({ outreach_send_error: `Auto-send skipped: ${x.reason}` }).eq("id", x.id); }
    }
  }
  return json(out);
});
