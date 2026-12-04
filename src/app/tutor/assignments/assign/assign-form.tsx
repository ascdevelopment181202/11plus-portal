"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { FileText, Send, X } from "lucide-react";
import { StudentPicker, type PickerGroup, type PickerStudent } from "@/components/student-picker";
import { sizeLabel, typeLabel } from "@/lib/files";
import { assignItems, type ActionResult } from "../actions";

type Item = { id: string; title: string; fileName: string; sizeBytes: number };

/** Give one or several worksheets to everyone, a group, or any mix of students. */
export function AssignForm({ items: initial, students, groups }: { items: Item[]; students: PickerStudent[]; groups: PickerGroup[] }) {
  const [items, setItems] = useState(initial);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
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
          {items.length} {items.length === 1 ? "worksheet" : "worksheets"}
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
                  {typeLabel(item.fileName)} · {sizeLabel(item.sizeBytes)}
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

        <label htmlFor="due" className="mt-4 mb-1.5 block font-semibold">To finish by (optional)</label>
        <input id="due" name="due" type="date" className="field w-52" />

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
          <Link href="/tutor/assignments" className="inline-flex h-13 items-center rounded-(--radius-control) px-4 font-semibold text-ink-soft hover:text-ink">
            Cancel
          </Link>
        </div>
      </section>

      <StudentPicker students={students} groups={groups} chosen={chosen} onChange={setChosen} />
    </form>
  );
}
