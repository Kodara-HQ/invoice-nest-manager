import { describe, it, expect } from "vitest";
import { invoiceTotal, lineTotal, nextInvoiceNumber } from "./invoice";

describe("invoice math", () => {
  it("line total is quantity times price", () => {
    expect(lineTotal({ description: "x", quantity: 3, price: 19.99 })).toBe(59.97);
  });
  it("invoice total sums lines", () => {
    expect(invoiceTotal([{ description: "a", quantity: 2, price: 50 }, { description: "b", quantity: 1, price: 25.5 }])).toBe(125.5);
  });
  it("numbers invoices sequentially", () => {
    expect(nextInvoiceNumber([])).toBe("INV-0001");
    expect(nextInvoiceNumber(["INV-0001", "INV-0007"])).toBe("INV-0008");
  });
});
