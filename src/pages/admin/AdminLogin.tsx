import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import logoBlack from "@/assets/logo-black.png";
import { toast } from "@/hooks/use-toast";

const AdminLogin = () => {
  const navigate = useNavigate();
  const params = new URLSearchParams(window.location.search);
  const request = params.get("request");
  const destination = request && /^[a-f0-9-]{36}$/i.test(request) ? "/admin/users?request=" + request : "/admin";
  const [mode, setMode] = useState<"signin" | "signup">(params.get("register")==="1" ? "signup" : "signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate(destination, { replace: true });
    });
  }, [navigate, destination]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    if (mode === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return toast({ title: "Sign in failed", description: error.message, variant: "destructive" });
      navigate(destination, { replace: true });
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${window.location.origin}/admin` },
      });
      setBusy(false);
      if (error) return toast({ title: "Sign up failed", description: error.message, variant: "destructive" });
      toast({ title: "Check your email", description: "Confirm your address to request access. C4 will notify the owner automatically." });
      setMode("signin");
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <Helmet>
        <title>C4 Team Portal</title>
        <meta name="robots" content="noindex" />
      </Helmet>
      <form onSubmit={submit} className="w-full max-w-sm">
        <img src={logoBlack} alt="C4 Consulting" className="h-7 w-auto" />
        <h1 className="mt-8 font-display text-3xl">C4 Team Portal</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {mode === "signin" ? "Sign in with your registered email. New here? Register below with your personal or work email." : "Use your personal or work email. Confirm your address from your inbox, then wait for the C4 owner to approve your access."}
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
