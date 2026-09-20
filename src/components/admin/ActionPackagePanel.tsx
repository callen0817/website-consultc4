/**
 * Action Package review surface (Phase 5F).
 * Everything shown here traces back to retained evidence, and every conclusion
 * shows its reason. Pricing is internal only — it is never written into a draft.
 */
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { money } from "@/lib/estimate";
import { generateForLead, generateForOpportunity, recordOutcome, FUNNEL_STAGES, LOST_REASONS } from "@/lib/actionPackageStore";
import type { ActionPackage } from "@/lib/actionPackage";

type Row = Record<string, any>;

const Block = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="mt-8">
    <h3 className="mono text-[10px] uppercase tracking-[0.18em] text-accent">{title}</h3>
    <div className="mt-3 border-t border-border pt-3 text-sm">{children}</div>
  </section>
);

const Line = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="grid grid-cols-3 gap-4 border-b border-border/60 py-2">
    <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{label}</span>
    <span className="col-span-2">{value ?? "—"}</span>
  </div>
);

const Tag = ({ children, tone = "muted" }: { children: React.ReactNode; tone?: "accent" | "muted" }) => (
  <span className={`mono text-[10px] uppercase tracking-[0.12em] ${tone === "accent" ? "text-accent" : "text-muted-foreground"}`}>
    {children}
  </span>
);

interface Props {
  subjectType: "OPPORTUNITY" | "LEAD";
  subjectId: string;
}

const ActionPackagePanel = ({ subjectType, subjectId }: Props) => {
  const key = subjectType === "OPPORTUNITY" ? "opportunity_id" : "lead_id";
  const [row, setRow] = useState<Row | null>(null);
  const [draft, setDraft] = useState<Row | null>(null);
  const [history, setHistory] = useState<Row[]>([]);
  const [outcomes, setOutcomes] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [lostReason, setLostReason] = useState<string>(LOST_REASONS[0]);
  const [revenue, setRevenue] = useState("");

  const load = useCallback(async () => {
    const { data: pkg } = await supabase
      .from("action_packages")
      .select("*")
      .eq(key, subjectId)
      .eq("is_current", true)
      .maybeSingle();
    setRow((pkg as Row) ?? null);
    const { data: d } = await supabase
      .from("outreach_drafts")
      .select("*")
      .eq(key, subjectId)
      .eq("is_current", true)
      .maybeSingle();
    setDraft((d as Row) ?? null);
    setSubject((d as Row)?.subject ?? "");
    setBody((d as Row)?.body ?? "");
    const { data: versions } = await supabase
      .from("outreach_drafts")
      .select("id,version,status,template_family,generated_at,edited_by_c4,is_current")
      .eq(key, subjectId)
      .order("version", { ascending: false });
    setHistory((versions as Row[]) ?? []);
    const { data: oc } = await supabase
      .from("opportunity_outcomes")
      .select("*")
      .eq(key, subjectId)
      .order("occurred_at", { ascending: false });
    setOutcomes((oc as Row[]) ?? []);
  }, [key, subjectId]);

  useEffect(() => {
    load();
  }, [load]);

  const generate = async (regenerateDraft: boolean) => {
    setBusy(true);
    try {
      const run = subjectType === "OPPORTUNITY" ? generateForOpportunity : generateForLead;
      const { pkg } = await run(subjectId, { regenerateDraft });
      toast.success(`${pkg.actionability.replace(/_/g, " ")} · ${pkg.pricing.status.replace(/_/g, " ")}`);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const patchDraft = async (fields: Row, message: string) => {
    if (!draft) return;
    setBusy(true);
    const { error } = await supabase.from("outreach_drafts").update(fields as never).eq("id", draft.id);
    setBusy(false);
    if (error) return toast.error(error.message);
    await supabase
      .from(subjectType === "OPPORTUNITY" ? "opportunities" : "leads")
      .update({ draft_status: fields.status ?? draft.status } as never)
      .eq("id", subjectId);
    toast.success(message);
    load();
  };

  const logOutcome = async (stage: (typeof FUNNEL_STAGES)[number]) => {
    setBusy(true);
    try {
      await recordOutcome({
        subjectType,
        subjectId,
        stage,
        lostReason: stage === "LOST" ? lostReason : null,
        revenue: stage === "WON" && revenue ? Number(revenue) : null,
      });
      toast.success(`Recorded ${stage.replace(/_/g, " ")}`);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const pkg = (row?.package ?? null) as ActionPackage | null;

  return (
    <section className="mt-16 border border-border p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl">Action package</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Deterministic qualification, internal pricing and a zero-cost outreach draft. No AI request is made.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button disabled={busy} onClick={() => generate(false)} className="btn-outline">
            {row ? "Regenerate package" : "Build package"}
          </button>
          <button disabled={busy} onClick={() => generate(true)} className="btn-outline">
            Regenerate draft
          </button>
        </div>
      </div>

      {!row && <p className="mt-6 text-sm text-muted-foreground">No package yet — build one to qualify this record.</p>}

      {row && (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Tag tone={row.actionability === "ACTIONABLE" ? "accent" : "muted"}>{row.actionability.replace(/_/g, " ")}</Tag>
            <Tag>version {row.version}</Tag>
            <Tag>{row.next_action?.replace(/_/g, " ")}</Tag>
            <Tag>{row.action_timing?.replace(/_/g, " ")}</Tag>
            <Tag>{row.pricing_status?.replace(/_/g, " ")}</Tag>
            {row.outdated && <Tag tone="accent">ACTION PACKAGE OUTDATED — new evidence</Tag>}
          </div>

          {row.outdated && (
            <div className="mt-4 border border-accent/40 bg-accent/5 p-4 text-sm">
              <p className="font-medium">New evidence — review package</p>
              <ul className="mt-2 list-disc pl-5 text-muted-foreground">
                {(row.outdated_reasons ?? []).map((r: string) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">
                Your edited or approved draft has not been changed. Regenerate when you want the new evidence folded in.
              </p>
            </div>
          )}

          <Block title="Why this matters">
            <p>{row.why_it_matters}</p>
            <ul className="mt-3 space-y-1 text-muted-foreground">
              {(row.actionability_reasons ?? []).map((r: string) => (
                <li key={r}>· {r}</li>
              ))}
            </ul>
          </Block>

          <Block title="Evidence">
            <Line label="Source" value={pkg?.evidence.source} />
            <Line label="Record" value={pkg?.evidence.trigger} />
            <Line label="Evidence date" value={pkg?.evidence.triggerDate} />
            <Line
              label="Freshness"
              value={pkg?.evidence.freshnessDays != null ? `${pkg.evidence.freshnessDays} days old` : "No date published"}
            />
            <Line label="Signals" value={pkg?.evidence.signalCount} />
            <Line
              label="Compound evidence"
              value={pkg?.evidence.compoundCount ? `${pkg.evidence.compoundCount} · ${pkg.evidence.compoundTypes.join(", ")}` : "None"}
            />
            <Line
              label="Official source"
              value={
                pkg?.evidence.sourceUrl ? (
                  <a href={pkg.evidence.sourceUrl} target="_blank" rel="noreferrer" className="break-all text-accent underline">
                    {pkg.evidence.sourceUrl}
                  </a>
                ) : (
                  "The agency publishes no per-record URL"
                )
              }
            />
          </Block>

          <Block title="Project / property">
            <Line label="Property" value={[pkg?.property.name, pkg?.property.address, pkg?.property.city, pkg?.property.state].filter(Boolean).join(", ")} />
            <Line
              label="Size"
              value={
                pkg?.property.squareFeet
                  ? `${pkg.property.squareFeet.toLocaleString()} sq ft (published)`
                  : pkg?.property.acres
                    ? `${pkg.property.acres.toLocaleString()} acres (published)`
                    : "Not published by the source"
              }
            />
            <Line label="Project type" value={pkg?.project.type} />
            <Line label="Work category" value={pkg?.project.category} />
            <Line
              label="Entities"
              value={
                <span className="flex flex-wrap gap-3">
                  {pkg?.property.id && <Link className="underline" to={`/admin/entities/property/${pkg.property.id}`}>Property</Link>}
                  {pkg?.project.id && <Link className="underline" to={`/admin/entities/project/${pkg.project.id}`}>Project</Link>}
                  {pkg?.companies[0]?.id && <Link className="underline" to={`/admin/entities/company/${pkg.companies[0].id}`}>Company</Link>}
                </span>
              }
            />
          </Block>

          <Block title="Who is involved">
            {(pkg?.companies ?? []).map((c, idx) => (
              <Line key={idx} label="Company" value={[c.name, c.organizationType].filter(Boolean).join(" · ")} />
            ))}
            {(pkg?.contacts ?? []).length === 0 && <Line label="Contacts" value="No retained contacts on the company record" />}
            {(pkg?.contacts ?? []).map((c, idx) => (
              <Line key={idx} label={c.title ?? "Contact"} value={[c.name, c.email, c.phone, c.source].filter(Boolean).join(" · ")} />
            ))}
          </Block>

          <Block title="C4 service & capture plan">
            <Line label="Services" value={(row.service_match ?? []).join(", ")} />
            <Line label="Capture method" value={row.capture_method ?? "Determined on review"} />
            <Line label="Delivery" value={row.service_delivery?.replace(/_/g, " ")} />
            <ul className="mt-3 space-y-1 text-muted-foreground">
              {(pkg?.service.reasons ?? []).map((r) => (
                <li key={r}>· {r}</li>
              ))}
            </ul>
          </Block>

          <Block title="Territory">
            <Line label="Territory rule" value={row.territory_result?.replace(/_/g, " ") ?? "Not evaluated"} />
            <Line label="Capture tier" value={row.territory_tier?.replace(/_/g, " ")} />
            <Line
              label="Distance"
              value={row.territory_distance_miles != null ? `${Number(row.territory_distance_miles).toFixed(1)} mi from territory base` : "—"}
            />
            <Line label="Established market" value={pkg?.territory.market ?? "Not an established market"} />
          </Block>

          <Block title="Internal pricing (never sent in cold outreach)">
            <Line label="Status" value={row.pricing_status?.replace(/_/g, " ")} />
            {row.pricing_status === "PRICE_READY" && (
              <>
                <Line label="Internal calculated" value={money(pkg?.pricing.calculated ?? null)} />
                <Line label="Customer range" value={`${money(pkg?.pricing.customerLow ?? null)} – ${money(pkg?.pricing.customerHigh ?? null)}`} />
                <Line label="Basis" value={pkg?.pricing.basis} />
                <Line label="Engine" value={pkg?.pricing.engineVersion} />
                <Line label="Territory rule used" value={pkg?.pricing.territoryRule ?? "—"} />
              </>
            )}
            {row.pricing_status !== "PRICE_READY" && (
              <>
                <Line label="Known" value={<ul>{(pkg?.pricing.known ?? []).map((k) => <li key={k}>· {k}</li>)}</ul>} />
                <Line label="Missing" value={<ul>{(pkg?.pricing.missing ?? []).map((k) => <li key={k}>· {k}</li>)}</ul>} />
                <Line label="Why" value={pkg?.pricing.explanation} />
              </>
            )}
            {(pkg?.pricing.reviewFlags ?? []).length > 0 && (
              <Line label="Review flags" value={<ul>{pkg!.pricing.reviewFlags.map((f) => <li key={f}>· {f}</li>)}</ul>} />
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              Customer pricing is presented only when the project is confirmed and C4 prepares a proposal.
            </p>
          </Block>

          <Block title="Suggested recipient">
            {pkg?.recipient ? (
              <>
                <Line label="Name" value={pkg.recipient.name} />
                <Line label="Role" value={pkg.recipient.title} />
                <Line label="Email" value={pkg.recipient.email ?? "No retained email"} />
                <Line label="Phone" value={pkg.recipient.phone ?? "—"} />
                <Line label="Provenance" value={pkg.recipient.source ?? "From the source record"} />
                <Line label="Why selected" value={pkg.recipient.reason} />
              </>
            ) : (
              <p className="text-muted-foreground">
                NONE — no retained contact exists. Next action is FIND CONTACT; no address is ever guessed.
              </p>
            )}
          </Block>

          <Block title="Draft message">
            {draft ? (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-4">
                  <Tag>{draft.status.replace(/_/g, " ")}</Tag>
                  <Tag>{draft.template_family} v{draft.template_version}</Tag>
                  <Tag>version {draft.version}</Tag>
                  <Tag>{draft.generator.replace(/_/g, " ").toLowerCase()} · $0</Tag>
                  {draft.edited_by_c4 && <Tag tone="accent">C4 edited</Tag>}
                </div>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  aria-label="Draft subject"
                  className="w-full border border-border bg-background px-4 py-3 text-sm outline-none focus:border-foreground"
                />
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={14}
                  aria-label="Draft message"
                  className="w-full border border-border bg-background px-4 py-3 text-sm outline-none focus:border-foreground"
                />
                <div className="flex flex-wrap gap-3">
                  <button disabled={busy} className="btn-outline" onClick={() => patchDraft({ subject, body, edited_by_c4: true, status: "C4_REVIEW" }, "Edit saved")}>
                    Save edit
                  </button>
                  <button
                    disabled={busy}
                    className="btn-solid"
                    onClick={() => patchDraft({ subject, body, status: "APPROVED", approved_at: new Date().toISOString() }, "Approved")}
                  >
                    Approve
                  </button>
                  <button disabled={busy} className="btn-outline" onClick={() => patchDraft({ status: "READY_TO_SEND" }, "Marked ready to send")}>
                    Ready to send
                  </button>
                </div>
                <p className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                  Sending is manual — C4 sends every approved message.
                </p>
                {history.length > 1 && (
                  <div className="pt-2">
                    <span className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">Versions</span>
                    <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                      {history.map((h) => (
                        <li key={h.id}>
                          v{h.version} · {h.template_family} · {h.status} · {new Date(h.generated_at).toLocaleString()}
                          {h.is_current ? " · current" : ""}
                          {h.edited_by_c4 ? " · C4 edited" : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <p className="text-muted-foreground">
                No draft — a draft is only prepared for an actionable record with a retained recipient.
              </p>
            )}
          </Block>

          <Block title="Next action">
            <Line label="Action" value={row.next_action?.replace(/_/g, " ")} />
            <Line label="Reason" value={row.next_action_reason} />
            <Line label="Timing" value={`${row.action_timing?.replace(/_/g, " ")}${row.deadline_date ? ` · ${row.deadline_date}` : ""}`} />
          </Block>

          <Block title="Outcome">
            <div className="flex flex-wrap items-center gap-3">
              {FUNNEL_STAGES.filter((s) => !["DISCOVERED", "ACTIONABLE", "DRAFTED"].includes(s)).map((s) => (
                <button key={s} disabled={busy} onClick={() => logOutcome(s)} className="btn-outline text-[11px]">
                  {s.replace(/_/g, " ")}
                </button>
              ))}
            </div>
            <div className="mt-3 flex flex-wrap gap-3">
              <label className="text-xs text-muted-foreground">
                Lost reason
                <select value={lostReason} onChange={(e) => setLostReason(e.target.value)} className="ml-2 border border-border bg-background px-2 py-1 text-xs">
                  {LOST_REASONS.map((r) => (
                    <option key={r} value={r}>{r.replace(/_/g, " ")}</option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-muted-foreground">
                Won revenue
                <input value={revenue} onChange={(e) => setRevenue(e.target.value)} inputMode="numeric" className="ml-2 w-28 border border-border bg-background px-2 py-1 text-xs" />
              </label>
            </div>
            {outcomes.length > 0 && (
              <ul className="mt-4 space-y-1 text-xs text-muted-foreground">
                {outcomes.map((o) => (
                  <li key={o.id}>
                    {new Date(o.occurred_at).toLocaleString()} · {o.stage}
                    {o.lost_reason ? ` · ${o.lost_reason}` : ""}
                    {o.revenue ? ` · ${money(Number(o.revenue))}` : ""}
                    {o.is_test ? " · TEST" : ""}
                  </li>
                ))}
              </ul>
            )}
          </Block>
        </>
      )}
    </section>
  );
};

export default ActionPackagePanel;
