import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X, ArrowRight } from "lucide-react";
import logoWhite from "@/assets/logo.png";
import { trackEvent } from "@/lib/funnel";

const nav = [
  { to: "/services", label: "Services" },
  { to: "/projects", label: "Projects" },
  { to: "/locations", label: "Locations" },
  { to: "/resources", label: "Resources" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

export const V2Cta = ({
  label = "Price my project",
  to = "/scan",
}: {
  label?: string;
  to?: string;
}) => (
  <Link
    to={to}
    onClick={() => trackEvent("cta_clicked", { payload: { label } })}
    className="inline-flex items-center gap-3 rounded-full bg-panel-foreground px-8 py-4 text-panel text-base tracking-tight transition-transform duration-300 hover:scale-[1.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
  >
    {label}
    <ArrowRight className="h-4 w-4" />
  </Link>
);

const V2Layout = ({ children }: { children: React.ReactNode }) => {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  return (
    <div className="min-h-screen bg-panel text-panel-foreground">
      <header className="fixed inset-x-0 top-0 z-50 border-b border-panel-border bg-panel/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-12 px-6">
          <Link to="/" className="flex shrink-0 items-center gap-3">
            <img src={logoWhite} alt="C4 Consulting" className="h-6 w-auto" />
            <span className="whitespace-nowrap mono text-[11px] uppercase tracking-[0.2em]">C4 Consulting</span>
          </Link>

          <nav className="hidden items-center gap-6 xl:flex">
            {nav.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                className={({ isActive }) =>
                  `mono text-[11px] uppercase tracking-[0.16em] transition-colors ${
                    isActive ? "text-panel-foreground" : "text-panel-muted hover:text-panel-foreground"
                  }`
                }
              >
                {n.label}
              </NavLink>
            ))}
            <Link
              to="/scan"
              onClick={() => trackEvent("cta_clicked", { payload: { label: "nav" } })}
              className="whitespace-nowrap rounded-full border border-panel-border px-5 py-2 mono text-[11px] uppercase tracking-[0.16em] transition-colors hover:border-panel-foreground"
            >
              Price my project
            </Link>
          </nav>

          <button
            className="xl:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <nav className="border-t border-panel-border bg-panel xl:hidden">
            <div className="mx-auto flex max-w-6xl flex-col px-6 py-3">
              {nav.map((n) => (
                <NavLink
                  key={n.to}
                  to={n.to}
                  className="border-b border-panel-border py-3 mono text-[11px] uppercase tracking-[0.16em] last:border-0"
                >
                  {n.label}
                </NavLink>
              ))}
              <Link to="/scan" className="py-3 mono text-[11px] uppercase tracking-[0.16em] text-accent">
                Price my project
              </Link>
            </div>
          </nav>
        )}
      </header>

      <main>{children}</main>

      <footer className="border-t border-panel-border">
        <div className="mx-auto grid max-w-6xl gap-10 px-6 py-14 sm:grid-cols-3">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <img src={logoWhite} alt="" className="h-6 w-auto" />
              <span className="font-display text-lg">C4 Consulting</span>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-panel-muted">
              Reality capture, Scan-to-BIM, CAD and digital twins for the built environment.
            </p>
            <p className="mono text-[11px] uppercase tracking-[0.14em] leading-relaxed text-panel-muted">
              Creative Coordinated Construction Consulting, LLC · NMSDC / SMSDC certified
              minority business enterprise
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="mono text-[11px] uppercase tracking-[0.16em]">Explore</h3>
            <ul className="space-y-2 text-sm text-panel-muted">
              {nav.map((n) => (
                <li key={n.to}>
                  <Link to={n.to} className="hover:text-panel-foreground">{n.label}</Link>
                </li>
              ))}
              <li>
                <Link to="/work" className="hover:text-panel-foreground">Selected work</Link>
                <Link to="/scan" className="hover:text-panel-foreground">Price my project</Link>
              </li>
              <li>
                <Link to="/remote-bim" className="hover:text-panel-foreground">Remote BIM</Link>
              </li>
              <li>
                <Link to="/services/progress-capture" className="hover:text-panel-foreground">Progress Capture</Link>
              </li>
              <li>
                <Link to="/services/portfolio-capture" className="hover:text-panel-foreground">Portfolio Capture</Link>
              </li>
              <li>
                <Link to="/capabilities" className="hover:text-panel-foreground">Capabilities</Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-panel-foreground">Privacy</Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="mono text-[11px] uppercase tracking-[0.16em]">Contact</h3>
            <ul className="space-y-2 text-sm text-panel-muted">
              <li>
                <a href="mailto:chris@consultc4.com" className="hover:text-panel-foreground">chris@consultc4.com</a>
              </li>
              <li>
                <a href="https://www.linkedin.com/company/42111708" target="_blank" rel="noreferrer" className="hover:text-panel-foreground">LinkedIn</a>
              </li>
              <li>
                <a href="https://www.instagram.com/consultc4/" target="_blank" rel="noreferrer" className="hover:text-panel-foreground">Instagram</a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-panel-border">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 px-6 py-6 mono text-[11px] tracking-[0.12em] text-panel-muted sm:flex-row sm:justify-between">
            <p>© <span suppressHydrationWarning>{new Date().getFullYear()}</span> C4 Consulting</p>
            <p>DC · New York · Miami · Atlanta · Houston · Los Angeles · Remote BIM worldwide</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default V2Layout;
