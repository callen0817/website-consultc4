import { supabase } from "@/integrations/supabase/client";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { toast } from "sonner";

/** Sends already-approved outreach via Resend. Server re-checks approval, email, and pricing. */
export async function sendApprovedOutreach(ids: string[]) {
  if (!ids.length) return;
  const { data, error } = await supabase.functions.invoke("send-outreach", { body: { ids } });
  if (error) {
    const details = error instanceof FunctionsHttpError ? await error.context.text() : error.message;
    toast.error(`Sending failed: ${details}`);
    return;
  }
  const d = data as { sent: number; skipped: number; failed: number; results: { status: string; reason?: string }[] };
  const reasons = [...new Set(d.results.filter((r) => r.status !== "sent").map((r) => r.reason))].filter(Boolean);
  toast[d.failed ? "error" : "success"](
    `Emailed ${d.sent}` + (d.skipped ? ` · ${d.skipped} not sent (${reasons.join(", ")})` : "") + (d.failed ? ` · ${d.failed} failed` : ""),
  );
}
