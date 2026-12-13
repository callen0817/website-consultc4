/**
 * Sends outreach that C4 has already approved (status READY_TO_SEND) via Resend.
 * Staff JWT or verified cron. Automatic decisions alone never authorize scheduled delivery.
 * Body: { ids: string[] }  (max 50 per call)
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const RESEND_URL = "https://api.resend.com";
const FROM = "Chris Cocca — C4 Consulting <chris@consultc4.com>";
const REPLY_TO = "chris@consultc4.com";
const PRICE = /\$\s?\d|\bUSD\b|per\s+(square\s+foot|sf)\b/i;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  try {
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    if (!RESEND_API_KEY) return json({ error: "Email sending is not configured" }, 500);

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });
    const cronTok = req.headers.get("x-c4-cron-token");
    if (cronTok) {
      const { data: okTok } = await admin.rpc("verify_acquisition_cron_token", { _token: cronTok });
      if (!okTok) return json({ error: "Unauthorized" }, 401);
    } else {
      const token = (req.headers.get("authorization") ?? "").replace("Bearer ", "");
      const { data: u } = await admin.auth.getUser(token);
      if (!u?.user) return json({ error: "Unauthorized" }, 401);
      const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", u.user.id);
      if (!(roles ?? []).some((r: any) => r.role === "admin" || r.role === "staff")) return json({ error: "Forbidden" }, 403);
    }

    const body = await req.json().catch(() => ({}));
    const ids: string[] = Array.isArray(body.ids) ? body.ids.filter((x: unknown) => typeof x === "string").slice(0, 50) : [];
    if (!ids.length) return json({ error: "ids required" }, 400);

    const { data: rows, error } = await admin
      .from("opportunities")
      .select("id,email,outreach_status,outreach_subject,outreach_body,outreach_sent_at,is_demo,contact_approved_at,outreach_approved_at,archived_at,promoted_lead_id")
      .in("id", ids);
    if (error) return json({ error: error.message }, 500);

    const results: { id: string; status: "sent" | "skipped" | "failed"; reason?: string }[] = [];
    const recipientClaims = new Set<string>();
    for (const r of rows ?? []) {
      const skip = (reason: string) => results.push({ id: r.id, status: "skipped", reason });
      if (r.outreach_status !== "READY_TO_SEND") { skip("not approved"); continue; }
      if (r.archived_at || r.promoted_lead_id) { skip("inactive opportunity"); continue; }
      if (cronTok && !r.outreach_approved_at) { skip("scheduled outreach requires staff approval"); continue; }
      if (r.outreach_sent_at) { skip("already sent"); continue; }
      if (r.is_demo) { skip("demo record"); continue; }
      if (!r.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) { skip("no valid email"); continue; }
      if (!r.contact_approved_at) { skip("contact not approved by C4"); continue; }
      if (!r.outreach_subject?.trim() || !r.outreach_body?.trim()) { skip("empty draft"); continue; }
      if (PRICE.test(r.outreach_subject) || PRICE.test(r.outreach_body)) { skip("draft contains pricing"); continue; }
      if (/localhost|lovable\.app|127\.0\.0\.1/i.test(r.outreach_body)) { skip("draft links to a non-production address"); continue; }
      const recipient = r.email.trim().toLowerCase();
      if (recipientClaims.has(recipient)) { skip("recipient already included in this send"); continue; }
      const { count: priorRecipientSends, error: priorError } = await admin.from("opportunities").select("id", { count: "exact", head: true })
        .ilike("email", recipient).not("outreach_sent_at", "is", null).neq("id", r.id);
      if (priorError) { skip("recipient history unavailable"); continue; }
      if ((priorRecipientSends ?? 0) > 0) { skip("recipient already emailed by C4 outreach"); continue; }
      // Opt-outs and the original recipient survive edits to project contacts.
      // Both manual and scheduled delivery fail closed on a lookup failure.
      const { data: allowed, error: suppressionError } = await admin.rpc("outreach_address_allowed", { _recipient: recipient });
      if (suppressionError || typeof allowed !== "boolean") { skip("recipient history unavailable"); continue; }
      if (!allowed) { skip("recipient opted out or previously contacted"); continue; }
      recipientClaims.add(recipient);

      const res = await fetch(`${RESEND_URL}/emails`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${RESEND_API_KEY}`,
          "Idempotency-Key": `c4-outreach-${r.id}`,
        },
        body: JSON.stringify({ from: FROM, to: [r.email], reply_to: REPLY_TO, subject: r.outreach_subject, text: r.outreach_body }),
      });
      const text = await res.text();
      const now = new Date().toISOString();
      if (!res.ok) {
        console.error(`Resend failed [${res.status}]: ${text}`);
        await admin.from("opportunities").update({ outreach_send_error: `[${res.status}] ${text}`.slice(0, 500) }).eq("id", r.id);
        results.push({ id: r.id, status: "failed", reason: `[${res.status}] ${text}`.slice(0, 200) });
        continue;
      }
      let sendId: string | null = null;
      try { sendId = JSON.parse(text).id ?? null; } catch { /* ignore */ }
      await admin.from("opportunities").update({
        outreach_status: "SENT", outreach_sent_at: now, outreach_send_id: sendId,
        outreach_send_error: null, last_activity_at: now,
      }).eq("id", r.id);
      results.push({ id: r.id, status: "sent" });
    }
    const count = (s: string) => results.filter((x) => x.status === s).length;
    return json({ sent: count("sent"), skipped: count("skipped"), failed: count("failed"), results });
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
