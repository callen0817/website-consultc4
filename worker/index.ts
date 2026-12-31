import { projectLocation } from "./locations";
import { env } from "cloudflare:workers";
import { accessNotices } from "./access";
import handlers from "./generated/routes";
import { connectGmail, finishGmail, gmailToken } from "./gmail";
import { syncReplies } from "../supabase/functions/sync-outreach-replies/index";

const routes = new Map(Object.entries(handlers));
const inner = new Set(["contact-intel", "recovery-sync", "permit-sync", "compound-sync",
  "sam-sync", "participant-backfill", "outreach-v3-rollout", "send-outreach"]);

// Child jobs stay in this Worker. In particular, service credentials must
// never be forwarded through a public proxy or across a redirect.
export async function dispatchInternal(input: string, init: RequestInit) {
  const url = new URL(input);
  const name = url.pathname.split("/").pop()!;
  if (url.origin !== env.SUPABASE_URL || url.pathname !== "/functions/v1/"+name || !inner.has(name))
    throw Error("Invalid child job");
  const request=new Request("https://consultc4.com"+url.pathname,init);
  request.headers.delete("authorization");
  return routes.get(name)!(request);
}

export default {
  async fetch(req: Request) {
    const url=new URL(req.url);
    if (url.pathname==="/api/health") return Response.json({service:"website-consultc4",runtime:"cloudflare",version:"responses-1"});
    if (!url.pathname.startsWith("/functions/v1/") && url.pathname!=="/api/gmail/callback")
      return env.ASSETS.fetch(req);
    if (url.pathname==="/functions/v1/project-location") return projectLocation(req,env["C4_ROUTING_URL"]);
    if (!env.SUPABASE_SERVICE_ROLE_KEY) return Response.json({error:"Backend configuration pending."},{status:503});
    try {
      if(url.pathname==="/api/gmail/callback") return finishGmail(req,env);
      if(!["POST","OPTIONS"].includes(req.method)) return new Response(null,{status:405});
      const name=url.pathname.slice("/functions/v1/".length);
      if(name==="access-notices") return await accessNotices(req,env);
      if(name==="gmail-connect") return await connectGmail(req,env);
      if(name==="sync-outreach-replies") return await syncReplies(req,env,db=>gmailToken(env,db));
      const handler=routes.get(name);
      return handler ? await handler(req) : new Response(null,{status:404});
    } catch {
      return Response.json({error:"C4 request failed."},{status:500});
    }
  },
};
