import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { captureAttribution, sessionId, trackEvent } from "@/lib/funnel";
import { SeoMeta, JsonLd, breadcrumb } from "@/seo/Seo";
import V2Layout from "@/components/v2/V2Layout";
import type { Campaign } from "@/config/campaigns";

const policy="fullscreen; xr-spatial-tracking";
export function ServiceSample(){
  const [mode,select]=useState("compare");
  return <section id="reality" className="scroll-mt-16 mx-auto max-w-7xl px-5 py-12">
    <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
      <h2 className="font-display text-2xl sm:text-4xl">One site, five views.</h2>
      <div className="flex items-center gap-6">
        <Link to="/projects" className="text-accent underline underline-offset-4">Explore projects</Link>
        <Link to="/scan" className="border border-panel-border py-2 px-4 rounded-full">Price my site →</Link>
      </div>
    </div>
    <div className="mb-4 flex flex-wrap gap-2">
      {Object.entries({compare:"Scan vs. BIM",plan:"Floor plan",rcp:"Ceiling plan",walk:"Scan walk",render:"Rendered walk"}).map(([key,label])=>
        <button key={key} onClick={()=>select(key)} aria-pressed={key===mode}
          className={"px-4 py-2 rounded-full text-sm border "+(key===mode?"bg-white text-black":"border-panel-border")}>{label}</button>)}
    </div>
    <iframe title="Interactive two-level sample home" loading="lazy" allow={policy} allowFullScreen
      className="w-full border border-panel-border h-[min(80svh,790px)] min-h-[470px]"
      src={"/c4/sample.html?embed=1&mode="+mode}/>
  </section>;
}

export function ExplorerFrame({estimate=false,campaign}:{estimate?:boolean;campaign?:Campaign}){
  const {search}=useLocation();
  const service=campaign?.slug||new URLSearchParams(search).get("service")||"";
  const frame=useRef<HTMLIFrameElement>(null),login=useRef<HTMLDialogElement>(null);
  const [message,setMessage]=useState(""),[busy,setBusy]=useState(false);
  useEffect(()=>{
    const origin=location.origin;
    const target=frame.current?.contentWindow;
    const send=(body:object)=>target?.postMessage({channel:"c4-host",...body},origin);
    let epoch=0, userId:string|null=null;
    const refresh=async()=>{
      const id=++epoch;
      const {data}=await supabase.auth.getSession();
      if(id!==epoch)return;
      const signed=!!data.session;
      const next=data.session?.user.id||null;
      if(userId&&next!==userId)send({type:"clear"});
      userId=next;
      if(!signed)send({type:"access",signed,rows:[]});
      if(signed){
        const result=await supabase.rpc("c4_my_projects",{});
        if(id===epoch)send({type:"access",signed,rows:result.data||[],error:!!result.error});
      }
    };
    let alive=true;
    const {data:{subscription}}=supabase.auth.onAuthStateChange(()=>{setTimeout(()=>{if(alive)void refresh()},0)});
    const receive=async(e:MessageEvent)=>{
      if(e.source!==target||e.origin!==origin||e.data?.channel!=="c4-explorer")return;
      const {type,request,honeypot}=e.data;
      if(type==="ready")void refresh();
      if(type==="signin"){setMessage("");login.current?.showModal()}
      if(type==="logout"){
        ++epoch;
        send({type:"access",signed:false,rows:[]});
        const {error}=await supabase.auth.signOut({scope:"local"});
        if(error)send({type:"access",signed:true,rows:[],error:true});
      }
      if(type==="request"&&request){
        try {
          const lead={client_name:request.name,email:request.email,...captureAttribution({
            campaignSlug:campaign?.slug,campaignId:campaign?.campaignId,landingVariant:campaign?.slug||"projects"
          }),session_id:sessionId()};
          const {data,error}=await supabase.functions.invoke("submit-lead",{body:{lead,projectRequest:request,honeypot}});
          if(error||!data?.reference){
            const reason=await error?.context?.json?.().catch(()=>null);
            send({type:"result",error:reason?.error||"The request could not be saved. Please try again."});
          }else{
            send({type:"result",reference:data.reference,terms:data.terms,assigned:data.assigned});
            void trackEvent("estimate_generated",{reference:data.reference});
            void refresh();
          }
        } catch {send({type:"result",error:"Connection interrupted. Check with C4 before resubmitting."})}
      }
    };
    window.addEventListener("message",receive);
    void refresh();
    const timer=setInterval(refresh,120000);
    return ()=>{alive=false;++epoch;clearInterval(timer);subscription.unsubscribe();window.removeEventListener("message",receive)};
  },[campaign]);
  return <>
    <iframe ref={frame} referrerPolicy="same-origin" title="C4 projects and pricing" allow={policy} allowFullScreen
      className="block w-full h-[calc(100dvh-4rem)] min-h-[550px] border-0"
      src={"/c4/explore.html?tab="+(estimate?"price":"sites")+"&service="+encodeURIComponent(service)}/>
    <dialog ref={login} className="m-auto w-[min(94%,400px)] bg-panel text-panel-foreground p-7 border border-panel-border rounded-xl backdrop:bg-black/70">
      <button className="float-right" onClick={()=>login.current?.close()}>Close</button>
      <h2 className="text-2xl">Client access</h2>
      <p className="text-sm text-panel-muted my-4">Use your confirmed email. C4 assigns projects to your account.</p>
      <form className="grid gap-3" onSubmit={async e=>{
        e.preventDefault();
        const el=e.currentTarget, data=new FormData(el);
        const credentials={email:String(data.get("email")).trim(),password:String(data.get("password"))};
        const create=(e.nativeEvent as SubmitEvent).submitter?.id==="join";
        setBusy(true);
        try{
          const result=create?await supabase.auth.signUp(credentials):await supabase.auth.signInWithPassword(credentials);
          if(result.error)setMessage(result.error.message);
          else if(!result.data.session)setMessage("Check your email to confirm your account, then sign in here.");
          else{el.reset();login.current?.close()}
        }finally{setBusy(false)}
      }}>
        <input className="bg-panel-elevated border border-panel-border p-3" required name="email" type="email" autoComplete="email" aria-label="Email" placeholder="Email"/>
        <input className="bg-panel-elevated border border-panel-border p-3" required name="password" type="password" autoComplete="current-password" aria-label="Password" placeholder="Password"/>
        <p role="status" className="text-sm">{message}</p>
        <button disabled={busy} className="bg-white text-black p-3 rounded-full">Sign in</button>
        <button disabled={busy} id="join">Create client account</button>
      </form>
    </dialog>
  </>;
}
export default function ProjectExplorer({estimate=false}:{estimate?:boolean}){
  return <V2Layout>
    {estimate?<SeoMeta title="Plan a project | C4 Consulting" description="Locate a site and estimate capture, travel and modeling." path="/scan" noindex/>:
      <JsonLd data={breadcrumb([{name:"Home",path:"/"},{name:"Projects",path:"/projects"}])}/>}
    <main className="pt-16">
      <h1 className="sr-only">{estimate?"Plan your project":"C4 projects"}</h1>
      <ExplorerFrame estimate={estimate}/>
      <div className="mx-auto max-w-6xl px-6 py-10 text-panel-muted">
        <p>Explore a public case study or sign in for assigned work. In our sample residence, compare the laser scan with a Revit model, check both floors against drawings and walk through a furnished rendering.</p>
        <div className="flex gap-6 mt-4 underline"><Link to="/work">Selected work</Link><Link to="/contact">Discuss a custom scope</Link></div>
      </div>
    </main>
  </V2Layout>;
}
