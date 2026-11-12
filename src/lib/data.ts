import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { LineItem } from "./invoice";

export type Client = { id: string; name: string; email: string | null; phone: string | null; address: string | null };
export type Invoice = {
  id: string; number: string; issue_date: string; due_date: string | null; notes: string | null;
  client_id: string | null; items: LineItem[]; clients: Client | null;
};

export const clientsQuery = queryOptions({
  queryKey: ["clients"],
  queryFn: async () => {
    const { data, error } = await supabase.from("clients").select("id,name,email,phone,address").order("name");
    if (error) throw error;
    return data as Client[];
  },
});

export const invoicesQuery = queryOptions({
  queryKey: ["invoices"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("invoices")
      .select("id,number,issue_date,due_date,notes,client_id,items,clients(id,name,email,phone,address)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data as unknown as Invoice[];
  },
});
