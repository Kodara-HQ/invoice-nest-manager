import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { clientsQuery, type Client } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/clients")({
  head: () => ({ meta: [{ title: "Clients — Invoice Nest" }, { name: "description", content: "Manage your clients." }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(clientsQuery(context.company.company_id)),
  component: ClientsPage,
});

type Draft = Omit<Client, "id"> & { id?: string };
const empty: Draft = { name: "", email: "", phone: "", address: "" };

function ClientsPage() {
  const companyId = Route.useRouteContext().company.company_id;
  const { data: clients } = useSuspenseQuery(clientsQuery(companyId));
  const qc = useQueryClient();
  const [draft, setDraft] = useState<Draft | null>(null);

  const save = useMutation({
    mutationFn: async (d: Draft) => {
      const row = { name: d.name, email: d.email || null, phone: d.phone || null, address: d.address || null };
      const { error } = d.id ? await supabase.from("clients").update(row).eq("id", d.id) : await supabase.from("clients").insert({ ...row, company_id: companyId });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["clients", companyId] }); qc.invalidateQueries({ queryKey: ["invoices", companyId] }); setDraft(null); toast.success("Client saved"); },
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("clients").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["clients", companyId] }); qc.invalidateQueries({ queryKey: ["invoices", companyId] }); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div>
      <div className="flex items-end justify-between">
        <h1 className="text-4xl font-bold">Clients</h1>
        <Button variant="accent" onClick={() => setDraft({ ...empty })}><Plus />New client</Button>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {clients.length === 0 && <p className="text-muted-foreground">No clients yet. Add your first one.</p>}
        {clients.map((c) => (
          <div key={c.id} className="rounded-lg border bg-card p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="font-semibold">{c.name}</div>
              <div className="flex">
                <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => setDraft({ ...c })}><Pencil /></Button>
                <Button size="icon" variant="ghost" aria-label="Delete" onClick={() => confirm(`Delete ${c.name}?`) && remove.mutate(c.id)}><Trash2 /></Button>
              </div>
            </div>
            <div className="mt-2 space-y-0.5 text-sm text-muted-foreground">
              {c.email && <div>{c.email}</div>}
              {c.phone && <div>{c.phone}</div>}
              {c.address && <div className="whitespace-pre-line">{c.address}</div>}
            </div>
          </div>
        ))}
      </div>
      <Dialog open={!!draft} onOpenChange={(o) => !o && setDraft(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>{draft?.id ? "Edit client" : "New client"}</DialogTitle></DialogHeader>
          {draft && (
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(draft); }}>
              <div className="space-y-1.5"><Label htmlFor="cn">Name</Label><Input id="cn" required value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="ce">Email</Label><Input id="ce" type="email" value={draft.email ?? ""} onChange={(e) => setDraft({ ...draft, email: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="cp">Phone</Label><Input id="cp" value={draft.phone ?? ""} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} /></div>
              <div className="space-y-1.5"><Label htmlFor="ca">Address</Label><Textarea id="ca" value={draft.address ?? ""} onChange={(e) => setDraft({ ...draft, address: e.target.value })} /></div>
              <Button type="submit" className="w-full" disabled={save.isPending}>Save client</Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
