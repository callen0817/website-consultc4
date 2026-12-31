import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Grant = {email:string; viewer:string|null};

export default function ClientAccess({lead}:{lead:string}) {
  const [rows,setRows]=useState<Grant[]>([]);
  const [email,setEmail]=useState(""),[viewer,setViewer]=useState("");
  const [message,setMessage]=useState("");
  const update=useCallback(async (action:string,address="",link="")=>{
    if(link&&!/^https:\/\/[^\s]+$/i.test(link))return setMessage("Use an HTTPS link.");
    const {data,error}=await supabase.rpc("c4_client_access",{_lead:lead,_action:action,_email:address,_viewer:link});
    if(error)return setMessage(error.message);
    setRows((data||[]) as unknown as Grant[]);
    setMessage(action==="list"?"":"Project access updated.");
    setEmail("");setViewer("");
  },[lead]);
  useEffect(()=>{void update("list")},[update]);
  return <details className="my-6 border-y py-4">
    <summary className="cursor-pointer">Client project access · {rows.length}</summary>
    <p className="my-3 text-sm">Share this address and project status with a confirmed client. Use a permission-protected viewer link. Manage access at the hosting provider too.</p>
    {rows.map(g=><div key={g.email} className="flex gap-4 items-center mb-2">
      <button onClick={()=>{setEmail(g.email);setViewer(g.viewer||"")}}>{g.email} · Edit</button>
      <button className="underline" onClick={()=>update("revoke",g.email)}>Revoke</button>
    </div>)}
    <form className="flex flex-wrap gap-3" onSubmit={e=>{e.preventDefault();void update("grant",email.trim(),viewer.trim())}}>
      <input required aria-label="Client email" type="email" className="border p-2" placeholder="Confirmed email" value={email} onChange={e=>setEmail(e.target.value)}/>
      <input aria-label="Viewer URL" type="url" maxLength={1600} className="border p-2 flex-1" placeholder="Private viewer URL (optional)" value={viewer} onChange={e=>setViewer(e.target.value)}/>
      <button className="bg-primary px-4 text-primary-foreground">Grant or update access</button>
    </form><p role="status">{message}</p>
  </details>;
}
