import { env } from "cloudflare:workers";

// Child calls never leave this isolate. Use a private, random fallback so
// scheduled acquisition works with external ingestion disabled.
let localKey: string | undefined;
export function readSetting(name: string) {
  if (name === "OPPORTUNITY_INGEST_TOKEN" && !env[name])
    return localKey ??= crypto.randomUUID() + crypto.randomUUID();
  return env[name];
}
