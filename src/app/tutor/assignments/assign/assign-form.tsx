"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { FileText, Info, Repeat, Send, Undo2, X } from "lucide-react";
import { StudentPicker, type PickerGroup, type PickerStudent } from "@/components/student-picker";
import { addDays, shortDay, weekdayName } from "@/lib/dates";
import { durationLabel, sizeLabel, typeLabel } from "@/lib/files";
import type { Holding } from "@/lib/library";
import { assignItems, type ActionResult } from "../actions";

type Item = { id: string; title: string; fileName: string; sizeBytes: number; durationSeconds: number | null };

/** Give one or several worksheets to everyone, a group, or any mix of students. */
export function AssignForm({
  base,
  nouns,
  items: initial,
  students,
  groups,
  holdings,
  today,
  canHandIn,
}: {
  /** The section to go back to: Assignments for worksheets, Videos for videos. */
  base: string;
  /** What is being given, singular and plural: "worksheet", "worksheets". */
  nouns: [string, string];
  items: Item[];
  students: PickerStudent[];
  groups: PickerGroup[];
  holdings: Holding[];
  today: string;
  /** Worksheets can be asked for back. Videos cannot. */
  canHandIn: boolean;
}) {
  const [items, setItems] = useState(initial);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [start, setStart] = useState(today);
  const [gap, setGap] = useState(0);
  const [times, setTimes] = useState(4);

  // The dates a repeat will arrive on, so she can see exactly what she is setting up.
  const count = gap > 0 ? Math.min(Math.max(times || 0, 0), 30) : 1;
  const dates = Array.from({ length: count }, (_, n) => addDays(start || today, n * gap));

  // Ticked students who already have one of these. A reminder, not a block.
  const already = holdings
    .filter((holding) => chosen.has(holding.studentId) && items.some((item) => item.id === holding.itemId))
    .map((holding) => ({ ...holding, name: students.find((student) => student.id === holding.studentId)?.fullName ?? "" }))
    .filter((holding) => holding.name)
    .sort((a, b) => a.name.localeCompare(b.name));
  const [state, action, pending] = useActionState<ActionResult, FormData>(assignItems, {});

  // Sent by hand so that a mistake (nobody ticked) leaves the note and date in place.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.delete("student");
    for (const id of chosen) formData.append("student", id);
    startTransition(() => action(formData));
  };

  return (
    <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[1fr_22rem] lg:items-start">
      <section aria-label="What you are giving" className="glass rounded-(--radius-panel) p-5 sm:p-6">
        <h2 className="text-[1.2rem]">
          {items.length} {items.length === 1 ? nouns[0] : nouns[1]}
        </h2>
        <ul className="mt-3 grid gap-2">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3.5 rounded-(--radius-card) bg-white/60 p-3">
              <input type="hidden" name="item" value={item.id} />
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-[13px] bg-white text-pen-dark">
                <FileText aria-hidden="true" className="size-5" strokeWidth={1.9} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold break-words">{item.title}</span>
                <span className="block text-[0.86rem] text-ink-soft">
                  {typeLabel(item.fileName)} · {item.durationSeconds ? durationLabel(item.durationSeconds) : sizeLabel(item.sizeBytes)}
                </span>
              </span>
              {items.length > 1 ? (
                <button type="button" onClick={() => setItems(items.filter((other) => other.id !== item.id))} aria-label={`Leave out ${item.title}`} className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-white hover:text-ink">
                  <X aria-hidden="true" className="size-5" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>

        <label htmlFor="note" className="mt-5 mb-1.5 block font-semibold">Note for the family (optional)</label>
        <textarea id="note" name="note" rows={3} maxLength={500} placeholder="For example: Please finish both before Saturday." className="field h-auto! w-full py-3! leading-relaxed" />

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="start" className="mb-1.5 block font-semibold">Give it from</label>
            <input id="start" name="start" type="date" required min={today} value={start} onChange={(e) => setStart(e.target.value)} className="field w-full" />
            <p className="mt-1 text-[0.86rem] text-ink-soft">{start === today ? "Today: families see it straight away." : "Families see it from this date."}</p>
          </div>
          <div>
            <label htmlFor="due" className="mb-1.5 block font-semibold">To finish by (optional)</label>
            <input id="due" name="due" type="date" min={start || today} className="field w-full" />
          </div>
        </div>

        <div className="mt-4 rounded-(--radius-card) bg-white/55 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="repeat" className="mb-1.5 flex items-center gap-2 font-semibold">
                <Repeat aria-hidden="true" className="size-4.5 text-pen-dark" />
                Give it again
              </label>
              <select id="repeat" name="repeat" value={gap} onChange={(e) => setGap(Number(e.target.value))} className="field w-full">
                <option value={0}>Just this once</option>
                <option value={1}>Every day</option>
                <option value={2}>Every 2 days</option>
                <option value={7}>Every week</option>
                <option value={14}>Every 2 weeks</option>
              </select>
            </div>
            {gap > 0 ? (
              <div>
                <label htmlFor="times" className="mb-1.5 block font-semibold">How many times in all</label>
                <input id="times" name="times" type="number" inputMode="numeric" min={2} max={30} required value={Number.isNaN(times) ? "" : times} onChange={(e) => setTimes(e.target.valueAsNumber)} className="field w-full" />
              </div>
            ) : null}
          </div>
          {gap > 0 && count >= 2 ? (
            <p role="status" className="mt-3 text-[0.95rem]">
              <span className="font-semibold">
                {count} times{gap % 7 === 0 ? `, on ${weekdayName(dates[0])}s` : ""}:
              </span>{" "}
              {dates.length <= 6 ? dates.map(shortDay).join(", ") : `${dates.slice(0, 3).map(shortDay).join(", ")} and so on, the last on ${shortDay(dates[dates.length - 1])}`}.
              <span className="block text-[0.88rem] text-ink-soft">
                It is uploaded once and reused each time. Each one appears on its date, with the same number of days to finish. You can stop the repeat whenever you like.
              </span>
            </p>
          ) : null}
        </div>

        {canHandIn ? (
          <fieldset className="mt-4 rounded-(--radius-card) bg-white/55 p-4">
            <legend className="float-left mb-2 flex w-full items-center gap-2 font-semibold">
              <Undo2 aria-hidden="true" className="size-4.5 text-pen-dark" />
              Do you want it handed back to you?
            </legend>
            <div className="clear-both grid gap-1.5">
              {[
                { value: "none", title: "No", detail: "It is for the family to do at home." },
                { value: "photo", title: "Yes, as a photo", detail: "The child does it on paper and the family uploads a photo. You mark it and write back." },
                { value: "typed", title: "Yes, as a photo or typed", detail: "As above, and the child may type the answers in the portal instead." },
              ].map((choice) => (
                <label key={choice.value} className="flex min-h-12 cursor-pointer items-start gap-3 rounded-[12px] px-3 py-2.5 hover:bg-white/70 has-checked:bg-white">
                  <input type="radio" name="handIn" value={choice.value} defaultChecked={choice.value === "none"} className="mt-1 size-4.5 accent-pen" />
                  <span>
                    <span className="block font-semibold">{choice.title}</span>
                    <span className="block text-[0.9rem] text-ink-soft">{choice.detail}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}

        {already.length > 0 ? (
          <div role="status" className="mt-4 flex gap-3 rounded-(--radius-control) bg-[#fff6d6] px-4 py-3 text-[0.95rem]">
            <Info aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            <div>
              <p className="font-semibold">Already given. You can still give it again.</p>
              <ul className="mt-1">
                {already.map((holding) => (
                  <li key={`${holding.studentId}-${holding.itemId}`}>
                    {holding.name} {holding.lastOn > today ? "is due to get" : "has had"} {holding.itemTitle}
                    {holding.times > 1 ? ` ${holding.times} times, the latest on ${shortDay(holding.lastOn)}` : ` (${shortDay(holding.lastOn)})`}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}

        {state.error ? (
          <p role="alert" className="mt-4 rounded-(--radius-control) border border-alert/25 bg-alert-tint px-4 py-3 text-[0.95rem] text-alert">{state.error}</p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="inline-flex h-13 items-center gap-2 rounded-(--radius-control) bg-linear-to-b from-[#12917c] to-pen px-6 text-[1.02rem] font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_10px_22px_-10px_rgb(11_122_104/0.75)] hover:from-pen hover:to-pen-dark disabled:opacity-60"
          >
            <Send aria-hidden="true" className="size-5" />
            {pending ? "Giving" : chosen.size === 0 ? "Give to students" : `Give to ${chosen.size} ${chosen.size === 1 ? "student" : "students"}`}
          </button>
          <Link href={base} className="inline-flex h-13 items-center rounded-(--radius-control) px-4 font-semibold text-ink-soft hover:text-ink">
            Cancel
          </Link>
        </div>
      </section>

      <StudentPicker students={students} groups={groups} chosen={chosen} onChange={setChosen} />
    </form>
  );
}
