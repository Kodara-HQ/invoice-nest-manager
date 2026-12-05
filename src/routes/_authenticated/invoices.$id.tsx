import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Download, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { clientsQuery, invoicesQuery } from "@/lib/data";
import { formatMoney, invoiceTotal, lineTotal, nextInvoiceNumber, type LineItem } from "@/lib/invoice";
import { buildInvoicePdf, downloadBlob } from "@/lib/invoice-pdf";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/invoices/$id")({
  head: () => ({ meta: [{ title: "Invoice — Invoice Nest" }, { name: "description", content: "Edit invoice." }] }),
  loader: ({ context }) => {
    const companyId = context.company.company_id;
    return Promise.all([context.queryClient.ensureQueryData(invoicesQuery(companyId)), context.queryClient.ensureQueryData(clientsQuery(companyId))]);
  },
  component: InvoiceEditor,
});

const today = () => new Date().toISOString().slice(0, 10);
const plusDays = (d: number) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10);

function InvoiceEditor() {
  const { id } = Route.useParams();
  const isNew = id === "new";
  const { company } = Route.useRouteContext();
  const companyId = company.company_id;
  const { data: invoices } = useSuspenseQuery(invoicesQuery(companyId));
  const { data: clients } = useSuspenseQuery(clientsQuery(companyId));
  const existing = invoices.find((i) => i.id === id);
  const qc = useQueryClient();
  const navigate = useNavigate();

  const [form, setForm] = useState(() => ({
    number: existing?.number ?? nextInvoiceNumber(invoices.map((i) => i.number)),
    client_id: existing?.client_id ?? "",
    issue_date: existing?.issue_date ?? today(),
    due_date: existing?.due_date ?? plusDays(30),
    notes: existing?.notes ?? "",
    items: (existing?.items ?? [{ description: "", quantity: 1, price: 0 }]) as LineItem[],
  }));

  const setItem = (i: number, patch: Partial<LineItem>) => setForm({ ...form, items: form.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });

  const save = useMutation({
    mutationFn: async () => {
      const row = { ...form, client_id: form.client_id || null, due_date: form.due_date || null, notes: form.notes || null };
      if (isNew) {
        const { data, error } = await supabase.from("invoices").insert({ ...row, company_id: companyId }).select("id").single();
        if (error) throw error;
        return data.id;
      }
      const { error } = await supabase.from("invoices").update(row).eq("id", id);
      if (error) throw error;
      return id;
    },
    onSuccess: async (newId) => {
      await qc.invalidateQueries({ queryKey: ["invoices", companyId] });
      toast.success("Invoice saved");
      if (isNew) navigate({ to: "/invoices/$id", params: { id: newId }, replace: true });
    },
    onError: (e) => toast.error(e.message),
  });

  const remove = useMutation({
    mutationFn: async () => { const { error } = await supabase.from("invoices").delete().eq("id", id); if (error) throw error; },
    onSuccess: async () => { await qc.invalidateQueries({ queryKey: ["invoices", companyId] }); navigate({ to: "/invoices" }); },
    onError: (e) => toast.error(e.message),
  });

  if (!isNew && !existing) return <p>Invoice not found. <Link to="/invoices" className="underline">Back</Link></p>;

  const client = clients.find((c) => c.id === form.client_id) ?? null;
  const download = () => downloadBlob(buildInvoicePdf({ ...form, client, companyName: company.companies.name, companyLogo: company.companies.logo, companyDetails: company.companies.details }), `${form.number}.pdf`);

  return (
    <div>
      <Link to="/invoices" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" />All invoices</Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-4xl font-bold">{isNew ? "New invoice" : form.number}</h1>
        <div className="flex gap-2">
          {!isNew && <Button variant="ghost" onClick={() => confirm("Delete this invoice?") && remove.mutate()}><Trash2 />Delete</Button>}
          <Button variant="outline" onClick={download}><Download />Download PDF</Button>
          <Button variant="accent" onClick={() => save.mutate()} disabled={save.isPending}>Save invoice</Button>
        </div>
      </div>

      <div className="mt-8 rounded-xl border bg-paper p-6 shadow-sm md:p-10">
        <div className="grid gap-4 md:grid-cols-4">
          <div className="space-y-1.5"><Label htmlFor="num">Invoice number</Label><Input id="num" className="font-mono" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} /></div>
          <div className="space-y-1.5 md:col-span-1">
            <Label>Client</Label>
            <Select value={form.client_id} onValueChange={(v) => setForm({ ...form, client_id: v })}>
              <SelectTrigger><SelectValue placeholder={clients.length ? "Choose client" : "Add clients first"} /></SelectTrigger>
              <SelectContent>{clients.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5"><Label htmlFor="iss">Issue date</Label><Input id="iss" type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} /></div>
          <div className="space-y-1.5"><Label htmlFor="due">Due date</Label><Input id="due" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} /></div>
        </div>

        <div className="mt-8">
          <div className="grid grid-cols-[1fr_80px_120px_120px_36px] gap-2 border-b pb-2 text-xs uppercase tracking-wider text-muted-foreground">
            <div>Description</div><div className="text-right">Qty</div><div className="text-right">Price</div><div className="text-right">Amount</div><div />
          </div>
          {form.items.map((it, i) => (
            <div key={i} className="grid grid-cols-[1fr_80px_120px_120px_36px] items-center gap-2 border-b py-2">
              <Input aria-label="Description" placeholder="Service or product" value={it.description} onChange={(e) => setItem(i, { description: e.target.value })} />
              <Input aria-label="Quantity" type="number" min="0" step="any" className="text-right" value={it.quantity} onChange={(e) => setItem(i, { quantity: Number(e.target.value) })} />
              <Input aria-label="Price" type="number" min="0" step="0.01" className="text-right" value={it.price} onChange={(e) => setItem(i, { price: Number(e.target.value) })} />
              <div className="text-right font-mono">{formatMoney(lineTotal(it))}</div>
              <Button size="icon" variant="ghost" aria-label="Remove line" onClick={() => setForm({ ...form, items: form.items.filter((_, j) => j !== i) })}><X /></Button>
            </div>
          ))}
          <Button variant="ghost" className="mt-2" onClick={() => setForm({ ...form, items: [...form.items, { description: "", quantity: 1, price: 0 }] })}><Plus />Add line</Button>
          <div className="mt-4 flex justify-end gap-8 border-t-2 border-ink pt-4">
            <span className="font-display text-xl">Total</span>
            <span className="font-mono text-xl font-semibold">{formatMoney(invoiceTotal(form.items))}</span>
          </div>
        </div>
        <div className="mt-8 space-y-1.5"><Label htmlFor="notes">Notes</Label><Textarea id="notes" placeholder="Payment terms, bank details…" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
      </div>
    </div>
  );
}
