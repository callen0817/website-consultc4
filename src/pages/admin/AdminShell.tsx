import { useEffect, useState } from "react";
import { Link, NavLink, Navigate, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import logoBlack from "@/assets/logo-black.png";
import { Loader2, Menu, X } from "lucide-react";

const nav = [
  { to: "/admin", label: "Dashboard", end: true },
  { to: "/admin/queue", label: "Queue" },
  { to: "/admin/leads", label: "Leads" },
  { to: "/admin/quotes", label: "Quotes" },
  { to: "/admin/active", label: "Active" },
  { to: "/admin/issues", label: "Issues" },
  { to: "/admin/opportunities", label: "Opportunities" },
  { to: "/admin/permits", label: "Permits" },
  { to: "/admin/federal", label: "Federal" },
  { to: "/admin/recovery", label: "Recovery" },
  { to: "/admin/compound", label: "Compound" },
  { to: "/admin/entities", label: "Entities" },
  { to: "/admin/territories", label: "Territories" },
  { to: "/admin/performance", label: "Performance" },
  { to: "/admin/sources", label: "Daily runs" },
  { to: "/admin/seo", label: "SEO" },
  { to: "/admin/outreach", label: "Outreach" },
  { to: "/admin/contacts", label: "Contacts" },
  { to: "/admin/proposal", label: "Proposal" },
  { to: "/admin/invoice", label: "Invoice" },
  { to: "/admin/users", label: "Users" },
];

export const useAdminSession = () => {
  const [state, setState] = useState<{ loading: boolean; email: string | null; isStaff: boolean; isResearcher: boolean }>({
    loading: true,
    email: null,
    isStaff: false,
    isResearcher: false,
  });

  useEffect(() => {
    let active = true;
    const load = async (email: string | null) => {
      if (!email) {
        if (active) setState({ loading: false, email: null, isStaff: false, isResearcher: false });
        return;
      }
      const { data: { user } } = await supabase.auth.getUser();
      const { data } = await supabase.from("user_roles").select("role").eq("user_id", user?.id ?? "");
      const roles = (data ?? []).map((r) => String(r.role));
      if (active) setState({
        loading: false,
        email,
        isStaff: roles.includes("admin") || roles.includes("staff"),
        isResearcher: roles.includes("researcher"),
      });
    };
    supabase.auth.getSession().then(({ data }) => load(data.session?.user.email ?? null));
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      load(session?.user.email ?? null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return state;
};

const AdminShell = ({ children }: { children: React.ReactNode }) => {
  const { loading, email, isStaff, isResearcher } = useAdminSession();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!email) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!isStaff && isResearcher) {
    return <Navigate to="/research" replace />;
  }

  if (!isStaff) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-md text-center">
          <h1 className="font-display text-2xl">No admin access</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {email} is signed in but has no C4 admin role yet.
          </p>
          <button
            onClick={async () => {
              await supabase.auth.signOut();
              navigate("/admin/login");
            }}
            className="btn-outline mt-6"
          >
            Sign out
          </button>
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
          <nav className="hidden flex-1 flex-wrap items-center gap-5 lg:flex">
            {nav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) =>
                  `mono text-[11px] uppercase tracking-[0.14em] ${isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"}`
                }
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-4 lg:ml-0">
            <button
              onClick={() => setMenu((m) => !m)}
              aria-label={menu ? "Close admin menu" : "Open admin menu"}
              aria-expanded={menu}
              className="lg:hidden"
            >
              {menu ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <button
              onClick={async () => {
                await supabase.auth.signOut();
                navigate("/admin/login");
              }}
              className="mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground"
            >
              Sign out
            </button>
          </div>
        </div>

        {menu && (
          <nav className="max-h-[70vh] overflow-y-auto border-t border-border bg-background lg:hidden">
            <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-4 px-4 py-2 sm:grid-cols-3 sm:px-6">
              {nav.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  end={n.end}
                  onClick={() => setMenu(false)}
                  className={({ isActive }) =>
                    `border-b border-border py-2.5 mono text-[11px] uppercase tracking-[0.14em] ${
                      isActive ? "text-foreground" : "text-muted-foreground"
                    }`
                  }
                >
                  {n.label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-10">{children}</main>
    </div>
  );
};

export default AdminShell;
