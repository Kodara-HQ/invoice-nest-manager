import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { FileText, LogOut, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { BUSINESS_NAME } from "@/lib/invoice";
import { isOwnerEmail } from "@/lib/owner";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user || !isOwnerEmail(data.user.email)) {
      if (data.user) await supabase.auth.signOut();
      throw redirect({ to: "/auth" });
    }
    return { user: data.user };
  },
  component: Layout,
});

function Layout() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  const link = "flex items-center gap-2 rounded-md px-3 py-2 text-sm opacity-75 hover:opacity-100";
  return (
    <div className="min-h-screen bg-background">
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-6 py-3">
          <Link to="/" className="mr-6 font-display text-lg font-bold">{BUSINESS_NAME}</Link>
          <Link to="/invoices" className={link} activeProps={{ className: "bg-sidebar-accent !opacity-100" }}><FileText className="h-4 w-4" />Invoices</Link>
          <Link to="/clients" className={link} activeProps={{ className: "bg-sidebar-accent !opacity-100" }}><Users className="h-4 w-4" />Clients</Link>
          <button onClick={signOut} className={`${link} ml-auto`}><LogOut className="h-4 w-4" />Sign out</button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10"><Outlet /></main>
    </div>
  );
}
