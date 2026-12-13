import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { Invoice } from "@/lib/invoices";
import { pounds } from "@/lib/money";

const ukDate = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;

/**
 * The built-in PDF typeface covers Western European letters only. Anything else (which would
 * otherwise stop the PDF being made) is shown as "?". The on-screen invoice shows every letter.
 */
const printable = (text: string) => text.replace(/[^\x20-\x7E\xA0-\xFF\u20AC\u2018\u2019\u201C\u201D\u2013\u2014\u2022\u2026]/g, "?");

const A4 = { width: 595.28, height: 841.89 };
const MARGIN = 56;
const INK = rgb(0.075, 0.11, 0.2);
const SOFT = rgb(0.36, 0.4, 0.5);
const RULE = rgb(0.82, 0.84, 0.88);

/**
 * Draws one invoice as an A4 PDF in the layout of the tutor's own invoice: her details top
 * left, INVOICE top right, who it is billed to, the number and date, how to pay, one line per
 * lesson, then the totals. Runs on the server; nothing is sent to any outside service.
 */
export async function invoicePdf(invoice: Invoice): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Invoice ${invoice.number}`);
  pdf.setAuthor(invoice.business.businessName || "Invoice");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  let page: PDFPage = pdf.addPage([A4.width, A4.height]);
  let y = A4.height - MARGIN;
  const right = A4.width - MARGIN;

  const text = (value: string, x: number, at: number, options: { font?: PDFFont; size?: number; soft?: boolean; alignRight?: boolean } = {}) => {
    const font = options.font ?? regular;
    const size = options.size ?? 10.5;
    const clean = printable(value);
    page.drawText(clean, { x: options.alignRight ? x - font.widthOfTextAtSize(clean, size) : x, y: at, size, font, color: options.soft ? SOFT : INK });
  };
  const rule = (at: number, from = MARGIN, to = right) => page.drawLine({ start: { x: from, y: at }, end: { x: to, y: at }, thickness: 0.8, color: RULE });

  // Her details, and the word INVOICE.
  text(invoice.business.businessName || "Invoice", MARGIN, y - 16, { font: bold, size: 18 });
  text("INVOICE", right, y - 18, { font: bold, size: 24, alignRight: true });
  y -= 36;
  for (const line of invoice.business.address.split("\n").filter(Boolean).slice(0, 6)) {
    text(line, MARGIN, y, { soft: true });
    y -= 14;
  }
  y -= 22;

  // Who it is for, and the number and date beside it.
  const top = y;
  text("Bill to", MARGIN, y, { font: bold, size: 9.5, soft: true });
  y -= 16;
  text(invoice.billTo.name, MARGIN, y, { font: bold, size: 12 });
  y -= 15;
  for (const line of [invoice.billTo.year, invoice.billTo.email].filter(Boolean)) {
    text(line, MARGIN, y);
    y -= 14;
  }
  const column = right - 190;
  text("Invoice number", column, top, { font: bold, size: 9.5, soft: true });
  text(invoice.number, right, top, { alignRight: true });
  text("Invoice date", column, top - 16, { font: bold, size: 9.5, soft: true });
  text(ukDate(invoice.issuedOn), right, top - 16, { alignRight: true });
  y = Math.min(y, top - 40) - 14;

  // How to pay.
  const pay = [
    invoice.business.accountName ? `Account name: ${invoice.business.accountName}` : "",
    invoice.business.sortCode ? `Sort code: ${invoice.business.sortCode}` : "",
    invoice.business.accountNumber ? `Account number: ${invoice.business.accountNumber}` : "",
    invoice.business.paymentNote,
  ].filter(Boolean);
  if (pay.length > 0) {
    text("Payment details", MARGIN, y, { font: bold, size: 9.5, soft: true });
    y -= 16;
    for (const line of pay) {
      text(line, MARGIN, y);
      y -= 14;
    }
    y -= 12;
  }

  // The lines.
  const columns = { quantity: right - 200, unit: right - 100, amount: right };
  const header = () => {
    text("Description", MARGIN, y, { font: bold, size: 9.5, soft: true });
    text("Qty", columns.quantity, y, { font: bold, size: 9.5, soft: true, alignRight: true });
    text("Unit price", columns.unit, y, { font: bold, size: 9.5, soft: true, alignRight: true });
    text("Amount", columns.amount, y, { font: bold, size: 9.5, soft: true, alignRight: true });
    y -= 8;
    rule(y);
    y -= 17;
  };
  header();
  for (const line of invoice.lines) {
    if (y < MARGIN + 130) {
      page = pdf.addPage([A4.width, A4.height]);
      y = A4.height - MARGIN;
      header();
    }
    text(line.description, MARGIN, y);
    text(String(line.quantity), columns.quantity, y, { alignRight: true });
    text(pounds(line.unitPence), columns.unit, y, { alignRight: true });
    text(pounds(line.quantity * line.unitPence), columns.amount, y, { alignRight: true });
    y -= 8;
    rule(y);
    y -= 17;
  }

  // Thank you, and the totals. She does not charge VAT, so tax is shown as nil, as on her own invoice.
  y -= 6;
  text("Thank you!", MARGIN, y, { font: bold, size: 12 });
  const totals: [string, string, boolean][] = [
    ["Subtotal", pounds(invoice.totalPence), false],
    ["Tax rate", "0%", false],
    ["Tax", pounds(0), false],
    ["Total", pounds(invoice.totalPence), true],
  ];
  for (const [label, value, strong] of totals) {
    if (strong) {
      rule(y + 13, columns.quantity - 40);
      y -= 4;
    }
    text(label, columns.unit, y, { font: strong ? bold : regular, size: strong ? 12.5 : 10.5, soft: !strong, alignRight: true });
    text(value, columns.amount, y, { font: strong ? bold : regular, size: strong ? 12.5 : 10.5, alignRight: true });
    y -= 17;
  }
  if (invoice.status === "paid") text("PAID", MARGIN, y + 17, { font: bold, size: 12.5 });

  return pdf.save();
}
