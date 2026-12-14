import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import logoBlack from "@/assets/logo-black.png";
import { Loader2, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ADMIN_SECTIONS, getAdminSection, matchesAdminPath } from "@/config/adminNavigation";

const signedOut = {
  loading: false, email: null as string | null, isStaff: false, isResearcher: false,
  isAdmin: false, isOwner: false, isMember: false, access: "",
};

export const useAdminSession = () => {
  const [state,setState] = useState({ ...signedOut, loading:true });
  useEffect(() => {
    let serial = 0;
    const load = async (user?: { id:string; email?:string }) => {
      const current = ++serial;
      if (!user?.email) { setState(signedOut); return; }
      const { data,error } = await supabase.from("user_roles").select("role").eq("user_id",user.id);
      const roles = (data ?? []).map(r => String(r.role));
      const admin = roles.includes("admin");
      const review = roles.length || error ? null : await supabase.rpc("c4_access_state");
      if (current !== serial) return;
      setState({
        loading:false, email:user.email, isStaff: admin || roles.includes("staff"),
        isAdmin: admin, isOwner: admin && user.email.toLowerCase() === "chris@consultc4.com",
        isResearcher: roles.includes("researcher"),
        isMember: roles.includes("scan_tech") || roles.includes("bim_consultant"),
        access: review?.data ?? "",
      });
    };
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      void load(session?.user);
    });
    return () => { ++serial; sub.subscription.unsubscribe(); };
  }, []);
  return state;
};

const AdminShell = ({ children }: { children: React.ReactNode }) => {
  const { loading, email, isStaff, isResearcher, isMember, isOwner, access } = useAdminSession();
  const nav = ADMIN_SECTIONS.filter(n=>isOwner || n.to!=="/admin/users");
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const section = getAdminSection(pathname);
  const [menu, setMenu] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!email) {
    const request = pathname==="/admin/users" ? new URLSearchParams(search).get("request") : null;
    return <Navigate to={request ? "/admin/login?request="+encodeURIComponent(request) : "/admin/login"} replace />;
  }

  if (!isStaff && isResearcher) {
    return <Navigate to="/research" replace />;
  }

  if (!isStaff && isMember) return <Navigate to="/assignments" replace />;
  if (isStaff && pathname === "/admin/users" && !isOwner) return <Navigate to="/admin" replace />;
  if (!isStaff) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-md text-center">
          <h1 className="font-display text-2xl">{access==="pending"?"Awaiting approval":access==="revoked"?"Access removed":access==="denied"?"Request declined":"Access unavailable"}</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {email} · {access==="pending"?"Your email is verified. The C4 owner will review your access request. Refresh here after approval.":"Contact the C4 owner if you need access."}
          </p>
          <Button className="mt-6 mr-3" onClick={()=>window.location.reload()}>Refresh</Button>
          <Button variant="outline"
            onClick={async () => {
              await supabase.auth.signOut();
              navigate("/admin/login");
            }}
            className="btn-outline mt-6"
          >
            Sign out
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3 sm:px-6 lg:py-4">
          <Link to="/admin" className="flex items-center gap-3">
            <img src={logoBlack} alt="C4" className="h-5 w-auto lg:h-6" />
            <span className="mono text-[11px] uppercase tracking-[0.18em]">Admin</span>
          </Link>
          <nav aria-label="Admin sections" className="hidden flex-1 flex-wrap items-center gap-5 lg:flex">
            {nav.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                aria-current={section === n ? "page" : undefined}
                className={`mono text-[11px] uppercase tracking-[0.14em] ${section === n ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-4 lg:ml-0">
            <Button variant="ghost" size="icon"
              onClick={() => setMenu((m) => !m)}
              aria-label={menu ? "Close admin menu" : "Open admin menu"}
              aria-expanded={menu}
              className="lg:hidden"
            >
              {menu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </Button>
            <Button variant="ghost"
              onClick={async () => {
                await supabase.auth.signOut();
                navigate("/admin/login");
              }}
              className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground"
            >
              Sign out
            </Button>
          </div>
        </div>

        {menu && (
          <nav aria-label="Admin sections" className="max-h-[70vh] overflow-y-auto border-t border-border bg-background lg:hidden">
            <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-4 px-4 py-2 sm:grid-cols-3 sm:px-6">
              {nav.map((n) => (
                <Link
                  key={n.to}
                  to={n.to}
                  onClick={() => setMenu(false)}
                  aria-current={section === n ? "page" : undefined}
                  className={`border-b border-border py-2.5 mono text-[11px] uppercase tracking-[0.14em] ${section === n ? "text-foreground" : "text-muted-foreground"}`}
                >
                  {n.label}
                </Link>
              ))}
            </div>
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-10">
        {section && section.tabs.length > 0 && (
          <div className="mb-8 border-b border-border">
            <p className="mb-3 mono text-[11px] uppercase text-muted-foreground">{section.label}</p>
            <nav aria-label={`${section.label} tabs`} className="flex flex-wrap gap-x-6 gap-y-2">
              {section.tabs.map((tab) => {
                const active = matchesAdminPath(pathname, tab.to) || ("aliases" in tab && tab.aliases?.some((alias) => matchesAdminPath(pathname, alias)));
                return <Link key={tab.to} to={tab.to} aria-current={active ? "page" : undefined} className={`border-b-2 py-3 text-sm ${active ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}>{tab.label}</Link>;
              })}
            </nav>
          </div>
        )}
        {children}
      </main>
    </div>
  );
};

export default AdminShell;
