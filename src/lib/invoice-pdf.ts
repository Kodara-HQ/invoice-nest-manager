import { jsPDF } from "jspdf";
import { formatMoneyPdf, invoiceTotal, lineTotal, type LineItem } from "./invoice";
import { fitInside } from "./logo";

export type PdfInvoice = {
  companyName: string;
  /** Image data URL, drawn on a white tile at the top left. */
  companyLogo?: string | null | undefined;
  /** Free text such as phone, email and address, one item per line, printed under FROM. */
  companyDetails?: string | null | undefined;
  number: string;
  issue_date: string;
  due_date: string | null;
  notes: string | null;
  items: LineItem[];
  client: { name: string; email: string | null; phone: string | null; address: string | null } | null;
};

/** Half an A4 sheet (A5 portrait, 148 × 210 mm). */
export function buildInvoicePdf(inv: PdfInvoice): Blob {
  const doc = new jsPDF({ unit: "pt", format: "a5" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 28;
  const muted = () => doc.setTextColor(120, 120, 130);
  const ink = () => doc.setTextColor(30, 30, 40);

  // Header band: logo, company name, invoice number and dates.
  doc.setFillColor(30, 41, 66);
  doc.rect(0, 0, W, 78, "F");
  let nameX = M;
  if (inv.companyLogo) {
    try {
      const props = doc.getImageProperties(inv.companyLogo);
      const pad = 6;
      const tile = 52;
      const { w, h } = fitInside(props.width, props.height, 90, tile - 2 * pad);
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(M, 13, w + 2 * pad, tile, 5, 5, "F");
      doc.addImage(inv.companyLogo, props.fileType, M + pad, 13 + (tile - h) / 2, w, h);
      nameX = M + w + 2 * pad + 12;
    } catch {
      // An unreadable logo should not stop the invoice; print the name alone.
    }
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont("times", "bold");
  // Long names shrink to fit beside the invoice number; very long ones then wrap to a second line.
  const nameWidth = W - M - 92 - nameX;
  let size = 18;
  doc.setFontSize(size);
  while (size > 11 && doc.getTextWidth(inv.companyName) > nameWidth) doc.setFontSize(--size);
  const nameLines = (doc.splitTextToSize(inv.companyName, nameWidth) as string[]).slice(0, 2);
  doc.text(nameLines, nameX, nameLines.length > 1 ? 34 : 42);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(240, 180, 70);
  doc.text("INVOICE", nameX, 58);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.text(inv.number, W - M, 38, { align: "right" });
  doc.setFontSize(7.5);
  doc.text(`Issued ${inv.issue_date}`, W - M, 52, { align: "right" });
  if (inv.due_date) doc.text(`Due ${inv.due_date}`, W - M, 63, { align: "right" });

  // BILL TO on the left, FROM (the company's own details) on the right.
  const top = 102;
  const block = (label: string, title: string, lines: string[], x: number, align: "left" | "right") => {
    let by = top;
    muted();
    doc.setFontSize(7.5);
    doc.text(label, x, by, { align });
    ink();
    doc.setFontSize(9);
    by += 12;
    doc.setFont("helvetica", "bold");
    doc.text(title, x, by, { align });
    doc.setFont("helvetica", "normal");
    for (const line of lines) {
      by += 11;
      doc.text(line, x, by, { align });
    }
    return by;
  };
  const clientLines = inv.client
    ? [inv.client.email, inv.client.phone, ...(inv.client.address?.split("\n") ?? [])].filter((l): l is string => !!l)
    : [];
  let y = block("BILL TO", inv.client?.name ?? "—", clientLines, M, "left");
  const details = (inv.companyDetails ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  if (details.length) y = Math.max(y, block("FROM", inv.companyName, details, W - M, "right"));

  // Line items.
  y += 26;
  // Right edges of the number columns; each leaves room for amounts like GHS 12,345.00.
  const cAmt = W - M - 6, cPrice = cAmt - 84, cQty = cPrice - 64;
  const tableHeader = () => {
    doc.setFillColor(244, 241, 234);
    doc.rect(M, y - 10, W - 2 * M, 16, "F");
    doc.setFontSize(7);
    doc.setTextColor(90, 90, 100);
    doc.text("DESCRIPTION", M + 6, y);
    doc.text("QTY", cQty, y, { align: "right" });
    doc.text("PRICE", cPrice, y, { align: "right" });
    doc.text("AMOUNT", cAmt, y, { align: "right" });
    ink();
    doc.setFontSize(8.5);
    y += 18;
  };
  tableHeader();
  for (const it of inv.items) {
    const lines = doc.splitTextToSize(it.description || "—", cQty - M - 30) as string[];
    if (y + lines.length * 11 > H - 40) { doc.addPage(); y = 40; tableHeader(); }
    doc.text(lines, M + 6, y);
    doc.text(String(it.quantity), cQty, y, { align: "right" });
    doc.text(formatMoneyPdf(Number(it.price)), cPrice, y, { align: "right" });
    doc.text(formatMoneyPdf(lineTotal(it)), cAmt, y, { align: "right" });
    // Divider sits just under this row's last line, clear of the next row's text.
    const divider = y + (lines.length - 1) * 11 + 5;
    doc.setDrawColor(230, 226, 218);
    doc.line(M, divider, W - M, divider);
    y = divider + 13;
  }
  y += 10;
  if (y > H - 30) { doc.addPage(); y = 40; }
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  const total = formatMoneyPdf(invoiceTotal(inv.items));
  doc.text(total, cAmt, y, { align: "right" });
  doc.text("Total", Math.min(cPrice, cAmt - doc.getTextWidth(total) - 14), y, { align: "right" });
  doc.setFont("helvetica", "normal");

  if (inv.notes) {
    const noteLines = doc.setFontSize(8.5).splitTextToSize(inv.notes, W - 2 * M) as string[];
    y += 28;
    if (y + 11 + noteLines.length * 11 > H - 24) { doc.addPage(); y = 40; }
    muted();
    doc.setFontSize(7.5);
    doc.text("NOTES", M, y);
    ink();
    doc.setFontSize(8.5);
    doc.text(noteLines, M, y + 11);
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
