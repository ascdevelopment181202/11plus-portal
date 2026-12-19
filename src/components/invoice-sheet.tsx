import type { Invoice } from "@/lib/invoices";
import { pounds } from "@/lib/money";
import { EmailText } from "@/components/email-text";

const ukDate = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;

/**
 * An invoice as it reads on paper, in the layout of the tutor's own invoice. Shown to the
 * tutor and, once sent, to the family. The PDF (src/lib/invoice-pdf.ts) follows the same layout.
 * It is plain white, not glass: it is a document, and it must be easy to read.
 */
export function InvoiceSheet({ invoice }: { invoice: Invoice }) {
  const { business, billTo } = invoice;
  const pay = [
    business.accountName ? ["Account name", business.accountName] : null,
    business.sortCode ? ["Sort code", business.sortCode] : null,
    business.accountNumber ? ["Account number", business.accountNumber] : null,
  ].filter((row): row is [string, string] => row !== null);
  const label = "text-[0.8rem] font-bold text-ink-soft";

  return (
    <article aria-label={`Invoice ${invoice.number}`} className="rounded-(--radius-card) border border-hairline bg-white p-5 shadow-[0_18px_40px_-24px_rgb(19_28_51/0.35)] sm:p-8">
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0">
          <p className="text-[1.25rem] font-extrabold break-words">{business.businessName || "Your business name"}</p>
          <p className="mt-1 text-[0.92rem] whitespace-pre-line text-ink-soft">{business.address}</p>
        </div>
        <p className="text-[1.7rem] leading-none font-extrabold tracking-wide">INVOICE</p>
      </header>

      <div className="mt-6 grid gap-x-8 gap-y-4 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <p className={label}>Bill to</p>
          <p className="mt-0.5 font-bold break-words">{billTo.name}</p>
          {billTo.year ? <p className="text-[0.95rem]">{billTo.year}</p> : null}
          {billTo.email ? <p className="text-[0.95rem]"><EmailText value={billTo.email} /></p> : null}
        </div>
        <dl className="grid grid-cols-[auto_1fr] content-start gap-x-4 gap-y-1 text-[0.95rem] sm:justify-self-end">
          <dt className={label}>Invoice number</dt>
          <dd className="text-right tabular-nums">{invoice.number}</dd>
          <dt className={label}>Invoice date</dt>
          <dd className="text-right tabular-nums">{ukDate(invoice.issuedOn)}</dd>
        </dl>
      </div>

      {pay.length > 0 || business.paymentNote ? (
        <div className="mt-5 rounded-[12px] bg-base/70 px-4 py-3 text-[0.95rem]">
          <p className={label}>Payment details</p>
          <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5">
            {pay.map(([name, value]) => (
              <div key={name} className="contents">
                <dt className="text-ink-soft">{name}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {business.paymentNote ? <p className="mt-1.5 text-ink-soft">{business.paymentNote}</p> : null}
        </div>
      ) : null}

      <table className="mt-6 w-full text-[0.95rem]">
        <thead>
          <tr className="border-b border-ink/15 text-left">
            <th scope="col" className={`${label} pb-2`}>Description</th>
            <th scope="col" className={`${label} pb-2 text-right`}>Qty</th>
            <th scope="col" className={`${label} hidden pb-2 text-right sm:table-cell`}>Unit price</th>
            <th scope="col" className={`${label} pb-2 text-right`}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {invoice.lines.length === 0 ? (
            <tr>
              <td colSpan={4} className="py-4 text-ink-soft">No lines yet.</td>
            </tr>
          ) : (
            invoice.lines.map((line) => (
              <tr key={line.id} className="border-b border-hairline">
                <td className="py-2 pr-3 break-words">{line.description}</td>
                <td className="py-2 text-right tabular-nums">{line.quantity}</td>
                <td className="hidden py-2 pl-3 text-right tabular-nums sm:table-cell">{pounds(line.unitPence)}</td>
                <td className="py-2 pl-3 text-right tabular-nums">{pounds(line.quantity * line.unitPence)}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <p className="text-[1.05rem] font-bold">Thank you!</p>
        <dl className="ml-auto grid grid-cols-[auto_auto] gap-x-8 gap-y-0.5 text-[0.95rem]">
          <dt className="text-ink-soft">Subtotal</dt>
          <dd className="text-right tabular-nums">{pounds(invoice.totalPence)}</dd>
          <dt className="text-ink-soft">Tax rate</dt>
          <dd className="text-right tabular-nums">0%</dd>
          <dt className="text-ink-soft">Tax</dt>
          <dd className="text-right tabular-nums">{pounds(0)}</dd>
          <dt className="mt-1 border-t border-ink/15 pt-1.5 text-[1.1rem] font-extrabold">Total</dt>
          <dd className="mt-1 border-t border-ink/15 pt-1.5 text-right text-[1.1rem] font-extrabold tabular-nums">{pounds(invoice.totalPence)}</dd>
        </dl>
      </div>
    </article>
  );
}

/** The small coloured label that says where an invoice has got to. */
export function InvoiceStatusChip({ status, forFamily = false }: { status: Invoice["status"]; forFamily?: boolean }) {
  const look = {
    draft: { label: "Draft", tone: "bg-[#fff1b8] text-ink" },
    sent: { label: forFamily ? "To pay" : "Sent", tone: forFamily ? "bg-[#fff1b8] text-ink" : "bg-[#dfe7ff] text-[#2c439e]" },
    paid: { label: "Paid", tone: "bg-pen-tint text-pen-dark" },
  }[status];
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-[0.78rem] font-bold tracking-normal whitespace-nowrap ${look.tone}`}>{look.label}</span>;
}
