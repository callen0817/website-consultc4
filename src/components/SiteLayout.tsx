import { Link, NavLink, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import { Menu, X } from "lucide-react";
import logoBlack from "@/assets/logo-black.png";

const nav = [
  { to: "/", label: "Home" },
  { to: "/services", label: "Services" },
  { to: "/projects", label: "Projects" },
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
      <header className="sticky top-0 z-50 bg-background/95 backdrop-blur border-b border-border">
        <div className="container mx-auto px-6 h-20 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <img src={logoBlack} alt="C4 Consulting" className="h-8 w-auto" />
            <span className="font-display text-xl leading-none">
              C4 Consulting
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-9">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `text-sm tracking-wide transition-colors ${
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
              className="text-sm tracking-wide border border-foreground px-5 py-2.5 hover:bg-foreground hover:text-primary-foreground transition-colors"
            >
              Start a Conversation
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
            <div className="container mx-auto px-6 py-4 flex flex-col gap-1">
              {nav.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === "/"}
                  className="py-3 text-sm border-b border-border last:border-0"
                >
                  {item.label}
                </NavLink>
              ))}
            </div>
          </nav>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-border mt-24">
        <div className="container mx-auto px-6 py-16 grid gap-12 md:grid-cols-4">
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-3">
              <img src={logoBlack} alt="" className="h-7 w-auto" />
              <span className="font-display text-lg">C4 Consulting</span>
            </div>
            <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">
              Creative Coordinated Construction Consulting, LLC. Reality capture,
              BIM/VDC, digital delivery, and digital twin consulting for complex
              projects.
            </p>
            <p className="text-xs text-muted-foreground">
              NMSDC-certified minority business enterprise. Government,
              industrial, data center, healthcare, hospitality, and high-end
              residential work.
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs uppercase tracking-[0.18em] text-foreground">
              Practice
            </h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {nav.slice(1).map((i) => (
                <li key={i.to}>
                  <Link to={i.to} className="hover:text-foreground transition-colors">
                    {i.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/shop" className="hover:text-foreground transition-colors">
                  Service Catalog
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs uppercase tracking-[0.18em] text-foreground">
              Contact
            </h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <a href="mailto:chris@consultc4.com" className="hover:text-foreground transition-colors">
                  chris@consultc4.com
                </a>
              </li>
              <li>
                <a href="tel:+13012545556" className="hover:text-foreground transition-colors">
                  (301) 254-5556
                </a>
              </li>
              <li>
                <a href="https://www.linkedin.com/company/42111708" target="_blank" rel="noreferrer" className="hover:text-foreground transition-colors">
                  LinkedIn
                </a>
              </li>
              <li>
                <a href="https://www.instagram.com/consultc4/" target="_blank" rel="noreferrer" className="hover:text-foreground transition-colors">
                  Instagram
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-border">
          <div className="container mx-auto px-6 py-6 flex flex-col sm:flex-row gap-2 justify-between text-xs text-muted-foreground">
            <p>© {new Date().getFullYear()} C4 Consulting. All rights reserved.</p>
            <p>
              Washington DC · Maryland · Virginia · New York · Dallas–Fort Worth ·
              Miami · Orlando · Fort Myers · Las Vegas · Los Angeles · Portland ·
              Caribbean
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default SiteLayout;
