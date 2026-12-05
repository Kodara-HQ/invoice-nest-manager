import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Building2, Check, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { APP_NAME } from "@/lib/app";
import { membershipsQuery, myInvitesQuery, writeActiveCompanyId } from "@/lib/company";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/onboarding")({
  ssr: false,
  head: () => ({ meta: [{ title: `Set up your company — ${APP_NAME}` }, { name: "description", content: "Create a company or join one you were invited to." }] }),
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: data.user };
  },
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(membershipsQuery(context.user.id)),
      context.queryClient.ensureQueryData(myInvitesQuery(context.user.email ?? "")),
    ]),
  component: Onboarding,
});

function Onboarding() {
  const { user } = Route.useRouteContext();
  const { data: memberships } = useSuspenseQuery(membershipsQuery(user.id));
  const { data: invites } = useSuspenseQuery(myInvitesQuery(user.email ?? ""));
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState("");

  async function openCompany(companyId: string) {
    writeActiveCompanyId(user.id, companyId);
    await qc.refetchQueries({ queryKey: ["memberships", user.id] });
    await navigate({ to: "/invoices" });
  }

  const create = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc("create_company", { company_name: name.trim() });
      if (error) throw error;
      return data;
    },
    onSuccess: async (id) => { toast.success(`${name.trim()} created`); await openCompany(id); },
    onError: (e) => toast.error(e.message),
  });

  const accept = useMutation({
    mutationFn: async (inviteId: string) => {
      const { data, error } = await supabase.rpc("accept_invite", { invite_id: inviteId });
      if (error) throw error;
      return data;
    },
    onSuccess: async (id) => { await qc.invalidateQueries({ queryKey: ["my-invites"] }); await openCompany(id); },
    onError: (e) => toast.error(e.message),
  });

  const decline = useMutation({
    mutationFn: async (inviteId: string) => {
      const { error } = await supabase.from("company_invites").delete().eq("id", inviteId);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["my-invites"] }),
    onError: (e) => toast.error(e.message),
  });

  async function signOut() {
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div>
          <div className="font-mono text-xs uppercase tracking-[0.25em] text-muted-foreground">{APP_NAME}</div>
          <h1 className="mt-2 text-3xl font-bold">{memberships.length ? "Add a company" : "Set up your company"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">Signed in as {user.email}. Each company has its own clients, invoices and team.</p>
        </div>

        {invites.length > 0 && (
          <div className="rounded-xl border bg-card p-6 shadow-sm">
            <h2 className="font-semibold">You're invited</h2>
            <ul className="mt-3 divide-y">
              {invites.map((i) => (
                <li key={i.id} className="flex items-center gap-2 py-3">
                  <Building2 className="h-4 w-4 text-muted-foreground" />
                  <div className="flex-1">
                    <div className="font-medium">{i.companies?.name ?? "A company"}</div>
                    <div className="text-xs capitalize text-muted-foreground">as {i.role}</div>
                  </div>
                  <Button size="sm" variant="accent" disabled={accept.isPending} onClick={() => accept.mutate(i.id)}><Check />Join</Button>
                  <Button size="icon" variant="ghost" aria-label="Decline invite" disabled={decline.isPending} onClick={() => decline.mutate(i.id)}><X /></Button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <form className="space-y-4 rounded-xl border bg-card p-6 shadow-sm" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
          <h2 className="font-semibold">Create a company</h2>
          <div className="space-y-1.5">
            <Label htmlFor="company-name">Company name</Label>
            <Input id="company-name" required placeholder="Acme Ltd" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <Button type="submit" className="w-full" disabled={create.isPending || !name.trim()}>Create company</Button>
        </form>

        <div className="flex justify-between text-sm text-muted-foreground">
          {memberships.length > 0 ? <Link to="/invoices" className="hover:text-foreground">← Back to invoices</Link> : <span />}
          <button type="button" className="hover:text-foreground" onClick={signOut}>Sign out</button>
        </div>
      </div>
    </div>
  );
}
