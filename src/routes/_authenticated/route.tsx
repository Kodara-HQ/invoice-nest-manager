import { createFileRoute, Link, Outlet, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, Check, ChevronDown, FileText, LogOut, Plus, Settings, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { membershipsQuery, pickActiveCompany, readActiveCompanyId, writeActiveCompanyId } from "@/lib/company";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    const memberships = await context.queryClient.ensureQueryData(membershipsQuery(data.user.id));
    const company = pickActiveCompany(memberships, readActiveCompanyId(data.user.id));
    if (!company) throw redirect({ to: "/onboarding" });
    return { user: data.user, memberships, company };
  },
  component: Layout,
});

function Layout() {
  const { user, memberships, company } = Route.useRouteContext();
  const qc = useQueryClient();
  const router = useRouter();
  const navigate = useNavigate();

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  async function switchTo(companyId: string) {
    writeActiveCompanyId(user.id, companyId);
    // An open invoice belongs to the old company, so go back to the list.
    await navigate({ to: "/invoices" });
    await router.invalidate();
  }

  const link = "flex items-center gap-2 rounded-md px-3 py-2 text-sm opacity-75 hover:opacity-100";
  return (
    <div className="min-h-screen bg-background">
      <header className="bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-6 py-3">
          <DropdownMenu>
            <DropdownMenuTrigger className="mr-6 flex items-center gap-2 rounded-md px-2 py-1 font-display text-lg font-bold hover:bg-sidebar-accent">
              {company.companies.logo
                ? <img src={company.companies.logo} alt="" className="h-7 max-w-16 rounded bg-white object-contain p-0.5" />
                : <Building2 className="h-4 w-4 opacity-75" />}
              {company.companies.name}
              <ChevronDown className="h-4 w-4 opacity-60" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64">
              <DropdownMenuLabel>Your companies</DropdownMenuLabel>
              {memberships.map((m) => (
                <DropdownMenuItem key={m.company_id} onSelect={() => { if (m.company_id !== company.company_id) void switchTo(m.company_id); }}>
                  <Check className={`h-4 w-4 ${m.company_id === company.company_id ? "" : "invisible"}`} />
                  <span className="flex-1 truncate">{m.companies.name}</span>
                  <span className="text-xs text-muted-foreground">{m.role}</span>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild><Link to="/company"><Settings className="h-4 w-4" />Company settings</Link></DropdownMenuItem>
              <DropdownMenuItem asChild><Link to="/onboarding"><Plus className="h-4 w-4" />New company</Link></DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Link to="/invoices" className={link} activeProps={{ className: "bg-sidebar-accent !opacity-100" }}><FileText className="h-4 w-4" />Invoices</Link>
          <Link to="/clients" className={link} activeProps={{ className: "bg-sidebar-accent !opacity-100" }}><Users className="h-4 w-4" />Clients</Link>
          <Link to="/company" className={link} activeProps={{ className: "bg-sidebar-accent !opacity-100" }}><Building2 className="h-4 w-4" />Team</Link>
          <button onClick={signOut} className={`${link} ml-auto`}><LogOut className="h-4 w-4" />Sign out</button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10"><Outlet key={company.company_id} /></main>
    </div>
  );
}
