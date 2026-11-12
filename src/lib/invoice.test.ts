import { describe, it, expect } from "vitest";
import { formatMoney, formatMoneyPdf, invoiceTotal, lineTotal, nextInvoiceNumber } from "./invoice";

describe("invoice math", () => {
  it("line total is quantity times price", () => {
    expect(lineTotal({ description: "x", quantity: 3, price: 19.99 })).toBe(59.97);
  });
  it("invoice total sums lines", () => {
    expect(invoiceTotal([{ description: "a", quantity: 2, price: 50 }, { description: "b", quantity: 1, price: 25.5 }])).toBe(125.5);
  });
  it("formats amounts in Ghana cedis", () => {
    expect(formatMoney(1234.5)).toBe("GH₵1,234.50");
    expect(formatMoneyPdf(1234.5)).toBe("GHS 1,234.50");
  });
  it("numbers invoices sequentially", () => {
    expect(nextInvoiceNumber([])).toBe("INV-0001");
    expect(nextInvoiceNumber(["INV-0001", "INV-0007"])).toBe("INV-0008");
  });
});
