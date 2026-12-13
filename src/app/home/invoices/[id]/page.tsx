import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Download, FileText } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { BackLink } from "@/components/back-link";
import { Brand } from "@/components/brand";
import { InvoiceSheet, InvoiceStatusChip } from "@/components/invoice-sheet";
import { monthName, stampUK } from "@/lib/dates";
import { getInvoice } from "@/lib/invoices";

export const metadata: Metadata = { title: "Invoice" };

export default function FamilyInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-5 pb-16 sm:px-6">
      <div className="mb-5">
        <Brand />
      </div>
      <BackLink href="/home">Home</BackLink>
      <Suspense fallback={<div aria-busy="true" aria-label="Loading" className="skeleton h-96 w-full rounded-(--radius-panel)!" />}>
        <FamilyInvoice params={params} />
      </Suspense>
    </div>
  );
}

async function FamilyInvoice({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("parent");
  const invoice = await getInvoice((await params).id);
  // The database never returns a draft or another family's invoice, so this covers both.
  if (!invoice) notFound();
  const button = "inline-flex h-12 items-center gap-2 rounded-(--radius-control) px-5 font-semibold";

  return (
    <>
      <header className="glass mb-5 rounded-(--radius-panel) p-5 sm:p-6">
        <p className="text-[0.9rem] font-semibold text-ink-soft">Invoice for {invoice.studentName}</p>
        <h1 className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[1.9rem] sm:text-[2.2rem]">
          {monthName(invoice.month)}
          <InvoiceStatusChip status={invoice.status} forFamily />
        </h1>
        <p className="mt-1 text-ink-soft">
          {invoice.status === "paid" ? `Paid${invoice.paidAt ? `, ${stampUK(invoice.paidAt)}` : ""}. Thank you.` : "The payment details are on the invoice below."}
        </p>
        <div className="mt-4 flex flex-wrap gap-2.5">
          <a href={`/invoices/${invoice.id}/pdf?download=1`} className={`${button} bg-pen text-white hover:bg-pen-dark`}>
            <Download aria-hidden="true" className="size-5" />
            Save as a PDF
          </a>
          <a href={`/invoices/${invoice.id}/pdf`} target="_blank" rel="noreferrer" className={`${button} border border-hairline bg-white/70 hover:bg-white`}>
            <FileText aria-hidden="true" className="size-5" />
            Open to print
          </a>
        </div>
      </header>
      <InvoiceSheet invoice={invoice} />
    </>
  );
}
