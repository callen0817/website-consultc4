import { build } from "esbuild";
import assert from "node:assert/strict";

// The Worker and OAuth callback run against isolated fixtures. Unexpected network
// calls fail immediately. No privileged backend or Google credentials are needed.
const origin="https://consultc4.com";
const env=globalThis.mockC4Settings={
  SUPABASE_URL:"https://database.example", SUPABASE_SERVICE_ROLE_KEY:"fixture-key",
  GOOGLE_CLIENT_ID:"fixture-client", GOOGLE_CLIENT_SECRET:"fixture-secret",
  ASSETS:{fetch:()=>new Response("static")},
};
let role="admin", mailbox="chris@consultc4.com", box, calls=0;
const db={
  auth:{getUser:async()=>({data:{user:{id:"owner"}}})},
  from(table){
    return {select(){return this},eq(){return this},
      maybeSingle:async()=>({data:role==="admin"?{role}:null}),
      update(data){assert.equal(table,"outreach_inbox");box=data.token_box;return this},
      single:async()=>({data:{token_box:box}})}
  },
};
globalThis.mockC4Database=db;
let redirectStep;
globalThis.fetch=async(url,init)=>{
  assert.equal(init.redirect,"manual");
  if(redirectStep && url.endsWith("/"+redirectStep)) return Response.redirect("https://other.example/",307);
  if (url==="https://oauth2.googleapis.com/token"){
    calls++;
    assert.equal(init.headers["Content-Type"],"application/x-www-form-urlencoded");
    const body=new URLSearchParams(init.body);
    if(body.get("grant_type")==="authorization_code") {
      assert.equal(body.get("redirect_uri"),origin+"/api/gmail/callback");
      assert(body.get("code_verifier").length>=43);
    } else assert.equal(body.get("refresh_token"),"fixture-refresh");
    return Response.json({access_token:"access",refresh_token:"fixture-refresh",scope:"https://www.googleapis.com/auth/gmail.readonly"});
  }
  assert.equal(url,"https://gmail.googleapis.com/gmail/v1/users/me/profile");
  assert.equal(init.headers.Authorization,"Bearer access");
  return Response.json({emailAddress:mailbox});
};
const {outputFiles}=await build({stdin:{contents:'export {default,dispatchInternal} from "./worker/index";export {gmailToken} from "./worker/gmail";',resolveDir:process.cwd()},bundle:true,format:"esm",platform:"browser",write:false,
  plugins:[{name:"fixtures",setup(b){
    b.onResolve({filter:/^(cloudflare:workers|@supabase\/supabase-js)$/},({path})=>({path,namespace:"c4"}));
    b.onLoad({filter:/.*/,namespace:"c4"},({path})=>({contents:path.startsWith("cloudflare:")?"export const env=globalThis.mockC4Settings":"export const createClient=()=>globalThis.mockC4Database"}));
  }}]});
const {default:worker,dispatchInternal,gmailToken}=await import("data:text/javascript;base64,"+Buffer.from(outputFiles[0].contents).toString("base64"));
const api=(name,headers={},method="POST")=>worker.fetch(new Request(origin+"/functions/v1/"+name,{method,headers}));
assert.equal(await(await worker.fetch(new Request(origin+"/admin"))).text(),"static");
assert.equal((await api("unknown")).status,404);
assert.equal((await api("access-notices")).status,401);
assert.equal((await api("send-outreach",{},"GET")).status,405);
assert.equal((await api("sync-outreach-replies")).status,401);
assert.equal((await api("gmail-connect",{Origin:origin})).status,401);
assert.equal((await api("gmail-connect",{Origin:"https://other.example"})).status,403);
await assert.rejects(dispatchInternal("https://other.example/functions/v1/permit-sync",{}));
const connect=()=>api("gmail-connect",{Origin:origin,Authorization:"Bearer fixture"});
role="staff";
assert.equal((await connect()).status,403);
role="admin";
const secret=env.GOOGLE_CLIENT_SECRET;
delete env.GOOGLE_CLIENT_SECRET;
assert.equal((await connect()).status,503);
env.GOOGLE_CLIENT_SECRET=secret;
const start=await connect();
const cookie=start.headers.get("Set-Cookie");
assert(cookie.includes("HttpOnly")&&cookie.includes("Secure")&&cookie.includes("SameSite=Lax"));
const u=new URL((await start.json()).url);
assert.equal(u.origin,"https://accounts.google.com");
assert.equal(u.searchParams.get("scope"),"https://www.googleapis.com/auth/gmail.readonly");
assert.equal(u.searchParams.get("code_challenge_method"),"S256");
assert.equal(u.searchParams.get("login_hint"),mailbox);
assert(!u.href.includes(secret));
const callback=async(state=u.searchParams.get("state"))=>{
  const result=await worker.fetch(new Request(origin+"/api/gmail/callback?code=test&state="+state,{headers:{Cookie:cookie.split(";")[0]}}));
  assert.equal(result.status,303);
  return new URL(result.headers.get("Location")).searchParams.get("gmail");
};
assert.equal(await callback("wrong"),"expired");
role="staff";
assert.equal(await callback(),"expired");
assert.equal(calls,0);
role="admin";
redirectStep="token";
assert.equal(await callback(),"exchange");
redirectStep="profile";
assert.equal(await callback(),"profile");
assert.equal(box,undefined);
redirectStep=null;
mailbox="other@example.com";
assert.equal(await callback(),"wrong");
assert.equal(box,undefined);
mailbox="chris@consultc4.com";
assert.equal(await callback(),"connected");
assert(box&&!box.includes("fixture-refresh"));
assert.equal(await gmailToken(env,db),"access");
console.log("Worker routes, admin authorization, OAuth state, mailbox, encryption and refresh passed.");
