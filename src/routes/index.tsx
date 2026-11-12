import { createFileRoute, Link } from "@tanstack/react-router";
import { FileText, Users, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BUSINESS_NAME } from "@/lib/invoice";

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
          <div className="mt-10">
            <Button asChild variant="accent" size="lg"><Link to="/invoices">Open invoices</Link></Button>
          </div>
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
