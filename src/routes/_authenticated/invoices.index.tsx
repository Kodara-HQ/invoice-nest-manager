import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Download, Plus } from "lucide-react";
import { invoicesQuery } from "@/lib/data";
import { formatMoney, invoiceTotal } from "@/lib/invoice";
import { buildInvoicePdf, downloadBlob } from "@/lib/invoice-pdf";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/invoices/")({
  head: () => ({ meta: [{ title: "Invoices — Invoice Nest" }, { name: "description", content: "All your invoices." }] }),
  loader: ({ context }) => context.queryClient.ensureQueryData(invoicesQuery(context.company.company_id)),
  component: InvoicesPage,
});

function InvoicesPage() {
  const { company } = Route.useRouteContext();
  const { data: invoices } = useSuspenseQuery(invoicesQuery(company.company_id));
  const total = invoices.reduce((s, i) => s + invoiceTotal(i.items), 0);
  return (
    <div>
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-4xl font-bold">Invoices</h1>
          <p className="mt-1 text-muted-foreground">{invoices.length} invoices · <span className="font-mono">{formatMoney(total)}</span> billed</p>
        </div>
        <Button asChild variant="accent"><Link to="/invoices/$id" params={{ id: "new" }}><Plus />New invoice</Link></Button>
      </div>
      <div className="mt-8 overflow-hidden rounded-lg border bg-card">
        {invoices.length === 0 ? (
          <p className="p-8 text-center text-muted-foreground">No invoices yet. Create your first one.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-muted text-left text-xs uppercase tracking-wider text-muted-foreground">
              <tr><th className="p-3">Number</th><th className="p-3">Client</th><th className="p-3">Issued</th><th className="p-3">Due</th><th className="p-3 text-right">Total</th><th className="p-3" /></tr>
            </thead>
            <tbody>
              {invoices.map((i) => (
                <tr key={i.id} className="border-t hover:bg-muted/50">
                  <td className="p-3 font-mono"><Link to="/invoices/$id" params={{ id: i.id }} className="hover:underline">{i.number}</Link></td>
                  <td className="p-3">{i.clients?.name ?? "—"}</td>
                  <td className="p-3">{i.issue_date}</td>
                  <td className="p-3">{i.due_date ?? "—"}</td>
                  <td className="p-3 text-right font-mono">{formatMoney(invoiceTotal(i.items))}</td>
                  <td className="p-3 text-right">
                    <Button size="icon" variant="ghost" aria-label={`Download ${i.number}`} onClick={() => downloadBlob(buildInvoicePdf({ ...i, client: i.clients, companyName: company.companies.name, companyLogo: company.companies.logo, companyDetails: company.companies.details }), `${i.number}.pdf`)}><Download /></Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
