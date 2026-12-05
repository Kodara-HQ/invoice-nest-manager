import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type Role = "owner" | "member";
export type Company = { id: string; name: string; logo?: string | null; details?: string | null };
export type Membership = { company_id: string; role: Role; companies: Company };
export type Member = { user_id: string; email: string; role: Role };
export type Invite = { id: string; email: string; role: Role; company_id: string; companies?: Company | null };

export const membershipsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["memberships", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_members")
        .select("company_id,role,companies(id,name,logo,details)")
        .eq("user_id", userId);
      if (error) throw error;
      return (data as unknown as Membership[])
        .filter((m) => m.companies)
        .sort((a, b) => a.companies.name.localeCompare(b.companies.name));
    },
  });

export const membersQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["members", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_members")
        .select("user_id,email,role")
        .eq("company_id", companyId)
        .order("email");
      if (error) throw error;
      return data as Member[];
    },
  });

export const companyInvitesQuery = (companyId: string) =>
  queryOptions({
    queryKey: ["invites", companyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_invites")
        .select("id,email,role,company_id")
        .eq("company_id", companyId)
        .order("created_at");
      if (error) throw error;
      return data as Invite[];
    },
  });

/** Invites addressed to the signed-in user, with the inviting company's name. */
export const myInvitesQuery = (email: string) =>
  queryOptions({
    queryKey: ["my-invites", normalizeEmail(email)],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("company_invites")
        .select("id,email,role,company_id,companies(id,name)")
        .eq("email", normalizeEmail(email));
      if (error) throw error;
      return data as unknown as Invite[];
    },
  });

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

const storageKey = (userId: string) => `active-company:${userId}`;

export function readActiveCompanyId(userId: string): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(storageKey(userId));
}

export function writeActiveCompanyId(userId: string, companyId: string) {
  if (typeof window !== "undefined") window.localStorage.setItem(storageKey(userId), companyId);
}

/** The remembered company if the user still belongs to it, else their first one. */
export function pickActiveCompany(memberships: Membership[], storedId: string | null): Membership | null {
  return memberships.find((m) => m.company_id === storedId) ?? memberships[0] ?? null;
}
