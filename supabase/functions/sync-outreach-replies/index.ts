// Gmail is read-only. No recipient, URL, token or classification comes from the caller.
import { createClient } from "@supabase/supabase-js";
import { classifyReply, matchReply, replyText, type Message, type Thread } from "../_shared/reply-intent.ts";

const MAILBOX = "chris@consultc4.com";
const BASE = "https://gmail.googleapis.com/gmail/v1/users/me";
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {headers,status});
const now = () => new Date().toISOString();
const allowedProblems = ["NOT_CONNECTED","WRONG_MAILBOX","GMAIL_ACCESS","GMAIL_BUSY","SYNC_FAILED"];
const gmail = (token: string) => async <T>(path: string, params: Record<string,string> = {}): Promise<T> => {
  const res = await fetch(BASE + path + "?" + new URLSearchParams(params), {
    headers:{ Authorization:"Bearer " + token },
    signal: AbortSignal.timeout(10000), redirect:"manual",
  });
  if (!res.ok) throw new Error([401,403].includes(res.status) ? "GMAIL_ACCESS" : res.status===429 ? "GMAIL_BUSY" : "SYNC_FAILED");
  return res.json();
};

export async function syncReplies(req: Request, settings: Record<string,string>, getMailboxToken: (db: any)=>Promise<string>) {
  if (req.method === "OPTIONS") return new Response(null,{headers});
  if (req.method !== "POST") return json({error:"POST required"},405);
  const db = createClient(settings.SUPABASE_URL,settings.SUPABASE_SERVICE_ROLE_KEY,
    {auth:{persistSession:false,autoRefreshToken:false}});
  const cron = req.headers.get("x-c4-cron-token");
  if (cron) {
    const {data,error}=await db.rpc("verify_acquisition_cron_token",{_token:cron});
    if (!data || error) return json({error:"Unauthorized"},401);
  } else {
    const jwt=req.headers.get("authorization")?.replace(/^Bearer /i,"");
    if (!jwt) return json({error:"Unauthorized"},401);
    const {data:{user}}=await db.auth.getUser(jwt);
    if (!user) return json({error:"Unauthorized"},401);
    const {data:roles}=await db.from("user_roles").select("role").eq("user_id",user.id).in("role",["admin","staff"]);
    if (!roles?.length) return json({error:"Forbidden"},403);
  }
  const start=now(), lease=crypto.randomUUID(), until=new Date(Date.now()+90000).toISOString();
  const {data:locked,error:lockError}=await db.from("outreach_inbox")
    .update({lease_id:lease,lease_until:until,last_attempt:start}).eq("singleton",true)
    .lt("lease_until",start).select("singleton").maybeSingle();
  if (lockError) return json({error:"Inbox unavailable"},503);
  if (!locked) return json({busy:true});
  let checked=0, matched=0, spam=0, problem:string|null=null;
  try {
    // Check the primary identity before listing mail. A different workspace
    // connection cannot be used as a substitute for Chris's mailbox.
    const lookup=gmail(await getMailboxToken(db));
    const profile=await lookup<{emailAddress:string}>("/profile");
    if (profile.emailAddress?.toLowerCase()!==MAILBOX) throw new Error("WRONG_MAILBOX");

    const {data,error}=await db.from("outreach_threads")
      .select("opportunity_id,sent_at,recipient,subject,gmail_thread,checked_at,spam_checked_at")
      .order("spam_checked_at",{ascending:true,nullsFirst:true}).order("sent_at").order("opportunity_id").limit(240);
    if (error) throw error;
    const sends:Thread[]=data ?? [];
    // Oldest polls first. Re-read a day of overlap to catch delayed indexing.
    // An incomplete batch never advances its watermark. Message IDs deduplicate retries.
    for (let i=0;i<sends.length;i+=16) {
      if (Date.now()-Date.parse(start)>38000) break;
      const batch=sends.slice(i,i+16);
      const since=Math.floor(Math.min(...batch.map(t=>t.checked_at && t.spam_checked_at
        ? Math.max(Date.parse(t.sent_at),Math.min(Date.parse(t.checked_at),Date.parse(t.spam_checked_at))-86400000) : Date.parse(t.sent_at)))/1000)-1;
      const from=batch.map(t=>t.recipient).filter(s=>/^[a-z0-9._%+'-]+@[a-z0-9.-]+$/.test(s));
      const q="after:"+since+" -in:trash -in:sent -in:drafts {"+from.map(s=>"from:"+s).join(" ")+"}";
      let pageToken="";
      if (from.length) do {
        const list=await lookup<{messages?:{id:string}[];nextPageToken?:string}>("/messages",
          {q,includeSpamTrash:"true",maxResults:"50",...(pageToken?{pageToken}:{})});
        const ids=(list.messages??[]).map(m=>m.id);
        const {data:seen,error:seenError}=ids.length ? await db.from("outreach_reply_events")
          .select("event_key").in("event_key",ids.map(id=>"gmail:"+id)) : {data:[],error:null};
        if (seenError) throw seenError;
        // Once flagged as spam, a message always requires a human decision,
        // even if someone moves it back to the inbox between checks.
        const held=ids.length ? await db.from("outreach_spam_review")
          .select("event_key").in("event_key",ids.map(id=>"gmail:"+id)) : {data:[],error:null};
        if(held.error) throw held.error;
        const known=new Set([...(seen??[]),...(held.data??[])].map(e=>e.event_key));
        const pending=ids.filter(id=>!known.has("gmail:"+id));
        for (let k=0;k<pending.length;k+=4) {
          if (Date.now()-Date.parse(start)>48000) throw new Error("GMAIL_BUSY");
          await Promise.all(pending.slice(k,k+4).map(async id=>{
            if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error("SYNC_FAILED");
            const path="/messages/"+id;
            const meta=await lookup<Message>(path,{format:"metadata"});
            const stageSpam=async(m:Message)=>{
              const candidate=matchReply(m,batch,true);
              if(!candidate) return;
              const result=await db.rpc("c4_queue_spam",{
                _id:candidate.opportunity_id,_event:"gmail:"+id,_thread:m.threadId,
                _received:new Date(Number(m.internalDate)).toISOString()
              });
              if(result.error) throw result.error;
              if(result.data) spam++;
            };
            // Gmail exposes one inclusion switch for both folders. Exclude
            // Trash in the query and verify labels again on every fetch.
            if(meta.labelIds?.includes("TRASH")) return;
            if(meta.labelIds?.includes("SPAM")) return stageSpam(meta);
            const t=matchReply(meta,batch);
            if (!t) return;
            const full=await lookup<Message>(path,{format:"full"});
            if(full.labelIds?.includes("TRASH")) return;
            if(full.labelIds?.includes("SPAM")) return stageSpam(full);
            if (matchReply(full,batch)?.opportunity_id!==t.opportunity_id) return;
            const result=classifyReply(replyText(full.payload));
            if (!result) return;
            const {data:inserted,error:writeError}=await db.rpc("apply_outreach_reply",{
              _id:t.opportunity_id,_source:result.source,_decision:result.decision,
              _received:new Date(Number(full.internalDate)).toISOString(),_thread:full.threadId,
              _event:"gmail:"+id,_actor:null,
            });
            if (writeError) throw writeError;
            if (inserted) matched++;
          }));
        }
        pageToken=list.nextPageToken??"";
      } while(pageToken);
      const {error:stampError}=await db.from("outreach_threads").update({checked_at:start,spam_checked_at:start})
        .in("opportunity_id",batch.map(t=>t.opportunity_id));
      if (stampError) throw stampError;
      checked+=batch.length;
    }
  } catch(err) {
    problem=err instanceof Error && allowedProblems.includes(err.message) ? err.message : "SYNC_FAILED";
  }
  const {error:releaseError}=await db.from("outreach_inbox").update({
    lease_id:null,lease_until:now(),problem,...(!problem?{last_success:now()}:{}),
  }).eq("lease_id",lease);
  if (releaseError) return json({error:"Sync state unavailable"},503);
  return json({checked,matched,spam,problem});
}
