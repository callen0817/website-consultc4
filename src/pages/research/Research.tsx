import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAdminSession } from "@/pages/admin/AdminShell";
import logoBlack from "@/assets/logo-black.png";
import { toast } from "@/hooks/use-toast";

/** Restricted workspace for outsourced contact researchers: approved projects only. */
const ResearchShell = ({ children }: { children: React.ReactNode }) => {
  const { loading, email, isStaff, isResearcher } = useAdminSession();
  const navigate = useNavigate();
  if (loading) return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  if (!email) return <Navigate to="/admin/login" replace />;
  if (!isResearcher && !isStaff) return <Navigate to="/admin" replace />;
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Helmet><title>C4 Contact Research</title><meta name="robots" content="noindex" /></Helmet>
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3 sm:px-6">
          <Link to="/research" className="flex items-center gap-3">
            <img src={logoBlack} alt="C4" className="h-5 w-auto" />
            <span className="mono text-[11px] uppercase tracking-[0.18em]">Contact research</span>
          </Link>
          <button
            onClick={async () => { await supabase.auth.signOut(); navigate("/admin/login"); }}
            className="ml-auto mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground"
          >Sign out</button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
};

type Row = {
  id: string; title: string | null; company: string | null; address: string | null; city: string | null; state: string | null;
  trigger: string | null; recommended_service: string | null; priority: string | null; has_email: boolean;
  contact_name: string | null; manual_research_at: string | null;
};

export const ResearchList = () => {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [filter, setFilter] = useState<"missing" | "all">("missing");
  const [q, setQ] = useState("");
  useEffect(() => {
    (async () => {
      const all: Row[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await (supabase.rpc as any)("researcher_list").range(from, from + 999);
        if (error) { toast({ title: "Could not load list", description: error.message, variant: "destructive" }); break; }
        all.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      setRows(all);
    })();
  }, []);
  const shown = (rows ?? []).filter((r) => (filter === "all" || !r.has_email) &&
    (!q || `${r.title} ${r.company} ${r.address} ${r.city}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <ResearchShell>
      <h1 className="font-display text-3xl">Find contacts for approved projects</h1>
      <p className="mt-2 text-sm text-muted-foreground">Find a real decision-maker email for each project. A usable email moves an approved project to Ready to Send. Saving does not send an email.</p>
      <div className="mt-6 flex flex-wrap items-center gap-3">
        <select value={filter} onChange={(e) => setFilter(e.target.value as "missing" | "all")} className="border border-border bg-background px-2 py-1 text-sm">
          <option value="missing">Missing email</option>
          <option value="all">All approved projects</option>
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search" className="border border-border bg-background px-2 py-1 text-sm" />
        <span className="mono text-[11px] text-muted-foreground">{rows ? `${shown.length} shown` : "Loading…"}</span>
      </div>
      <div className="mt-4 divide-y divide-border border-y border-border">
        {shown.map((r) => (
          <Link key={r.id} to={`/research/${r.id}`} className="grid gap-1 py-3 hover:bg-muted/40 sm:grid-cols-[1fr_1fr_auto] sm:gap-4">
            <div><div className="text-sm font-medium">{r.title || r.company}</div><div className="text-xs text-muted-foreground">{[r.address, r.city, r.state].filter(Boolean).join(", ")}</div></div>
            <div className="text-xs text-muted-foreground">{r.company}{r.trigger ? ` — ${r.trigger.slice(0, 90)}` : ""}</div>
            <div className="mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
              {r.has_email ? "Has email" : r.manual_research_at ? "Researched" : "Needs email"}
            </div>
          </Link>
        ))}
      </div>
    </ResearchShell>
  );
};

export const ResearchDetail = () => {
  const { id } = useParams();
  const [o, setO] = useState<any>(null);
  const [form, setForm] = useState({ name: "", title: "", email: "", phone: "", source: "" });
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const { data, error } = await (supabase.rpc as any)("researcher_get", { _id: id });
    if (error) return toast({ title: "Not available", description: error.message, variant: "destructive" });
    setO(data);
  };
  useEffect(() => { load(); }, [id]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.email && !form.name && !form.phone) return toast({ title: "Enter at least an email, name or phone" });
    setBusy(true);
    const { error } = await (supabase.rpc as any)("researcher_submit_contact", {
      _id: id, _name: form.name, _title: form.title, _email: form.email, _phone: form.phone, _source_url: form.source,
    });
    setBusy(false);
    if (error) return toast({ title: "Not saved", description: error.message, variant: "destructive" });
    toast({ title: "Contact saved" });
    setForm({ name: "", title: "", email: "", phone: "", source: "" });
    load();
  };
  const field = (k: keyof typeof form, label: string, type = "text") => (
    <label className="block text-sm">
      <span className="label">{label}</span>
      <input type={type} value={form[k]} maxLength={k === "source" ? 1000 : 200}
        onChange={(e) => setForm({ ...form, [k]: e.target.value })}
        className="mt-1 w-full border border-border bg-background px-2 py-1.5" />
    </label>
  );
  return (
    <ResearchShell>
      <Link to="/research" className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">← Back to list</Link>
      {!o ? <div className="mt-8"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div> : (
        <div className="mt-4 grid gap-8 lg:grid-cols-2">
          <section>
            <h1 className="font-display text-3xl">{o.title || o.company}</h1>
            <dl className="mt-4 space-y-2 text-sm">
              {[["Company", o.company], ["Website", o.website], ["Property", o.property_name],
                ["Address", [o.address, o.city, o.state].filter(Boolean).join(", ")], ["Project", o.trigger],
                ["Date", o.trigger_date], ["Service fit", o.recommended_service], ["Source", o.source]].map(([k, v]) => v ? (
                <div key={k as string}><dt className="label">{k}</dt><dd>{v as string}</dd></div>) : null)}
              {o.source_url && <div><dt className="label">Source record</dt><dd><a className="underline" href={o.source_url} target="_blank" rel="noreferrer">Open record</a></dd></div>}
            </dl>
            {o.participants?.length > 0 && (
              <div className="mt-6"><div className="label">People / companies on record</div>
                <ul className="mt-2 space-y-1 text-sm">{o.participants.map((p: any, i: number) => <li key={i}>{p.name} <span className="text-muted-foreground">({p.role})</span></li>)}</ul></div>
            )}
            <div className="mt-6 border-t border-border pt-4 text-sm">
              <div className="label">Current contact</div>
              <div>{[o.contact_name, o.contact_title].filter(Boolean).join(", ") || "—"}</div>
              <div>{o.email || "No email yet"}{o.phone ? ` · ${o.phone}` : ""}</div>
            </div>
          </section>
          <form onSubmit={save} className="space-y-4">
            <h2 className="font-display text-xl">Add contact found</h2>
            {field("name", "Contact name")}
            {field("title", "Title / role")}
            {field("email", "Business email", "email")}
            {field("phone", "Phone")}
            {field("source", "Where you found it (URL)", "url")}
            <button disabled={busy} className="btn-solid disabled:opacity-40">Save contact</button>
          </form>
        </div>
      )}
    </ResearchShell>
  );
};
