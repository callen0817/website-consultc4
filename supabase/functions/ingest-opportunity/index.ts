/**
 * Authenticated opportunity ingestion endpoint for n8n (or any orchestrator).
 *
 * There is NO unauthenticated write path: every request must carry
 * `x-c4-ingest-token` matching the OPPORTUNITY_INGEST_TOKEN secret.
 *
 * Payload (single object or { opportunities: [...] }):
 * {
 *   "company": "Ocean Drive Hospitality Group",       // required unless address is present
 *   "organization_type": "hotel-group",
 *   "website": "https://…",
 *   "project": "1200 Collins Hotel",
 *   "address": "1200 Collins Ave", "city": "Miami", "state": "FL", "country": "USA",
 *   "contact_name": "Dana Reyes", "contact_title": "Project Architect",
 *   "email": "dana@…", "phone": "+1…",
 *   "source": "Municipal permit open data",           // required
 *   "source_url": "https://…", "source_record_id": "BLD-2026-0113",
 *   "trigger": "Hotel renovation — guestroom renovation",
 *   "trigger_date": "2026-01-13",
 *   "square_feet": 60000, "acres": null,
 *   "notes": "…", "existing_client": false, "is_demo": false
 * }
 *
 * Behaviour: deduplicates on source record id → property address → company.
 * A repeat signal enriches the existing opportunity and is appended as evidence.
 * Records land as NOT_RESEARCHED and are scored / drafted in the admin hub, so no
 * outreach is ever produced or sent by this endpoint.
 */
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-c4-ingest-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const normalizeCompany = (name: string) =>
  name
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/\b(llc|l\.l\.c|inc|incorporated|corp|corporation|co|company|ltd|limited|lp|llp|plc|group|holdings|the)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, "-");

const STREET: Record<string, string> = {
  street: "st", str: "st", avenue: "ave", av: "ave", boulevard: "blvd", road: "rd", drive: "dr",
  lane: "ln", court: "ct", place: "pl", terrace: "ter", parkway: "pkwy", highway: "hwy",
  north: "n", south: "s", east: "e", west: "w", suite: "", ste: "", unit: "", floor: "", fl: "",
};

const normalizeAddress = (address: string, city: string, state: string) =>
  `${address} ${city} ${state}`
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .map((t) => (t in STREET ? STREET[t] : t))
    .filter(Boolean)
    .join("-");

function dedupeKey(r: Record<string, any>) {
  if (r.source_record_id && r.source) {
    return `rec:${normalizeCompany(String(r.source))}:${String(r.source_record_id).toLowerCase().replace(/[^a-z0-9]+/g, "")}`;
  }
  if (r.address) return `prop:${normalizeAddress(String(r.address), String(r.city ?? ""), String(r.state ?? ""))}`;
  return `acct:${normalizeCompany(String(r.company ?? ""))}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const expected = Deno.env.get("OPPORTUNITY_INGEST_TOKEN");
  if (!expected) return json({ error: "Ingestion token not configured" }, 500);
  if (req.headers.get("x-c4-ingest-token") !== expected) return json({ error: "Unauthorized" }, 401);

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const items: Record<string, any>[] = Array.isArray(payload)
    ? payload
    : Array.isArray((payload as any)?.opportunities)
      ? (payload as any).opportunities
      : [payload as Record<string, any>];

  if (items.length === 0 || items.length > 200) return json({ error: "Send between 1 and 200 records" }, 400);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const results: Record<string, unknown>[] = [];

  for (const raw of items) {
    const company = String(raw.company ?? "").trim();
    const address = String(raw.address ?? "").trim();
    const source = String(raw.source ?? "").trim();
    if ((!company && !address) || !source) {
      results.push({ status: "rejected", reason: "company or address, and source, are required", company: company || null });
      continue;
    }

    const key = dedupeKey(raw);
    const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? v : null);

    const record = {
      title: String(raw.project ?? address ?? company),
      stage: "DISCOVERED",
      kind: raw.kind === "ACCOUNT" ? "ACCOUNT" : "PROJECT",
      company: company || address,
      organization_type: raw.organization_type ?? null,
      website: raw.website ?? null,
      property_name: raw.project ?? null,
      address: address || null,
      city: raw.city ?? null,
      state: raw.state ?? null,
      country: raw.country ?? null,
      contact_name: raw.contact_name ?? null,
      contact_title: raw.contact_title ?? null,
      email: raw.email ?? null,
      phone: raw.phone ?? null,
      source,
      source_url: raw.source_url ?? null,
      trigger: raw.trigger ?? null,
      trigger_date: raw.trigger_date ?? null,
      square_feet: num(raw.square_feet),
      acres: num(raw.acres),
      notes: raw.notes ?? null,
      detail: raw.trigger ?? null,
      existing_client: raw.existing_client === true,
      is_demo: raw.is_demo === true,
      dedupe_key: key,
      outreach_status: "NOT_RESEARCHED",
      last_activity_at: new Date().toISOString(),
    };

    const { data: existing } = await supabase
      .from("opportunities")
      .select("id,signal_count,email,phone,contact_name,contact_title,outreach_status")
      .eq("dedupe_key", key)
      .maybeSingle();

    let id: string;
    let action: string;

    if (existing) {
      const patch: Record<string, unknown> = {
        signal_count: (existing.signal_count ?? 1) + 1,
        last_activity_at: record.last_activity_at,
        trigger: record.trigger,
        trigger_date: record.trigger_date,
        source: record.source,
        source_url: record.source_url,
      };
      for (const field of ["contact_name", "contact_title", "email", "phone", "square_feet", "acres", "website", "property_name", "organization_type", "notes"]) {
        if (["contact_name", "contact_title", "email", "phone"].includes(field)
          && (existing[field] || !["NOT_RESEARCHED", "APPROVED"].includes(existing.outreach_status))) continue;
        const value = (record as Record<string, unknown>)[field];
        if (value !== null && value !== undefined && value !== "") patch[field] = value;
      }
      const { error } = await supabase.from("opportunities").update(patch).eq("id", existing.id).eq("outreach_status", existing.outreach_status);
      if (error) {
        results.push({ status: "error", reason: error.message, dedupe_key: key });
        continue;
      }
      id = existing.id;
      action = "enriched";
    } else {
      const { data, error } = await supabase.from("opportunities").insert(record).select("id").single();
      if (error) {
        results.push({ status: "error", reason: error.message, dedupe_key: key });
        continue;
      }
      id = data.id;
      action = "created";
    }

    await supabase.from("opportunity_signals").insert({
      opportunity_id: id,
      source,
      source_url: raw.source_url ?? null,
      source_record_id: raw.source_record_id ?? null,
      trigger: raw.trigger ?? null,
      trigger_date: raw.trigger_date ?? null,
      summary: raw.notes ?? null,
      metadata: { square_feet: record.square_feet, acres: record.acres, ingested_via: "n8n" },
      is_demo: record.is_demo,
    });

    results.push({ status: action, id, dedupe_key: key, company: record.company });
  }

  return json({ received: items.length, results });
});
