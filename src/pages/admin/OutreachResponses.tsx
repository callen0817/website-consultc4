import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ExternalLink, RefreshCw } from "lucide-react";
import AdminShell from "./AdminShell";
import { supabase } from "@/integrations/supabase/client";

const states = {
  SENT: "Sent", REPLIED: "Replied", INTERESTED: "Interested", NOT_INTERESTED: "Not interested",
  NO_RESPONSE: "No response", UNSUBSCRIBED: "Unsubscribed",
};
const decisions = ["REPLIED","INTERESTED","NOT_INTERESTED","UNSUBSCRIBED"] as const;
type State = keyof typeof states;
type Filter = "ALL" | "REVIEW" | State;
type Row = {
  opportunity_id: string; lead_id: string | null; company: string | null; title: string;
  subject: string; recipient: string; sent_at: string; reply_at: string | null; decided_at: string | null;
  gmail_thread: string | null; state: State; needs_review: boolean; decision_source: string | null;
};
type Summary = {
  total: number; counts: Partial<Record<State, number>> | null; review: number; pending: number; items: Row[];
  inbox: { problem: string | null; busy: boolean; last_success: string | null };
};
const errors: Record<string,string> = {
  NOT_CONNECTED: "Connect Gmail to check replies to chris@consultc4.com.",
  WRONG_MAILBOX: "Sync paused. The linked mailbox is not chris@consultc4.com.",
  GMAIL_ACCESS: "Gmail access needs attention. Reconnect the C4 inbox with read access.",
  GMAIL_BUSY: "Gmail sync is catching up. Unfinished checks will retry automatically.",
  SYNC_FAILED: "Inbox check failed. Existing decisions are saved. The next check will retry.",
};
const date = (value: string) => new Date(value).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
const PAGE = 40;

function ResponseRow({row, refresh}: {row: Row; refresh: () => void}) {
  const [choice, setChoice] = useState("");
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!choice || busy) return;
    if (choice === "UNSUBSCRIBED" && !window.confirm("Block future C4 outreach to " + row.recipient + " across all projects? Only do this for an explicit opt-out.")) return;
    setBusy(true);
    const { error } = await supabase.rpc("review_outreach_reply", {
      _id: row.opportunity_id, _decision: choice, _expected: row.decided_at,
    });
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("Response recorded");
    setChoice("");
    refresh();
  };
  return (
    <article className="grid items-center gap-4 border-b border-border py-5 text-sm md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0 break-words">
        <Link className="font-medium hover:underline" to={"/admin/opportunities/" + row.opportunity_id}>{row.subject || row.title}</Link>
        <p className="mt-1 text-xs text-muted-foreground">{[row.company,row.recipient].filter(Boolean).join(" · ")}</p>
        <p className="mt-1 text-xs text-muted-foreground">Sent {date(row.sent_at)}{row.reply_at && " · Replied " + date(row.reply_at)}</p>
      </div>
      <div>
        <strong className={row.state==="INTERESTED" ? "text-emerald-700" : ""}>{states[row.state]}</strong>
        {row.needs_review && <span className="ml-2 text-xs font-medium text-amber-700">Needs review</span>}
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {row.gmail_thread && <a className="inline-flex items-center gap-1 underline" target="_blank" rel="noreferrer"
            href={"https://mail.google.com/mail/?authuser=chris%40consultc4.com#all/" + encodeURIComponent(row.gmail_thread)}>
            View reply <ExternalLink size={12} /></a>}
          {row.lead_id && <Link className="underline" to={"/admin/leads/" + row.lead_id}>View lead</Link>}
          {row.decision_source === "STAFF" && <span className="text-muted-foreground">Staff reviewed</span>}
        </div>
      </div>
      {row.state==="UNSUBSCRIBED" ? <p className="text-xs text-muted-foreground">Blocked across all projects</p> :
        <div className="flex items-center gap-3">
          <select aria-label={"Response for " + row.recipient} value={choice} disabled={busy}
            className="min-w-0 flex-1 border border-border bg-background p-2 text-sm" onChange={e=>setChoice(e.target.value)}>
            <option value="">{row.needs_review ? "Review response" : "Record response"}</option>
            {decisions.map(s=><option key={s} value={s}>{states[s]}</option>)}
          </select>
          <button disabled={!choice || busy} onClick={save} className="text-xs font-medium underline disabled:opacity-40">Save</button>
        </div>}
    </article>
  );
}

type Suspect = {key:string;thread:string;received:string;recipient:string;subject:string;title:string;decision:State|null;expected:string|null};
function SpamRow({row,refresh}:{row:Suspect;refresh:()=>void}){
  const [choice,setChoice]=useState("");
  const [busy,setBusy]=useState(false);
  const save=async()=>{
    if (!choice || busy) return;
    if (choice==="UNSUBSCRIBED" && !window.confirm("Confirm an explicit opt-out. Block future outreach to "+row.recipient+" for all projects?"))return;
    if (choice!=="DISMISS" && choice!=="UNSUBSCRIBED" && !window.confirm("Have you verified the reply from "+row.recipient+" in Gmail? Record it as "+states[choice as State]+"?"))return;
    setBusy(true);
    try{
      const {error}=await supabase.rpc("c4_decide_spam",{_event:row.key,_decision:choice,_expected:row.expected});
      if(error)toast.error(error.message);
      else toast.success(choice==="DISMISS"?"Dismissed without changing the lead":"Response recorded");
      refresh();
    }finally{setBusy(false)}
  };
  return <article className="mt-3 grid items-center gap-3 border-t border-border py-3 text-sm md:grid-cols-2">
    <div className="min-w-0 break-words">
      <p className="font-medium">{row.subject||row.title}</p>
      <p className="my-1 text-xs">{row.recipient} · {date(row.received)}{row.decision?" · "+states[row.decision]:""}</p>
      <a className="inline-flex items-center gap-2 underline" target="_blank" rel="noreferrer"
        href={"https://mail.google.com/mail/?authuser=chris%40consultc4.com#spam/"+encodeURIComponent(row.thread)}>View in Gmail <ExternalLink size={12}/></a>
    </div>
    <div className="flex items-center gap-3">
      <select className="min-w-0 flex-1 border border-border bg-background p-2" aria-label={"Review possible reply from "+row.recipient}
        value={choice} disabled={busy} onChange={e=>setChoice(e.target.value)}>
        <option value="">Review possible reply</option>
        <option value="DISMISS">Dismiss without changes</option>
        {row.decision!=="UNSUBSCRIBED"&&decisions.map(d=><option value={d} key={d}>{states[d]}</option>)}
      </select>
      <button disabled={!choice||busy} className="text-xs underline disabled:opacity-40" onClick={save}>Save</button>
    </div>
  </article>;
}

export default function OutreachResponses() {
  const held=useQuery({
    queryKey:["spam-review"],gcTime:0,refetchInterval:60000,retry:1,
    queryFn:async()=>{
      const {data,error}=await supabase.rpc("c4_spam_list");
      if(error)throw error;
      return data as unknown as Suspect[];
    }
  });
  const [filter,setFilter] = useState<Filter>("ALL");
  const [page,setPage] = useState(0);
  const [input,setInput] = useState("");
  const [search,setSearch] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(()=>{
    const timer = setTimeout(()=>{setSearch(input.trim());setPage(0);},250);
    return ()=>clearTimeout(timer);
  },[input]);

  const {data,isLoading,error,refetch} = useQuery({
    queryKey:["outreach-responses",filter,search,page],
    queryFn:async()=>{
      const {data,error}=await supabase.rpc("outreach_responses",{_filter:filter,_search:search,_page:page});
      if (error) throw error;
      return data as unknown as Summary;
    },
    gcTime:0, refetchInterval:60000, retry:1,
  });
  useEffect(()=>{
    if (data && page && page*PAGE>=data.total) setPage(Math.max(0,Math.ceil(data.total/PAGE)-1));
  },[data,page]);
  const select = (s: Filter)=>{setFilter(s);setPage(0);};
  const sync = async()=>{
    setBusy(true);
    try {
      const result=await supabase.functions.invoke("sync-outreach-replies",{body:{}});
      if (result.error) toast.error("Inbox check failed. Try again later.");
      else if (result.data.problem) toast.error(errors[result.data.problem] || errors.SYNC_FAILED);
      else if (result.data.busy) toast.info("Inbox check in progress");
      else toast.success(result.data.checked + " sends checked · " + result.data.matched + " new replies · " + (result.data.spam??0) + " new in Spam");
      await Promise.all([refetch(),held.refetch()]);
    } finally { setBusy(false); }
  };
  const connect = async()=>{
    setBusy(true);
    try {
      const {data:{session}} = await supabase.auth.getSession();
      if (!session) throw new Error("Sign in to C4 first.");
      const result=await fetch("/functions/v1/gmail-connect",{
        method:"POST",headers:{Authorization:"Bearer "+session.access_token},
      });
      const payload=await result.json();
      if (!result.ok || !payload.url) throw new Error(payload.error || "Could not open Gmail.");
      window.location.assign(payload.url);
    } catch (e) {toast.error((e as Error).message);setBusy(false);}
  };
  useEffect(()=>{
    const url=new URL(window.location.href);
    const code=url.searchParams.get("gmail");
    if (!code) return;
    if (code==="connected") toast.success("Gmail connected. Choose Check inbox to sync immediately.");
    else if (code==="wrong") toast.error("Choose chris@consultc4.com. No account change was saved.");
    else if (code==="exchange") toast.error("Google could not complete authorization. Check the OAuth client and try again.");
    else if (code==="offline") toast.error("Google did not grant ongoing access. Reconnect Gmail to enable scheduled checks.");
    else if (code==="profile") toast.error("C4 could not verify the Gmail address. Check the Gmail API settings.");
    else if (code==="storage") toast.error("C4 could not save the connection. Check the inbox database and retry.");
    else if (code==="expired" || code==="state") toast.error("The sign-in session ended. Start again from Connect Gmail.");
    else toast.error("Connection incomplete. Try connecting Gmail again.");
    url.searchParams.delete("gmail");
    window.history.replaceState(window.history.state,"",url);
  },[]);
  const inbox=data?.inbox;
  const total=Object.values(data?.counts??{}).reduce((n,v)=>n+(v??0),0);
  return (
    <AdminShell>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl">Responses</h1>
          <p className="mt-2 text-sm text-muted-foreground">Sent emails move to No response after 14 days without a recorded reply. Follow-up is manual.</p>
        </div>
        {inbox?.problem && ["NOT_CONNECTED","WRONG_MAILBOX","GMAIL_ACCESS"].includes(inbox.problem) ?
          <button className="btn-solid" disabled={busy} onClick={connect}>Connect Gmail</button> :
        <button disabled={busy || inbox?.busy} onClick={sync} className="btn-outline gap-2">
          <RefreshCw size={14} className={busy ? "animate-spin":""} />{busy || inbox?.busy ? "Checking…" : "Check inbox"}
        </button>}
      </div>
      {inbox && <div role="status" className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 border-l-2 border-accent bg-muted/40 px-4 py-3 text-sm">
        {inbox.problem ? <span>{errors[inbox.problem] || errors.SYNC_FAILED}</span> : <span>Checking chris@consultc4.com every 15 minutes.</span>}
        {data.pending>0 && <span>{data.pending} sends awaiting an inbox check.</span>}
        {inbox.last_success && <span className="text-xs text-muted-foreground">Last check {new Date(inbox.last_success).toLocaleString()}</span>}
      </div>}
      <section className="mt-5 border border-border px-4 py-3">
        <h2 className="text-sm font-medium">Possible replies in Spam {held.data?"("+held.data.length+")":""}</h2>
        <p className="mt-1 text-xs text-muted-foreground">Check the sender and message in Gmail before recording a response. Spam never changes lead status automatically. Trash is excluded.</p>
        {held.error&&<button className="mt-3 text-sm underline" onClick={()=>held.refetch()}>Could not load Spam. Retry</button>}
        {held.data?.map(row=><SpamRow key={row.key+row.expected} row={row} refresh={()=>{void refetch();void held.refetch()}}/>)}
      </section>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <input aria-label="Search sent emails" placeholder="Search company, email or project…" value={input} onChange={e=>setInput(e.target.value)}
          className="w-full border border-border bg-background px-4 py-2 text-sm sm:w-80" />
        <select aria-label="Response status" value={filter} onChange={e=>select(e.target.value as Filter)} className="border border-border bg-background px-3 py-2 text-sm">
          <option value="ALL">All sent ({total})</option>
          {Object.entries(states).map(([key,name])=><option key={key} value={key}>{name} ({data?.counts?.[key as State]??0})</option>)}
          <option value="REVIEW">Needs review ({data?.review??0})</option>
        </select>
        {Boolean(data?.review) && <button className="text-sm underline" onClick={()=>select("REVIEW")}>Review {data?.review} replies</button>}
        {data && <div className="ml-auto flex items-center gap-3 text-xs">
          <span>{data.total ? page*PAGE+1 : 0}–{page*PAGE+data.items.length} of {data.total}</span>
          <button className="underline disabled:opacity-40" disabled={!page} onClick={()=>setPage(page-1)}>Prev</button>
          <button className="underline disabled:opacity-40" disabled={(page+1)*PAGE>=data.total} onClick={()=>setPage(page+1)}>Next</button>
        </div>}
      </div>
      <div className="mt-5 border-t border-border">
        {isLoading && <p className="py-6 text-sm">Loading sent emails…</p>}
        {error && <p role="alert" className="py-6 text-sm">Could not load responses. <button className="underline" onClick={()=>refetch()}>Retry</button></p>}
        {data?.items.map(row=><ResponseRow key={row.opportunity_id + row.decided_at} row={row} refresh={refetch} />)}
        {data?.total===0 && <p className="py-6 text-sm">No sent emails match this view.</p>}
      </div>
    </AdminShell>
  );
}
