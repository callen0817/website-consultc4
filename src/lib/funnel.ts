import { supabase } from "@/integrations/supabase/client";

const KEY = "c4_session_id";
const ATTR = "c4_attribution";

export const sessionId = () => {
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(KEY, id);
  }
  return id;
};

export interface Attribution {
  lead_source: string;
  campaign: string | null;
  campaign_slug: string | null;
  campaign_id: string | null;
  landing_variant: string | null;
  landing_page: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  referrer: string | null;
}

/** Acquisition events tracked across the funnel. */
export type FunnelEvent =
  | "landing_viewed"
  | "cta_clicked"
  | "configurator_started"
  | "project_type_selected"
  | "service_selected"
  | "size_entered"
  | "location_entered"
  | "timeline_entered"
  | "existing_data_answered"
  | "cross_sell_added"
  | "contact_captured"
  | "estimate_generated"
  | "call_clicked"
  | "call_scheduled"
  | "plan_emailed";

const paidSources = ["instagram", "meta", "facebook", "google", "linkedin", "ig", "adwords"];

/** Paid traffic inferred from utm_source / utm_medium only — never guessed from the page. */
export const isPaid = (a: Pick<Attribution, "utm_source" | "utm_medium">) => {
  const s = `${a.utm_source ?? ""} ${a.utm_medium ?? ""}`.toLowerCase();
  return paidSources.some((p) => s.includes(p)) || s.includes("cpc") || s.includes("paid");
};

/**
 * Attribution is captured on first touch and never overwritten by later pages,
 * so the original acquisition source survives the whole configurator.
 */
/** Search-engine referrer with no campaign tags = organic search (first touch only). */
const organicSource = (): string | null => {
  if (new URLSearchParams(window.location.search).get("utm_source")) return null;
  const m = /(google|bing|duckduckgo|yahoo|ecosia|brave)\./i.exec(document.referrer || "");
  return m ? `organic_${m[1].toLowerCase()}` : null;
};

export function captureAttribution(opts: { landingVariant?: string; campaignSlug?: string; campaignId?: string } = {}): Attribution {
  const p = new URLSearchParams(window.location.search);
  const stored = localStorage.getItem(ATTR);
  const prior: Partial<Attribution> = stored ? JSON.parse(stored) : {};
  const first = <T,>(...vals: (T | null | undefined)[]) => vals.find((v) => v != null && v !== "") ?? null;

  const attribution: Attribution = {
    lead_source: (first(p.get("source"), p.get("utm_source"), prior.lead_source, organicSource()) as string) ?? "website",
    campaign: first(p.get("utm_campaign"), p.get("campaign"), prior.campaign),
    campaign_slug: first(prior.campaign_slug, opts.campaignSlug),
    campaign_id: first(prior.campaign_id, opts.campaignId),
    landing_variant: first(prior.landing_variant, opts.landingVariant, "home"),
    landing_page: first(prior.landing_page, window.location.pathname),
    utm_source: first(p.get("utm_source"), prior.utm_source),
    utm_medium: first(p.get("utm_medium"), prior.utm_medium, organicSource() ? "organic" : null),
    utm_campaign: first(p.get("utm_campaign"), prior.utm_campaign),
    utm_content: first(p.get("utm_content"), prior.utm_content),
    utm_term: first(p.get("utm_term"), prior.utm_term),
    referrer: first(prior.referrer, document.referrer || null),
  };
  localStorage.setItem(ATTR, JSON.stringify(attribution));
  return attribution;
}

export async function trackEvent(
  event: FunnelEvent,
  opts: { step?: string; reference?: string | null; payload?: Record<string, unknown> } = {},
) {
  const a = captureAttribution();
  try {
    await supabase.from("funnel_events").insert({
      session_id: sessionId(),
      event,
      step: opts.step ?? null,
      campaign: a.campaign,
      campaign_slug: a.campaign_slug,
      landing_variant: a.landing_variant,
      landing_page: a.landing_page,
      lead_reference: opts.reference ?? null,
      payload: (opts.payload ?? {}) as never,
    });
  } catch {
    /* analytics must never block the funnel */
  }
}
