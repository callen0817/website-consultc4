import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import logoBlack from "@/assets/logo-black.png";
import { Loader2 } from "lucide-react";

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
  { to: "/admin/outreach", label: "Outreach" },
  { to: "/admin/proposal", label: "Proposal" },
  { to: "/admin/invoice", label: "Invoice" },
];

export const useAdminSession = () => {
  const [state, setState] = useState<{ loading: boolean; email: string | null; isStaff: boolean }>({
    loading: true,
    email: null,
    isStaff: false,
  });

  useEffect(() => {
    let active = true;
    const load = async (email: string | null) => {
      if (!email) {
        if (active) setState({ loading: false, email: null, isStaff: false });
        return;
      }
      const { data } = await supabase.from("user_roles").select("role");
      if (active) setState({ loading: false, email, isStaff: (data?.length ?? 0) > 0 });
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
  const { loading, email, isStaff } = useAdminSession();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!email) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-6">
        <div className="max-w-sm text-center">
          <h1 className="font-display text-2xl">C4 Admin</h1>
          <p className="mt-3 text-sm text-muted-foreground">Sign in to continue.</p>
          <Link to="/admin/login" className="btn-solid mt-6">Go to sign in</Link>
        </div>
      </div>
    );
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
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-6 py-4">
          <Link to="/admin" className="flex items-center gap-3">
            <img src={logoBlack} alt="C4" className="h-6 w-auto" />
            <span className="mono text-[11px] uppercase tracking-[0.18em]">Admin</span>
          </Link>
          <nav className="flex flex-1 flex-wrap items-center gap-5">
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
      </header>
      <main className="mx-auto max-w-7xl px-6 py-10">{children}</main>
    </div>
  );
};

export default AdminShell;
