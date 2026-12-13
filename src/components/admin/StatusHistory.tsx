import { reviewLabel } from "@/lib/opportunityReview";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Entry = {
  id: string;
  previous_status: string | null;
  new_status: string | null;
  changed_at: string;
  changed_by: string | null;
  change_source: string;
  reason: string | null;
  batch_id: string | null;
};

/** Append-only status timeline. Only changes recorded since history began are shown. */
export default function StatusHistory({ id, refreshKey = 0 }: { id: string; refreshKey?: number }) {
  const [rows, setRows] = useState<Entry[] | null>(null);
  useEffect(() => {
    supabase
      .from("opportunity_status_history")
      .select("*")
      .eq("opportunity_id", id)
      .order("changed_at", { ascending: false })
      .then(({ data }) => setRows((data as Entry[]) ?? []));
  }, [id, refreshKey]);

  if (!rows) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!rows.length)
    return <p className="text-sm text-muted-foreground">No status changes recorded since history began (Sep 25, 2026).</p>;
  return (
    <ol className="divide-y divide-border border-y border-border text-sm">
      {rows.map((r) => (
        <li key={r.id} className="grid gap-1 py-2 sm:grid-cols-[11rem_1fr_auto] sm:gap-4">
          <span className="mono text-[11px] text-muted-foreground">{new Date(r.changed_at).toLocaleString()}</span>
          <span>
            {reviewLabel(r.previous_status)} → <strong>{reviewLabel(r.new_status)}</strong>
            {r.reason && <span className="text-muted-foreground"> · {r.reason}</span>}
          </span>
          <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
            {r.change_source.replace(/_/g, " ")}
            {r.batch_id && ` · batch ${r.batch_id.slice(0, 8)}`}
            {r.changed_by ? " · staff" : " · system"}
          </span>
        </li>
      ))}
    </ol>
  );
}
