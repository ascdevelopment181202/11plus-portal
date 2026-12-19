"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { InvoiceLine } from "@/lib/invoices";
import { poundsPlain } from "@/lib/money";
import { removeLine, saveLine, updateInvoice, type InvoiceActionResult } from "../actions";

const small = "inline-flex h-11 items-center gap-2 rounded-full border border-hairline bg-white/70 px-4 text-[0.9rem] font-semibold hover:bg-white disabled:opacity-60";
const label = "mb-1 block text-[0.86rem] font-semibold text-ink-soft";

function Problem({ state }: { state: InvoiceActionResult }) {
  return state.error ? (
    <p role="alert" className="mt-2 rounded-(--radius-control) border border-alert/25 bg-alert-tint px-3.5 py-2.5 text-[0.92rem] text-alert">{state.error}</p>
  ) : null;
}

/** One line of a draft: what it is for, how many, and the price. Saved line by line. */
function LineRow({ invoiceId, line, index }: { invoiceId: string; line: InvoiceLine | null; index: number }) {
  const [state, action, pending] = useActionState<InvoiceActionResult, FormData>(saveLine, {});
  // Held here so that what she typed stays in place if the save is refused.
  const [values, setValues] = useState({ description: line?.description ?? "", quantity: String(line?.quantity ?? 1), price: line ? poundsPlain(line.unitPence) : "" });
  const set = (name: keyof typeof values) => (event: { target: { value: string } }) => setValues((current) => ({ ...current, [name]: event.target.value }));
  const changed = !line || values.description !== line.description || values.quantity !== String(line.quantity) || values.price !== poundsPlain(line.unitPence);
  const id = line?.id ?? "new";

  return (
    <li className="rounded-(--radius-card) bg-white/55 p-3.5">
      <form action={action} className="grid grid-cols-[4.5rem_6.5rem_1fr] items-end gap-2.5">
        <input type="hidden" name="invoiceId" value={invoiceId} />
        {line ? <input type="hidden" name="lineId" value={line.id} /> : null}
        <div className="col-span-3">
          <label htmlFor={`description-${id}`} className={label}>{line ? `Line ${index + 1}` : "New line"}</label>
          <input id={`description-${id}`} name="description" value={values.description} onChange={set("description")} maxLength={120} required placeholder="For example: Mock test paper" className="field w-full" />
        </div>
        <div>
          <label htmlFor={`quantity-${id}`} className={label}>Qty</label>
          <input id={`quantity-${id}`} name="quantity" type="number" inputMode="numeric" min={1} max={99} required value={values.quantity} onChange={set("quantity")} className="field w-full text-right tabular-nums" />
        </div>
        <div>
          <label htmlFor={`price-${id}`} className={label}>Price (£)</label>
          <input id={`price-${id}`} name="price" inputMode="decimal" required value={values.price} onChange={set("price")} placeholder="35.00" className="field w-full text-right tabular-nums" />
        </div>
        <div className={`col-span-3 flex flex-wrap items-center justify-end gap-2 ${line ? "sm:col-span-1" : ""}`}>
          {changed ? (
            <button type="submit" disabled={pending} className="inline-flex h-11 items-center gap-2 rounded-full bg-pen px-5 text-[0.92rem] font-semibold whitespace-nowrap text-white hover:bg-pen-dark disabled:opacity-60">
              {line ? null : <Plus aria-hidden="true" className="size-4.5" />}
              {pending ? "Saving" : line ? "Save this line" : "Add the line"}
            </button>
          ) : null}
          {line ? (
            <button type="submit" formAction={removeLine} formNoValidate className={`${small} text-ink-soft hover:text-alert`} aria-label={`Remove line ${index + 1}: ${line.description}`}>
              <Trash2 aria-hidden="true" className="size-4" />
              Remove
            </button>
          ) : null}
        </div>
      </form>
      <Problem state={state} />
    </li>
  );
}

/** Everything that can be changed on a draft invoice: its number and date, and its lines. */
export function DraftEditor({ invoiceId, number, issuedOn, lines }: { invoiceId: string; number: string; issuedOn: string; lines: InvoiceLine[] }) {
  const [state, action, pending] = useActionState<InvoiceActionResult, FormData>(updateInvoice, {});
  const [values, setValues] = useState({ number, issuedOn });
  const changed = values.number !== number || values.issuedOn !== issuedOn;

  return (
    <section aria-labelledby="edit-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
      <h2 id="edit-heading" className="text-[1.2rem]">Change this draft</h2>

      <form action={action} className="mt-4 grid grid-cols-2 items-end gap-2.5">
        <input type="hidden" name="id" value={invoiceId} />
        <div>
          <label htmlFor="invoice-number" className={label}>Invoice number</label>
          <input id="invoice-number" name="number" value={values.number} onChange={(event) => setValues({ ...values, number: event.target.value })} maxLength={30} required className="field w-full" />
        </div>
        <div>
          <label htmlFor="invoice-date" className={label}>Invoice date</label>
          <input id="invoice-date" name="issuedOn" type="date" value={values.issuedOn} onChange={(event) => setValues({ ...values, issuedOn: event.target.value })} required className="field w-full" />
        </div>
        {changed ? (
          <div className="col-span-2">
            <button type="submit" disabled={pending} className="inline-flex h-11 items-center rounded-full bg-pen px-5 text-[0.92rem] font-semibold text-white hover:bg-pen-dark disabled:opacity-60">
              {pending ? "Saving" : "Save number and date"}
            </button>
          </div>
        ) : null}
      </form>
      <Problem state={state} />

      <h3 className="mt-6 mb-2 text-[1.05rem]">Lines</h3>
      <ul className="grid gap-2">
        {lines.map((line, index) => (
          <LineRow key={line.id} invoiceId={invoiceId} line={line} index={index} />
        ))}
        <LineRow key={`new-${lines.length}`} invoiceId={invoiceId} line={null} index={lines.length} />
      </ul>
      <p className="mt-3 text-[0.88rem] text-ink-soft">
        Lesson lines come from the schedule. If the schedule changes, press &ldquo;Bring drafts up to date&rdquo; on the invoices screen: the lesson lines are written afresh and lines you added yourself are kept. For a discount, add a line with a minus price.
      </p>
    </section>
  );
}
