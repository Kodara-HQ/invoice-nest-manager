export const BUSINESS_NAME = "Zentrix Technologies";
export const CURRENCY = "GHS";

export type LineItem = { description: string; quantity: number; price: number };

export function lineTotal(item: LineItem): number {
  return Math.round((Number(item.quantity) || 0) * (Number(item.price) || 0) * 100) / 100;
}

export function invoiceTotal(items: LineItem[]): number {
  return Math.round(items.reduce((sum, i) => sum + lineTotal(i), 0) * 100) / 100;
}

export function formatMoney(n: number): string {
  return new Intl.NumberFormat("en-GH", { style: "currency", currency: CURRENCY }).format(n);
}

/** Built-in PDF fonts cannot draw the cedi sign, so invoices spell the code out. */
export function formatMoneyPdf(n: number): string {
  return formatMoney(n).replaceAll("GH₵", "GHS ");
}

/** Next number like INV-0001 based on existing numbers. */
export function nextInvoiceNumber(existing: string[]): string {
  const max = existing.reduce((m, n) => {
    const v = parseInt(n.replace(/\D/g, ""), 10);
    return Number.isFinite(v) && v > m ? v : m;
  }, 0);
  return `INV-${String(max + 1).padStart(4, "0")}`;
}
