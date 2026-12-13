// Direct Google OAuth for the one C4 inbox. Never expose refresh tokens to clients.
import { createClient } from "@supabase/supabase-js";

const MAILBOX = "chris@consultc4.com";
const ORIGIN = "https://consultc4.com";
const REDIRECT = ORIGIN + "/api/gmail/callback";
const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const PROFILE = "https://gmail.googleapis.com/gmail/v1/users/me/profile";
const cookie = "__Host-c4-mail";
const encoder = new TextEncoder();
const encode = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const decode = (s: string) => Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(s.length/4)*4,"=")),c=>c.charCodeAt(0));
const random = () => encode(crypto.getRandomValues(new Uint8Array(32)));
const digest = async (s:string) => new Uint8Array(await crypto.subtle.digest("SHA-256",encoder.encode(s)));
type Credentials = { GOOGLE_CLIENT_ID:string; GOOGLE_CLIENT_SECRET:string; SUPABASE_URL:string; SUPABASE_SERVICE_ROLE_KEY:string };
type DB = ReturnType<typeof createClient>;
const database = (env: Credentials) => createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
async function cipher(env:Credentials) {
  return crypto.subtle.importKey("raw",await digest("C4 Gmail v1:"+env.GOOGLE_CLIENT_SECRET),"AES-GCM",false,["encrypt","decrypt"]);
}
async function seal(env:Credentials,label:string,value:string) {
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const encrypted=await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:encoder.encode(label)},await cipher(env),encoder.encode(value));
  return encode(iv)+"."+encode(new Uint8Array(encrypted));
}
async function unseal(env:Credentials,label:string,sealed:string){
  const [nonce,data]=sealed.split(".");
  const bytes=await crypto.subtle.decrypt({name:"AES-GCM",iv:decode(nonce),additionalData:encoder.encode(label)},await cipher(env),decode(data));
  return new TextDecoder().decode(bytes);
}

async function exchange(env:Credentials,fields:Record<string,string>) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) throw Error("NOT_CONNECTED");
  const response=await fetch("https://oauth2.googleapis.com/token",{
    method:"POST", headers:{"Content-Type":"application/x-www-form-urlencoded"},
    body:new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,...fields}).toString(),
    // This Workers runtime supports manual redirects. Reject every non-2xx
    // response below so credentials never follow a redirect to another URL.
    redirect:"manual",signal:AbortSignal.timeout(10000)
  });
  if (!response.ok) throw Error("GMAIL_ACCESS");
  const result=await response.json() as {access_token:string;refresh_token?:string;scope?:string};
  if (!result.access_token || !result.scope?.split(" ").includes(SCOPE)) throw Error("GMAIL_ACCESS");
  return result;
}

export async function gmailToken(env:Credentials,db:DB) {
  if (!env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_CLIENT_ID) throw Error("NOT_CONNECTED");
  const {data,error}=await db.from("outreach_inbox").select("token_box").eq("singleton",true).single();
  if (error) throw Error("SYNC_FAILED");
  if (!data?.token_box) throw Error("NOT_CONNECTED");
  const refresh_token=await unseal(env,MAILBOX,data.token_box);
  return (await exchange(env,{grant_type:"refresh_token",refresh_token})).access_token;
}

export async function connectGmail(req:Request,env:Credentials) {
  if(req.method!=="POST" || req.headers.get("Origin")!==ORIGIN) return new Response(null,{status:403});
  const db=database(env);
  const jwt=req.headers.get("Authorization")?.replace(/^Bearer /i,"");
  if (!jwt) return new Response(null,{status:401});
  const {data:{user}}=await db.auth.getUser(jwt);
  if (!user) return new Response(null,{status:401});
  const {data:role}=await db.from("user_roles").select("role").eq("user_id",user.id).eq("role","admin").maybeSingle();
  if (!role) return Response.json({error:"Only an administrator can connect the mailbox."},{status:403});
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return Response.json({error:"Configure the Google OAuth client in the C4 Worker first."},{status:503});
  const state=random(), verifier=random();
  const value=await seal(env,"oauth",JSON.stringify({state,verifier,uid:user.id,expires:Date.now()+600000}));
  const params=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:REDIRECT,
    response_type:"code",scope:SCOPE,access_type:"offline",prompt:"consent select_account",
    login_hint:MAILBOX,state,code_challenge:encode(await digest(verifier)),code_challenge_method:"S256"});
  return Response.json({url:"https://accounts.google.com/o/oauth2/v2/auth?"+params},{
    headers:{"Set-Cookie":cookie+"="+value+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600","Cache-Control":"no-store"}
  });
}

export async function finishGmail(req:Request,env:Credentials) {
  const redirect=(status:string)=>new Response(null,{status:303,headers:{
    Location:ORIGIN+"/admin/responses?gmail="+status,"Referrer-Policy":"no-referrer","Cache-Control":"no-store",
    "Set-Cookie":cookie+"=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0"
  }});
  // Report only the failed step, never raw Google responses or credentials.
  let step="state";
  try {
    const url=new URL(req.url);
    const box=req.headers.get("Cookie")?.split(/;\s*/).find(v=>v.startsWith(cookie+"="))?.slice(cookie.length+1);
    if (!box || !url.searchParams.get("code") || url.origin!==ORIGIN) return redirect("cancelled");
    const proof=JSON.parse(await unseal(env,"oauth",box));
    if (proof.expires<Date.now() || proof.state!==url.searchParams.get("state")) return redirect("expired");
    const db=database(env);
    const {data:admin}=await db.from("user_roles").select("role").eq("user_id",proof.uid).eq("role","admin").maybeSingle();
    if(!admin) return redirect("expired");
    step="exchange";
    const token=await exchange(env,{grant_type:"authorization_code",code:url.searchParams.get("code")!,redirect_uri:REDIRECT,code_verifier:proof.verifier});
    if(!token.refresh_token) return redirect("offline");
    step="profile";
    const profile=await fetch(PROFILE,{headers:{Authorization:"Bearer "+token.access_token},redirect:"manual",signal:AbortSignal.timeout(10000)});
    if(!profile.ok) return redirect(step);
    if((await profile.json() as {emailAddress:string}).emailAddress?.toLowerCase()!==MAILBOX) return redirect("wrong");
    step="storage";
    const {error}=await db.from("outreach_inbox").update({
      token_box:await seal(env,MAILBOX,token.refresh_token),problem:null
    }).eq("singleton",true).select("singleton").single();
    return redirect(error?step:"connected");
  } catch { return redirect(step); }
}
