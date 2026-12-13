import { useMemo, useState } from "react";
import AdminShell from "./AdminShell";
import { upsertOpportunity } from "@/lib/opportunityStore";
import { buildOpportunity, type OpportunityInput } from "@/lib/opportunity";
import type { OrganizationType } from "@/config/opportunityRules";
import { toast } from "sonner";
import { Link } from "react-router-dom";

/** Supported target fields. Nothing is required except company or address. */
const FIELDS = [
  "company",
  "organization_type",
  "project",
  "address",
  "city",
  "state",
  "country",
  "website",
  "trigger",
  "trigger_date",
  "contact_name",
  "contact_title",
  "email",
  "phone",
  "source",
  "source_url",
  "source_record_id",
  "square_feet",
  "acres",
  "notes",
] as const;
type Field = (typeof FIELDS)[number];

/** Minimal RFC4180-ish CSV parser — quoted fields and embedded commas. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") { row.push(cell); cell = ""; }
    else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (ch !== "\r") cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

const guess = (header: string): Field | "" => {
  const h = header.toLowerCase().replace(/[^a-z0-9]/g, "");
  const map: Record<string, Field> = {
    company: "company", organization: "organization_type", organizationtype: "organization_type", orgtype: "organization_type",
    project: "project", property: "project", projectname: "project", address: "address", street: "address",
    city: "city", state: "state", region: "state", country: "country", website: "website", url: "website",
    trigger: "trigger", event: "trigger", description: "trigger", permitdescription: "trigger",
    triggerdate: "trigger_date", date: "trigger_date", permitdate: "trigger_date",
    contactname: "contact_name", contact: "contact_name", name: "contact_name",
    contacttitle: "contact_title", title: "contact_title", role: "contact_title",
    email: "email", phone: "phone", source: "source", sourceurl: "source_url",
    sourcerecordid: "source_record_id", permitnumber: "source_record_id", recordid: "source_record_id",
    squarefeet: "square_feet", sf: "square_feet", sqft: "square_feet", acres: "acres", notes: "notes",
  };
  return map[h] ?? "";
};

const num = (v: string) => {
  const n = Number(v.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
};

const toInput = (row: string[], mapping: (Field | "")[], defaultSource: string, isDemo: boolean): OpportunityInput | null => {
  const get = (f: Field) => {
    const i = mapping.indexOf(f);
    return i >= 0 ? (row[i] ?? "").trim() : "";
  };
  const company = get("company");
  const address = get("address");
  if (!company && !address) return null;
  return {
    // Work descriptions, even unrecognized permit codes, belong to project review.
    kind: address || get("project") || get("trigger") ? "PROJECT" : undefined,
    company: company || address,
    organizationType: (get("organization_type") || null) as OrganizationType | null,
    website: get("website") || null,
    propertyName: get("project") || null,
    address: address || null,
    city: get("city") || null,
    state: get("state") || null,
    country: get("country") || null,
    contactName: get("contact_name") || null,
    contactTitle: get("contact_title") || null,
    email: get("email") || null,
    phone: get("phone") || null,
    source: get("source") || defaultSource,
    sourceUrl: get("source_url") || null,
    sourceRecordId: get("source_record_id") || null,
    trigger: get("trigger") || null,
    triggerDate: get("trigger_date") || null,
    squareFeet: num(get("square_feet")),
    acres: num(get("acres")),
    notes: get("notes") || null,
    isDemo,
  };
};

const OpportunityImport = () => {
  const [rows, setRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<(Field | "")[]>([]);
  const [hasHeader, setHasHeader] = useState(true);
  const [defaultSource, setDefaultSource] = useState("Manual CSV import");
  const [isDemo, setIsDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ created: number; enriched: number; skipped: number; log: string[] } | null>(null);

  const dataRows = hasHeader ? rows.slice(1) : rows;

  const preview = useMemo(
    () =>
      dataRows.slice(0, 5).map((r) => {
        const input = toInput(r, mapping, defaultSource, isDemo);
        if (!input) return null;
        const built = buildOpportunity(input);
        return { input, built };
      }),
    [dataRows, mapping, defaultSource, isDemo],
  );

  const onFile = async (file: File) => {
    const parsed = parseCsv(await file.text());
    setRows(parsed);
    setMapping((parsed[0] ?? []).map((h) => guess(h)));
    setResult(null);
  };

  const runImport = async () => {
    setBusy(true);
    const log: string[] = [];
    let created = 0, enriched = 0, skipped = 0;
    for (const r of dataRows) {
      const input = toInput(r, mapping, defaultSource, isDemo);
      if (!input) { skipped++; continue; }
      try {
        const res = await upsertOpportunity(input);
        if (res.action === "created") created++; else enriched++;
        log.push(`${res.action === "created" ? "CREATED" : "ENRICHED"} · ${input.company} · ${res.priority} · ${res.reason}`);
      } catch (e: any) {
        skipped++;
        log.push(`SKIPPED · ${input.company} · ${e.message ?? "error"}`);
      }
    }
    setBusy(false);
    setResult({ created, enriched, skipped, log });
    toast.success(`${created} created, ${enriched} enriched, ${skipped} skipped`);
  };

  return (
    <AdminShell>
      <Link to="/admin/opportunities" className="mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground">
        ← Opportunities
      </Link>
      <h1 className="mt-4 font-display text-4xl">Import opportunities</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
        Map your columns, then import. Every row runs through deduplication, service matching,
        priority scoring and outreach drafting. Missing columns stay unknown — nothing is invented.
      </p>

      <div className="mt-8 flex flex-wrap items-center gap-6">
        <input
          type="file"
          accept=".csv,text/csv"
          aria-label="CSV file"
          onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
          className="text-sm"
        />
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} />
          First row is a header
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={isDemo} onChange={(e) => setIsDemo(e.target.checked)} />
          Mark as DEMO data
        </label>
        <label className="flex items-center gap-2 text-sm">
          <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Default source</span>
          <input
            value={defaultSource}
            onChange={(e) => setDefaultSource(e.target.value)}
            className="border border-border bg-background px-3 py-1.5 text-xs"
          />
        </label>
      </div>

      {rows.length > 0 && (
        <>
          <h2 className="mt-12 mono text-[11px] uppercase tracking-[0.18em] text-accent">Field mapping</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(rows[0] ?? []).map((h, i) => (
              <label key={i} className="flex items-center justify-between gap-3 border border-border px-3 py-2">
                <span className="truncate text-xs">{hasHeader ? h : `Column ${i + 1}`}</span>
                <select
                  value={mapping[i] ?? ""}
                  onChange={(e) => {
                    const next = [...mapping];
                    next[i] = e.target.value as Field | "";
                    setMapping(next);
                  }}
                  className="border border-border bg-background px-2 py-1 text-xs"
                >
                  <option value="">Ignore</option>
                  {FIELDS.map((f) => (
                    <option key={f} value={f}>{f}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>

          <h2 className="mt-12 mono text-[11px] uppercase tracking-[0.18em] text-accent">Preview ({dataRows.length} rows)</h2>
          <div className="mt-4 border-t border-border">
            {preview.map((p, i) =>
              p ? (
                <div key={i} className="border-b border-border py-4 text-sm">
                  <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                    {p.built.score.priority} · {p.built.kind} · {p.built.match.triggerLabel ?? "no trigger"} ·{" "}
                    {p.built.coverage.status}
                  </span>
                  <p className="mt-1">{p.input.company} — {p.input.propertyName ?? p.input.address ?? "—"}</p>
                  <p className="text-muted-foreground">
                    {p.built.match.services.join(", ") || "—"} ·{" "}
                    {p.built.value.low != null ? `$${p.built.value.low.toLocaleString()}–$${p.built.value.high!.toLocaleString()}` : p.built.value.basis}
                  </p>
                </div>
              ) : (
                <div key={i} className="border-b border-border py-4 text-sm text-muted-foreground">
                  Row skipped — no company or address.
                </div>
              ),
            )}
          </div>

          <button onClick={runImport} disabled={busy} className="btn-solid mt-8">
            {busy ? "Importing…" : `Import ${dataRows.length} rows`}
          </button>
        </>
      )}

      {result && (
        <div className="mt-10 border-t border-border pt-6">
          <p className="text-sm">
            {result.created} created · {result.enriched} enriched into existing opportunities · {result.skipped} skipped
          </p>
          <div className="mt-4 max-h-80 overflow-auto border border-border p-4">
            {result.log.map((l, i) => (
              <p key={i} className="mono text-[10px] text-muted-foreground">{l}</p>
            ))}
          </div>
        </div>
      )}
    </AdminShell>
  );
};

export default OpportunityImport;
