import { createClient } from "@supabase/supabase-js";

const OWNER = "chris@consultc4.com";
type Keys = { SUPABASE_URL: string; SUPABASE_SERVICE_ROLE_KEY: string; RESEND_API_KEY?: string };

// Only the scheduler can drain the outbox. Neither the destination nor any
// message content comes from the HTTP request. Review links never grant access.
export async function accessNotices(request:Request, env:Keys) {
  const token=request.headers.get("x-c4-cron-token");
  if (request.method!=="POST" || !token) return new Response(null,{status:401});
  const db=createClient(env.SUPABASE_URL,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
  const auth=await db.rpc("verify_acquisition_cron_token",{_token:token});
  if(auth.error || auth.data!==true) return new Response(null,{status:401});
  if(!env.RESEND_API_KEY) return new Response(null,{status:503});
  const {data,error}=await db.rpc("claim_access_notices");
  if(error) return new Response(null,{status:503});
  let sent=0,failed=0;
  for(const entry of data ?? []) {
    const id=entry.request_id;
    if(!/^[a-f0-9-]{36}$/i.test(id) || !/^[^\s<>@]+@[^\s<>@]+$/.test(entry.address)){failed++;continue;}
    try {
      const review="https://consultc4.com/admin/users?request="+id;
      const res=await fetch("https://api.resend.com/emails",{
        method:"POST",redirect:"manual",signal:AbortSignal.timeout(6500),
        headers:{"Content-Type":"application/json",Authorization:"Bearer "+env.RESEND_API_KEY,"Idempotency-Key":"c4-access-"+id},
        body:JSON.stringify({
          from:"C4 Consulting <chris@consultc4.com>",to:[OWNER],subject:"C4 portal access request",
          text:[
            "A new user verified this email address at C4 Consulting.",
            entry.address, "",
            "Confirm you recognize this person before choosing Researcher, Scan technician, BIM consultant or Admin. You can also deny the request.",
            "Admin grants full business access. Project workers see only assigned projects.",
            "", "Review this request in C4",review,"",
            "Opening the link does not approve access. Use your own C4 account to review it."
          ].join("\n")
        })
      });
      if(!res.ok){failed++;continue;}
      const result=await db.from("access_reviews").update({notified_at:new Date().toISOString()}).eq("request_id",id);
      if(result.error)failed++;else sent++;
    } catch { failed++; }
  }
  return Response.json({sent,failed},{status:failed?503:200});
}
