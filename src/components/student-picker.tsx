"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { Avatar } from "@/components/avatar";

export type PickerStudent = { id: string; fullName: string; yearGroup: string | null; groupIds: string[] };
export type PickerGroup = { id: string; name: string };

const chip = "inline-flex h-10 items-center rounded-full border px-4 text-[0.9rem] font-semibold transition-colors";

/**
 * Pick and choose students: everyone, a whole group, or any mix ticked by hand.
 * Used wherever something is sent or given out (messages, worksheets).
 */
export function StudentPicker({
  students,
  groups,
  chosen,
  onChange,
}: {
  students: PickerStudent[];
  groups: PickerGroup[];
  chosen: Set<string>;
  onChange: (next: Set<string>) => void;
}) {
  const [query, setQuery] = useState("");

  const usedGroups = groups.filter((group) => students.some((student) => student.groupIds.includes(group.id)));
  const membersOf = (groupId: string) => students.filter((student) => student.groupIds.includes(groupId)).map((student) => student.id);
  const allIn = (ids: string[]) => ids.length > 0 && ids.every((id) => chosen.has(id));

  /** A shortcut button ticks its students, or unticks them if they are all ticked already. */
  const toggleMany = (ids: string[]) => {
    const next = new Set(chosen);
    const remove = ids.every((id) => next.has(id));
    for (const id of ids) {
      if (remove) next.delete(id);
      else next.add(id);
    }
    onChange(next);
  };

  const wanted = query.trim().toLowerCase();
  const shown = wanted ? students.filter((student) => student.fullName.toLowerCase().includes(wanted)) : students;
  const everyone = students.map((student) => student.id);

  return (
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
              <input type="checkbox" name="student" value={student.id} checked={chosen.has(student.id)} onChange={() => toggleMany([student.id])} className="size-5 accent-(--color-pen)" />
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
  );
}
