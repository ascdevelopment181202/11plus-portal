import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCheck, Download, FileText, PencilLine, Send } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { ConfirmButton } from "@/components/confirm-button";
import { InvoiceSheet, InvoiceStatusChip } from "@/components/invoice-sheet";
import { requireRole } from "@/lib/auth";
import { monthName, stampUK } from "@/lib/dates";
import { getInvoice } from "@/lib/invoices";
import { deleteInvoice, setInvoiceStatus } from "../actions";
import { DraftEditor } from "./draft-editor";

export const metadata: Metadata = { title: "Invoice" };

const quiet = "inline-flex h-11 items-center gap-2 rounded-full border border-hairline bg-white/70 px-4 text-[0.92rem] font-semibold hover:bg-white";
const primary = "inline-flex h-13 items-center gap-2 rounded-(--radius-control) bg-linear-to-b from-[#12917c] to-pen px-6 text-[1.02rem] font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_10px_22px_-10px_rgb(11_122_104/0.75)] hover:from-pen hover:to-pen-dark";

/** One invoice: how it reads on paper, and what the tutor can do with it at each stage. */
export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("tutor");
  const invoice = await getInvoice((await params).id);
  if (!invoice) notFound();
  const firstName = invoice.studentName.split(" ")[0];
  const step = (value: string) => (
    <>
      <input type="hidden" name="id" value={invoice.id} />
      <input type="hidden" name="step" value={value} />
    </>
  );

  return (
    <>
      <BackLink href={`/tutor/invoices?month=${invoice.month}`}>Invoices for {monthName(invoice.month)}</BackLink>
      <header className="mb-5">
        <h1 className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[2rem] break-words sm:text-[2.4rem]">
          {invoice.studentName}
          <InvoiceStatusChip status={invoice.status} />
        </h1>
        <p className="mt-1 text-[1.02rem] text-ink-soft">
          {monthName(invoice.month)} · invoice {invoice.number}
          {invoice.status !== "draft" && invoice.sentAt ? ` · sent ${stampUK(invoice.sentAt)}` : ""}
          {invoice.status === "paid" && invoice.paidAt ? ` · paid ${stampUK(invoice.paidAt)}` : ""}
        </p>
      </header>

      <div className="grid grid-cols-1 gap-5 pb-28 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] xl:items-start">
        <InvoiceSheet invoice={invoice} />

        <div className="grid gap-4">
          <section aria-labelledby="next-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
            <h2 id="next-heading" className="text-[1.2rem]">
              {invoice.status === "draft" ? "A draft: only you can see it" : invoice.status === "sent" ? `Sent: ${firstName}'s family can see it` : "Paid"}
            </h2>
            <p className="mt-1 text-[0.95rem] text-ink-soft">
              {invoice.status === "draft"
                ? "Check the lines, change anything below, then send it. It appears on the family's home screen."
                : invoice.status === "sent"
                  ? "Mark it as paid when the money arrives. To change anything, reopen it first: it is hidden from the family while you do."
                  : "Nothing more to do. The family sees it marked as paid."}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {invoice.status === "draft" ? (
                invoice.lines.length > 0 ? (
                  <form action={setInvoiceStatus}>
                    {step("send")}
                    <button type="submit" className={primary}>
                      <Send aria-hidden="true" className="size-5" />
                      Send to the family
                    </button>
                  </form>
                ) : (
                  <p className="font-semibold">Add at least one line before sending.</p>
                )
              ) : null}
              {invoice.status === "sent" ? (
                <form action={setInvoiceStatus}>
                  {step("paid")}
                  <button type="submit" className={primary}>
                    <CheckCheck aria-hidden="true" className="size-5" />
                    Mark as paid
                  </button>
                </form>
              ) : null}
              <a href={`/invoices/${invoice.id}/pdf`} target="_blank" rel="noreferrer" className={quiet}>
                <FileText aria-hidden="true" className="size-4.5" />
                Open the PDF
              </a>
              <a href={`/invoices/${invoice.id}/pdf?download=1`} className={quiet}>
                <Download aria-hidden="true" className="size-4.5" />
                Download
              </a>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {invoice.status === "paid" ? (
                <form action={setInvoiceStatus}>
                  {step("unpaid")}
                  <ConfirmButton label="Not paid after all" question="Put it back to sent, not paid?" confirmLabel="Yes" />
                </form>
              ) : null}
              {invoice.status !== "draft" ? (
                <form action={setInvoiceStatus}>
                  {step("reopen")}
                  <ConfirmButton label="Reopen to change it" question="Hide it from the family and make it a draft again?" confirmLabel="Yes, reopen" />
                </form>
              ) : (
                <form action={deleteInvoice}>
                  <input type="hidden" name="id" value={invoice.id} />
                  <input type="hidden" name="month" value={invoice.month} />
                  <ConfirmButton label="Delete this draft" question="Delete it? You can prepare it again from the schedule." confirmLabel="Yes, delete" tone="danger" />
                </form>
              )}
              <Link href={`/tutor/students/${invoice.studentId}`} className="inline-flex h-10 items-center rounded-full px-3 text-[0.9rem] font-semibold text-ink-soft hover:text-ink">
                {firstName}&apos;s page
              </Link>
            </div>
          </section>

          {invoice.status === "draft" ? (
            <DraftEditor
              key={`${invoice.number}|${invoice.issuedOn}|${invoice.lines.map((line) => `${line.id}:${line.description}:${line.unitPence}:${line.quantity}`).join(",")}`}
              invoiceId={invoice.id}
              number={invoice.number}
              issuedOn={invoice.issuedOn}
              lines={invoice.lines}
            />
          ) : (
            <p className="flex items-start gap-2.5 px-1 text-[0.92rem] text-ink-soft">
              <PencilLine aria-hidden="true" className="mt-0.5 size-4.5 shrink-0" />
              The lines are fixed once an invoice is sent, so the family&apos;s copy and yours always match.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
