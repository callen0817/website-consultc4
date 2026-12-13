// Bring up the Worker runtime before connecting data access or switching clients.
export default {
  fetch(request: Request, env: { ASSETS: { fetch: (r:Request)=>Promise<Response> } }) {
    if (new URL(request.url).pathname === "/api/health")
      return Response.json({ service: "website-consultc4", runtime: "cloudflare", version: "foundation-1" });
    return env.ASSETS.fetch(request);
  }
};
