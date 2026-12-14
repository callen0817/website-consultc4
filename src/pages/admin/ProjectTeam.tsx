import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Navigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAdminSession } from "./AdminShell";
import logo from "@/assets/logo-black.png";

const duties = {scan_tech:"Scan technician",bim_consultant:"BIM consultant"};
type Duty = keyof typeof duties;
type Member = {id:string; email:string; role:Duty};
type Job = {id:string; duty:Duty; brief:string; due_date:string|null; progress:string; progress_note:string; changed_at:string};
type Entry = Job & {email:string; member:string; ended_at:string|null};
type Mine = Job & {reference:string; site:string; project_type:string};
const field="mt-2 block w-full border border-border bg-background px-3 py-2 text-sm";
const due=(job:Job)=>job.due_date?"Due "+new Date(job.due_date+"T12:00:00").toLocaleDateString("en-US"):"No due date";

export function ProjectTeam({lead,closed}:{lead:string;closed:boolean}) {
  const {isAdmin,email}=useAdminSession();
  const {data,error,refetch}=useQuery({
    queryKey:["project-team",lead,email],enabled:isAdmin,gcTime:0,retry:1,
    queryFn:async()=>{
      const result=await supabase.rpc("c4_project_team",{_lead:lead});
      if(result.error)throw result.error;
      return result.data as unknown as {members:Member[];jobs:Entry[]};
    },
  });
  const [member,setMember]=useState("");
  const [existing,setExisting]=useState<string|null>(null);
  const [brief,setBrief]=useState("");
  const [deadline,setDeadline]=useState("");
  const [busy,setBusy]=useState(false);
  const edit=(job?:Entry)=>{
    setMember(job?.member??"");setBrief(job?.brief??"");
    setDeadline(job?.due_date??"");setExisting(job?.id??null);
  };
  if(!isAdmin)return null;
  const options=data?.members.filter(m=>!data.jobs.some(j=>j.member===m.id&&!j.ended_at&&j.id!==existing))??[];
  const chosen=options.find(m=>m.id===member);
  const save=async(e:React.FormEvent)=>{
    e.preventDefault();
    if(!chosen||busy||closed||!brief.trim())return;
    setBusy(true);
    try{
      const {error}=await supabase.rpc("c4_assign_work",{_lead:lead,_member:chosen.id,_duty:chosen.role,
        _brief:brief.trim(),_due:deadline||null,_existing:existing});
      if(error) toast.error(error.message);
      else {edit();toast.success("Assignment saved");}
      await refetch();
    }finally{setBusy(false)}
  };
  const remove=async(job:Entry)=>{
    if(!window.confirm("End project access for "+job.email+"? Their progress will remain in the project history."))return;
    setBusy(true);
    try{
      const {error}=await supabase.rpc("c4_unassign",{_id:job.id});
      if(error)toast.error(error.message);
      else {if(existing===job.id)edit();toast.success("Project access removed");}
      await refetch();
    } finally {setBusy(false)}
  };
  return <section className="mt-10 border-y border-border py-6">
    <div className="flex items-center justify-between gap-3">
      <h2 className="font-display text-2xl">Project team</h2>
      <button className="text-sm underline" onClick={()=>refetch()}>Refresh</button>
    </div>
    {error?<p role="alert" className="py-3">Could not load assignments. Refresh to try again.</p>:!data?<p>Loading…</p>:<>
      {!closed&&<p className="my-3 text-sm text-muted-foreground">Team members see the site, project reference, type, instructions, due date and their own progress. Share only details needed for the job.</p>}
      {!closed && options.length>0 && <form onSubmit={save} className="my-5 grid gap-4 bg-muted/40 p-4 text-sm sm:grid-cols-2">
        <label>Team member<select value={member} required disabled={!!existing||busy} onChange={e=>setMember(e.target.value)} className={field}>
          <option value="">Choose an approved team member</option>
          {options.map(m=><option key={m.id} value={m.id}>{duties[m.role]} · {m.email}</option>)}
        </select></label>
        <label>Due date (optional)<input type="date" value={deadline} className={field} onChange={e=>setDeadline(e.target.value)}/></label>
        <label className="sm:col-span-2">Work instructions<textarea required rows={3} maxLength={2400} className={field}
          value={brief} onChange={e=>setBrief(e.target.value)} placeholder="Describe the scope, site access and required deliverables."/></label>
        <div className="flex gap-4">
          <button disabled={!chosen||!brief.trim()||busy} className="btn-solid disabled:opacity-40">{existing?"Save changes":"Assign work"}</button>
          {existing&&<button type="button" className="underline" onClick={()=>edit()}>Cancel</button>}
        </div>
      </form>}
      {!closed&&!data.members.length&&<p className="py-3 text-sm">The C4 owner can approve scan technicians and BIM consultants under Users. Approved team members will appear here.</p>}
      {closed&&!data.jobs.length&&<p className="mt-3 text-sm">No past assignments.</p>}
      {data.jobs.map(job=><article key={job.id} className="border-t border-border py-4 text-sm">
        <p className="break-words font-medium">{job.email} · {duties[job.duty]} · {job.progress} · {due(job)}</p>
        <p className="my-2 whitespace-pre-wrap break-words">{job.brief}</p>
        {job.progress_note&&<p className="my-2 whitespace-pre-wrap break-words text-muted-foreground">Progress · {job.progress_note}</p>}
        {job.ended_at?<p className="text-xs text-muted-foreground">Access ended {new Date(job.ended_at).toLocaleDateString()}</p>:
          <div className="flex gap-5">
            <button disabled={busy} className="underline" onClick={()=>edit(job)}>Edit assignment</button>
            <button disabled={busy} className="text-destructive underline" onClick={()=>remove(job)}>Remove from project</button>
          </div>}
      </article>)}
    </>}
  </section>;
}

function WorkCard({job,refresh}:{job:Mine;refresh:()=>void}){
  const [progress,setProgress]=useState(job.progress);
  const [note,setNote]=useState(job.progress_note);
  const [busy,setBusy]=useState(false);
  const save=async(e:React.FormEvent)=>{
    e.preventDefault();setBusy(true);
    try{
      const {error}=await supabase.rpc("c4_update_work",{_id:job.id,_progress:progress,_note:note,_expected:job.changed_at});
      if(error){toast.error(error.message);return;}
      toast.success("Progress saved");refresh();
    }finally{setBusy(false)}
  };
  return <article className="my-6 border border-border p-5 sm:p-7">
    <p className="label">{job.reference} · {duties[job.duty]}</p>
    <h2 className="mt-3 font-display text-2xl">{job.site||job.project_type||"Project assignment"}</h2>
    <p className="mt-2 text-sm">{[job.site&&job.project_type,due(job)].filter(Boolean).join(" · ")}</p>
    <p className="my-6 whitespace-pre-wrap break-words">{job.brief}</p>
    <form onSubmit={save} className="grid gap-4 text-sm">
      <label>Progress<select value={progress} className={field} onChange={e=>setProgress(e.target.value)}>
        {["Assigned","In progress","Blocked","Done"].map(p=><option key={p}>{p}</option>)}
      </select></label>
      <label>Update for C4<textarea className={field} maxLength={1200} rows={3} value={note} onChange={e=>setNote(e.target.value)}/></label>
      <button className="btn-solid w-fit disabled:opacity-40" disabled={busy||(progress===job.progress&&note===job.progress_note)}>Save progress</button>
    </form>
  </article>;
}

export function Assignments(){
  const {loading,email,isMember}=useAdminSession();
  const {data,error,refetch}=useQuery({
    queryKey:["my-work",email],enabled:isMember,gcTime:0,retry:1,refetchOnWindowFocus:false,
    queryFn:async()=>{
      const {data,error}=await supabase.rpc("c4_my_work");
      if(error)throw error;
      return data as unknown as Mine[];
    },
  });
  if(loading)return <p className="p-6">Loading…</p>;
  if(!isMember)return <Navigate to={email?"/admin":"/admin/login"} replace/>;
  return <main className="mx-auto max-w-3xl px-5 py-8">
    <Helmet><title>My assignments | C4 Consulting</title><meta name="robots" content="noindex" /></Helmet>
    <header className="flex items-center justify-between border-b border-border pb-5">
      <img src={logo} alt="C4 Consulting" className="h-6"/>
      <button className="text-sm underline" onClick={()=>supabase.auth.signOut()}>Sign out</button>
    </header>
    <div className="mt-8 flex items-center justify-between">
      <h1 className="font-display text-3xl">My assignments</h1>
      <button className="text-sm underline" onClick={()=>refetch()}>Refresh</button>
    </div>
    <p className="my-3 text-sm text-muted-foreground">{email}</p>
    {error?<p role="alert">Could not load assignments. Refresh to try again.</p>:!data?<p>Loading…</p>:!data.length?
      <p className="mt-7">No current assignments. C4 will add your projects here.</p>:
      data.map(job=><WorkCard key={job.id+job.changed_at} job={job} refresh={refetch}/>)}
  </main>;
}
