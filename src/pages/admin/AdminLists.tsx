import { useEffect, useState } from "react";
import AdminShell from "./AdminShell";
import { LeadTable } from "./Leads";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/estimate";

export const Quotes = () => <LeadTable title="Quotes" statuses={["QUOTE_PREPARATION", "QUOTE_REVIEW", "PROPOSAL_SENT"]} />;
export const Active = () => <LeadTable title="Active" statuses={["WON", "ACTIVE"]} />;

export const Issues = () => {
  const [rows, setRows] = useState<{ id: string; title: string; severity: string; status: string; detail: string | null }[]>([]);
  useEffect(() => {
    supabase.from("issues").select("id,title,severity,status,detail").order("created_at", { ascending: false }).then(({ data }) => setRows(data ?? []));
  }, []);
  return (
    <AdminShell>
      <h1 className="font-display text-4xl">Issues</h1>
      <div className="mt-10 border-t border-border">
        {rows.map((r) => (
          <div key={r.id} className="grid grid-cols-12 gap-3 border-b border-border py-5 text-sm">
            <span className="col-span-6">{r.title}</span>
            <span className="col-span-3 text-muted-foreground">{r.severity}</span>
            <span className="col-span-3 text-muted-foreground">{r.status}</span>
          </div>
        ))}
        {rows.length === 0 && <p className="py-8 text-sm text-muted-foreground">No issues logged.</p>}
      </div>
    </AdminShell>
  );
};

export const Opportunities = () => {
  const [rows, setRows] = useState<{ id: string; title: string; estimated_value: number | null; stage: string }[]>([]);
  useEffect(() => {
    supabase.from("opportunities").select("id,title,estimated_value,stage").order("created_at", { ascending: false }).then(({ data }) => setRows(data ?? []));
  }, []);
  return (
    <AdminShell>
      <h1 className="font-display text-4xl">Opportunities</h1>
      <div className="mt-10 border-t border-border">
        {rows.map((r) => (
          <div key={r.id} className="grid grid-cols-12 gap-3 border-b border-border py-5 text-sm">
            <span className="col-span-6">{r.title}</span>
            <span className="col-span-3 text-muted-foreground">{money(r.estimated_value)}</span>
            <span className="col-span-3 text-muted-foreground">{r.stage}</span>
          </div>
        ))}
        {rows.length === 0 && <p className="py-8 text-sm text-muted-foreground">No opportunities logged.</p>}
      </div>
    </AdminShell>
  );
};
