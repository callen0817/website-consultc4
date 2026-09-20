import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * Configurable scheduling layer. No provider is connected yet — when
 * `scheduling_url` is blank the interface falls back to an email request rather
 * than pretending a booking integration exists.
 */
export interface SchedulingConfig {
  provider: string;
  url: string;
  fallbackEmail: string;
  connected: boolean;
  loading: boolean;
}

const asString = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));

export function useScheduling(): SchedulingConfig {
  const [cfg, setCfg] = useState<SchedulingConfig>({
    provider: "",
    url: "",
    fallbackEmail: "chris@consultc4.com",
    connected: false,
    loading: true,
  });

  useEffect(() => {
    (async () => {
      // Public configuration only — the internal settings table is not readable
      // by the public site.
      const { data } = await supabase
        .from("public_settings")
        .select("key,value")
        .in("key", ["scheduling_provider", "scheduling_url", "scheduling_fallback_email"]);
      const map = Object.fromEntries((data ?? []).map((r) => [r.key, asString(r.value)]));
      const url = map.scheduling_url ?? "";
      setCfg({
        provider: map.scheduling_provider ?? "",
        url,
        fallbackEmail: map.scheduling_fallback_email || "chris@consultc4.com",
        connected: url.trim().length > 0,
        loading: false,
      });
    })();
  }, []);

  return cfg;
}

export function schedulingHref(
  cfg: SchedulingConfig,
  ctx: { reference: string | null; name: string; email: string; summary: string },
) {
  if (cfg.connected) {
    const url = new URL(cfg.url);
    if (ctx.name) url.searchParams.set("name", ctx.name);
    if (ctx.email) url.searchParams.set("email", ctx.email);
    if (ctx.reference) url.searchParams.set("ref", ctx.reference);
    return url.toString();
  }
  const subject = `Project review — ${ctx.reference ?? "C4"}`;
  const body = `Reference: ${ctx.reference ?? "—"}\nName: ${ctx.name}\n\n${ctx.summary}`;
  return `mailto:${cfg.fallbackEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
