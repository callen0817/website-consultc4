import { useEffect, useMemo, useState } from "react";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";
import { Loader2 } from "lucide-react";

type Territory = {
  id: string;
  name: string;
  market: string | null;
  base_city: string | null;
  center_latitude: number;
  center_longitude: number;
  radius_miles: number;
  capture_tier: string;
  technician: string | null;
  active: boolean;
  notes: string | null;
};

type Coverage = {
  territory_id: string | null;
  territory_rule_result: string;
  territory_capture_tier: string;
  count: number;
};

const emptyDraft = {
  name: "",
  market: "",
  base_city: "",
  center_latitude: "",
  center_longitude: "",
  radius_miles: "60",
  capture_tier: "COVERED",
  technician: "",
  notes: "",
};

const Territories = () => {
  const [rows, setRows] = useState<Territory[]>([]);
  const [coverage, setCoverage] = useState<Coverage[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState(emptyDraft);

  const load = async () => {
    setLoading(true);
    const [t, p] = await Promise.all([
      supabase.from("service_territories").select("*").order("name"),
      supabase
        .from("intel_properties")
        .select("territory_id,territory_rule_result,territory_capture_tier")
        .limit(20000),
    ]);
    if (t.error) setError(t.error.message);
    setRows((t.data ?? []) as Territory[]);
    const tally = new Map<string, Coverage>();
    for (const r of (p.data ?? []) as Omit<Coverage, "count">[]) {
      const key = `${r.territory_id ?? "none"}|${r.territory_rule_result}|${r.territory_capture_tier}`;
      const existing = tally.get(key);
      if (existing) existing.count += 1;
      else tally.set(key, { ...r, count: 1 });
    }
    setCoverage([...tally.values()].sort((a, b) => b.count - a.count));
    setLoading(false);
  };

  useEffect(() => {
    void load();
  }, []);

  const byTerritory = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of coverage) {
      if (!c.territory_id) continue;
      m.set(c.territory_id, (m.get(c.territory_id) ?? 0) + c.count);
    }
    return m;
  }, [coverage]);

  const undetermined = coverage
    .filter((c) => c.territory_rule_result === "UNDETERMINED")
    .reduce((s, c) => s + c.count, 0);
  const outside = coverage
    .filter((c) => c.territory_rule_result === "OUTSIDE_TERRITORY_RULES")
    .reduce((s, c) => s + c.count, 0);
  const matched = coverage
    .filter((c) => c.territory_rule_result === "TERRITORY_RULE_MATCH")
    .reduce((s, c) => s + c.count, 0);

  const patch = async (id: string, values: Partial<Territory>) => {
    setSaving(true);
    const { error: e } = await supabase.from("service_territories").update(values).eq("id", id);
    setError(e?.message ?? null);
    setSaving(false);
    await load();
  };

  const create = async () => {
    const lat = Number(draft.center_latitude);
    const lon = Number(draft.center_longitude);
    const radius = Number(draft.radius_miles);
    if (!draft.name.trim() || !Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(radius)) {
      setError("Name, centre latitude, centre longitude and radius are required.");
      return;
    }
    setSaving(true);
    const { error: e } = await supabase.from("service_territories").insert({
      name: draft.name.trim(),
      market: draft.market.trim() || null,
      base_city: draft.base_city.trim() || null,
      center_latitude: lat,
      center_longitude: lon,
      radius_miles: radius,
      capture_tier: draft.capture_tier,
      technician: draft.technician.trim() || null,
      notes: draft.notes.trim() || null,
      active: true,
    });
    setError(e?.message ?? null);
    setSaving(false);
    if (!e) setDraft(emptyDraft);
    await load();
  };

  return (
    <AdminShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl">Service territories</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Each territory is a centre point and radius. When a property's own source-published
            location falls inside an active territory the record is marked TERRITORY RULE MATCH and
            carries that territory's capture tier. This is a configured rule outcome, not a promise
            that a specific site visit is convenient. Locations without source coordinates stay
            UNDETERMINED — nothing is geocoded or guessed.
          </p>
        </div>
        {saving && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
      </div>

      {error && (
        <p className="mt-6 border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </p>
      )}

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Inside a territory rule", value: matched },
          { label: "Outside every territory rule", value: outside },
          { label: "Undetermined (no source location)", value: undetermined },
        ].map((s) => (
          <div key={s.label} className="border border-border px-5 py-4">
            <p className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">{s.label}</p>
            <p className="mt-2 font-display text-2xl">{s.value.toLocaleString()}</p>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="mt-10 flex justify-center">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="mt-10 overflow-x-auto border border-border">
          <table className="w-full text-sm">
            <thead className="bg-muted/40">
              <tr className="mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
                <th className="px-4 py-3 text-left">Territory</th>
                <th className="px-4 py-3 text-left">Market</th>
                <th className="px-4 py-3 text-left">Centre</th>
                <th className="px-4 py-3 text-left">Radius (mi)</th>
                <th className="px-4 py-3 text-left">Capture tier</th>
                <th className="px-4 py-3 text-left">Technician</th>
                <th className="px-4 py-3 text-left">Buildings matched</th>
                <th className="px-4 py-3 text-left">Active</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="border-t border-border align-top">
                  <td className="px-4 py-3">
                    <p className="font-medium">{t.name}</p>
                    {t.notes && <p className="mt-1 text-xs text-muted-foreground">{t.notes}</p>}
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{t.market ?? "—"}</td>
                  <td className="px-4 py-3 mono text-xs text-muted-foreground">
                    {Number(t.center_latitude).toFixed(4)}, {Number(t.center_longitude).toFixed(4)}
                    {t.base_city ? <span className="block">{t.base_city}</span> : null}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      defaultValue={t.radius_miles}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v !== Number(t.radius_miles)) void patch(t.id, { radius_miles: v });
                      }}
                      className="w-20 border border-border bg-background px-2 py-1 text-sm"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={t.capture_tier}
                      onChange={(e) => void patch(t.id, { capture_tier: e.target.value })}
                      className="border border-border bg-background px-2 py-1 text-sm"
                    >
                      <option value="COVERED">COVERED</option>
                      <option value="TRAVEL_REQUIRED">TRAVEL_REQUIRED</option>
                    </select>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">{t.technician ?? "—"}</td>
                  <td className="px-4 py-3">{(byTerritory.get(t.id) ?? 0).toLocaleString()}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => void patch(t.id, { active: !t.active })}
                      className="mono text-[10px] uppercase tracking-[0.14em] underline"
                    >
                      {t.active ? "Active" : "Inactive"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-12 border border-border px-6 py-6">
        <h2 className="font-display text-xl">Add a territory</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Use a real centre point for the city or technician base. Changing rules here affects how
          future records are evaluated; existing records keep the result recorded at the time they
          were processed until they are re-evaluated.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["name", "Name"],
            ["market", "Market"],
            ["base_city", "Base city"],
            ["center_latitude", "Centre latitude"],
            ["center_longitude", "Centre longitude"],
            ["radius_miles", "Radius (miles)"],
            ["technician", "Technician"],
            ["notes", "Notes"],
          ].map(([key, label]) => (
            <label key={key} className="block">
              <span className="mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</span>
              <input
                value={draft[key as keyof typeof emptyDraft]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
                className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
              />
            </label>
          ))}
          <label className="block">
            <span className="mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">Capture tier</span>
            <select
              value={draft.capture_tier}
              onChange={(e) => setDraft({ ...draft, capture_tier: e.target.value })}
              className="mt-1 w-full border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="COVERED">COVERED</option>
              <option value="TRAVEL_REQUIRED">TRAVEL_REQUIRED</option>
            </select>
          </label>
        </div>
        <button onClick={() => void create()} disabled={saving} className="btn-solid mt-6">
          Add territory
        </button>
      </div>
    </AdminShell>
  );
};

export default Territories;
