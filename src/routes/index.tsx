import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FileText, Users, Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { BUSINESS_NAME } from "@/lib/invoice";
import { isOwnerEmail, OWNER_ONLY_MESSAGE, ownerEmail, PASSWORD_RESET_REDIRECT } from "@/lib/owner";

function authHash() {
  if (typeof window === "undefined") return { expired: false, recovery: false };
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  return {
    expired: params.get("error_code") === "otp_expired" || params.get("error") === "access_denied",
    recovery: params.get("type") === "recovery",
  };
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Zentrix Invoices — Billing for Zentrix Technologies" },
      { name: "description", content: "Create, manage and download client invoices for Zentrix Technologies." },
      { property: "og:title", content: "Zentrix Invoices" },
      { property: "og:description", content: "Create, manage and download client invoices for Zentrix Technologies." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const [expired, setExpired] = useState(false);
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const hash = authHash();
    setExpired(hash.expired);
    setRecovery(hash.recovery);
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function sendReset() {
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(ownerEmail(), { redirectTo: PASSWORD_RESET_REDIRECT });
    setBusy(false);
    if (error) toast.error(error.message);
    else toast.success("A new link is on its way. Open the newest email.");
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const { data, error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      if (!isOwnerEmail(data.user?.email)) {
        await supabase.auth.signOut();
        throw new Error(OWNER_ONLY_MESSAGE);
      }
      setRecovery(false);
      toast.success("Password saved.");
    } catch (err) {
      toast.error((err as Error).message);
    } finally { setBusy(false); }
  }

  return (
    <div className="min-h-screen bg-ink text-primary-foreground">
      <div className="mx-auto flex min-h-screen max-w-5xl flex-col px-6 py-10">
        <div className="font-mono text-xs uppercase tracking-[0.3em] text-accent">{BUSINESS_NAME}</div>
        <div className="flex flex-1 flex-col justify-center">
          <h1 className="max-w-3xl text-5xl font-bold leading-[1.05] md:text-7xl">
            Invoices, <span className="italic text-accent">sent</span> and settled.
          </h1>
          <p className="mt-6 max-w-xl text-lg opacity-75">
            Keep your client list, build itemized invoices, and download polished PDFs in seconds.
          </p>
          {expired && (
            <div className="mt-8 max-w-md rounded-xl bg-background p-6 text-foreground">
              <h2 className="text-lg font-semibold">This reset link has expired</h2>
              <p className="mt-2 text-sm text-muted-foreground">The link can only be used once, and this one is no longer valid. Request a new email and open that message.</p>
              <Button className="mt-4" variant="accent" onClick={sendReset} disabled={busy}>Email a new link</Button>
            </div>
          )}
          {recovery && (
            <form onSubmit={savePassword} className="mt-8 max-w-md space-y-4 rounded-xl bg-background p-6 text-foreground">
              <h2 className="text-lg font-semibold">Choose a password</h2>
              <div className="space-y-1.5"><Label htmlFor="new-pw">New password</Label><Input id="new-pw" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" /></div>
              <Button type="submit" variant="accent" disabled={busy}>Save password</Button>
            </form>
          )}
          {!expired && !recovery && (
            <div className="mt-10">
              <Button asChild variant="accent" size="lg"><Link to="/invoices">Open invoices</Link></Button>
            </div>
          )}
          <div className="mt-16 grid gap-6 sm:grid-cols-3">
            {[
              [Users, "Client list", "Every client's details in one place."],
              [FileText, "Itemized invoices", "Totals calculated as you type."],
              [Download, "PDF download", "Branded, ready to email."],
            ].map(([Icon, t, d]) => {
              const I = Icon as typeof Users;
              return (
                <div key={t as string} className="border-t border-sidebar-border pt-4">
                  <I className="h-5 w-5 text-accent" />
                  <div className="mt-3 font-semibold">{t as string}</div>
                  <div className="text-sm opacity-60">{d as string}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
