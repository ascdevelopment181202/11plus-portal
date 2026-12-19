"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Landmark, PoundSterling, ShieldCheck } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { longDayName, stampUK } from "@/lib/dates";
import type { Retention } from "@/lib/family-record";
import type { BusinessDetails } from "@/lib/invoices";
import { pounds, type Price } from "@/lib/money";
import { addPrice, removePrice, saveBusinessDetails, type InvoiceActionResult } from "../invoices/actions";
import { saveRetention } from "../students/data-actions";

const label = "mb-1.5 block font-semibold";

function Outcome({ state }: { state: InvoiceActionResult }) {
  return (
    <>
      {state.error ? <p role="alert" className="mt-4 rounded-(--radius-control) border border-alert/25 bg-alert-tint px-4 py-3 text-[0.95rem] text-alert">{state.error}</p> : null}
      {state.notice ? <p role="status" className="mt-4 rounded-(--radius-control) bg-pen-tint px-4 py-3 text-[0.95rem] font-semibold text-pen-dark">{state.notice}</p> : null}
    </>
  );
}

/** The name, address and bank details printed on every invoice. */
export function BusinessForm({ details }: { details: BusinessDetails }) {
  const [state, action, pending] = useActionState<InvoiceActionResult, FormData>(saveBusinessDetails, {});
  // Held here so that what she typed stays in place whatever the outcome of saving.
  const [values, setValues] = useState(details);
  const bind = (name: keyof BusinessDetails) => ({ name, value: values[name], onChange: (event: { target: { value: string } }) => setValues((current) => ({ ...current, [name]: event.target.value })) });

  return (
    <form action={action} aria-labelledby="business-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
      <h2 id="business-heading" className="flex items-center gap-2.5 text-[1.25rem]">
        <Landmark aria-hidden="true" className="size-5 text-pen-dark" />
        On your invoices
      </h2>
      <p className="mt-1 text-[0.95rem] text-ink-soft">Printed on every invoice. Only you can see or change these; a family sees them on its own invoices and nowhere else.</p>

      <div className="mt-5 grid gap-4">
        <div>
          <label htmlFor="businessName" className={label}>Name at the top</label>
          <input id="businessName" {...bind("businessName")} maxLength={120} required autoComplete="organization" className="field w-full" />
        </div>
        <div>
          <label htmlFor="address" className={label}>Address</label>
          <textarea id="address" {...bind("address")} rows={3} maxLength={400} autoComplete="street-address" className="field h-auto! w-full py-3! leading-relaxed" />
        </div>
        <fieldset className="rounded-(--radius-card) bg-white/55 p-4">
          <legend className="float-left mb-3 w-full font-semibold">How families pay you</legend>
          <div className="clear-both grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="accountName" className={label}>Account name</label>
              <input id="accountName" {...bind("accountName")} maxLength={120} autoComplete="off" className="field w-full" />
            </div>
            <div>
              <label htmlFor="sortCode" className={label}>Sort code</label>
              <input id="sortCode" {...bind("sortCode")} maxLength={12} inputMode="numeric" autoComplete="off" placeholder="00-00-00" className="field w-full tabular-nums" />
            </div>
            <div>
              <label htmlFor="accountNumber" className={label}>Account number</label>
              <input id="accountNumber" {...bind("accountNumber")} maxLength={12} inputMode="numeric" autoComplete="off" placeholder="00000000" className="field w-full tabular-nums" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="paymentNote" className={label}>A line about paying (optional)</label>
              <input id="paymentNote" {...bind("paymentNote")} maxLength={300} placeholder="For example: Please pay by bank transfer within 7 days." className="field w-full" />
            </div>
          </div>
        </fieldset>
      </div>

      <Outcome state={state} />
      <button type="submit" disabled={pending} className="mt-5 inline-flex h-13 items-center rounded-(--radius-control) bg-linear-to-b from-[#12917c] to-pen px-6 text-[1.02rem] font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_10px_22px_-10px_rgb(11_122_104/0.75)] hover:from-pen hover:to-pen-dark disabled:opacity-60">
        {pending ? "Saving" : "Save details"}
      </button>
    </form>
  );
}

/** What one lesson costs, and any change of price with the date it starts. */
export function PricePanel({ prices, currentId, today }: { prices: (Price & { id: string })[]; currentId: string | null; today: string }) {
  const [state, action, pending] = useActionState<InvoiceActionResult, FormData>(addPrice, {});
  const [values, setValues] = useState({ price: "", fromDay: "" });
  const current = prices.find((price) => price.id === currentId);

  return (
    <section aria-labelledby="price-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
      <h2 id="price-heading" className="flex items-center gap-2.5 text-[1.25rem]">
        <PoundSterling aria-hidden="true" className="size-5 text-pen-dark" />
        Price of a lesson
      </h2>
      <p className="mt-3 flex items-baseline gap-2">
        <span className="text-[2.2rem] leading-none font-extrabold tabular-nums">{current ? pounds(current.pricePence) : "Not set"}</span>
        <span className="text-ink-soft">a lesson, for every student</span>
      </p>

      <ul className="mt-4 grid gap-1.5">
        {prices.map((price) => (
          <li key={price.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-(--radius-card) bg-white/55 px-4 py-2.5">
            <span className="w-20 font-bold tabular-nums">{pounds(price.pricePence)}</span>
            <span className="min-w-0 flex-1 text-[0.95rem] text-ink-soft">
              from {longDayName(price.fromDay)} {price.fromDay.slice(0, 4)}
              {price.id === currentId ? " · the price now" : price.fromDay > today ? " · not started yet" : ""}
            </span>
            {prices.length > 1 ? (
              <form action={removePrice}>
                <input type="hidden" name="id" value={price.id} />
                <ConfirmButton label="Remove" question="Remove this price?" confirmLabel="Yes, remove" tone="danger" />
              </form>
            ) : null}
          </li>
        ))}
      </ul>

      <form action={action} className="mt-5 rounded-(--radius-card) bg-white/55 p-4">
        <h3 className="text-[1.02rem]">Change the price from a date</h3>
        <p className="mt-0.5 text-[0.9rem] text-ink-soft">Each lesson is charged at the price in force on its own date. Invoices already sent never change.</p>
        <div className="mt-3 grid items-end gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="new-price" className={label}>New price (£)</label>
            <input id="new-price" name="price" inputMode="decimal" required value={values.price} onChange={(event) => setValues({ ...values, price: event.target.value })} placeholder="37.50" className="field w-full tabular-nums" />
          </div>
          <div>
            <label htmlFor="new-price-from" className={label}>Starts on</label>
            <input id="new-price-from" name="fromDay" type="date" required value={values.fromDay} onChange={(event) => setValues({ ...values, fromDay: event.target.value })} className="field w-full" />
          </div>
        </div>
        <button type="submit" disabled={pending} className="mt-3 inline-flex h-11 items-center rounded-full bg-pen px-5 text-[0.95rem] font-semibold text-white hover:bg-pen-dark disabled:opacity-60">
          {pending ? "Saving" : "Add this price"}
        </button>
      </form>
      <Outcome state={state} />
    </section>
  );
}

/** How long ex-students' records are kept, who is now past that, and the log of exports and deletions. */
export function RetentionPanel({ retention }: { retention: Retention }) {
  const [state, action, pending] = useActionState<InvoiceActionResult, FormData>(saveRetention, {});
  const [months, setMonths] = useState(String(retention.months));

  return (
    <section aria-labelledby="retention-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6 xl:col-span-2">
      <h2 id="retention-heading" className="flex items-center gap-2.5 text-[1.25rem]">
        <ShieldCheck aria-hidden="true" className="size-5 text-pen-dark" />
        Keeping and deleting records
      </h2>
      <p className="mt-1 max-w-[75ch] text-[0.95rem] text-ink-soft">
        When a student leaves, the family loses access at once and their records are kept in case they return. After the time you set here, the portal reminds you to delete them. Nothing is ever deleted without you pressing the button.
      </p>

      <div className="mt-4 grid gap-5 xl:grid-cols-2 xl:items-start">
        <div>
          <form action={action} className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="keep-months" className={label}>Keep an ex-student&apos;s records for</label>
              <div className="flex items-center gap-2.5">
                <input id="keep-months" name="months" type="number" inputMode="numeric" min={1} max={84} required value={months} onChange={(event) => setMonths(event.target.value)} className="field w-24! text-center font-bold tabular-nums" />
                <span className="font-semibold text-ink-soft">months after they leave</span>
              </div>
            </div>
            {months !== String(retention.months) ? (
              <button type="submit" disabled={pending} className="inline-flex h-13 items-center rounded-(--radius-control) bg-pen px-5 font-semibold text-white hover:bg-pen-dark disabled:opacity-60">
                {pending ? "Saving" : "Save"}
              </button>
            ) : null}
          </form>
          <Outcome state={state} />

          <h3 className="mt-5 text-[1.02rem]">Past that time now</h3>
          {retention.overdue.length === 0 ? (
            <p className="mt-1 text-ink-soft">Nobody. There is nothing you need to delete.</p>
          ) : (
            <ul className="mt-2 grid gap-1.5">
              {retention.overdue.map((student) => (
                <li key={student.id}>
                  <Link href={`/tutor/students/${student.id}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-0.5 rounded-(--radius-card) bg-[#fff6d6] px-4 py-3 hover:bg-[#ffefb5]">
                    <span className="font-bold">{student.name}</span>
                    <span className="text-[0.92rem]">left {stampUK(student.leftAt).split(",")[0]} {student.leftAt.slice(0, 4)} · open to review and delete</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h3 className="text-[1.02rem]">Record of copies given and records deleted</h3>
          {retention.log.length === 0 ? (
            <p className="mt-1 text-ink-soft">Nothing yet. Each time you download a family&apos;s records or delete them, it is noted here with the date.</p>
          ) : (
            <ul className="mt-2 grid gap-1.5">
              {retention.log.map((entry, index) => (
                <li key={index} className="rounded-(--radius-card) bg-white/55 px-4 py-2.5 text-[0.95rem]">
                  <span className="font-semibold">{stampUK(entry.at)}</span> <span className="text-ink-soft">{entry.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
