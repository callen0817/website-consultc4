/**
 * C4_OUTREACH_V2 — deterministic, fact-driven outreach writer. Zero AI.
 *
 * Shared by the admin app (browser) and backend functions (Deno). No imports.
 *
 * How it works: verified facts → classified scope / role / relationship →
 * one service angle → eligible copy blocks → a stable per-record choice among
 * the eligible variants. A block whose facts are missing is simply ineligible.
 *
 * Hard rules:
 *  - never contains pricing, valuation or dollar figures
 *  - never guesses a name (never from an email address), never invents facts
 *  - never claims C4 knows the recipient needs scanning or what the scope is
 *  - never "Hi there"
 */

export const OUTREACH_V2_VERSION = "C4_OUTREACH_V2@1.0.0";

export type SignalType = "PERMIT" | "FEDERAL" | "ACCOUNT" | "INBOUND";
export type Scope =
  | "DEMOLITION" | "NEW_CONSTRUCTION" | "ADDITION" | "RECERTIFICATION" | "FACADE" | "ROOF"
  | "RESTORATION" | "MEP" | "INTERIOR" | "ALTERATION" | "RENOVATION";
export type Role =
  | "ARCHITECT" | "CONTRACTOR" | "OWNER" | "ENGINEER" | "PROPERTY_MANAGER" | "RESTORATION" | "GOVERNMENT" | "UNKNOWN";
export type Angle =
  | "RELATIONSHIP" | "REMOTE_BIM" | "SCAN_TO_BIM" | "FIELD_CONDITIONS" | "MEP_CONDITIONS" | "PROGRESS"
  | "PRE_DEMOLITION" | "ENVELOPE" | "RESTORATION" | "OWNER_RECORD" | "GENERIC";

export interface V2Facts {
  /** Stable seed so the same record always gets the same wording. */
  seed: string;
  signalType: SignalType;
  /** Raw public-record descriptors, used only for classification — never quoted. */
  scopeText: string;
  organizationType?: string | null;
  contactName?: string | null;
  contactTitle?: string | null;
  company?: string | null;
  propertyName?: string | null;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  marketLabel?: string | null;
  squareFeet?: number | null;
  services: string[];
  existingClient?: boolean;
  /** Other opportunities naming the same company; retained for audit context only. */
  companyOpportunityCount?: number;
  /** Exact company evidence connects this organization to multiple properties/projects. */
  verifiedMultiProperty?: boolean;
  /** The record says the prospect already holds scan data. */
  hasScanData?: boolean;
  noticeTitle?: string | null;
  link?: string | null;
}

export interface V2Draft {
  generator: typeof OUTREACH_V2_VERSION;
  subject: string;
  body: string;
  angle: Angle;
  scope: Scope | null;
  role: Role;
  greeting: "FIRST_NAME" | "HELLO";
  rules: string[];
  factsUsed: Record<string, string | number | boolean>;
  containsPricing: false;
}

/* --------------------------------------------------------------- utilities */

export const PRICE_PATTERN =
  /\$\s?\d|\bprice\b|\bpricing\b|\bquote\b|\bestimate of\b|\bper square foot\b|\/sf\b|\bvaluation\b|\bmillion\b/i;

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
};
const pick = <T>(seed: string, block: string, list: T[]): T => list[hash(`${seed}:${block}`) % list.length];

const SMALL = new Set(["of", "and", "the", "at", "on", "in", "for"]);
const KEEP_UPPER = /^(N|S|E|W|NE|NW|SE|SW|US|LLC|LP|LLP|PC|PA|PLLC|AIA|MEP|DC|NY|NYC|LA|II|III|IV|FM|CR|SR|USA|NE|MD|VA|HVAC|BIM|CAD)$/;
export const titleCase = (s: string) =>
  s
    .toLowerCase()
    .split(/\s+/)
    .map((w, i) => {
      const up = w.toUpperCase();
      if (KEEP_UPPER.test(up)) return up;
      if (/^\d+(st|nd|rd|th)$/.test(w)) return w;
      if (i > 0 && SMALL.has(w)) return w;
      return w.replace(/(^|[-'’/])([a-z])/g, (_m, p, c) => p + c.toUpperCase());
    })
    .join(" ");

const isShouting = (s: string) => s === s.toUpperCase() && /[A-Z]/.test(s);
const tidy = (s: string | null | undefined) => {
  const t = (s ?? "").replace(/\s+/g, " ").trim();
  if (!t) return null;
  return isShouting(t) ? titleCase(t) : t;
};

/** Address display. Rejects values that are clearly not a street address. */
export const displayAddress = (a?: string | null, city?: string | null) => {
  // Street line only: drop ", City, ST 12345" and a trailing "City TX 77449".
  let street = (a ?? "").split(",")[0].trim();
  const tail = /\s+([A-Za-z]+)\s+[A-Z]{2}\s+\d{5}(-\d{4})?$/i.exec(street);
  if (tail) {
    // Drop the state/zip, and the town word unless it is a street suffix.
    const suffix = /^(st|street|rd|road|ave|avenue|av|blvd|dr|drive|ln|lane|ct|way|pl|pkwy|hwy|ste|suite|\d+)$/i.test(tail[1]);
    street = street.slice(0, tail.index) + (suffix ? ` ${tail[1]}` : "");
  }
  const c = (city ?? "").trim();
  if (c && street.toLowerCase().endsWith(" " + c.toLowerCase())) street = street.slice(0, -c.length).trim();
  const t = tidy(street)?.replace(/\b(Nw|Ne|Sw|Se)\b/g, (m) => m.toUpperCase()) ?? null;
  if (!t || t.length > 60 || !/\d/.test(t) || /undefined|null/i.test(t)) return null;
  return t.replace(/,\s*$/, "");
};

/** Only a real, single given name from a verified contact field. */
export const verifiedFirstName = (name?: string | null) => {
  const n = (name ?? "").trim();
  if (!n || n.includes("@") || /\d/.test(n)) return null;
  const first = n.split(/\s+/)[0];
  if (!/^[A-Za-z][A-Za-z'’-]{1,}$/.test(first)) return null;
  return first[0].toUpperCase() + first.slice(1).toLowerCase();
};

const CORP_SUFFIX = /[,.]?\s+(llc|l\.l\.c\.|inc\.?|incorporated|corp\.?|corporation|co\.?|company|ltd\.?|lp|llp|pllc|pc|pa)$/i;
/** Retained for compatibility with earlier audit tooling; organization names are not used as greetings. */
export const teamName = (company?: string | null) => {
  let c = (company ?? "").trim();
  if (!c) return null;
  for (let i = 0; i < 2; i++) c = c.replace(CORP_SUFFIX, "").trim();
  if (!c || c.length > 32 || /\d/.test(c)) return null;
  if (/\b(trust|trustee|estate|owner|holdings?|properties|realty|associates? of|unknown|n\/a|none|individual|homeowner)\b/i.test(c)) return null;
  if (c.split(/\s+/).length > 4) return null;
  // Must read as a firm, not a person: require a firm word in the name.
  if (!/\b(architect\w*|design|studio|construction|builders?|building|contracting|contractors?|engineer\w*|group|partners|associates|restoration|roofing|development|developers|management|consult\w*)\b/i.test(c)) return null;
  return isShouting(c) ? titleCase(c) : c;
};

/* ---------------------------------------------------------- classification */

const SCOPE_RULES: Array<[Scope, RegExp]> = [
  ["DEMOLITION", /\bdemoli|\bdemo\b|^DM$|\bDM\b/],
  ["NEW_CONSTRUCTION", /new (building|construction|structure)|\bNB\b|new-construction/i],
  ["ADDITION", /\baddition\b/i],
  ["RECERTIFICATION", /recertif|milestone inspection/i],
  ["FACADE", /fa[cç]ade|exterior wall|\bfisp\b|cladding|curtain ?wall/i],
  ["ROOF", /\broof/i],
  ["RESTORATION", /restor|remediat|fire damage|water damage|abatement/i],
  ["INTERIOR", /interior|tenant improvement|fit[- ]?out|build[- ]?out/i],
  ["ALTERATION", /alteration|\balter\b|\bA[123]\b/],
  ["RENOVATION", /renovat|remodel|rehab|repair|windows|doors/i],
  ["MEP", /plumb|electric|mechanical|hvac|\bac\b|air condition|heating|\bgas\b|boiler|sprinkler|fire alarm|\bmep\b/i],
];

export const classifyScope = (text: string): Scope | null => {
  for (const [scope, re] of SCOPE_RULES) if (re.test(text)) return scope;
  return null;
};

const mepTrade = (text: string) =>
  /plumb|\bgas\b/i.test(text) ? "plumbing" : /electric/i.test(text) ? "electrical" : "mechanical";

const scopeLabel = (scope: Scope | null, text: string): string | null => {
  switch (scope) {
    case "DEMOLITION": return "demolition";
    case "NEW_CONSTRUCTION": return "new construction";
    case "ADDITION": return "addition";
    case "RECERTIFICATION": return "building recertification";
    case "FACADE": return "facade work";
    case "ROOF": return "roofing work";
    case "RESTORATION": return "restoration work";
    case "INTERIOR": return "interior renovation";
    case "ALTERATION": return "alteration";
    case "RENOVATION": return "renovation";
    case "MEP": return `${mepTrade(text)} work`;
    default: return null;
  }
};

const ORG_ROLE: Record<string, Role> = {
  "architecture-firm": "ARCHITECT",
  "general-contractor": "CONTRACTOR",
  developer: "OWNER",
  "property-owner": "OWNER",
  industrial: "OWNER",
  "data-center": "OWNER",
  "property-manager": "PROPERTY_MANAGER",
  "facility-operator": "PROPERTY_MANAGER",
  multifamily: "PROPERTY_MANAGER",
  "hotel-group": "PROPERTY_MANAGER",
  "retail-brand": "PROPERTY_MANAGER",
  hospital: "PROPERTY_MANAGER",
  surveyor: "ENGINEER",
  "reality-capture-company": "ENGINEER",
  government: "GOVERNMENT",
  school: "GOVERNMENT",
};

export const classifyRole = (f: Pick<V2Facts, "contactTitle" | "organizationType" | "company">): Role => {
  const t = f.contactTitle ?? "";
  if (/architect|design (director|manager)/i.test(t)) return "ARCHITECT";
  if (/engineer|structural/i.test(t)) return "ENGINEER";
  if (/superintendent|construction manager|project manager|preconstruction|estimator/i.test(t)) return "CONTRACTOR";
  if (/facilit|property manager|building manager|asset manager/i.test(t)) return "PROPERTY_MANAGER";
  if (/owner|developer|principal|president|founder/i.test(t)) return "OWNER";
  if (/restoration|remediation|roofing/i.test(f.company ?? "")) return "RESTORATION";
  return ORG_ROLE[f.organizationType ?? ""] ?? "UNKNOWN";
};

const DESIGN_SCOPES: Scope[] = ["RENOVATION", "ALTERATION", "INTERIOR", "ADDITION", "RESTORATION"];

/** One service angle per draft, chosen by explicit precedence. */
export const selectAngle = (f: V2Facts, scope: Scope | null, role: Role): { angle: Angle; rule: string } => {
  if (f.existingClient) return { angle: "RELATIONSHIP", rule: "existing_client → relationship" };
  if (f.hasScanData) return { angle: "REMOTE_BIM", rule: "record mentions existing scan data → remote BIM" };
  if (scope === "DEMOLITION") return { angle: "PRE_DEMOLITION", rule: "demolition scope → pre-demolition record" };
  if (scope === "ROOF" || scope === "FACADE" || scope === "RECERTIFICATION")
    return { angle: "ENVELOPE", rule: `${scope.toLowerCase()} scope → envelope documentation` };
  if (role === "RESTORATION" || scope === "RESTORATION")
    return { angle: "RESTORATION", rule: "restoration role/scope → condition documentation" };
  if ((scope === "NEW_CONSTRUCTION" || scope === "ADDITION") && (role === "CONTRACTOR" || role === "OWNER"))
    return { angle: "PROGRESS", rule: `${scope.toLowerCase().replace("_", " ")} + ${role.toLowerCase()} → progress capture` };
  if (role === "CONTRACTOR" && (f.squareFeet ?? 0) >= 50_000 && scope && DESIGN_SCOPES.includes(scope))
    return { angle: "PROGRESS", rule: "contractor + ≥50,000 SF renovation → progress capture" };
  if (scope === "MEP") return { angle: "MEP_CONDITIONS", rule: "MEP trade scope → above-ceiling / MEP conditions" };
  if ((role === "ARCHITECT" || role === "ENGINEER") && (!scope || DESIGN_SCOPES.includes(scope) || scope === "NEW_CONSTRUCTION"))
    return { angle: "SCAN_TO_BIM", rule: `${role.toLowerCase()} → Scan-to-BIM / existing conditions` };
  if (role === "CONTRACTOR") return { angle: "FIELD_CONDITIONS", rule: "contractor → field conditions / coordination" };
  if (role === "OWNER" || role === "PROPERTY_MANAGER" || role === "GOVERNMENT")
    return { angle: "OWNER_RECORD", rule: `${role.toLowerCase().replace("_", " ")} → building record` };
  if (scope && DESIGN_SCOPES.includes(scope)) return { angle: "SCAN_TO_BIM", rule: "design-relevant scope, role unknown → existing conditions" };
  return { angle: "GENERIC", rule: "no specific rule matched → general capability" };
};

/* ----------------------------------------------------------------- writer */

type Maybe = string | null;

export function renderOutreachV2(f: V2Facts): V2Draft {
  const rules: string[] = [];
  const used: Record<string, string | number | boolean> = {};
  const scope = classifyScope(f.scopeText);
  const label = scopeLabel(scope, f.scopeText);
  const role = classifyRole(f);
  const { angle, rule } = selectAngle(f, scope, role);
  rules.push(`scope: ${scope ?? "unclassified"}`, `role: ${role}`, `angle: ${rule}`);
  if (scope) used.scope = label!;
  if (role !== "UNKNOWN") used.role = role;

  const address = displayAddress(f.address, f.city);
  // A property name is used only when it is a real name, not a repeat of the address.
  const pn = tidy(f.propertyName);
  const place = pn && pn.length <= 60 && !/\d/.test(pn) ? pn : address;
  if (address) used.address = address;
  const market =
    f.marketLabel || (f.city && f.state ? `${tidy(f.city)}, ${f.state}` : tidy(f.city)) || null;
  if (market) used.market = market;
  const sf = f.squareFeet && f.squareFeet >= 5_000 ? Math.round(f.squareFeet / 1000) * 1000 : null;
  if (sf) used.square_feet = sf;

  /* greeting */
  const first = verifiedFirstName(f.contactName);
  const greeting = first ? `Hi ${first},` : "Hello,";
  const greetingKind = first ? "FIRST_NAME" : "HELLO";
  rules.push(
    first ? "greeting: verified contact first name" : "greeting: no verified person → Hello",
  );
  if (first) used.first_name = first;

  const teamRef = role === "ARCHITECT" ? "the design team" : role === "CONTRACTOR" ? "your team" : "the project team";

  /* opening */
  const openings: Maybe[] =
    angle === "RELATIONSHIP"
      ? [
          place ? `Good to be in touch again — I wanted to reach out about ${place}.` : "Good to be in touch again.",
          "Checking in — happy to pick up the next project the same way as the previous ones.",
        ]
      : f.signalType === "FEDERAL"
        ? [
            f.noticeTitle ? `I came across the published notice for ${tidy(f.noticeTitle)}.` : "I came across your recently published notice.",
          ]
        : f.signalType === "PERMIT" && address
          ? [
              label ? `I came across the permit for the ${label} at ${address}.` : null,
               label ? `I came across the recent permit filing for the ${label} at ${address}.` : null,
               label ? `I'm reaching out regarding the ${label} at ${address}.` : null,
               label && ["SCAN_TO_BIM", "FIELD_CONDITIONS", "OWNER_RECORD"].includes(angle)
                 ? `C4 may be useful for the ${label} at ${address} if existing-condition documentation is still needed.`
                 : null,
               place ? `I wanted to reach out regarding ${place} in case reality capture is still part of the project scope.` : null,
              label && scope && DESIGN_SCOPES.includes(scope) && ["SCAN_TO_BIM", "FIELD_CONDITIONS", "OWNER_RECORD"].includes(angle)
                ? `I came across the ${label} permit for ${address} and wanted to reach out in case ${teamRef} still needs existing-condition documentation.`
                : null,
              scope === "RECERTIFICATION" ? `I came across the recertification filing for ${address}.` : null,
              !label ? `I came across the recent permit filing for ${address}.` : null,
            ]
          : f.signalType === "PERMIT" && label
            ? [`I came across a recent ${label} permit${market ? ` in ${market}` : ""}.`]
            : [
                `C4 Consulting works with ${
                  role === "ARCHITECT" ? "architecture and design" : role === "CONTRACTOR" ? "construction" : role === "OWNER" ? "ownership" : role === "PROPERTY_MANAGER" ? "facilities and property" : "project"
                } teams${market ? ` in ${market}` : ""}, and I wanted to briefly introduce what we do.`,
              ];

  /* service statement */
  const service: Record<Angle, Maybe[]> = {
    RELATIONSHIP: [
      "We can cover capture and documentation with the same workflow and delivery format you already have.",
    ],
    REMOTE_BIM: [
      "If you already have scan data, C4 can take it straight to BIM or CAD without recapturing the building.",
    ],
    SCAN_TO_BIM: [
      scope && DESIGN_SCOPES.includes(scope)
        ? `C4 provides LiDAR capture and Scan-to-BIM/CAD for ${scope === "INTERIOR" ? "interior" : "renovation"} projects, so we can handle the site capture through the finished Revit, CAD or point-cloud deliverables.`
        : null,
      `If you're working from existing conditions, C4 can capture the property and provide the point cloud and BIM/CAD documentation for ${teamRef}.`,
      `We scan existing buildings and model them in Revit or CAD, so ${teamRef} works from measured conditions rather than legacy drawings.`,
    ],
    FIELD_CONDITIONS: [
      "C4 captures field conditions with 3D laser scanning and delivers registered point clouds and as-built CAD/BIM your team can coordinate against.",
      "For work in existing buildings, we document conditions before demolition and before walls and ceilings close, so there's a measured record to coordinate from.",
    ],
    MEP_CONDITIONS: [
      "For MEP work in an existing building, C4 can laser-scan above-ceiling and mechanical spaces and deliver point clouds or as-built models for routing and coordination.",
      "C4 documents existing mechanical, electrical and plumbing conditions with 3D laser scanning, so new work can be coordinated against what's actually installed.",
    ],
    PROGRESS: [
      "On active construction, C4 can capture the site at set milestones — baseline, before concealment and closeout — so the team has a consistent measured record over time.",
      "C4 provides recurring reality capture during construction, returning at the intervals or milestones the team sets and delivering an organized point-cloud and visual record.",
    ],
    PRE_DEMOLITION: [
      "Before demolition, C4 can capture the building as it stands, giving the team a measured record of existing conditions to design and coordinate from.",
      "A laser scan ahead of demolition gives the team a measured record of the existing structure before anything is removed.",
    ],
    ENVELOPE: [
      "C4 documents roofs and facades with LiDAR and drone capture and delivers measured elevations, roof plans or point clouds.",
      "For facade and roof work, we capture the building envelope from the ground and the air and turn it into measured drawings or models.",
    ],
    RESTORATION: [
      "C4 provides laser scanning and visual documentation before, during and after restoration work, giving the team a measured record of conditions.",
    ],
    OWNER_RECORD: [
      "C4 documents existing buildings with 3D laser scanning and delivers point clouds, floor plans or BIM models the owner can use for design, leasing and facility records.",
      "We capture existing buildings and turn them into measured floor plans, point clouds or BIM models, so ownership has an accurate record for planning and future work.",
    ],
    GENERIC: [
      "C4 captures existing buildings and sites and delivers point clouds, CAD, BIM or virtual documentation, depending on what the project needs.",
    ],
  };

  /* Optional portfolio sentence — only with verified multi-property/project evidence. */
  const portfolio =
    angle !== "RELATIONSHIP" && f.verifiedMultiProperty === true && ["OWNER", "PROPERTY_MANAGER", "CONTRACTOR", "ARCHITECT"].includes(role)
      ? "If your team works across more than one property, we can also run capture across a portfolio to one consistent documentation standard."
      : null;
  if (portfolio) rules.push("portfolio: verified organization evidence spans multiple properties/projects");

  /* call to action */
  const ctas: Maybe[] =
    angle === "RELATIONSHIP"
      ? ["If scope is taking shape, send it over and I'll put a capture plan together."]
      : angle === "PROGRESS"
        ? [
            "If recurring documentation would be useful on this one, I can suggest a capture schedule.",
            "Happy to outline what a milestone-based capture plan would look like for the project.",
          ]
        : [
            scope && DESIGN_SCOPES.includes(scope) && ["SCAN_TO_BIM", "FIELD_CONDITIONS", "OWNER_RECORD"].includes(angle)
              ? "If the existing-conditions scope hasn't been completed yet, I can take a look at the project information and suggest a capture approach."
              : null,
            "Happy to review the project and let you know what capture approach would make sense.",
            `If it would help, I can outline how a capture would run${sf ? ` for a building of roughly ${sf.toLocaleString("en-US")} SF` : ""} and what the deliverables would look like.`,
            address ? `If that's useful for ${address}, I'm glad to walk through timing and deliverables.` : null,
          ];

  /* subject */
  const scopeWord =
    scope === "RENOVATION" ? "renovation" : scope === "ALTERATION" ? "alteration" : scope === "INTERIOR" ? "interior renovation" : scope === "ADDITION" ? "addition" : null;
  const subjects: Maybe[] = place
    ? [
        place,
        ["SCAN_TO_BIM", "FIELD_CONDITIONS", "OWNER_RECORD", "PRE_DEMOLITION", "MEP_CONDITIONS"].includes(angle) ? `Existing conditions — ${place}` : null,
        scopeWord ? `${place} ${scopeWord}` : null,
        `Reality capture for ${place}`,
        angle === "SCAN_TO_BIM" ? `Scan-to-BIM — ${place}` : null,
        angle === "PROGRESS" ? `Progress capture — ${place}` : null,
        angle === "ENVELOPE" ? `Roof and facade documentation — ${place}` : null,
        angle === "RELATIONSHIP" ? `C4 on ${place}` : null,
      ]
    : [
        angle === "RELATIONSHIP" ? "Next project with C4" : null,
        `Existing-conditions capture${market ? ` in ${market}` : ""}`,
        `Reality capture${market ? ` in ${market}` : ""}`,
      ];

  const choose = (name: string, list: Maybe[]) => {
    const eligible = list.filter((x): x is string => Boolean(x));
    const chosen = pick(f.seed, name, eligible);
    rules.push(`${name}: variant ${eligible.indexOf(chosen) + 1} of ${eligible.length} eligible`);
    return chosen;
  };

  const opening = choose("opening", openings);
  const statement = choose("service", service[angle]);
  const cta = choose("cta", ctas);
  const subject = choose("subject", subjects);

  // An opening that already offers existing-condition help pairs with a direct CTA only.
  const body = [
    greeting,
    "",
    opening,
    "",
    statement,
    ...(portfolio ? ["", portfolio] : []),
    "",
    cta,
    ...(f.link ? ["", f.link] : []),
    "",
    "Christopher",
    "C4 Consulting",
  ].join("\n");

  if (PRICE_PATTERN.test(body) || PRICE_PATTERN.test(subject)) {
    throw new Error("C4_OUTREACH_V2 refused to produce a draft containing pricing language");
  }

  return {
    generator: OUTREACH_V2_VERSION,
    subject,
    body,
    angle,
    scope,
    role,
    greeting: greetingKind,
    rules,
    factsUsed: used,
    containsPricing: false,
  };
}

/* ------------------------------------------------ opportunity row adapter */

type AnyRow = Record<string, unknown>;
const s = (v: unknown) => (v == null ? null : String(v));

/** Builds V2 facts from a stored opportunity row — only retained fields. */
export function factsFromOpportunityRow(row: AnyRow, extra: { companyOpportunityCount?: number; verifiedMultiProperty?: boolean } = {}): V2Facts {
  const signalType: SignalType = row.notice_id ? "FEDERAL" : row.permit_relevance || row.permit_number ? "PERMIT" : row.lead_id ? "INBOUND" : "ACCOUNT";
  return {
    seed: String(row.id ?? row.dedupe_key ?? ""),
    signalType,
    scopeText: [row.permit_type, row.trigger, row.permit_category, row.detected_project_type].filter(Boolean).join(" · "),
    organizationType: s(row.organization_type),
    contactName: s(row.contact_name),
    contactTitle: s(row.contact_title),
    company: s(row.company),
    propertyName: s(row.property_name),
    address: s(row.address),
    city: s(row.city),
    state: s(row.state),
    marketLabel: null,
    squareFeet: row.square_feet == null ? null : Number(row.square_feet),
    services: Array.isArray(row.recommended_services) ? (row.recommended_services as string[]) : [],
    existingClient: Boolean(row.existing_client),
    companyOpportunityCount: extra.companyOpportunityCount ?? 0,
    verifiedMultiProperty: extra.verifiedMultiProperty === true,
    hasScanData: /point ?cloud|\be57\b|\brcp\b|\blas\b|existing scan/i.test(String(row.notes ?? "")),
    noticeTitle: row.notice_id ? s(row.title) : null,
    // Links always point at the production site, whatever host generated them.
    link: s(row.outreach_url)?.replace(/^https?:\/\/[^/]+/i, "https://consultc4.com") ?? null,
  };
}
