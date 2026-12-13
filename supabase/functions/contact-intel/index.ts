/**
 * C4 Contact Intelligence — Phase 1 free-only pilot.
 * Deterministic: no AI, no paid APIs, no sending or project decisions.
 * Modes: select (pick 50 approved projects), run (process next batch), report (metrics).
 * Auth: staff JWT or x-c4-cron-token.
 */
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";

const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const UA = "C4ContactResearch/1.0 (+https://consultc4.com; chris@consultc4.com)";
const ORG = /\b(LLC|L\.L\.C|INC|CORP|CORPORATION|COMPANY|LLP|PLLC|P\.?C\.?|DPC|LTD|GROUP|ARCHITECTS?|ARCHITECTURE|ENGINEERING|ENGINEERS?|CONSTRUCTION|BUILDERS?|DESIGN|STUDIO|ASSOCIATES|PARTNERS|MANAGEMENT|DEVELOPMENT|PROPERTIES|REALTY|SERVICES|CONTRACTING|CONTRACTORS?|ROOFING|ELECTRIC|PLUMBING|MECHANICAL|HOLDINGS|TRUST|CHURCH|UNIVERSITY|SCHOOL|HOSPITAL|AUTHORITY|DEPARTMENT)\b/i;
const JUNK = /^(not applicable|n\/?a|none|unknown|attn.*|self|owner|same|tbd|-+)$/i;
const SUFFIX = /\b(llc|l l c|inc|incorporated|corp|corporation|co|company|ltd|limited|lp|llp|pllc|plc|p c|pc|dpc|ra|aia|pe|the)\b/g;
const GENERIC_LOCAL = /^(info|office|contact|hello|admin|mail|general|inquir(y|ies)|team|studio|sales|marketing|projects?|estimating|preconstruction|bim|vdc|businessdevelopment|reception|press|media)$/i;
const INAPPROPRIATE_LOCAL = /^(billing|accounts?|accounts[-_.]?payable|ap|privacy|legal|abuse|noreply|no[-_.]?reply|support|careers|jobs|hr|webmaster)$/i;
const PARKED = /(domain (is )?for sale|buy this domain|parked free|domain has expired|godaddy\.com\/domains|this domain may be for sale|hugedomains)/i;

const ROLE_TITLES: Record<string, RegExp[]> = {
  architect: [/project architect/i, /architect of record/i, /project manager/i, /\b(bim|vdc)\b/i, /principal|partner|project executive/i],
  contractor: [/project manager/i, /project executive/i, /\b(bim|vdc)\b/i, /preconstruction|estimat/i, /operations/i],
  owner: [/construction/i, /development/i, /facilit/i, /capital projects?/i, /asset|property manag/i],
  engineer: [/project (engineer|manager)/i, /\b(bim|vdc)\b/i, /principal|partner|project executive/i],
};

const norm = (t: string) =>
  (t ?? "").toLowerCase().replace(/&/g, " and ").replace(SUFFIX, " ").replace(/[^a-z0-9]+/g, " ").trim();

function classifyApplicant(name: string): string | null {
  if (/expedit|permit(s|ting)? (service|consult)/i.test(name)) return null;
  if (/architect/i.test(name)) return "architect";
  if (/engineer/i.test(name)) return "engineer";
  if (/construct|build|contract|roofing|electric|plumb|mechanical/i.test(name)) return "contractor";
  if (/design|studio/i.test(name)) return "architect";
  return null;
}

function preferenceFor(o: any): { order: string[]; rule: string } {
  const s = `${o.permit_category ?? ""} ${o.recommended_service ?? ""} ${o.title ?? ""}`.toLowerCase();
  if (/progress|new-construction|new construction|addition/.test(s)) return { order: ["contractor", "owner", "architect"], rule: "CONSTRUCTION / PROGRESS: GC → owner/developer → architect" };
  if (/roof|facade|façade|envelope/.test(s)) return { order: ["owner", "contractor", "architect"], rule: "ROOF / FACADE: owner → contractor → design firm" };
  if (/mep|electric|plumb|mechanical|structural|hvac/.test(s)) return { order: ["engineer", "contractor", "owner"], rule: "MEP / STRUCTURAL: engineering → GC → owner" };
  return { order: ["architect", "owner", "contractor", "engineer"], rule: "DESIGN / RENOVATION / EXISTING CONDITIONS: architect → owner/developer → GC" };
}

type Part = { role: string; name: string; source_field: string | null; source: string | null; isOrg: boolean; singleAsset: boolean };

function participants(rows: any[]): Part[] {
  const out: Part[] = [];
  for (const r of rows) {
    const name = String(r.name ?? "").replace(/\s+/g, " ").trim();
    if (!name || JUNK.test(name) || name.length < 3) continue;
    let role = String(r.role ?? "").toLowerCase();
    if (role === "applicant") { const c = classifyApplicant(name); if (!c) continue; role = c; }
    const isOrg = ORG.test(name);
    out.push({ role, name, source_field: r.source_field, source: r.source, isOrg, singleAsset: isOrg && /^\d/.test(name.trim()) });
  }
  return out;
}

// ---------------- polite fetching ----------------
async function get(url: string, usage: any, key: string, ms = 7000): Promise<{ ok: boolean; status: number; url: string; text: string }> {
  usage.sources[key] = (usage.sources[key] ?? 0) + 1;
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    const r = await fetch(url, { headers: { "User-Agent": UA, Accept: "text/html,application/json" }, redirect: "follow", signal: ctl.signal });
    const text = (await r.text()).slice(0, 400_000);
    clearTimeout(t);
    return { ok: r.ok, status: r.status, url: r.url || url, text };
  } catch {
    return { ok: false, status: 0, url, text: "" };
  }
}

function robotsAllows(robots: string, path: string): boolean {
  let applies = false; const dis: string[] = []; const allow: string[] = [];
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim(); if (!line) continue;
    const [k, ...v] = line.split(":"); const val = v.join(":").trim(); const key = k.toLowerCase();
    if (key === "user-agent") applies = val === "*" || /c4contactresearch/i.test(val);
    else if (applies && key === "disallow" && val) dis.push(val);
    else if (applies && key === "allow" && val) allow.push(val);
  }
  const d = dis.filter((p) => path.startsWith(p)).sort((a, b) => b.length - a.length)[0];
  const a = allow.filter((p) => path.startsWith(p)).sort((a, b) => b.length - a.length)[0];
  return !d || (a ? a.length >= d.length : false);
}

const strip = (html: string) =>
  html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&#64;|&commat;/g, "@").replace(/\s+/g, " ");

function domainCandidates(name: string): string[] {
  const tokens = norm(name).split(" ").filter(Boolean);
  if (!tokens.length) return [];
  const c = new Set<string>();
  c.add(tokens.join("") + ".com");
  if (tokens.length > 1) c.add(tokens.join("-") + ".com");
  const tail = /^(architects?|architecture|engineering|engineers|construction|group|design|studio|associates|builders|contracting|services)$/;
  if (tokens.length > 1 && tail.test(tokens[tokens.length - 1])) c.add(tokens.slice(0, -1).join("") + tokens[tokens.length - 1].slice(0, 4) + ".com");
  return [...c].filter((d) => d.length >= 8 && d.length <= 60).slice(0, 3);
}

async function confirmDomain(name: string, usage: any) {
  const core = norm(name);
  const distinctive = core.split(" ").filter((t) => t.length > 2 && !/^(architects?|architecture|engineering|engineers|construction|group|design|studio|associates|and|services|management)$/.test(t));
  if (!distinctive.length) return { domain: null, tried: [], reason: "company name too generic to confirm a website" };
  const tried: string[] = [];
  for (const d of domainCandidates(name)) {
    tried.push(d);
    const home = await get(`https://${d}/`, usage, "company_website");
    if (!home.ok || !home.text) continue;
    const text = norm(strip(home.text));
    if (PARKED.test(home.text)) continue;
    if (!text.includes(core) && !distinctive.every((t) => text.includes(t))) continue;
    const finalHost = new URL(home.url).hostname.replace(/^www\./, "");
    const rdap = await get(`https://rdap.org/domain/${finalHost}`, usage, "rdap", 6000);
    return { domain: finalHost, tried, home, rdapRegistered: rdap.ok, reason: `site at ${finalHost} shows "${name}"${rdap.ok ? "; domain registration confirmed by RDAP" : ""}` };
  }
  return { domain: null, tried, reason: "no candidate website showed this company name" };
}

const PAGE_HINT = /(contact|team|people|staff|leadership|about|our-firm|firm|who-we-are)/i;

/** A firm must never become a person. ORG words, the firm's own name, or schema.org Organization → not a person. */
const ORG_WORDS = /\b(llc|llp|lp|inc|incorporated|corp|corporation|co|company|architecture|architects?|engineering|engineers?|construction|contracting|development|properties|associates|group|studio|design|partners|consulting|services|management|realty|builders?|plan|office)\b/i;
export function entityKind(candidate: string, orgName: string): "PERSON" | "ORG" | "REVIEW" {
  const c = norm(candidate); const o = norm(orgName);
  if (ORG_WORDS.test(candidate)) return "ORG";
  if (o && (o.includes(c) || c.split(" ").every((t) => o.split(" ").includes(t)))) return "ORG";
  const parts = candidate.trim().split(/\s+/);
  if (parts.length < 2 || parts.length > 4) return "REVIEW";
  return "PERSON";
}

async function crawlCompany(domain: string, home: any, usage: any, orgName = "") {
  const robots = await get(`https://${domain}/robots.txt`, usage, "robots", 5000);
  const rtxt = robots.ok ? robots.text : "";
  const links = new Set<string>();
  for (const m of home.text.matchAll(/href=["']([^"'#]+)["']/gi)) {
    try {
      const u = new URL(m[1], home.url);
      if (u.hostname.replace(/^www\./, "") === domain && PAGE_HINT.test(u.pathname)) links.add(u.origin + u.pathname);
    } catch { /* skip */ }
  }
  for (const p of ["/contact", "/contact-us", "/team", "/about"]) links.add(new URL(p, home.url).toString());
  const pages = [{ url: home.url, html: home.text }];
  for (const l of [...links].slice(0, 5)) {
    const path = new URL(l).pathname;
    if (!robotsAllows(rtxt, path)) { usage.sources.robots_blocked = (usage.sources.robots_blocked ?? 0) + 1; continue; }
    await new Promise((r) => setTimeout(r, 400));
    const p = await get(l, usage, "company_website");
    if (p.ok && p.text) pages.push({ url: p.url, html: p.text });
  }
  const emails: any[] = []; const phones: any[] = []; let form: string | null = null;
  const seen = new Set<string>();
  for (const pg of pages) {
    const text = strip(pg.html);
    const mails = new Set<string>();
    for (const m of pg.html.matchAll(/mailto:([^"'?\s>]+)/gi)) mails.add(decodeURIComponent(m[1]).toLowerCase());
    for (const m of text.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)) mails.add(m[0].toLowerCase());
    for (const e of mails) {
      const host = e.split("@")[1] ?? "";
      if (!(host === domain || host.endsWith("." + domain))) continue; // business domain only
      if (INAPPROPRIATE_LOCAL.test(e.split("@")[0])) continue;
      if (seen.has(e)) continue; seen.add(e);
      const i = text.toLowerCase().indexOf(e);
      const win = i >= 0 ? text.slice(Math.max(0, i - 160), i + 60) : "";
      const nameM = [...win.matchAll(/\b([A-Z][a-z]+(?: [A-Z]\.)? [A-Z][a-zA-Z'-]+)\b/g)].pop();
      const local = e.split("@")[0];
      const cand = GENERIC_LOCAL.test(local) ? null : nameM?.[1] ?? null;
      const kind = cand ? entityKind(cand, orgName) : null;
      emails.push({ email: e, generic: GENERIC_LOCAL.test(local), context: win.trim(), name: kind === "PERSON" ? cand : null, entityReview: kind === "REVIEW" ? cand : null, url: pg.url });
    }
    for (const m of pg.html.matchAll(/tel:([+\d().\s-]{10,20})/gi)) phones.push({ phone: m[1].trim(), url: pg.url });
    if (!phones.length) { const m = text.match(/\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/); if (m && /contact|about/i.test(pg.url)) phones.push({ phone: m[0], url: pg.url }); }
    if (!form && /contact/i.test(pg.url) && /<form[\s\S]*?(<textarea|type=["']email)/i.test(pg.html)) form = pg.url;
  }
  return { emails, phones: phones.slice(0, 3), form, pages: pages.map((p) => p.url), robots: robots.ok };
}

// ---------------- free verification ----------------
/** Free-only verification of a published address. ZeroBounce's free allowance first, so
 *  Hunter credits stay reserved for Email Finder; each provider stops at zero remaining. */
async function verify(email: string, usage: any) {
  const H = Deno.env.get("HUNTER_API_KEY"); const Z = Deno.env.get("ZEROBOUNCE_API_KEY");
  if (Z && usage.zerobounce.remaining == null) {
    const c = await get(`https://api.zerobounce.net/v2/getcredits?api_key=${Z}`, usage, "zerobounce_account");
    try { usage.zerobounce.remaining = Math.max(0, Number(JSON.parse(c.text).Credits ?? 0)); } catch { usage.zerobounce.remaining = 0; }
  }
  if (Z && usage.zerobounce.remaining >= 1) {
    const r = await get(`https://api.zerobounce.net/v2/validate?api_key=${Z}&email=${encodeURIComponent(email)}&ip_address=`, usage, "zerobounce_verify", 20000);
    usage.zerobounce.verify = (usage.zerobounce.verify ?? 0) + 1;
    usage.zerobounce.remaining = Math.max(0, usage.zerobounce.remaining - 1);
    try { const s = JSON.parse(r.text).status; if (s && s !== "unknown") return { provider: "ZeroBounce", result: s }; } catch { /* none */ }
  }
  if (H && usage.hunter.remaining == null) await hunterAccount(usage);
  if (H && (usage.hunter.remaining ?? 0) >= 1) {
    const r = await get(`https://api.hunter.io/v2/email-verifier?email=${encodeURIComponent(email)}&api_key=${H}`, usage, "hunter_verify", 20000);
    usage.hunter.verify = (usage.hunter.verify ?? 0) + 1;
    if (r.status === 429 || r.status === 403 || r.status === 402) { usage.hunter.remaining = 0; if (usage.hunter.shared) usage.hunter.find_remaining = 0; }
    else {
      if (usage.hunter.shared) spendHunter(usage, 0.5); else usage.hunter.remaining = Math.max(0, usage.hunter.remaining - 1);
      try { const s = JSON.parse(r.text).data?.status; if (s) return { provider: "Hunter", result: s }; } catch { /* fall */ }
    }
  }
  return null;
}

/** Reads the free allowance (the account endpoint itself costs nothing). */
async function hunterAccount(usage: any) {
  const H = Deno.env.get("HUNTER_API_KEY");
  if (!H) { usage.hunter.remaining = 0; usage.hunter.find_remaining = 0; return; }
  const a = await get(`https://api.hunter.io/v2/account?api_key=${H}`, usage, "hunter_account");
  try {
    const d = JSON.parse(a.text).data ?? {}; const rq = d.requests ?? {};
    const left = (x: any) => Math.max(0, Number(x?.available ?? 0) - Number(x?.used ?? 0));
    if (rq.credits) { usage.hunter.shared = true; usage.hunter.remaining = usage.hunter.find_remaining = left(rq.credits); }
    else { usage.hunter.shared = false; usage.hunter.find_remaining = left(rq.searches); usage.hunter.remaining = left(rq.verifications); }
    usage.hunter.plan = d.plan_name ?? null; usage.hunter.reset_date = d.reset_date ?? null;
    // Free-only: any non-free plan pauses Hunter entirely so nothing can bill.
    if (d.plan_name && !/free/i.test(d.plan_name)) { usage.hunter.remaining = 0; usage.hunter.find_remaining = 0; usage.hunter.paused_reason = `plan "${d.plan_name}" is not the free plan`; }
  } catch { usage.hunter.remaining = 0; usage.hunter.find_remaining = 0; }
}

const stateFromVerification = (res: string | undefined) => {
  if (!res) return "PUBLIC_UNVERIFIED";
  const s = res.toLowerCase();
  if (s === "valid") return "VERIFIED";
  if (/invalid|disposable|spamtrap|abuse|do_not_mail/.test(s)) return "INVALID";
  return "CATCH_ALL_OR_RISKY";
};

// ---------------- per-opportunity waterfall ----------------
async function processOpportunity(db: any, runId: string, o: any, usage: any, ctx: { queue?: boolean } = {}): Promise<any> {
  const { data: prow } = await db.from("opportunity_participants").select("role,name,source_field,source").eq("opportunity_id", o.id);
  const parts = participants(prow ?? []);
  const pref = preferenceFor(o);
  const evidence: any = { participants: parts, rule: pref.rule, steps: [] as string[] };

  // Existing contact on the opportunity is the strongest evidence — never replace it.
  if (o.email) evidence.steps.push("Existing opportunity email preserved; no external lookup.");

  const orgs = parts.filter((p) => p.isOrg && !p.singleAsset);
  const ordered = pref.order.flatMap((r) => orgs.filter((p) => p.role === r));
  let target = ordered[0] ?? null;
  const namedPeople = parts.filter((p) => !p.isOrg);
  const base = { run_id: runId, opportunity_id: o.id, evidence, observed_at: new Date().toISOString() };

  // Existing C4 project-company links are verified retained evidence and may be
  // stronger than a sparse permit participant row. Reuse them before declaring
  // a record participant-less; never infer a company from proximity or industry.
  let linkedCompany: any = null;
  if (!target && o.intel_project_id) {
    const { data: links } = await db.from("intel_project_companies").select("role,source,source_field,confidence,company_id,intel_companies(*)")
      .eq("project_id", o.intel_project_id).eq("review_required", false).order("confidence", { ascending: false }).limit(10);
    const link = pref.order.map((role) => (links ?? []).find((x: any) => String(x.role).toLowerCase().includes(role))).find(Boolean) ?? links?.[0];
    const c = link?.intel_companies;
    if (c?.canonical_name) {
      linkedCompany = c;
      const rawRole = String(link.role ?? c.company_type ?? "company").toLowerCase();
      const normalizedRole = pref.order.find((role) => rawRole.includes(role)) ?? rawRole;
      target = { role: normalizedRole, name: c.canonical_name, source_field: link.source_field, source: link.source, isOrg: true, singleAsset: false };
      evidence.steps.push(`Reused verified C4 project-company link (${link.source ?? "retained evidence"}).`);
    }
  }

  if (!target) {
    const person = namedPeople.find((p) => pref.order.includes(p.role)) ?? namedPeople[0];
    const skipped = parts.filter((p) => p.singleAsset).map((p) => p.name);
    const { data: ins } = await db.from("contact_candidates").insert({
      ...base, result_state: person ? "CANDIDATE_ONLY" : "NO_CONTACT_FOUND", contactability: ["NO_CONTACT_CHANNEL_FOUND"],
      person_name: person?.name ?? null, project_relationship: person ? `${person.role} of record (permit)` : null,
      target_role: person?.role ?? null, source: "Permit participant record",
      selection_reason: skipped.length ? `Only single-asset owner entities (${skipped.join(", ")}) and/or individuals named; no firm to research.` : "No organization named on the permit evidence.",
      why_this_person: person ? `Named as ${person.role} on the permit (${person.source_field ?? "participant field"}); no firm or business contact published.` : null,
    }).select("id").single();
    return { external: false, candidateId: ins?.id ?? null, state: person ? "CANDIDATE_ONLY" : "NO_CONTACT_FOUND", contactability: ["NO_CONTACT_CHANNEL_FOUND"], email: null };
  }

  const reason = `${pref.rule}. Selected ${target.role} "${target.name}" named on the permit (${target.source_field ?? "participant"}).`;
  const n = norm(target.name);
  // Company reuse: existing C4 company intelligence first.
  let company = linkedCompany;
  if (!company) ({ data: company } = await db.from("intel_companies").select("*").eq("normalized_name", n).maybeSingle());
  if (!company) {
    const { data: al } = await db.from("intel_company_aliases").select("company_id").eq("normalized_alias", n).limit(1);
    if (al?.[0]) ({ data: company } = await db.from("intel_companies").select("*").eq("id", al[0].company_id).maybeSingle());
  }
  if (!company) {
    const { data: created } = await db.from("intel_companies").insert({
      canonical_name: target.name, normalized_name: n, company_type: target.role.toUpperCase(),
      city: o.city, state: o.state, source_confidence: "PERMIT_PARTICIPANT", review_required: false,
    }).select("*").single();
    company = created;
  }
  let reused = !!company?.enriched_at;
  let intel: any = company?.enrichment_detail ?? null;
  if (reused) {
    evidence.steps.push("EXTERNAL LOOKUP AVOIDED — EXISTING COMPANY INTELLIGENCE");
    usage.sources.company_cache_hits = (usage.sources.company_cache_hits ?? 0) + 1;
  } else {
    const conf = await confirmDomain(target.name, usage);
    intel = { domain: conf.domain, domain_reason: conf.reason, tried: conf.tried, emails: [], phones: [], form: null, pages: [] };
    if (conf.domain) Object.assign(intel, await crawlCompany(conf.domain, (conf as any).home, usage, target.name));
    await db.from("intel_companies").update({
      domain: intel.domain, website: intel.domain ? `https://${intel.domain}` : company.website,
      domain_method: intel.domain ? "NAME_DERIVED_CONFIRMED_ON_SITE" : null,
      domain_confirmed_at: intel.domain ? new Date().toISOString() : null,
      contact_form_url: intel.form, phone: company.phone ?? intel.phones?.[0]?.phone ?? null,
      enrichment_status: intel.domain ? "RESOLVED" : "NO_DOMAIN", enrichment_detail: intel, enriched_at: new Date().toISOString(),
    }).eq("id", company.id);
    // Persist observed business contacts once on the company (reusable).
    for (const e of intel.emails ?? []) {
      const { data: ex } = await db.from("intel_contacts").select("id").eq("company_id", company.id).eq("email", e.email).maybeSingle();
      if (!ex) await db.from("intel_contacts").insert({ company_id: company.id, full_name: e.name, email: e.email, source: "Official company website", source_url: e.url, confidence: "PUBLISHED" });
    }
  }
  intel = intel ?? { domain: company?.domain ?? null, emails: [], phones: [], form: company?.contact_form_url ?? null, pages: [] };
  intel.domain = intel.domain ?? company?.domain ?? null;
  intel.form = intel.form ?? company?.contact_form_url ?? null;
  if (!intel.phones?.length && company?.phone) intel.phones = [{ phone: company.phone, url: company.website }];
  const { data: knownContacts } = await db.from("intel_contacts").select("full_name,title,email,phone,source,source_url,confidence").eq("company_id", company.id);
  for (const c of knownContacts ?? []) {
    if (c.email && !(intel.emails ?? []).some((e: any) => e.email === c.email)) {
      const local = c.email.split("@")[0] ?? "";
      if (!INAPPROPRIATE_LOCAL.test(local)) (intel.emails ??= []).push({ email: c.email, generic: GENERIC_LOCAL.test(local), context: `${c.title ?? ""} ${c.confidence ?? ""}`, name: c.full_name, url: c.source_url, cached: true });
    }
  }
  evidence.steps.push(intel?.domain_reason ?? "");

  // Target role: prefer a person whose observed context matches a project-relevant title.
  const titles = ROLE_TITLES[target.role] ?? ROLE_TITLES.architect;
  const personEmails = (intel?.emails ?? []).filter((e: any) => !e.generic);
  const permitPeople = namedPeople.map((p) => norm(p.name));
  const scored = personEmails.map((e: any) => {
    const idx = titles.findIndex((re) => re.test(e.context));
    const named = e.name && permitPeople.includes(norm(e.name));
    return { e, rank: named ? -1 : idx < 0 ? 99 : idx, title: idx >= 0 ? (e.context.match(titles[idx])?.[0] ?? null) : null, named };
  }).sort((a: any, b: any) => a.rank - b.rank);
  const general = (intel?.emails ?? []).find((e: any) => e.generic);
  let pick = scored[0] ?? null;
  let email = pick?.e?.email ?? general?.email ?? null;
  let emailKind = pick ? "PERSON" : general ? "GENERAL" : null;
  let source = email ? "Official company website" : null;
  let sourceUrl = pick?.e?.url ?? general?.url ?? intel?.pages?.[0] ?? null;
  let personName = pick?.e?.name ?? null;

  // Hunter finder only for a permit-named person at a confirmed domain with nothing published.
  // Cached first: C4 never pays twice to rediscover the same person at the same firm.
  const H = Deno.env.get("HUNTER_API_KEY");
  let finderStatus: string | null = null;
  if (!pick && intel?.domain && namedPeople.length) {
    const person = namedPeople.find((p) => p.role === target.role) ?? null;
    if (person) {
      const { data: cached } = await db.from("intel_contacts").select("email,confidence").eq("company_id", company.id)
        .ilike("full_name", person.name).like("source", "Hunter%").limit(1);
      if (cached?.[0]) {
        usage.sources.hunter_cache_hits = (usage.sources.hunter_cache_hits ?? 0) + 1;
        evidence.steps.push("HUNTER LOOKUP AVOIDED — PERSON ALREADY RESEARCHED");
        if (cached[0].email) { email = cached[0].email; emailKind = "PERSON_FINDER"; personName = person.name; source = "Hunter email finder (free plan, cached)"; sourceUrl = `https://${intel.domain}`; finderStatus = cached[0].confidence; }
      } else if (H && (usage.hunter.find_remaining ?? 0) > 0) {
        const [first, ...rest] = person.name.split(" ");
        const r = await get(`https://api.hunter.io/v2/email-finder?domain=${intel.domain}&first_name=${encodeURIComponent(first)}&last_name=${encodeURIComponent(rest.pop() ?? "")}&api_key=${H}`, usage, "hunter_find", 20000);
        usage.hunter.find = (usage.hunter.find ?? 0) + 1;
        if (r.status === 429 || r.status === 403 || r.status === 402) { usage.hunter.find_remaining = 0; if (usage.hunter.shared) usage.hunter.remaining = 0; }
        else {
          let d: any = null; try { d = JSON.parse(r.text).data; } catch { /* none */ }
          if (d?.email) {
            spendHunter(usage, 1); // a credit is consumed only when an address is found
            email = d.email.toLowerCase(); emailKind = "PERSON_FINDER"; personName = person.name; source = "Hunter email finder (free plan)"; sourceUrl = `https://${intel.domain}`;
            finderStatus = d.verification?.status ?? null;
          }
          if (r.ok) await db.from("intel_contacts").insert({ company_id: company.id, full_name: person.name, email: d?.email?.toLowerCase() ?? null,
            source: "Hunter email finder (free plan)", source_url: `https://${intel.domain}`, confidence: d?.email ? (finderStatus ?? "UNVERIFIED") : "NOT_FOUND" });
        }
      } else if (ctx.queue) {
        return { external: !reused, waitingCredits: true };
      }
    }
  }

  let state = "NO_CONTACT_FOUND"; let ver: any = null;
  if (email) {
    if (emailKind === "PERSON_FINDER") {
      // Finder results already carry Hunter's verification — no second paid-style call.
      ver = finderStatus && finderStatus !== "UNVERIFIED" ? { provider: "Hunter (finder)", result: finderStatus } : null;
    } else {
      const { data: prior } = await db.from("contact_candidates").select("verification_provider,verification_result").eq("email", email).not("verification_result", "is", null).limit(1);
      if (prior?.[0]) { ver = { provider: prior[0].verification_provider, result: prior[0].verification_result }; usage.sources.verify_cache_hits = (usage.sources.verify_cache_hits ?? 0) + 1; }
      else ver = await verify(email, usage);
    }
    state = stateFromVerification(ver?.result);
    if (emailKind === "PERSON_FINDER") state = state === "VERIFIED" ? "INFERRED_VERIFIED" : "CANDIDATE_ONLY";
    else if (state === "VERIFIED") state = "PUBLIC_VERIFIED";
    if (state === "INVALID") { evidence.steps.push(`${email} failed verification (${ver.result}); discarded.`); email = null; state = "NO_CONTACT_FOUND"; }
  }
  const phone = intel?.phones?.[0]?.phone ?? null;
  const contactability: string[] = [];
  if (email && emailKind !== "GENERAL" && ["VERIFIED", "PUBLIC_VERIFIED", "INFERRED_VERIFIED", "PUBLIC_UNVERIFIED"].includes(state)) contactability.push("DIRECT_EMAIL_AVAILABLE");
  if (phone) contactability.push("PUBLIC_BUSINESS_PHONE_AVAILABLE");
  if (intel?.form) contactability.push("OFFICIAL_CONTACT_FORM_AVAILABLE");
  if (email && emailKind === "GENERAL") contactability.push("COMPANY_GENERAL_CONTACT_AVAILABLE");
  if (!contactability.length) contactability.push("NO_CONTACT_CHANNEL_FOUND");
  if (!email && state === "NO_CONTACT_FOUND" && namedPeople.length) { state = "CANDIDATE_ONLY"; personName = personName ?? namedPeople[0].name; }

  const why = pick?.named ? `Named on the permit and listed on ${intel.domain} with this email.`
    : pick?.title ? `Listed on ${intel.domain} as "${pick.title}" — matches the ${target.role} target role.`
    : pick ? `Named business contact published on ${intel.domain}; no project-specific title observed.`
    : emailKind === "PERSON_FINDER" ? `Named on the permit as ${target.role}; address from Hunter finder, requires verification.`
    : emailKind === "GENERAL" ? `Company general inbox published on ${intel.domain}; no named person published.`
    : personName ? `Named on the permit; no published business email.` : null;

  const { data: ins } = await db.from("contact_candidates").insert({
    ...base, company_id: company?.id ?? null, company_name: target.name,
    project_relationship: `${target.role} on permit (${target.source_field ?? "participant"})`,
    selection_reason: reason, target_role: target.role, person_name: personName, person_title: pick?.title ?? null,
    email, email_kind: emailKind, phone, contact_form_url: intel?.form ?? null,
    result_state: state, contactability, why_this_person: why, source: source ?? (phone || intel?.form ? "Official company website" : "Permit participant record"),
    source_url: sourceUrl, verification_provider: ver?.provider ?? null, verification_at: ver ? new Date().toISOString() : null,
    verification_result: ver?.result ?? null, company_reused: reused,
  }).select("id").single();
  return { external: !reused, candidateId: ins?.id ?? null, state, contactability, emailKind, email };
}

function spendHunter(usage: any, amt: number) {
  if (usage.hunter.shared) { const v = Math.max(0, (usage.hunter.remaining ?? 0) - amt); usage.hunter.remaining = v; usage.hunter.find_remaining = v; }
  else usage.hunter.find_remaining = Math.max(0, (usage.hunter.find_remaining ?? 0) - amt);
}

// ---------------- selection ----------------
function hash(s: string) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

async function selectPilot(db: any) {
  const all: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from("opportunities").select("id,source_market,permit_category,recommended_service,title").eq("outreach_status", "APPROVED").eq("is_demo", false).is("archived_at", null).is("promoted_lead_id", null).is("outreach_sent_at", null).order("id").range(from, from + 999);
    all.push(...(data ?? [])); if ((data ?? []).length < 1000) break;
  }
  const ids = all.map((o) => o.id);
  const parts: any[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await db.from("opportunity_participants").select("opportunity_id,role,name,source_field,source").in("opportunity_id", ids.slice(i, i + 200));
    parts.push(...(data ?? []));
  }
  const byOpp = new Map<string, any[]>(); for (const p of parts) byOpp.set(p.opportunity_id, [...(byOpp.get(p.opportunity_id) ?? []), p]);
  const buckets = new Map<string, any[]>();
  for (const o of all) {
    const ps = participants(byOpp.get(o.id) ?? []);
    const pref = preferenceFor(o);
    const lead = pref.order.map((r) => ps.find((p) => p.role === r && p.isOrg && !p.singleAsset)).find(Boolean);
    const key = `${o.source_market ?? "?"}|${lead?.role ?? "none"}`;
    o._key = key; buckets.set(key, [...(buckets.get(key) ?? []), o]);
  }
  for (const b of buckets.values()) b.sort((a, c) => hash(a.id) - hash(c.id));
  const keys = [...buckets.keys()].sort();
  const chosen: any[] = [];
  while (chosen.length < 50 && keys.some((k) => buckets.get(k)!.length)) {
    for (const k of keys) { const b = buckets.get(k)!; if (b.length && chosen.length < 50) chosen.push(b.shift()); }
  }
  const selection: Record<string, number> = {}; for (const c of chosen) selection[c._key] = (selection[c._key] ?? 0) + 1;
  return { ids: chosen.map((c) => c.id), selection, population: all.length };
}

// ---------------- report ----------------
async function report(db: any, run: any) {
  const { data: c } = await db.from("contact_candidates").select("*").eq("run_id", run.id);
  const cand = c ?? [];
  const byOpp = new Map<string, any>(); for (const x of cand) byOpp.set(x.opportunity_id, x);
  const count = (f: (x: any) => boolean) => cand.filter(f).length;
  const companies = new Set(cand.filter((x: any) => x.company_id).map((x: any) => x.company_id));
  const { data: comps } = await db.from("intel_companies").select("id,canonical_name,domain").in("id", [...companies].length ? [...companies] : ["00000000-0000-0000-0000-000000000000"]);
  const n = run.opportunity_ids.length || 50;
  const appropriate = (x: any) => x.email && x.email_kind !== "GENERAL";
  // Account detection across all Ready-to-Send + all opportunities by normalized firm name.
  const names = [...new Set(cand.filter((x: any) => x.company_name).map((x: any) => x.company_name))];
  const accounts: any[] = [];
  for (const nm of names) {
    const { data: rows } = await db.from("opportunity_participants").select("opportunity_id, opportunities!inner(source_market,permit_category,outreach_status)").eq("normalized_name", nm.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()).limit(200);
    const opps = new Map<string, any>(); for (const r of rows ?? []) opps.set(r.opportunity_id, r.opportunities);
    if (opps.size >= 2) {
      const v = [...opps.values()];
      accounts.push({ company: nm, relevant_projects: opps.size, ready_to_send: v.filter((x: any) => x.outreach_status === "READY_TO_SEND").length,
        markets: [...new Set(v.map((x: any) => x.source_market).filter(Boolean))], project_types: [...new Set(v.map((x: any) => x.permit_category).filter(Boolean))],
        known_contacts: cand.filter((x: any) => x.company_name === nm && x.email).map((x: any) => x.email), account_level_supported: opps.size >= 3 });
    }
  }
  accounts.sort((a, b) => b.relevant_projects - a.relevant_projects);
  return {
    selected_ids: run.opportunity_ids, processed: run.processed_ids.length, selection_balance: run.selection,
    unique_companies: companies.size, companies_resolved: companies.size,
    official_domains_confirmed: (comps ?? []).filter((x: any) => x.domain).length,
    relevant_named_people: count((x) => !!x.person_name),
    VERIFIED: count((x) => x.result_state === "VERIFIED"), PUBLIC_UNVERIFIED: count((x) => x.result_state === "PUBLIC_UNVERIFIED"),
    CATCH_ALL_OR_RISKY: count((x) => x.result_state === "CATCH_ALL_OR_RISKY"), CANDIDATE_ONLY: count((x) => x.result_state === "CANDIDATE_ONLY"),
    NO_CONTACT_FOUND: count((x) => x.result_state === "NO_CONTACT_FOUND"),
    public_business_phones: count((x) => !!x.phone), official_contact_forms: count((x) => !!x.contact_form_url),
    company_general_contacts: count((x) => x.email_kind === "GENERAL"),
    usable_contact_channel: count((x) => !x.contactability.includes("NO_CONTACT_CHANNEL_FOUND")),
    email_suitable_after_review: count((x) => appropriate(x) && ["VERIFIED", "PUBLIC_UNVERIFIED"].includes(x.result_state)),
    company_intelligence_reused: count((x) => x.company_reused), external_lookups_avoided: run.usage?.sources?.company_cache_hits ?? 0,
    account_opportunities: accounts.slice(0, 20), usage: run.usage, paid_spend: 0,
    VERIFIED_EMAIL_YIELD: count((x) => appropriate(x) && x.result_state === "VERIFIED") / n,
    PUBLIC_EMAIL_YIELD: count((x) => appropriate(x) && ["VERIFIED", "PUBLIC_UNVERIFIED"].includes(x.result_state)) / n,
    CONTACTABLE_YIELD: count((x) => !x.contactability.includes("NO_CONTACT_CHANNEL_FOUND")) / n,
    COMPANY_REUSE_RATE: count((x) => x.company_reused) / n,
  };
}

// ---------------- operational queue (daily, free-only) ----------------
/**
 * Works through every Ready-to-Send opportunity in readiness order:
 *   1 person + confirmed domain · 2 person + company · 3 company + domain · 4 company · 5 nothing
 * Tier 5 never touches an external service. Dead ends are not retried unless the
 * participant/company evidence changes or RETRY_DAYS pass. Never sends, never changes status.
 */
const RETRY_DAYS = 30;
const TIME_BUDGET_MS = 110_000;
const addDays = (d: number) => new Date(Date.now() + d * 86400e3).toISOString();

async function pageAll(build: (from: number, to: number) => any) {
  const out: any[] = [];
  for (let from = 0; ; from += 1000) { const { data } = await build(from, from + 999); out.push(...(data ?? [])); if ((data ?? []).length < 1000) break; }
  return out;
}

export function tierFor(parts: Part[], domains: Map<string, string>) {
  const orgs = parts.filter((p) => p.isOrg && !p.singleAsset);
  const people = parts.filter((p) => !p.isOrg);
  const withDomain = orgs.filter((p) => domains.has(norm(p.name)));
  const tier = people.length && withDomain.length ? 1 : people.length && orgs.length ? 2 : withDomain.length ? 3 : orgs.length ? 4 : 5;
  const signature = String(hash([...parts.map((p) => `${p.role}:${norm(p.name)}`).sort(), ...withDomain.map((p) => domains.get(norm(p.name))!).sort()].join("|")));
  return { tier, signature, people: people.length, orgs: orgs.length };
}

async function runQueue(db: any, body: any) {
  const started = Date.now();
  const budget = Math.min(Number(body.budgetMs) || TIME_BUDGET_MS, 130_000);
  const maxRecords = Math.min(Number(body.limit) || 500, 500);
  const leaseHolder = crypto.randomUUID();
  let { data: ops } = await db.from("contact_pilot_runs").select("*").eq("label", "OPERATIONAL_QUEUE").maybeSingle();
  if (!ops) ({ data: ops } = await db.from("contact_pilot_runs").insert({ label: "OPERATIONAL_QUEUE", opportunity_ids: [], processed_ids: [], selection: {}, usage: {}, status: "ACTIVE" }).select("*").single());
  const { data: acquired } = await db.rpc("acquire_contact_queue_lease", { _holder: leaseHolder, _ttl_seconds: 180 });
  if (!acquired) return { locked: true, message: "Another contact run is active.", paid_spend: 0, emails_sent: 0 };
  const { data: runRow } = await db.from("acquisition_runs").insert({ step: "CONTACTS", source_slug: "contact-intelligence", triggered_by: body.triggeredBy ?? "CRON", status: "RUNNING" }).select("id").single();

  // Free allowances, re-read every run so paused providers resume automatically after reset.
  const usage: any = { sources: {}, hunter: {}, zerobounce: {} };
  await hunterAccount(usage);
  const Z = Deno.env.get("ZEROBOUNCE_API_KEY");
  if (Z) { const c = await get(`https://api.zerobounce.net/v2/getcredits?api_key=${Z}`, usage, "zerobounce_account"); try { usage.zerobounce.remaining = Math.max(0, Number(JSON.parse(c.text).Credits ?? 0)); } catch { usage.zerobounce.remaining = 0; } }
  else usage.zerobounce.remaining = 0;
  // Acceptance testing only: behave as if every free allowance were exhausted.
  if (body.simulateNoCredits) { usage.hunter.find_remaining = 0; usage.hunter.remaining = 0; usage.zerobounce.remaining = 0; }
  const startCredits = { hunter_find: usage.hunter.find_remaining, hunter_verify: usage.hunter.remaining, zerobounce: usage.zerobounce.remaining };

  const opps = await pageAll((a, b) => db.from("opportunities").select("id,title,city,state,email,permit_category,recommended_service,source_market,outreach_status,contact_approved_at,intel_project_id")
    .in("outreach_status", ["APPROVED", "READY_TO_SEND"]).eq("is_demo", false)
    .is("archived_at", null).is("promoted_lead_id", null).is("outreach_sent_at", null).order("id").range(a, b));
  const ids = opps.map((o) => o.id);
  const partRows: any[] = []; const candRows: any[] = []; const qRows: any[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const chunk = ids.slice(i, i + 200);
    const [p, c, q] = await Promise.all([
      db.from("opportunity_participants").select("opportunity_id,role,name,source_field,source").in("opportunity_id", chunk),
      db.from("contact_candidates").select("id,opportunity_id,review_status,result_state,contactability,email,created_at").in("opportunity_id", chunk).order("created_at", { ascending: false }),
      db.from("contact_queue").select("*").in("opportunity_id", chunk),
    ]);
    partRows.push(...(p.data ?? [])); candRows.push(...(c.data ?? [])); qRows.push(...(q.data ?? []));
  }
  const comps = await pageAll((a, b) => db.from("intel_companies").select("normalized_name,domain").not("domain", "is", null).range(a, b));
  const domains = new Map<string, string>(comps.map((c) => [c.normalized_name, c.domain]));
  const partsBy = new Map<string, any[]>(); for (const p of partRows) partsBy.set(p.opportunity_id, [...(partsBy.get(p.opportunity_id) ?? []), p]);
  const projectIds = [...new Set(opps.map((o) => o.intel_project_id).filter(Boolean))];
  const linkedByProject = new Map<string, any[]>();
  for (let i = 0; i < projectIds.length; i += 200) {
    const { data } = await db.from("intel_project_companies").select("project_id,role,source,source_field,review_required,intel_companies(canonical_name)")
      .in("project_id", projectIds.slice(i, i + 200)).eq("review_required", false);
    for (const link of data ?? []) linkedByProject.set(link.project_id, [...(linkedByProject.get(link.project_id) ?? []), link]);
  }
  const latestCand = new Map<string, any>(); for (const c of candRows) if (!latestCand.has(c.opportunity_id)) latestCand.set(c.opportunity_id, c);
  const qBy = new Map<string, any>(qRows.map((r) => [r.opportunity_id, r]));
  const hasChannel = (c: any) => c && ((c.email && ["VERIFIED", "PUBLIC_VERIFIED", "INFERRED_VERIFIED", "PUBLIC_UNVERIFIED", "CATCH_ALL_OR_RISKY"].includes(c.result_state)) || !(c.contactability ?? []).includes("NO_CONTACT_CHANNEL_FOUND"));

  // Reconcile every approved project into exactly one queue state.
  const now = new Date().toISOString();
  const rows: any[] = []; const eligible: any[] = [];
  for (const o of opps) {
    const synthetic = (linkedByProject.get(o.intel_project_id) ?? []).map((l: any) => ({ role: l.role ?? "company", name: l.intel_companies?.canonical_name, source_field: l.source_field, source: l.source }));
    const parts = participants([...(partsBy.get(o.id) ?? []), ...synthetic]);
    const t = tierFor(parts, domains);
    const prev = qBy.get(o.id); const cand = latestCand.get(o.id);
    const changed = !prev || prev.evidence_signature !== t.signature;
    const r: any = { opportunity_id: o.id, tier: t.tier, state: prev?.state ?? "QUEUED", evidence_signature: prev?.evidence_signature ?? null,
      attempts: prev?.attempts ?? 0, last_attempt_at: prev?.last_attempt_at ?? null, next_retry_at: prev?.next_retry_at ?? null,
      last_candidate_id: prev?.last_candidate_id ?? cand?.id ?? null, last_result: prev?.last_result ?? null, updated_at: now,
      contactability_state: prev?.contactability_state ?? null, email_evidence_class: prev?.email_evidence_class ?? null, sweep_version: "MAX_COVERAGE_2026_09" };
    if (o.outreach_status === "READY_TO_SEND") {
      r.state = o.contact_approved_at ? "APPROVED" : "AWAITING_REVIEW";
      rows.push(r);
      continue;
    }
    if (r.state === "APPROVED" || (r.state === "AWAITING_REVIEW" && !cand)) r.state = "QUEUED";
    if (cand && cand.review_status === "PENDING" && hasChannel(cand)) { r.state = "AWAITING_REVIEW"; r.last_candidate_id = cand.id; rows.push(r); continue; }
    if (prev?.state === "AWAITING_REVIEW" && cand && cand.review_status !== "PENDING") { r.state = "REVIEWED"; r.next_retry_at = addDays(RETRY_DAYS); }
    if (t.tier === 5) {
      if (changed || !["NO_PARTICIPANT", "NO_CONTACT_FOUND"].includes(r.state)) {
        r.state = t.people ? "NO_CONTACT_FOUND" : "NO_PARTICIPANT"; r.evidence_signature = t.signature;
        r.contactability_state = t.people ? "INDIVIDUAL_ONLY" : "NO_PARTICIPANT";
        r.last_result = t.people ? "Only individuals named; no firm to research. No external lookup." : "No named company or person on the permit evidence. No external lookup.";
        r.next_retry_at = null;
      }
      rows.push(r); continue;
    }
    const retryDue = r.next_retry_at && r.next_retry_at <= now;
    if (["NO_PARTICIPANT", "NO_CONTACT_FOUND", "REVIEWED"].includes(r.state) && (changed || retryDue)) r.state = "QUEUED";
    if (r.state === "WAITING_CREDITS" && (usage.hunter.find_remaining ?? 0) > 0) r.state = "QUEUED";
    if (r.state === "QUEUED") eligible.push({ o, r, sig: t.signature });
    rows.push(r);
  }
  for (let i = 0; i < rows.length; i += 500) await db.from("contact_queue").upsert(rows.slice(i, i + 500));

  eligible.sort((a, b) => a.r.tier - b.r.tier || hash(a.o.id) - hash(b.o.id));
  const stats: any = { researched: 0, contacts_found: 0, verified: 0, waiting_credits: 0, no_contact: 0, errors: 0, order: [] as number[] };
  for (const e of eligible) {
    if (Date.now() - started > budget || stats.researched >= maxRecords) break;
    const { o, r } = e;
    try {
      const res = await processOpportunity(db, ops.id, o, usage, { queue: true });
      stats.order.push(r.tier);
      if (res.waitingCredits) { r.state = "WAITING_CREDITS"; r.last_result = "Needs a Hunter Email Finder credit; paused until the free allowance resets."; stats.waiting_credits++; }
      else {
        stats.researched++;
        await db.from("contact_candidates").update({ review_status: "SUPERSEDED" }).eq("opportunity_id", o.id).eq("review_status", "PENDING").neq("id", res.candidateId ?? "00000000-0000-0000-0000-000000000000");
        const found = hasChannel({ email: res.email, result_state: res.state, contactability: res.contactability });
        if (found) { r.state = "AWAITING_REVIEW"; r.contactability_state = res.email ? (res.emailKind === "GENERAL" ? "COMPANY_CONTACT_ONLY" : "CONTACT_REVIEW") : res.contactability?.includes("PUBLIC_BUSINESS_PHONE_AVAILABLE") ? "PHONE_ONLY" : "CONTACT_FORM_ONLY"; r.email_evidence_class = res.emailKind === "GENERAL" ? "GENERAL_COMPANY_EMAIL" : res.state; stats.contacts_found++; if (["VERIFIED", "PUBLIC_VERIFIED", "INFERRED_VERIFIED"].includes(res.state) && res.emailKind !== "GENERAL") stats.verified++; }
        else { r.state = "NO_CONTACT_FOUND"; r.contactability_state = "NO_CONTACT_FOUND"; r.next_retry_at = addDays(RETRY_DAYS); stats.no_contact++;
          if (res.candidateId) await db.from("contact_candidates").update({ review_status: "NO_CHANNEL" }).eq("id", res.candidateId); }
        if (found && res.email && res.candidateId) {
          const { data: attached, error } = await db.rpc("attach_opportunity_contact", { _candidate_id: res.candidateId });
          if (error) throw error;
          if (attached) { r.state = "APPROVED"; o.outreach_status = "READY_TO_SEND"; }
        }
        r.last_candidate_id = res.candidateId; r.last_result = `${res.state}${res.email ? ` · ${res.email}` : ""}`;
        r.attempts += 1; r.last_attempt_at = new Date().toISOString();
      }
      r.evidence_signature = e.sig;
    } catch (err) { stats.errors++; r.last_result = `Error: ${(err as Error).message}`.slice(0, 300); console.error(o.id, err); }
    r.updated_at = new Date().toISOString();
    await db.from("contact_queue").upsert(r);
  }

  const all = await pageAll((a, b) => db.from("contact_queue").select("state").range(a, b));
  const byState: Record<string, number> = {}; for (const x of all) byState[x.state] = (byState[x.state] ?? 0) + 1;
  const providers = {
    hunter: { find_remaining: usage.hunter.find_remaining ?? 0, verify_remaining: usage.hunter.remaining ?? 0, shared_pool: !!usage.hunter.shared, plan: usage.hunter.plan ?? null, reset_date: usage.hunter.reset_date ?? null, paused: (usage.hunter.find_remaining ?? 0) <= 0, finder_calls: usage.hunter.find ?? 0, verify_calls: usage.hunter.verify ?? 0 },
    zerobounce: { remaining: usage.zerobounce.remaining ?? 0, paused: (usage.zerobounce.remaining ?? 0) <= 0, verify_calls: usage.zerobounce.verify ?? 0, reset_date: null },
  };
  const detail = { ...stats, eligible: eligible.length, approved_projects: opps.length, ready_to_send: opps.filter((o) => o.outreach_status === "READY_TO_SEND").length, by_state: byState, providers, start_credits: startCredits, cache: usage.sources, paid_spend: 0, emails_sent: 0 };
  await db.from("contact_pilot_runs").update({ usage: { providers, last_run: detail, last_run_at: new Date().toISOString() } }).eq("id", ops.id);
  if (runRow) await db.from("acquisition_runs").update({ status: stats.errors && !stats.researched ? "DEGRADED" : "SUCCESS", finished_at: new Date().toISOString(),
    records_examined: opps.length, records_created: stats.contacts_found, records_updated: stats.researched, records_skipped: opps.length - stats.researched, detail }).eq("id", runRow.id);
  await db.rpc("release_contact_queue_lease", { _holder: leaseHolder });
  return detail;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    const cron = req.headers.get("x-c4-cron-token");
    let ok = false;
    if (cron) { const { data } = await db.rpc("verify_acquisition_cron_token", { _token: cron }); ok = !!data; }
    else {
      const { data: u } = await db.auth.getUser((req.headers.get("authorization") ?? "").replace("Bearer ", ""));
      if (u?.user) { const { data: r } = await db.from("user_roles").select("role").eq("user_id", u.user.id); ok = (r ?? []).some((x: any) => ["admin", "staff"].includes(x.role)); }
    }
    if (!ok) return json({ error: "Unauthorized" }, 401);
    const body = await req.json().catch(() => ({}));
    const mode = body.mode;
    if (mode === "queue" || mode === "sweep") return json(await runQueue(db, { ...body, limit: mode === "sweep" ? 500 : body.limit }));

    if (mode === "select") {
      const { data: existing } = await db.from("contact_pilot_runs").select("id").eq("label", "PHASE1_PILOT").maybeSingle();
      if (existing) return json({ error: "Pilot already selected", id: existing.id }, 409);
      const s = await selectPilot(db);
      const { data: run } = await db.from("contact_pilot_runs").insert({ label: "PHASE1_PILOT", opportunity_ids: s.ids, selection: { ...s.selection, population: s.population },
        usage: { sources: {}, hunter: {}, zerobounce: {} } }).select("*").single();
      return json({ run_id: run.id, count: s.ids.length, selection: s.selection });
    }
    const { data: run } = await db.from("contact_pilot_runs").select("*").eq("label", "PHASE1_PILOT").single();
    if (!run) return json({ error: "No pilot selected" }, 404);

    if (mode === "run") {
      const limit = Math.min(Number(body.limit) || 4, 8);
      const todo = run.opportunity_ids.filter((id: string) => !run.processed_ids.includes(id)).slice(0, limit);
      const usage = run.usage ?? { sources: {}, hunter: {}, zerobounce: {} };
      const processed = [...run.processed_ids];
      for (const id of todo) {
        const { data: o } = await db.from("opportunities").select("id,title,city,state,email,permit_category,recommended_service,source_market").eq("id", id).single();
        try { await processOpportunity(db, run.id, o, usage); } catch (e) { console.error(id, e); usage.errors = [...(usage.errors ?? []), `${id}: ${(e as Error).message}`].slice(-20); }
        processed.push(id);
        await db.from("contact_pilot_runs").update({ processed_ids: processed, usage }).eq("id", run.id);
      }
      const done = processed.length >= run.opportunity_ids.length;
      if (done) await db.from("contact_pilot_runs").update({ status: "COMPLETE" }).eq("id", run.id);
      return json({ processed: processed.length, remaining: run.opportunity_ids.length - processed.length, usage });
    }
    if (mode === "report") {
      const m = await report(db, run);
      await db.from("contact_pilot_runs").update({ metrics: m }).eq("id", run.id);
      return json(m);
    }
    return json({ error: "mode must be select | run | report" }, 400);
  } catch (e) {
    return json({ error: (e as Error).message }, 500);
  }
});
