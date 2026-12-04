"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Send } from "lucide-react";
import { StudentPicker, type PickerGroup, type PickerStudent } from "@/components/student-picker";
import { sendMessage, type ActionResult } from "../actions";

/** Write once, then pick and choose who receives it: everyone, a group, or any mix of students. */
export function ComposeForm({ students, groups }: { students: PickerStudent[]; groups: PickerGroup[] }) {
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [state, action, pending] = useActionState<ActionResult, FormData>(sendMessage, {});

  // Sent by hand so that a mistake (no title, nobody ticked) leaves everything she typed in place.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.delete("student");
    for (const id of chosen) formData.append("student", id);
    startTransition(() => action(formData));
  };

  return (
    <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[1fr_22rem] lg:items-start">
      <section aria-label="The message" className="glass rounded-(--radius-panel) p-5 sm:p-6">
        <label htmlFor="subject" className="mb-1.5 block font-semibold">Title</label>
        <input id="subject" name="subject" maxLength={120} required placeholder="For example: No lesson next Monday" className="field w-full" />
        <label htmlFor="body" className="mt-5 mb-1.5 block font-semibold">Message</label>
        <textarea id="body" name="body" required rows={9} maxLength={4000} className="field h-auto! w-full py-3! leading-relaxed" />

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
            {pending ? "Sending" : chosen.size === 0 ? "Send message" : `Send to ${chosen.size} ${chosen.size === 1 ? "student" : "students"}`}
          </button>
          <Link href="/tutor/messages" className="inline-flex h-13 items-center rounded-(--radius-control) px-4 font-semibold text-ink-soft hover:text-ink">
            Cancel
          </Link>
        </div>
      </section>

      <StudentPicker students={students} groups={groups} chosen={chosen} onChange={setChosen} />
    </form>
  );
}
