import { Link, NavLink, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import { Menu, X } from "lucide-react";
import logoBlack from "@/assets/logo-black.png";
import logoWhite from "@/assets/logo.png";

const nav = [
  { to: "/capabilities", label: "Capabilities" },
  { to: "/projects", label: "Deployments" },
  { to: "/about", label: "About" },
  { to: "/contact", label: "Contact" },
];

const SiteLayout = ({ children }: { children: React.ReactNode }) => {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <header className="sticky top-0 z-50 bg-background/90 backdrop-blur border-b border-border">
        <div className="container mx-auto px-6 h-[68px] flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img src={logoBlack} alt="C4 Consulting" className="h-7 w-auto" />
            <span className="font-display text-lg leading-none tracking-tight">
              C4 Consulting
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-8">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `mono text-[12px] uppercase tracking-[0.14em] transition-colors ${
                    isActive
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <Link
              to="/contact"
              className="mono text-[12px] uppercase tracking-[0.14em] bg-foreground text-primary-foreground px-5 py-2.5 hover:bg-ink-soft transition-colors"
            >
              Request Deployment
            </Link>
          </nav>

          <button
            className="md:hidden"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen(!open)}
          >
            {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {open && (
          <nav className="md:hidden border-t border-border bg-background">
            <div className="container mx-auto px-6 py-4 flex flex-col">
              {nav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className="py-3 mono text-xs uppercase tracking-[0.14em] border-b border-border last:border-0"
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="mt-24 bg-panel text-panel-foreground">
        <div className="container mx-auto px-6 py-16 grid gap-12 md:grid-cols-4">
          <div className="md:col-span-2 space-y-5">
            <div className="flex items-center gap-3">
              <img src={logoWhite} alt="" className="h-7 w-auto" />
              <span className="font-display text-lg">C4 Consulting</span>
            </div>
            <p className="text-sm text-panel-muted max-w-sm leading-relaxed">
              Construction intelligence infrastructure. Reality capture, BIM
              intelligence, digital twins, construction automation, and
              technology strategy for the built environment.
            </p>
            <p className="mono text-[11px] uppercase tracking-[0.14em] text-panel-muted leading-relaxed">
              Creative Coordinated Construction Consulting, LLC · SMSDC / NMSDC
              certified minority business enterprise
            </p>
            <p className="text-xs text-panel-muted leading-relaxed">
              Sectors: government · data centers · industrial · healthcare ·
              hospitality · historic preservation · high-end residential
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="mono text-[11px] uppercase tracking-[0.16em]">
              Capabilities
            </h3>
            <ul className="space-y-2 text-sm text-panel-muted">
              <li>
                <Link to="/capabilities/reality-capture" className="hover:text-panel-foreground transition-colors">
                  Reality Capture
                </Link>
              </li>
              <li>
                <Link to="/capabilities/bim-intelligence" className="hover:text-panel-foreground transition-colors">
                  BIM Intelligence
                </Link>
              </li>
              <li>
                <Link to="/capabilities/digital-twins" className="hover:text-panel-foreground transition-colors">
                  Digital Twins
                </Link>
              </li>
              <li>
                <Link to="/capabilities/construction-automation" className="hover:text-panel-foreground transition-colors">
                  Construction Automation
                </Link>
              </li>
              <li>
                <Link to="/capabilities/technology-strategy" className="hover:text-panel-foreground transition-colors">
                  Technology Strategy
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="mono text-[11px] uppercase tracking-[0.16em]">Contact</h3>
            <ul className="space-y-2 text-sm text-panel-muted">
              <li>
                <a href="mailto:chris@consultc4.com" className="hover:text-panel-foreground transition-colors">
                  chris@consultc4.com
                </a>
              </li>
              <li>
                <a href="tel:+13012545556" className="hover:text-panel-foreground transition-colors">
                  (301) 254-5556
                </a>
              </li>
              <li>
                <a href="https://www.linkedin.com/company/42111708" target="_blank" rel="noreferrer" className="hover:text-panel-foreground transition-colors">
                  LinkedIn
                </a>
              </li>
              <li>
                <a href="https://www.instagram.com/consultc4/" target="_blank" rel="noreferrer" className="hover:text-panel-foreground transition-colors">
                  Instagram
                </a>
              </li>
              <li>
                <Link to="/shop" className="hover:text-panel-foreground transition-colors">
                  Service Catalog
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-panel-foreground transition-colors">
                  Privacy Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-panel-border">
          <div className="container mx-auto px-6 py-6 flex flex-col sm:flex-row gap-2 justify-between mono text-[11px] tracking-[0.08em] text-panel-muted">
            <p>© {new Date().getFullYear()} C4 Consulting</p>
            <p>
              DMV · NYC · Dallas–Fort Worth · Miami · Orlando · Fort Myers · Las
              Vegas · Los Angeles · Portland · Caribbean
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default SiteLayout;
