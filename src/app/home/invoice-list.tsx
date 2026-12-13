import Link from "next/link";
import { ReceiptText } from "lucide-react";
import { InvoiceStatusChip } from "@/components/invoice-sheet";
import { monthName } from "@/lib/dates";
import type { Invoice } from "@/lib/invoices";
import { pounds } from "@/lib/money";

/** The invoices sent to this family for one child, newest first. */
export function InvoiceList({ invoices }: { invoices: Invoice[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {invoices.map((invoice) => (
        <li key={invoice.id}>
          <Link href={`/home/invoices/${invoice.id}`} className="flex min-h-16 items-center gap-3.5 rounded-(--radius-card) bg-white/55 p-4 hover:bg-white" aria-label={`Open the invoice for ${monthName(invoice.month)}, ${pounds(invoice.totalPence)}, ${invoice.status === "paid" ? "paid" : "to pay"}`}>
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[#fdf0c4] text-[#7a5a00]">
              <ReceiptText aria-hidden="true" className="size-5" strokeWidth={1.9} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[1.05rem] leading-snug font-bold">{monthName(invoice.month)}</span>
              <span className="block text-[0.88rem] text-ink-soft">
                {invoice.lines.length} {invoice.lines.length === 1 ? "line" : "lines"} · invoice {invoice.number}
              </span>
            </span>
            <span className="flex flex-col items-end gap-1">
              <span className="text-[1.05rem] font-bold tabular-nums">{pounds(invoice.totalPence)}</span>
              <InvoiceStatusChip status={invoice.status} forFamily />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
