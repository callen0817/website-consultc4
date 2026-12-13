/**
 * Private daily highlights email to C4 (deterministic, no AI).
 * Auth: x-c4-cron-token (scheduler) or staff JWT (manual "send now").
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-c4-cron-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";
const TO = "chris@consultc4.com";
const FROM = "C4 Daily <notifications@consultc4.com>";
const SITE = "https://consultc4.lovable.app";
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!LOVABLE_API_KEY || !RESEND_API_KEY) return json({ error: "Email sending is not configured" }, 500);
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });

    let ok = false;
    const cron = req.headers.get("x-c4-cron-token");
    if (cron) ok = (await admin.rpc("verify_acquisition_cron_token", { _token: cron })).data === true;
    const auth = req.headers.get("authorization") ?? "";
    if (!ok && auth.startsWith("Bearer ")) {
      const { data: u } = await admin.auth.getUser(auth.slice(7));
      if (u?.user) {
        const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", u.user.id);
        ok = (roles ?? []).some((r: any) => r.role === "admin" || r.role === "staff");
      }
    }
    if (!ok) return json({ error: "Unauthorized" }, 401);

    const since = new Date(Date.now() - 24 * 3600e3).toISOString();
    const soon = new Date(Date.now() + 7 * 24 * 3600e3).toISOString().slice(0, 10);

    const [newOpps, toReview, dueSoon, sent, leads, proposals, runs] = await Promise.all([
      admin.from("opportunities").select("id,company,title,priority,city", { count: "exact" })
        .gte("created_at", since).eq("is_demo", false).order("priority_score", { ascending: false, nullsFirst: false }).limit(10),
      admin.from("opportunities").select("id", { count: "exact", head: true }).eq("outreach_status", "READY_TO_SEND").eq("is_demo", false).is("archived_at", null).is("outreach_sent_at", null).is("promoted_lead_id", null),
      admin.from("opportunities").select("id,company,title,response_deadline")
        .not("response_deadline", "is", null).lte("response_deadline", soon)
        .gte("response_deadline", new Date().toISOString().slice(0, 10)).order("response_deadline").limit(10),
      admin.from("opportunities").select("id", { count: "exact", head: true }).gte("outreach_sent_at", since),
      admin.from("leads").select("*").gte("created_at", since).limit(20),
      admin.from("proposal_records").select("*").gte("updated_at", since).limit(20),
      admin.from("acquisition_runs").select("source_slug,step,status,error_text,records_created,started_at")
        .gte("started_at", since).order("started_at", { ascending: false }).limit(200),
    ]);

    const runRows = runs.data ?? [];
    const failures = runRows.filter((r: any) => r.status && r.status !== "SUCCESS" && r.source_slug);
    const checked = runRows.some((r: any) => r.step === "SWEEP");
    const realLeads = (leads.data ?? []).filter((l: any) => !l.is_test && !l.archived_at);

    // Contact research: summed from today's queue runs + current queue states. Deterministic.
    const contactRuns = runRows.filter((r: any) => r.step === "CONTACTS");
    const { data: cRuns } = await admin.from("acquisition_runs").select("detail").eq("step", "CONTACTS").gte("started_at", since);
    const qCount = async (s: string) => (await admin.from("contact_queue").select("opportunity_id", { count: "exact", head: true }).eq("state", s)).count ?? 0;
    const sum = (k: string) => (cRuns ?? []).reduce((a: number, r: any) => a + Number(r.detail?.[k] ?? 0), 0);
    const { count: companyMailboxes } = await admin.from("contact_candidates").select("id", { count: "exact", head: true }).eq("email_kind", "GENERAL").eq("review_status", "PENDING");
    const contact = { researched: sum("researched"), found: sum("contacts_found"), verified: sum("verified"),
      awaiting: await qCount("AWAITING_REVIEW"), general: companyMailboxes ?? 0, noParticipant: await qCount("NO_PARTICIPANT"), waiting: await qCount("WAITING_CREDITS"), runs: contactRuns.length };

    const li = (items: string[]) => items.length ? `<ul>${items.join("")}</ul>` : `<p style="color:#777">None.</p>`;
    const section = (t: string, inner: string) =>
      `<h2 style="font-family:Georgia,serif;font-weight:400;font-size:20px;margin:28px 0 8px;border-top:1px solid #ddd;padding-top:16px">${t}</h2>${inner}`;

    const html = `<div style="font-family:Arial,sans-serif;color:#111;max-width:640px;margin:auto;padding:24px">
<p style="letter-spacing:.12em;font-size:11px;color:#9a7b3c;text-transform:uppercase">C4 Consulting · Daily highlights</p>
<h1 style="font-family:Georgia,serif;font-weight:400;font-size:28px;margin:4px 0">${new Date().toDateString()}</h1>
<p>Daily check: <b>${checked ? "Yes — ran in the last 24 hours" : "No sweep recorded in the last 24 hours"}</b>${failures.length ? ` · ${failures.length} source issue(s)` : ""}</p>
${section(`New opportunities (${newOpps.count ?? 0})`, li((newOpps.data ?? []).map((o: any) =>
  `<li><a href="${SITE}/admin/opportunities/${o.id}">${esc(o.company ?? o.title)}</a> — ${esc(o.priority ?? "")} ${o.city ? "· " + esc(o.city) : ""}</li>`)))}
${section("Needs your response", `<p>${toReview.count ?? 0} project(s) ready to send — <a href="${SITE}/admin/outreach">open outreach</a></p>` +
  li((dueSoon.data ?? []).map((o: any) => `<li>${esc(o.company ?? o.title)} — due ${esc(o.response_deadline)}</li>`)))}
${section(`New inbound leads (${realLeads.length})`, li(realLeads.map((l: any) =>
  `<li><a href="${SITE}/admin/leads/${l.id}">${esc(l.name ?? l.company ?? l.email ?? "Lead")}</a></li>`)))}
${section(`Proposals that moved (${(proposals.data ?? []).length})`, li((proposals.data ?? []).map((p: any) =>
  `<li>${esc(p.proposal_number ?? "Proposal")} — ${esc(p.status ?? p.state ?? "updated")}</li>`)))}
${section("Outreach sent (24h)", `<p>${sent.count ?? 0} message(s)</p>`)}
${section("Contact research", `<ul><li>${contact.researched} researched</li><li>${contact.found} contacts found</li><li>${contact.verified} verified named emails</li><li>${contact.general} general company mailboxes</li><li>${contact.awaiting} awaiting your review — <a href="${SITE}/admin/contacts">open contacts</a></li><li>${contact.noParticipant} no participant available</li><li>${contact.waiting} waiting for free credits</li></ul>`)}
${section("Source issues", li(failures.slice(0, 10).map((f: any) => `<li>${esc(f.source_slug)} — ${esc(f.status)}${f.error_text ? ": " + esc(String(f.error_text).slice(0, 120)) : ""}</li>`)))}
<p style="margin-top:28px"><a href="${SITE}/admin/queue">Open the work queue →</a></p></div>`;

    const res = await fetch(`${GATEWAY_URL}/emails`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${LOVABLE_API_KEY}`, "X-Connection-Api-Key": RESEND_API_KEY },
      body: JSON.stringify({
        from: FROM,
        to: [TO],
        subject: `C4 Daily Brief — ${new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" })}`,
        html,
        text: html.replace(/<li>/g, "- ").replace(/<\/(h1|h2|p|li)>/g, "\n").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/\n{3,}/g, "\n\n").trim(),
      }),
    });
    const text = await res.text();
    if (!res.ok) {
      console.error(`Resend failed [${res.status}]: ${text}`);
      return json({ error: "Provider request failed", status: res.status, details: text }, res.status);
    }
    return json({ ok: true, provider: JSON.parse(text) });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
