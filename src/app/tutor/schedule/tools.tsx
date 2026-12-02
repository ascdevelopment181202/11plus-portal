"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { CalendarOff, Copy, FileUp } from "lucide-react";
import { addDays, shortDay } from "@/lib/dates";
import { copyWeek, setNotTeaching, type ActionResult } from "./actions";
import { importSchedule, type ImportResult } from "./import-action";

const label = "mb-1.5 block text-[0.9rem] font-semibold";
const submit = "inline-flex h-11 items-center rounded-(--radius-control) bg-pen px-5 text-[0.95rem] font-semibold text-white hover:bg-pen-dark disabled:opacity-60";
const quiet = "inline-flex h-11 items-center rounded-(--radius-control) border border-hairline bg-white/70 px-5 text-[0.95rem] font-semibold hover:bg-white disabled:opacity-60";

function Result({ state }: { state: ActionResult }) {
  if (state.error) {
    return (
      <p role="alert" className="mt-3 rounded-(--radius-control) border border-alert/25 bg-alert-tint px-4 py-3 text-[0.95rem] text-alert">
        {state.error}
      </p>
    );
  }
  if (state.notice) {
    return (
      <p role="status" className="mt-3 rounded-(--radius-control) bg-pen-tint px-4 py-3 text-[0.95rem] font-semibold text-pen-dark">
        {state.notice}
      </p>
    );
  }
  return null;
}

type Tool = "notTeaching" | "copy" | "import";

/**
 * Submits a form to its action without the browser clearing the fields afterwards,
 * so the dates or week just used are still there for the next press.
 */
const keepingValues = (action: (formData: FormData) => void) => (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  const submitter = (event.nativeEvent as SubmitEvent).submitter;
  const formData = new FormData(event.currentTarget, submitter);
  startTransition(() => action(formData));
};

/** The three time-savers above the grid. Only one is open at a time. */
export function ScheduleTools({ month, weeks }: { month: string; weeks: string[] }) {
  const [open, setOpen] = useState<Tool | null>(null);
  // Held in state so the choices stay put after a button is pressed (for example to undo straight away).
  const [from, setFrom] = useState(`${month}-01`);
  const [to, setTo] = useState("");
  const [week, setWeek] = useState(weeks.find((monday) => monday.startsWith(month)) ?? weeks[0]);
  const [closedState, closedAction, closing] = useActionState<ActionResult, FormData>(setNotTeaching, {});
  const [copyState, copyAction, copying] = useActionState<ActionResult, FormData>(copyWeek, {});
  const [importState, importAction, importing] = useActionState<ImportResult, FormData>(importSchedule, {});

  const tab = (tool: Tool, text: string, Icon: typeof Copy) => (
    <button
      type="button"
      onClick={() => setOpen(open === tool ? null : tool)}
      aria-expanded={open === tool}
      className={`inline-flex h-11 items-center gap-2 rounded-full px-4 text-[0.92rem] font-semibold transition-colors ${
        open === tool ? "bg-white text-pen-dark shadow-[0_10px_20px_-12px_rgb(19_28_51/0.35)]" : "border border-hairline bg-white/55 text-ink-soft hover:bg-white hover:text-ink"
      }`}
    >
      <Icon aria-hidden="true" className="size-4" />
      {text}
    </button>
  );

  return (
    <div className="mb-5">
      <div className="flex flex-wrap gap-2">
        {tab("notTeaching", "Mark dates as not teaching", CalendarOff)}
        {tab("copy", "Copy a week", Copy)}
        {tab("import", "Bring in a spreadsheet", FileUp)}
      </div>

      {open === "notTeaching" ? (
        <form onSubmit={keepingValues(closedAction)} className="glass mt-3 rounded-(--radius-panel) p-5">
          <h2 className="text-[1.15rem]">Dates you are not teaching</h2>
          <p className="mt-1 mb-4 max-w-[62ch] text-ink-soft">
            Every lesson on these dates is crossed out, so nobody is charged. Choosing &ldquo;Teaching again&rdquo; puts those lessons back as they were.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="nt-from" className={label}>First date</label>
              <input id="nt-from" name="from" type="date" className="field h-11! w-44!" value={from} onChange={(e) => setFrom(e.target.value)} required />
            </div>
            <div>
              <label htmlFor="nt-to" className={label}>Last date</label>
              <input id="nt-to" name="to" type="date" className="field h-11! w-44!" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            <button type="submit" name="mode" value="not-teaching" disabled={closing} className={submit}>Mark as not teaching</button>
            <button type="submit" name="mode" value="teaching" disabled={closing} className={quiet}>Teaching again</button>
          </div>
          <Result state={closedState} />
        </form>
      ) : null}

      {open === "copy" ? (
        <form onSubmit={keepingValues(copyAction)} className="glass mt-3 rounded-(--radius-panel) p-5">
          <h2 className="text-[1.15rem]">Copy a week into the next one</h2>
          <p className="mt-1 mb-4 max-w-[62ch] text-ink-soft">
            Saves typing the same students again. It copies once, when you press the button. Nothing repeats by itself, and slots that are already filled are left alone.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="copy-week" className={label}>Week to copy</label>
              <select id="copy-week" name="week" className="field h-11! w-72!" value={week} onChange={(e) => setWeek(e.target.value)}>
                {weeks.map((monday) => (
                  <option key={monday} value={monday}>
                    Mon {shortDay(monday)} to Sun {shortDay(addDays(monday, 6))}
                  </option>
                ))}
              </select>
            </div>
            <button type="submit" disabled={copying} className={submit}>{copying ? "Copying" : "Copy into the following week"}</button>
          </div>
          <Result state={copyState} />
        </form>
      ) : null}

      {open === "import" ? (
        <form action={importAction} className="glass mt-3 rounded-(--radius-panel) p-5">
          <h2 className="text-[1.15rem]">Bring in your schedule spreadsheet</h2>
          <p className="mt-1 mb-4 max-w-[62ch] text-ink-soft">
            Choose a monthly schedule saved as an Excel file, laid out as you already do: dates across the top, times down the side, one name per slot. A &ldquo;?&rdquo; after a name and crossed-out names are understood. Slots that already have a lesson are never overwritten.
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="import-file" className={label}>Excel file</label>
              <input id="import-file" name="file" type="file" accept=".xlsx" required className="block w-72 max-w-full rounded-(--radius-control) border border-hairline bg-white/80 p-2 text-[0.92rem] file:mr-3 file:rounded-full file:border-0 file:bg-pen-tint file:px-3 file:py-1.5 file:font-semibold file:text-pen-dark" />
            </div>
            <button type="submit" disabled={importing} className={submit}>{importing ? "Reading the sheet" : "Add these lessons"}</button>
          </div>
          {importState.error ? <Result state={{ error: importState.error }} /> : null}
          {importState.summary ? (
            <div role="status" className="mt-3 rounded-(--radius-control) bg-pen-tint px-4 py-3 text-[0.95rem]">
              <p className="font-semibold text-pen-dark">
                {importState.summary.added} {importState.summary.added === 1 ? "lesson" : "lessons"} added.
                {importState.summary.alreadyThere > 0 ? ` ${importState.summary.alreadyThere} were already in the schedule.` : ""}
                {importState.summary.slotTaken > 0 ? ` ${importState.summary.slotTaken} left out because another student is already in that slot.` : ""}
              </p>
              {importState.summary.unmatched.length > 0 ? (
                <p className="mt-1.5">
                  These names did not match exactly one current student, so their lessons were not added: <span className="font-semibold">{importState.summary.unmatched.join(", ")}</span>. Add the student, or use their full name on the sheet, and bring it in again.
                </p>
              ) : null}
              {importState.summary.month && importState.summary.month !== month ? (
                <p className="mt-1.5">
                  <Link href={`/tutor/schedule?month=${importState.summary.month}`} className="font-semibold text-pen-dark underline underline-offset-4">
                    Show that month
                  </Link>
                </p>
              ) : null}
            </div>
          ) : null}
        </form>
      ) : null}
    </div>
  );
}
