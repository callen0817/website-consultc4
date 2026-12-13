// Prepare the same functions for a single Cloudflare Worker, without an extra
// runtime, server-side Vite variables, or process-wide mutable credentials.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const endpoints = [
  "submit-lead", "auto-outreach", "compound-sync", "contact-intel", "daily-acquisition",
  "daily-digest", "ingest-opportunity", "outreach-v2-rollout", "outreach-v3-rollout",
  "participant-backfill", "permit-sync", "recovery-sync", "sam-sync", "send-outreach",
];
mkdirSync("worker/generated", {recursive:true});
const imports=[];
const routes=[];
for(const [index,name] of endpoints.entries()){
  const source=readFileSync("supabase/functions/"+name+"/index.ts","utf8");
  const code=source.replace(/"(?:https:\/\/esm\.sh\/|npm:)@supabase\/supabase-js@[\d.]+(\/cors)?"/g, '"@supabase/supabase-js$1"')
    .replace('"npm:zod@3.25.76"','"zod"')
    .replaceAll('"../_shared/', '"../../supabase/functions/_shared/')
    .replace("Deno.serve(", "export default (");
  if (!code.includes("export default (") || code.includes("Deno.serve")) throw Error("Unknown handler in "+name);
  const internal = ["daily-acquisition","auto-outreach"].includes(name);
  const prelude='import { env } from "cloudflare:workers";\n'+
    'const Deno = { env: { get: (name:string) => env[name] } };\n'+
    (internal ? 'import { dispatchInternal as fetch } from "../index";\n' : "");
  writeFileSync("worker/generated/"+name+".ts",prelude+code);
  imports.push("import handler"+index+' from "./'+name+'";');
  routes.push('  "'+name+'":handler'+index);
}
writeFileSync("worker/generated/routes.ts",imports.join("\n")+"\nexport default {\n"+routes.join(",\n")+"\n};\n");
