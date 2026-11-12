import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { GoogleIcon } from "@/components/GoogleIcon";
import { BUSINESS_NAME } from "@/lib/invoice";
import { isOwnerEmail, OWNER_ONLY_MESSAGE } from "@/lib/owner";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Sign in — Zentrix Invoices" },
      { name: "description", content: "Sign in to manage Zentrix Technologies invoices." },
      { property: "og:title", content: "Sign in — Zentrix Invoices" },
      { property: "og:description", content: "Sign in to manage Zentrix Technologies invoices." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active || !data.session) return;
      if (isOwnerEmail(data.session.user.email)) navigate({ to: "/invoices" });
    });
    return () => { active = false; };
  }, [navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!isOwnerEmail(email)) {
      toast.error(OWNER_ONLY_MESSAGE);
      return;
    }
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (!isOwnerEmail(data.user?.email)) {
        await supabase.auth.signOut();
        throw new Error(OWNER_ONLY_MESSAGE);
      }
      navigate({ to: "/invoices" });
    } catch (err) {
      toast.error((err as Error).message);
    } finally { setBusy(false); }
  }

  async function google() {
    const r = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/auth" });
    if (r.error) { toast.error(r.error.message); return; }
    if (r.redirected) return;
    const { data } = await supabase.auth.getUser();
    if (!isOwnerEmail(data.user?.email)) {
      await supabase.auth.signOut();
      toast.error(OWNER_ONLY_MESSAGE);
      return;
    }
    navigate({ to: "/invoices" });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-xl border bg-card p-8 shadow-sm">
        <div className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">{BUSINESS_NAME}</div>
        <h1 className="mt-2 text-3xl font-bold">Welcome back</h1>
        <p className="mt-2 text-sm text-muted-foreground">Owner access only.</p>
        <Button variant="google" className="mt-6 w-full" onClick={google}><GoogleIcon /> Continue with Google</Button>
        <div className="my-5 text-center text-xs text-muted-foreground">or with email</div>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="email">Email</Label><Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="space-y-1.5"><Label htmlFor="pw">Password</Label><Input id="pw" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></div>
          <Button type="submit" className="w-full" disabled={busy}>Sign in</Button>
        </form>
      </div>
    </div>
  );
}
