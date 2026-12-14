import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import AdminShell from "./AdminShell";
import { toast } from "sonner";

const roles = {researcher:"Researcher",scan_tech:"Scan technician",bim_consultant:"BIM consultant",admin:"Admin"};
type Account = {request_id:string;email:string;decision:string;notified:boolean;attempts:number;requested_at:string;self:boolean;
  role:keyof typeof roles|null;contacts:number;last_sign_in_at:string|null};
const date=(s:string)=>s?new Date(s).toLocaleDateString("en-US"):"Never";

function AccessRow({user,refresh,selected}:{user:Account;refresh:()=>Promise<void>;selected:boolean}){
  const [choice,setChoice]=useState("");
  const [busy,setBusy]=useState(false);
  const pending=user.decision==="pending";
  const decide=async(action:string)=>{
    if(!action || busy) return;
    const wording=action==="deny"?"Deny portal access":action==="revoke"?"Remove all portal access":
      action==="admin"?"Grant full Admin access to business records, project management and outreach":
      "Grant "+roles[action as keyof typeof roles]+" access";
    const end=user.role && (user.role==="scan_tech"||user.role==="bim_consultant")?" This closes their current assignments.":"";
    if(!window.confirm(wording+" for "+user.email+"?"+end))return;
    setBusy(true);
    try{
      const {error}=await supabase.rpc("c4_review_access",{_request:user.request_id,_action:action,_prior:user.role??user.decision});
      if(error){toast.error(error.message);return;}
      setChoice("");toast.success("Access updated");await refresh();
    } finally {setBusy(false)}
  };
  return <article className={"border-b border-border py-5 "+(selected?"bg-muted/50 px-4 border-l-2 border-l-accent":"")}>
    <div className="flex flex-wrap items-center gap-3">
      <h3 className="font-medium break-all">{user.email}{user.self?" (you)":""}</h3>
      <span className="mono text-xs uppercase">{user.role?roles[user.role]:user.decision}</span>
    </div>
    <p className="mt-1 text-xs text-muted-foreground">
      Verified {date(user.requested_at)} · Last sign-in {date(user.last_sign_in_at)} · Contacts added {user.contacts}
      {pending && (user.notified?" · Owner notified":user.attempts>=10?" · Notification failed":" · Notification queued")}
    </p>
    {!user.self && <div className="mt-4 flex flex-wrap items-center gap-3">
      <select aria-label={"Role for "+user.email} value={choice} disabled={busy} onChange={e=>setChoice(e.target.value)}
        className="border border-border bg-background p-2 text-sm">
        <option value="">{user.role?"Change role":"Choose role"}</option>
        {Object.entries(roles).filter(([k])=>k!==user.role).map(([k,v])=><option key={k} value={k}>{v}</option>)}
      </select>
      <button className="btn-solid disabled:opacity-40" disabled={busy||!choice} onClick={()=>decide(choice)}>
        {user.role?"Save role":"Approve access"}
      </button>
      {(pending||user.role) && <button className="text-sm underline text-destructive" disabled={busy}
        onClick={()=>decide(pending?"deny":"revoke")}>{pending?"Deny":"Remove access"}</button>}
    </div>}
  </article>;
}

export default function Users(){
  const [params]=useSearchParams();
  const request=params.get("request");
  const [rows,setRows]=useState<Account[]|null>(null);
  const [failure,setFailure]=useState("");
  const load=async()=>{
    const {data,error}=await supabase.rpc("c4_access_list");
    setFailure(error?.message??"");setRows(error?null:data as unknown as Account[]);
  };
  useEffect(()=>{void load()},[]);
  const sorted=[...(rows??[])].sort((a,b)=>Number(b.request_id===request)-Number(a.request_id===request));
  return <AdminShell>
    <div className="flex items-center justify-between gap-5">
      <h1 className="font-display text-3xl">Users &amp; access</h1>
      <button onClick={load} className="text-sm underline">Refresh</button>
    </div>
    <p className="mt-3 max-w-2xl text-sm text-muted-foreground">New users can <a href="/admin/login?register=1" className="underline">register with a personal or work email</a>. Once verified, requests go to chris@consultc4.com. Confirm the person’s identity before granting access.</p>
    <p className="mt-2 max-w-2xl text-sm text-muted-foreground">Researchers update contacts. Scan technicians and BIM consultants see only assigned projects. Admins manage business data and outreach. Only the owner grants roles.</p>
    {failure?<p role="alert" className="mt-6">{failure}</p>:!rows?<p className="mt-6">Loading accounts…</p>:<>
      {request&&!rows.some(r=>r.request_id===request)&&<p className="mt-5" role="alert">That review link is no longer current. Check the address before taking action.</p>}
      {[true,false].map(pending=>{
        const group=sorted.filter(u=>(u.decision==="pending")===pending);
        return <section key={String(pending)} className="mt-9">
          <h2 className="label border-b border-border pb-3">{pending?"Pending approval":"Accounts"} ({group.length})</h2>
          {!group.length&&<p className="py-5 text-sm text-muted-foreground">No pending requests</p>}
          {group.map(u=><AccessRow key={u.request_id+u.decision+u.role} user={u} refresh={load} selected={request===u.request_id}/>)}
        </section>})}
    </>}
  </AdminShell>
}
