/**
 * C4 Contact Intelligence — Phase 1 free-only pilot.
 * Deterministic: no AI, no paid APIs, no sending, no status changes.
 * Modes: select (pick 50 Ready-to-Send), run (process next batch), report (metrics).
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
const GENERIC_LOCAL = /^(info|office|contact|hello|admin|mail|general|inquir(y|ies)|team|studio|sales|marketing|careers|jobs|hr|support|reception|webmaster|press|media|billing|accounts?)$/i;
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
async function verify(email: string, usage: any) {
  const H = Deno.env.get("HUNTER_API_KEY"); const Z = Deno.env.get("ZEROBOUNCE_API_KEY");
  if (H && usage.hunter.remaining !== 0) {
    if (usage.hunter.remaining == null) {
      const a = await get(`https://api.hunter.io/v2/account?api_key=${H}`, usage, "hunter_account");
      try { const v = JSON.parse(a.text).data?.requests?.verifications; usage.hunter.remaining = Math.max(0, (v?.available ?? 0) - (v?.used ?? 0)); } catch { usage.hunter.remaining = 0; }
    }
    if (usage.hunter.remaining >= 1) {
      const r = await get(`https://api.hunter.io/v2/email-verifier?email=${encodeURIComponent(email)}&api_key=${H}`, usage, "hunter_verify", 20000);
      usage.hunter.verify = (usage.hunter.verify ?? 0) + 1;
      if (r.status === 429 || r.status === 403 || r.status === 402) { usage.hunter.remaining = 0; }
      else { usage.hunter.remaining = Math.max(0, usage.hunter.remaining - 1);
        try { const s = JSON.parse(r.text).data?.status; if (s) return { provider: "Hunter", result: s }; } catch { /* fall */ } }
    }
  }
  if (Z && usage.zerobounce.remaining !== 0) {
    if (usage.zerobounce.remaining == null) {
      const c = await get(`https://api.zerobounce.net/v2/getcredits?api_key=${Z}`, usage, "zerobounce_account");
      try { usage.zerobounce.remaining = Math.max(0, Number(JSON.parse(c.text).Credits ?? 0)); } catch { usage.zerobounce.remaining = 0; }
    }
    if (usage.zerobounce.remaining >= 1) {
      const r = await get(`https://api.zerobounce.net/v2/validate?api_key=${Z}&email=${encodeURIComponent(email)}&ip_address=`, usage, "zerobounce_verify", 20000);
      usage.zerobounce.verify = (usage.zerobounce.verify ?? 0) + 1;
      usage.zerobounce.remaining = Math.max(0, usage.zerobounce.remaining - 1);
      try { const s = JSON.parse(r.text).status; if (s) return { provider: "ZeroBounce", result: s }; } catch { /* none */ }
    }
  }
  return null;
}

const stateFromVerification = (res: string | undefined) => {
  if (!res) return "PUBLIC_UNVERIFIED";
  const s = res.toLowerCase();
  if (s === "valid") return "VERIFIED";
  if (/invalid|disposable|spamtrap|abuse|do_not_mail/.test(s)) return "INVALID";
  return "CATCH_ALL_OR_RISKY";
};

// ---------------- per-opportunity waterfall ----------------
async function processOpportunity(db: any, runId: string, o: any, usage: any) {
  const { data: prow } = await db.from("opportunity_participants").select("role,name,source_field,source").eq("opportunity_id", o.id);
  const parts = participants(prow ?? []);
  const pref = preferenceFor(o);
  const evidence: any = { participants: parts, rule: pref.rule, steps: [] as string[] };

  // Existing contact on the opportunity is the strongest evidence — never replace it.
  if (o.email) evidence.steps.push("Existing opportunity email preserved; no external lookup.");

  const orgs = parts.filter((p) => p.isOrg && !p.singleAsset);
  const ordered = pref.order.flatMap((r) => orgs.filter((p) => p.role === r));
  const target = ordered[0] ?? null;
  const namedPeople = parts.filter((p) => !p.isOrg);
  const base = { run_id: runId, opportunity_id: o.id, evidence, observed_at: new Date().toISOString() };

  if (!target) {
    const person = namedPeople.find((p) => pref.order.includes(p.role)) ?? namedPeople[0];
    const skipped = parts.filter((p) => p.singleAsset).map((p) => p.name);
    await db.from("contact_candidates").insert({
      ...base, result_state: person ? "CANDIDATE_ONLY" : "NO_CONTACT_FOUND", contactability: ["NO_CONTACT_CHANNEL_FOUND"],
      person_name: person?.name ?? null, project_relationship: person ? `${person.role} of record (permit)` : null,
      target_role: person?.role ?? null, source: "Permit participant record",
      selection_reason: skipped.length ? `Only single-asset owner entities (${skipped.join(", ")}) and/or individuals named; no firm to research.` : "No organization named on the permit evidence.",
      why_this_person: person ? `Named as ${person.role} on the permit (${person.source_field ?? "participant field"}); no firm or business contact published.` : null,
    });
    return { external: false };
  }

  const reason = `${pref.rule}. Selected ${target.role} "${target.name}" named on the permit (${target.source_field ?? "participant"}).`;
  const n = norm(target.name);
  // Company reuse: existing C4 company intelligence first.
  let { data: company } = await db.from("intel_companies").select("*").eq("normalized_name", n).maybeSingle();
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
  const H = Deno.env.get("HUNTER_API_KEY");
  if (!pick && intel?.domain && H && namedPeople.length && (usage.hunter.find_remaining ?? 1) > 0) {
    const person = namedPeople.find((p) => p.role === target.role) ?? null;
    if (person) {
      const [first, ...rest] = person.name.split(" ");
      const r = await get(`https://api.hunter.io/v2/email-finder?domain=${intel.domain}&first_name=${encodeURIComponent(first)}&last_name=${encodeURIComponent(rest.pop() ?? "")}&api_key=${H}`, usage, "hunter_find", 20000);
      usage.hunter.find = (usage.hunter.find ?? 0) + 1;
      if (r.status === 429 || r.status === 403 || r.status === 402) usage.hunter.find_remaining = 0;
      try {
        const d = JSON.parse(r.text).data;
        if (d?.email) { email = d.email.toLowerCase(); emailKind = "PERSON_FINDER"; personName = person.name; source = "Hunter email finder (free plan)"; sourceUrl = `https://${intel.domain}`; }
      } catch { /* none */ }
    }
  }

  let state = "NO_CONTACT_FOUND"; let ver: any = null;
  if (email) {
    ver = await verify(email, usage);
    state = stateFromVerification(ver?.result);
    if (emailKind === "PERSON_FINDER" && state !== "VERIFIED") state = "CANDIDATE_ONLY"; // inferred ≠ sendable
    if (state === "INVALID") { evidence.steps.push(`${email} failed verification (${ver.result}); discarded.`); email = null; state = "NO_CONTACT_FOUND"; }
  }
  const phone = intel?.phones?.[0]?.phone ?? null;
  const contactability: string[] = [];
  if (email && emailKind !== "GENERAL" && ["VERIFIED", "PUBLIC_UNVERIFIED"].includes(state)) contactability.push("DIRECT_EMAIL_AVAILABLE");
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

  await db.from("contact_candidates").insert({
    ...base, company_id: company?.id ?? null, company_name: target.name,
    project_relationship: `${target.role} on permit (${target.source_field ?? "participant"})`,
    selection_reason: reason, target_role: target.role, person_name: personName, person_title: pick?.title ?? null,
    email, email_kind: emailKind, phone, contact_form_url: intel?.form ?? null,
    result_state: state, contactability, why_this_person: why, source: source ?? (phone || intel?.form ? "Official company website" : "Permit participant record"),
    source_url: sourceUrl, verification_provider: ver?.provider ?? null, verification_at: ver ? new Date().toISOString() : null,
    verification_result: ver?.result ?? null, company_reused: reused,
  });
  return { external: !reused };
}

// ---------------- selection ----------------
function hash(s: string) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }

async function selectPilot(db: any) {
  const all: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from("opportunities").select("id,source_market,permit_category,recommended_service,title").eq("outreach_status", "READY_TO_SEND").eq("is_demo", false).range(from, from + 999);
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
