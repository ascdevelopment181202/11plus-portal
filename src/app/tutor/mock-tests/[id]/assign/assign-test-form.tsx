"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { ClipboardCheck, Info, Send } from "lucide-react";
import { StudentPicker, type PickerGroup, type PickerStudent } from "@/components/student-picker";
import { assignTest, type ActionResult } from "../../actions";

type TestCard = { id: string; title: string; questions: number; marks: number; minutes: number };

export function AssignTestForm({ test, students, groups, already, today }: { test: TestCard; students: PickerStudent[]; groups: PickerGroup[]; already: string[]; today: string }) {
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [start, setStart] = useState(today);
  const [state, action, pending] = useActionState<ActionResult, FormData>(assignTest, {});

  const has = students.filter((student) => chosen.has(student.id) && already.includes(student.id));
  const fresh = [...chosen].filter((id) => !already.includes(id)).length;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    formData.delete("student");
    for (const id of chosen) formData.append("student", id);
    startTransition(() => action(formData));
  };

  return (
    <form onSubmit={submit} className="grid gap-5 lg:grid-cols-[1fr_22rem] lg:items-start">
      <section aria-label="The test" className="glass rounded-(--radius-panel) p-5 sm:p-6">
        <input type="hidden" name="id" value={test.id} />
        <div className="flex items-center gap-3.5 rounded-(--radius-card) bg-white/60 p-3.5">
          <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-white text-pen-dark">
            <ClipboardCheck aria-hidden="true" className="size-5" strokeWidth={1.9} />
          </span>
          <span className="min-w-0">
            <span className="block font-bold break-words">{test.title}</span>
            <span className="block text-[0.9rem] text-ink-soft">
              {test.questions} {test.questions === 1 ? "question" : "questions"} · {test.marks} {test.marks === 1 ? "mark" : "marks"} · {test.minutes} minutes
            </span>
          </span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="start" className="mb-1.5 block font-semibold">Open from</label>
            <input id="start" name="start" type="date" required min={today} value={start} onChange={(e) => setStart(e.target.value)} className="field w-full" />
            <p className="mt-1 text-[0.86rem] text-ink-soft">{start === today ? "Today: they can sit it straight away." : "They can sit it from this date."}</p>
          </div>
          <div>
            <label htmlFor="due" className="mb-1.5 block font-semibold">To sit by (optional)</label>
            <input id="due" name="due" type="date" min={start || today} className="field w-full" />
          </div>
        </div>

        <label htmlFor="note" className="mt-4 mb-1.5 block font-semibold">Note for the family (optional)</label>
        <textarea id="note" name="note" rows={3} maxLength={500} placeholder="For example: Find a quiet place and have rough paper ready." className="field h-auto! w-full py-3! leading-relaxed" />

        {has.length > 0 ? (
          <div role="status" className="mt-4 flex gap-3 rounded-(--radius-control) bg-[#fff6d6] px-4 py-3 text-[0.95rem]">
            <Info aria-hidden="true" className="mt-0.5 size-5 shrink-0" />
            <p>
              <span className="font-semibold">{has.map((student) => student.fullName).join(", ")}</span> already {has.length === 1 ? "has" : "have"} this test and will be left as {has.length === 1 ? "is" : "they are"}. A test is sat once.
            </p>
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
            {pending ? "Giving" : fresh === 0 ? "Give to students" : `Give to ${fresh} ${fresh === 1 ? "student" : "students"}`}
          </button>
          <Link href={`/tutor/mock-tests/${test.id}`} className="inline-flex h-13 items-center rounded-(--radius-control) px-4 font-semibold text-ink-soft hover:text-ink">
            Cancel
          </Link>
        </div>
      </section>

      <StudentPicker students={students} groups={groups} chosen={chosen} onChange={setChosen} />
    </form>
  );
}
