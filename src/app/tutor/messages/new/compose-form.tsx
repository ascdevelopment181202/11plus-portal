"use client";

import Link from "next/link";
import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Search, Send } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { sendMessage, type ActionResult } from "../actions";

type Student = { id: string; fullName: string; yearGroup: string | null; groupIds: string[] };
type Group = { id: string; name: string };

const chip = "inline-flex h-10 items-center rounded-full border px-4 text-[0.9rem] font-semibold transition-colors";

/** Write once, then pick and choose who receives it: everyone, a group, or any mix of students. */
export function ComposeForm({ students, groups }: { students: Student[]; groups: Group[] }) {
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [state, action, pending] = useActionState<ActionResult, FormData>(sendMessage, {});

  const usedGroups = groups.filter((group) => students.some((student) => student.groupIds.includes(group.id)));
  const membersOf = (groupId: string) => students.filter((student) => student.groupIds.includes(groupId)).map((student) => student.id);
  const allIn = (ids: string[]) => ids.length > 0 && ids.every((id) => chosen.has(id));

  /** A shortcut button ticks its students, or unticks them if they are all ticked already. */
  const toggleMany = (ids: string[]) =>
    setChosen((current) => {
      const next = new Set(current);
      const remove = ids.every((id) => next.has(id));
      for (const id of ids) {
        if (remove) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  const toggle = (id: string) => toggleMany([id]);

  const wanted = query.trim().toLowerCase();
  const shown = wanted ? students.filter((student) => student.fullName.toLowerCase().includes(wanted)) : students;
  const everyone = students.map((student) => student.id);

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

      <fieldset className="glass rounded-(--radius-panel) p-5 sm:p-6">
        <legend className="float-left mb-1 w-full text-[1.2rem] font-bold">Who is it for?</legend>
        <p role="status" className="clear-both text-[0.95rem] text-ink-soft">
          {chosen.size === 0 ? "Nobody ticked yet" : chosen.size === students.length ? `Everyone: all ${students.length} students` : `${chosen.size} of ${students.length} students ticked`}
        </p>

        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" onClick={() => toggleMany(everyone)} aria-pressed={allIn(everyone)} className={`${chip} ${allIn(everyone) ? "border-pen bg-pen text-white" : "border-hairline bg-white/70 hover:bg-white"}`}>
            Everyone
          </button>
          {usedGroups.map((group) => {
            const members = membersOf(group.id);
            return (
              <button key={group.id} type="button" onClick={() => toggleMany(members)} aria-pressed={allIn(members)} className={`${chip} ${allIn(members) ? "border-pen bg-pen-tint text-pen-dark" : "border-hairline bg-white/70 hover:bg-white"}`}>
                {group.name} group
              </button>
            );
          })}
        </div>

        {students.length > 8 ? (
          <div className="relative mt-3">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-soft" />
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a student" aria-label="Find a student" className="field h-11! w-full pl-10!" />
          </div>
        ) : null}

        <ul className="mt-3 grid max-h-[26rem] gap-1.5 overflow-y-auto pr-1">
          {shown.map((student) => (
            <li key={student.id}>
              <label className="flex min-h-13 cursor-pointer items-center gap-3 rounded-(--radius-control) border border-hairline bg-white/70 px-3 py-1.5 has-checked:border-pen has-checked:bg-pen-tint">
                <input type="checkbox" name="student" value={student.id} checked={chosen.has(student.id)} onChange={() => toggle(student.id)} className="size-5 accent-(--color-pen)" />
                <Avatar name={student.fullName} size="sm" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{student.fullName}</span>
                  {student.yearGroup ? <span className="block text-[0.82rem] text-ink-soft">{student.yearGroup}</span> : null}
                </span>
              </label>
            </li>
          ))}
          {shown.length === 0 ? <li className="px-1 py-2 text-ink-soft">No student matches that name.</li> : null}
        </ul>
      </fieldset>
    </form>
  );
}
