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
  landing_variant: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  referrer: string | null;
}

export function captureAttribution(landingVariant?: string): Attribution {
  const p = new URLSearchParams(window.location.search);
  const stored = localStorage.getItem(ATTR);
  const prior: Partial<Attribution> = stored ? JSON.parse(stored) : {};
  const attribution: Attribution = {
    lead_source: p.get("source") ?? prior.lead_source ?? "website",
    campaign: p.get("utm_campaign") ?? p.get("campaign") ?? prior.campaign ?? null,
    landing_variant: landingVariant ?? prior.landing_variant ?? "home",
    utm_source: p.get("utm_source") ?? prior.utm_source ?? null,
    utm_medium: p.get("utm_medium") ?? prior.utm_medium ?? null,
    utm_campaign: p.get("utm_campaign") ?? prior.utm_campaign ?? null,
    utm_content: p.get("utm_content") ?? prior.utm_content ?? null,
    utm_term: p.get("utm_term") ?? prior.utm_term ?? null,
    referrer: prior.referrer ?? (document.referrer || null),
  };
  localStorage.setItem(ATTR, JSON.stringify(attribution));
  return attribution;
}

export async function trackEvent(event: string, opts: { step?: string; payload?: Record<string, unknown> } = {}) {
  const attribution = captureAttribution();
  try {
    await supabase.from("funnel_events").insert({
      session_id: sessionId(),
      event,
      step: opts.step ?? null,
      campaign: attribution.campaign,
      landing_variant: attribution.landing_variant,
      payload: (opts.payload ?? {}) as never,
    });
  } catch {
    /* analytics must never block the funnel */
  }
}
