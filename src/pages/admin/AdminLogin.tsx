import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import logoBlack from "@/assets/logo-black.png";
import { toast } from "@/hooks/use-toast";

const AdminLogin = () => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate("/admin", { replace: true });
    });
  }, [navigate]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return toast({ title: "Sign in failed", description: error.message, variant: "destructive" });
      navigate("/admin", { replace: true });
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/admin` },
      });
      setBusy(false);
      if (error) return toast({ title: "Sign up failed", description: error.message, variant: "destructive" });
      toast({ title: "Check your email", description: "Confirm your address, then sign in." });
      setMode("signin");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <Helmet>
        <title>C4 Admin</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <form onSubmit={submit} className="w-full max-w-sm">
        <img src={logoBlack} alt="C4 Consulting" className="h-7 w-auto" />
        <h1 className="mt-8 font-display text-3xl">C4 Admin</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {mode === "signin" ? "Sign in to the internal hub. First visit since the move? Register with your C4 email and confirm it." : "Register your C4 email and confirm it before signing in."}
        </p>

        <label htmlFor="email" className="label mt-8 block">Email</label>
        <input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
          className="mt-2 w-full border-b border-border bg-transparent pb-2 text-lg outline-none focus:border-accent" />

        <label htmlFor="password" className="label mt-6 block">Password</label>
        <input id="password" type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)}
          className="mt-2 w-full border-b border-border bg-transparent pb-2 text-lg outline-none focus:border-accent" />

        <button type="submit" disabled={busy} className="btn-solid mt-8 w-full justify-center disabled:opacity-40">
          {mode === "signin" ? "Sign in" : "Create account"}
        </button>
        <button type="button" onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
          className="mt-4 w-full mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground hover:text-foreground">
          {mode === "signin" ? "Register a C4 account" : "I already have an account"}
        </button>
      </form>
    </div>
  );
};

export default AdminLogin;
