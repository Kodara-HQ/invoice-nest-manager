import { jsPDF } from "jspdf";
import { formatMoneyPdf, invoiceTotal, lineTotal, type LineItem } from "./invoice";
import { fitInside } from "./logo";

export type PdfInvoice = {
  companyName: string;
  /** Image data URL, drawn on a white tile at the top left. */
  companyLogo?: string | null | undefined;
  number: string;
  issue_date: string;
  due_date: string | null;
  notes: string | null;
  items: LineItem[];
  client: { name: string; email: string | null; phone: string | null; address: string | null } | null;
};

export function buildInvoicePdf(inv: PdfInvoice): Blob {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const M = 48;
  doc.setFillColor(30, 41, 66);
  doc.rect(0, 0, W, 110, "F");
  let nameX = M;
  if (inv.companyLogo) {
    try {
      const props = doc.getImageProperties(inv.companyLogo);
      const pad = 8;
      const { w, h } = fitInside(props.width, props.height, 140, 66 - 2 * pad);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(M, 22, w + 2 * pad, 66, 6, 6, "F");
      doc.addImage(inv.companyLogo, props.fileType, M + pad, 22 + (66 - h) / 2, w, h);
      nameX = M + w + 2 * pad + 16;
    } catch {
      // An unreadable logo should not stop the invoice; print the name alone.
    }
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont("times", "bold");
  // Long names shrink to fit beside the invoice number; very long ones then wrap to a second line.
  const nameWidth = W - M - 130 - nameX;
  let size = 24;
  doc.setFontSize(size);
  while (size > 14 && doc.getTextWidth(inv.companyName) > nameWidth) doc.setFontSize(--size);
  const nameLines = (doc.splitTextToSize(inv.companyName, nameWidth) as string[]).slice(0, 2);
  doc.text(nameLines, nameX, nameLines.length > 1 ? 50 : 60);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(240, 180, 70);
  doc.text("INVOICE", nameX, 82);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(12);
  doc.text(inv.number, W - M, 60, { align: "right" });
  doc.setFontSize(9);
  doc.text(`Issued ${inv.issue_date}`, W - M, 78, { align: "right" });
  if (inv.due_date) doc.text(`Due ${inv.due_date}`, W - M, 92, { align: "right" });

  let y = 150;
  doc.setTextColor(120, 120, 130);
  doc.setFontSize(9);
  doc.text("BILL TO", M, y);
  doc.setTextColor(30, 30, 40);
  doc.setFontSize(11);
  y += 16;
  if (inv.client) {
    doc.setFont("helvetica", "bold");
    doc.text(inv.client.name, M, y);
    doc.setFont("helvetica", "normal");
    for (const line of [inv.client.email, inv.client.phone, ...(inv.client.address?.split("\n") ?? [])]) {
      if (!line) continue;
      y += 14;
      doc.text(line, M, y);
    }
  } else doc.text("—", M, y);

  y += 36;
  doc.setFillColor(244, 241, 234);
  doc.rect(M, y - 14, W - 2 * M, 24, "F");
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 100);
  const cQty = W - M - 200, cPrice = W - M - 110, cAmt = W - M - 8;
  doc.text("DESCRIPTION", M + 8, y);
  doc.text("QTY", cQty, y, { align: "right" });
  doc.text("PRICE", cPrice, y, { align: "right" });
  doc.text("AMOUNT", cAmt, y, { align: "right" });
  doc.setTextColor(30, 30, 40);
  doc.setFontSize(10);
  y += 26;
  for (const it of inv.items) {
    const lines = doc.splitTextToSize(it.description || "—", cQty - M - 40) as string[];
    if (y + lines.length * 13 > 760) { doc.addPage(); y = 60; }
    doc.text(lines, M + 8, y);
    doc.text(String(it.quantity), cQty, y, { align: "right" });
    doc.text(formatMoneyPdf(Number(it.price)), cPrice, y, { align: "right" });
    doc.text(formatMoneyPdf(lineTotal(it)), cAmt, y, { align: "right" });
    // Divider sits just under this row's last line, clear of the next row's text.
    const divider = y + (lines.length - 1) * 13 + 7;
    doc.setDrawColor(230, 226, 218);
    doc.line(M, divider, W - M, divider);
    y = divider + 16;
  }
  y += 16;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("Total", cPrice, y, { align: "right" });
  doc.text(formatMoneyPdf(invoiceTotal(inv.items)), cAmt, y, { align: "right" });
  doc.setFont("helvetica", "normal");
  if (inv.notes) {
    y += 40;
    doc.setFontSize(9);
    doc.setTextColor(120, 120, 130);
    doc.text("NOTES", M, y);
    doc.setTextColor(30, 30, 40);
    doc.setFontSize(10);
    doc.text(doc.splitTextToSize(inv.notes, W - 2 * M) as string[], M, y + 14);
  }
  return doc.output("blob");
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
