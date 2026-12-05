import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ImageUp, LogOut, Mail, Trash2, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { companyInvitesQuery, membersQuery, normalizeEmail, type Role } from "@/lib/company";
import { fileToLogoDataUrl } from "@/lib/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/company")({
  head: () => ({ meta: [{ title: "Company — Invoice Nest" }, { name: "description", content: "Company name, team members and invites." }] }),
  loader: ({ context }) => {
    const id = context.company.company_id;
    return Promise.all([
      context.queryClient.ensureQueryData(membersQuery(id)),
      context.queryClient.ensureQueryData(companyInvitesQuery(id)),
    ]);
  },
  component: CompanyPage,
});

function CompanyPage() {
  const { user, company } = Route.useRouteContext();
  const companyId = company.company_id;
  const isOwner = company.role === "owner";
  const { data: members } = useSuspenseQuery(membersQuery(companyId));
  const { data: invites } = useSuspenseQuery(companyInvitesQuery(companyId));
  const qc = useQueryClient();
  const router = useRouter();
  const navigate = useNavigate();
  const [name, setName] = useState(company.companies.name);
  const [details, setDetails] = useState(company.companies.details ?? "");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<Role>("member");

  // The layout reads memberships with ensureQueryData, so refetch them before it re-runs.
  async function reloadCompanies() {
    await qc.refetchQueries({ queryKey: ["memberships", user.id] });
    await router.invalidate();
  }
  // After losing access, load the new company list first so the layout moves to another company (or onboarding).
  async function leaveToNextCompany() {
    await qc.refetchQueries({ queryKey: ["memberships", user.id] });
    await navigate({ to: "/invoices" });
  }
  const fail = (e: Error) => toast.error(e.message);

  const rename = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("companies").update({ name: name.trim(), details: details.trim() || null }).eq("id", companyId);
      if (error) throw error;
    },
    onSuccess: async () => { await reloadCompanies(); toast.success("Company details saved"); },
    onError: fail,
  });

  const setLogo = useMutation({
    mutationFn: async (file: File | null) => {
      const logo = file ? await fileToLogoDataUrl(file) : null;
      const { error } = await supabase.from("companies").update({ logo }).eq("id", companyId);
      if (error) throw error;
    },
    onSuccess: async (_, file) => { await reloadCompanies(); toast.success(file ? "Logo saved" : "Logo removed"); },
    onError: fail,
  });

  const invite = useMutation({
    mutationFn: async () => {
      const email = normalizeEmail(inviteEmail);
      if (members.some((m) => normalizeEmail(m.email) === email)) throw new Error(`${email} is already a member.`);
      const { error } = await supabase.from("company_invites").insert({ company_id: companyId, email, role: inviteRole });
      if (error) throw error.code === "23505" ? new Error(`${email} is already invited.`) : error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["invites", companyId] });
      toast.success(`Invited ${normalizeEmail(inviteEmail)}. They will see the invite when they sign in with that email.`);
      setInviteEmail("");
    },
    onError: fail,
  });

  const revoke = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("company_invites").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["invites", companyId] }),
    onError: fail,
  });

  const setRole = useMutation({
    mutationFn: async ({ userId, role }: { userId: string; role: Role }) => {
      const { error } = await supabase.from("company_members").update({ role }).eq("company_id", companyId).eq("user_id", userId);
      if (error) throw error;
    },
    onSuccess: async (_, { userId }) => {
      await qc.invalidateQueries({ queryKey: ["members", companyId] });
      if (userId === user.id) await reloadCompanies();
    },
    onError: fail,
  });

  const removeMember = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.from("company_members").delete().eq("company_id", companyId).eq("user_id", userId);
      if (error) throw error;
    },
    onSuccess: async (_, userId) => {
      if (userId === user.id) {
        toast.success(`You left ${company.companies.name}`);
        await leaveToNextCompany();
      } else qc.invalidateQueries({ queryKey: ["members", companyId] });
    },
    onError: fail,
  });

  const deleteCompany = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("companies").delete().eq("id", companyId);
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success(`${company.companies.name} deleted`);
      await leaveToNextCompany();
    },
    onError: fail,
  });

  return (
    <div className="max-w-3xl">
      <h1 className="text-4xl font-bold">Company</h1>
      <p className="mt-1 text-muted-foreground">Everyone in this company shares its clients and invoices.</p>

      <section className="mt-8 rounded-lg border bg-card p-6">
        <h2 className="text-lg font-semibold">Details</h2>
        <form className="mt-4 space-y-4" onSubmit={(e) => { e.preventDefault(); rename.mutate(); }}>
          <div className="space-y-1.5">
            <Label htmlFor="company-name">Company name</Label>
            <Input id="company-name" required value={name} disabled={!isOwner} onChange={(e) => setName(e.target.value)} />
            <p className="text-xs text-muted-foreground">Shown in the header and at the top of every invoice PDF.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="company-details">Contact details</Label>
            <Textarea id="company-details" rows={3} maxLength={1000} disabled={!isOwner} placeholder={"Tel: +233 ...\nEmail, address, Mobile Money number"} value={details} onChange={(e) => setDetails(e.target.value)} />
            <p className="text-xs text-muted-foreground">Printed under FROM on every invoice, one item per line.</p>
          </div>
          {isOwner && (
            <Button type="submit" disabled={rename.isPending || !name.trim() || (name.trim() === company.companies.name && details.trim() === (company.companies.details ?? ""))}>Save details</Button>
          )}
        </form>
        <div className="mt-6 flex items-center gap-4">
          <div className="flex h-20 w-36 items-center justify-center rounded-md border bg-white p-2">
            {company.companies.logo
              ? <img src={company.companies.logo} alt={`${company.companies.name} logo`} className="max-h-full max-w-full object-contain" />
              : <span className="text-xs text-muted-foreground">No logo</span>}
          </div>
          {isOwner && (
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline" disabled={setLogo.isPending}>
                <label className="cursor-pointer">
                  <ImageUp />{company.companies.logo ? "Change logo" : "Upload logo"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/svg+xml"
                    className="sr-only"
                    onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) setLogo.mutate(f); }}
                  />
                </label>
              </Button>
              {company.companies.logo && <Button variant="ghost" disabled={setLogo.isPending} onClick={() => setLogo.mutate(null)}>Remove</Button>}
            </div>
          )}
        </div>
      </section>

      <section className="mt-6 rounded-lg border bg-card p-6">
        <h2 className="text-lg font-semibold">Members</h2>
        <ul className="mt-4 divide-y">
          {members.map((m) => {
            const isMe = m.user_id === user.id;
            return (
              <li key={m.user_id} className="flex items-center gap-3 py-3">
                <div className="flex-1 truncate">{m.email}{isMe && <span className="ml-2 text-xs text-muted-foreground">(you)</span>}</div>
                {isOwner ? (
                  <Select value={m.role} onValueChange={(role) => setRole.mutate({ userId: m.user_id, role: role as Role })}>
                    <SelectTrigger className="w-28" aria-label={`Role for ${m.email}`}><SelectValue /></SelectTrigger>
                    <SelectContent><SelectItem value="owner">Owner</SelectItem><SelectItem value="member">Member</SelectItem></SelectContent>
                  </Select>
                ) : (
                  <span className="text-sm capitalize text-muted-foreground">{m.role}</span>
                )}
                {isMe ? (
                  <Button size="icon" variant="ghost" aria-label="Leave company" onClick={() => confirm(`Leave ${company.companies.name}? You will lose access to its clients and invoices.`) && removeMember.mutate(m.user_id)}><LogOut /></Button>
                ) : isOwner ? (
                  <Button size="icon" variant="ghost" aria-label={`Remove ${m.email}`} onClick={() => confirm(`Remove ${m.email} from ${company.companies.name}?`) && removeMember.mutate(m.user_id)}><UserMinus /></Button>
                ) : <div className="w-9" />}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-6 rounded-lg border bg-card p-6">
        <h2 className="text-lg font-semibold">Invites</h2>
        {isOwner && (
          <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); invite.mutate(); }}>
            <div className="min-w-56 flex-1 space-y-1.5">
              <Label htmlFor="invite-email">Email</Label>
              <Input id="invite-email" type="email" required placeholder="teammate@example.com" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
            </div>
            <Select value={inviteRole} onValueChange={(r) => setInviteRole(r as Role)}>
              <SelectTrigger className="w-28" aria-label="Role"><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="member">Member</SelectItem><SelectItem value="owner">Owner</SelectItem></SelectContent>
            </Select>
            <Button type="submit" variant="accent" disabled={invite.isPending}><Mail />Invite</Button>
          </form>
        )}
        {invites.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">No pending invites.</p>
        ) : (
          <ul className="mt-4 divide-y">
            {invites.map((i) => (
              <li key={i.id} className="flex items-center gap-3 py-3">
                <div className="flex-1 truncate">{i.email}</div>
                <span className="text-sm capitalize text-muted-foreground">{i.role} · pending</span>
                {isOwner && <Button size="icon" variant="ghost" aria-label={`Revoke invite for ${i.email}`} onClick={() => revoke.mutate(i.id)}><Trash2 /></Button>}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-muted-foreground">No email is sent. Tell your teammate to sign up or sign in with the invited address; the invite is waiting for them there.</p>
      </section>

      {isOwner && (
        <section className="mt-6 rounded-lg border border-destructive/40 bg-card p-6">
          <h2 className="text-lg font-semibold">Delete company</h2>
          <p className="mt-1 text-sm text-muted-foreground">Permanently deletes this company with all of its clients and invoices, for every member.</p>
          <Button
            className="mt-4"
            variant="destructive"
            disabled={deleteCompany.isPending}
            onClick={() => prompt(`Type the company name to confirm: ${company.companies.name}`) === company.companies.name && deleteCompany.mutate()}
          >
            <Trash2 />Delete {company.companies.name}
          </Button>
        </section>
      )}
    </div>
  );
}
