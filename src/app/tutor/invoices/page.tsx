import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight, CircleHelp, ReceiptText, Send, Sparkles } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";
import { InvoiceStatusChip } from "@/components/invoice-sheet";
import { InvoicesPreview } from "@/components/section-previews";
import { requireRole } from "@/lib/auth";
import { addMonths, isMonth, monthName } from "@/lib/dates";
import { getMonthLessons, listInvoicesForMonth, nextMonth } from "@/lib/invoices";
import { pounds } from "@/lib/money";
import { prepareInvoices, sendAllDrafts } from "./actions";

export const metadata: Metadata = { title: "Invoices" };

type Search = { month?: string; made?: string; updated?: string; sent?: string; problem?: string };

export default function InvoicesPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <>
      <header className="mb-6">
        <h1 className="text-[2.2rem] sm:text-[2.7rem]">Invoices</h1>
        <p className="mt-1.5 max-w-[60ch] text-[1.02rem] text-ink-soft">One invoice for each student each month, made from the lessons in your schedule.</p>
      </header>
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="Loading">
            <div className="skeleton h-14 w-72 max-w-full rounded-full!" />
            <div className="skeleton mt-5 h-64 w-full rounded-(--radius-panel)!" />
          </div>
        }
      >
        <Month searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Month({ searchParams }: { searchParams: Promise<Search> }) {
  await requireRole("tutor");
  const search = await searchParams;
  const month = search.month && isMonth(search.month) ? search.month : nextMonth();
  const [lessons, invoices] = await Promise.all([getMonthLessons(month), listInvoicesForMonth(month)]);

  const invoiced = new Set(invoices.map((invoice) => invoice.studentId));
  const waiting = lessons.filter((student) => student.confirmed.length > 0 && !invoiced.has(student.studentId));
  const drafts = invoices.filter((invoice) => invoice.status === "draft");
  const unconfirmed = lessons.reduce((sum, student) => sum + student.unconfirmed, 0);
  const total = invoices.reduce((sum, invoice) => sum + invoice.totalPence, 0);
  const paid = invoices.filter((invoice) => invoice.status === "paid").reduce((sum, invoice) => sum + invoice.totalPence, 0);
  const arrow = "inline-flex size-11 items-center justify-center rounded-full text-ink-soft hover:bg-white/70 hover:text-ink";
  const made = Number(search.made ?? 0);
  const updated = Number(search.updated ?? 0);

  return (
    <>
      <nav aria-label="Month" className="glass mb-5 inline-flex max-w-full items-center gap-1 rounded-full p-1.5">
        <Link href={`/tutor/invoices?month=${addMonths(month, -1)}`} aria-label={`Previous month, ${monthName(addMonths(month, -1))}`} className={arrow}>
          <ChevronLeft aria-hidden="true" className="size-5" />
        </Link>
        <h2 className="min-w-44 px-2 text-center text-[1.15rem]">{monthName(month)}</h2>
        <Link href={`/tutor/invoices?month=${addMonths(month, 1)}`} aria-label={`Next month, ${monthName(addMonths(month, 1))}`} className={arrow}>
          <ChevronRight aria-hidden="true" className="size-5" />
        </Link>
      </nav>

      {search.problem ? (
        <p role="alert" className="mb-4 rounded-(--radius-control) border border-alert/25 bg-alert-tint px-4 py-3 text-[0.95rem] text-alert">{search.problem.slice(0, 200)}</p>
      ) : search.made !== undefined ? (
        <p role="status" className="mb-4 rounded-(--radius-control) bg-pen-tint px-4 py-3 font-semibold text-pen-dark">
          {made === 0 && updated === 0 ? "Nothing new to prepare." : [made > 0 ? `${made} ${made === 1 ? "invoice" : "invoices"} prepared` : "", updated > 0 ? `${updated} ${updated === 1 ? "draft" : "drafts"} brought up to date` : ""].filter(Boolean).join(", ") + ". Families cannot see a draft until you send it."}
        </p>
      ) : search.sent !== undefined ? (
        <p role="status" className="mb-4 rounded-(--radius-control) bg-pen-tint px-4 py-3 font-semibold text-pen-dark">
          {Number(search.sent) === 0 ? "There was nothing to send." : `${search.sent} ${Number(search.sent) === 1 ? "invoice" : "invoices"} sent. Each family can now see their own on their home screen.`}
        </p>
      ) : null}

      {lessons.length === 0 && invoices.length === 0 ? (
        <EmptyState icon={ReceiptText} title={`No lessons in ${monthName(month)} yet`} preview={<InvoicesPreview />}>
          <p>
            Invoices are made from the schedule. Once the lessons for {monthName(month)} are in, come back here and one press prepares an invoice for every student.
          </p>
          <p className="mt-4">
            <Link href={`/tutor/schedule?month=${month}`} className="inline-flex h-11 items-center rounded-full bg-pen px-5 font-semibold text-white hover:bg-pen-dark">
              Open the schedule for {monthName(month)}
            </Link>
          </p>
        </EmptyState>
      ) : (
        <div className="grid gap-5">
          {waiting.length > 0 || drafts.length > 0 ? (
            <section aria-label="Prepare and send" className="glass flex flex-wrap items-center gap-x-6 gap-y-4 rounded-(--radius-panel) p-5">
              <div className="min-w-0 flex-1 basis-80">
                <h3 className="text-[1.15rem]">
                  {waiting.length > 0
                    ? `${waiting.length} ${waiting.length === 1 ? "student has" : "students have"} lessons and no invoice yet`
                    : `${drafts.length} ${drafts.length === 1 ? "draft is" : "drafts are"} ready to check and send`}
                </h3>
                <p className="mt-0.5 text-ink-soft">
                  {waiting.length > 0 ? `${waiting.map((student) => student.studentName).slice(0, 4).join(", ")}${waiting.length > 4 ? ` and ${waiting.length - 4} more` : ""}. ` : ""}
                  One line is written for each lesson that is going ahead. Crossed-out lessons are never charged.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <form action={prepareInvoices}>
                  <input type="hidden" name="month" value={month} />
                  <button type="submit" className={waiting.length > 0 ? "inline-flex min-h-13 items-center gap-2 rounded-(--radius-control) bg-linear-to-b from-[#12917c] to-pen px-6 py-2 text-left text-[1.02rem] leading-snug font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_10px_22px_-10px_rgb(11_122_104/0.75)] hover:from-pen hover:to-pen-dark" : "inline-flex min-h-13 items-center gap-2 rounded-(--radius-control) border border-hairline bg-white/70 px-5 py-2 text-left leading-snug font-semibold hover:bg-white"}>
                    <Sparkles aria-hidden="true" className="size-5 shrink-0" />
                    {waiting.length > 0 ? `Prepare invoices for ${monthName(month)}` : "Bring drafts up to date with the schedule"}
                  </button>
                </form>
                {drafts.length > 0 && waiting.length === 0 ? (
                  <form action={sendAllDrafts} className="flex items-center">
                    <input type="hidden" name="month" value={month} />
                    <ConfirmButton label={`Send ${drafts.length === 1 ? "the draft" : `all ${drafts.length} drafts`} to families`} question="Each family will see their own invoice. Send now?" confirmLabel="Yes, send" tone="primary" />
                  </form>
                ) : null}
              </div>
            </section>
          ) : null}

          {unconfirmed > 0 ? (
            <p className="flex items-start gap-2.5 rounded-(--radius-control) bg-[#fff6d6] px-4 py-3 text-[0.95rem]">
              <CircleHelp aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
              <span>
                {unconfirmed} {unconfirmed === 1 ? "lesson is" : "lessons are"} still marked with a question mark in the schedule ({lessons.filter((student) => student.unconfirmed > 0).map((student) => student.studentName).join(", ")}). {unconfirmed === 1 ? "It is" : "They are"} left off until confirmed. Confirm in the schedule, then bring the drafts up to date.
              </span>
            </p>
          ) : null}

          {invoices.length > 0 ? (
            <section aria-labelledby="list-heading" className="glass rounded-(--radius-panel) p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 px-3 pt-2 pb-2.5">
                <h3 id="list-heading" className="text-[1.2rem]">
                  {invoices.length} {invoices.length === 1 ? "invoice" : "invoices"}
                </h3>
                <p className="text-[0.95rem] text-ink-soft">
                  {pounds(total)} in all{paid > 0 ? `, ${pounds(paid)} paid` : ""}
                </p>
              </div>
              <ul className="grid gap-1.5">
                {invoices.map((invoice) => (
                  <li key={invoice.id}>
                    <Link href={`/tutor/invoices/${invoice.id}`} className="lift flex flex-wrap items-center gap-x-4 gap-y-1 rounded-(--radius-card) bg-white/60 px-4 py-3.5 hover:bg-white">
                      <span className="min-w-0 basis-56 grow">
                        <span className="block font-bold">{invoice.studentName}</span>
                        <span className="block text-[0.9rem] text-ink-soft">
                          {invoice.number} · {invoice.lines.length} {invoice.lines.length === 1 ? "line" : "lines"}
                        </span>
                      </span>
                      <InvoiceStatusChip status={invoice.status} />
                      <span className="w-24 text-right text-[1.05rem] font-bold tabular-nums">{pounds(invoice.totalPence)}</span>
                      <ChevronRight aria-hidden="true" className="size-4.5 text-ink-soft" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {drafts.length > 0 && waiting.length > 0 ? (
            <form action={sendAllDrafts} className="px-1">
              <input type="hidden" name="month" value={month} />
              <ConfirmButton label={`Send ${drafts.length === 1 ? "the draft" : `all ${drafts.length} drafts`} to families`} question="Each family will see their own invoice. Send now?" confirmLabel="Yes, send" />
            </form>
          ) : null}
          <p className="flex items-center gap-2 px-1 text-[0.9rem] text-ink-soft">
            <Send aria-hidden="true" className="size-4 shrink-0" />
            A sent invoice appears on that family&apos;s home screen, to open or save as a PDF. No family sees another family&apos;s invoice.
          </p>
        </div>
      )}
    </>
  );
}
