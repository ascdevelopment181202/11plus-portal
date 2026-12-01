"use client";

import Link from "next/link";
import { useState } from "react";
import { KeyRound, Search } from "lucide-react";
import { Avatar } from "@/components/avatar";
import type { TutorStudent } from "@/lib/students";

const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/London" });

/** Students as cards, with a box that filters by child or parent name as you type. */
export function StudentList({ students, left = false }: { students: TutorStudent[]; left?: boolean }) {
  const [query, setQuery] = useState("");
  const wanted = query.trim().toLowerCase();
  const shown = wanted
    ? students.filter((s) => [s.fullName, ...s.parents].some((name) => name.toLowerCase().includes(wanted)))
    : students;

  return (
    <section aria-label={left ? "Ex-students" : "Current students"}>
      <div className="glass relative mb-5 flex items-center rounded-full">
        <Search aria-hidden="true" className="pointer-events-none absolute left-5 size-5 text-ink-soft" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Find a student or parent"
          aria-label="Find a student or parent"
          className="h-14 w-full rounded-full bg-transparent pr-5 pl-13 text-[1.02rem] placeholder:text-ink-soft/80"
        />
      </div>

      {shown.length === 0 ? (
        <p className="glass rounded-(--radius-panel) px-6 py-10 text-center text-ink-soft">
          Nobody matches &ldquo;{query.trim()}&rdquo;. Check the spelling, or clear the box to see everyone.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {shown.map((student) => (
            <li key={student.id}>
              <Link href={`/tutor/students/${student.id}`} className={`glass lift block h-full rounded-(--radius-panel) p-5 ${left ? "opacity-90" : ""}`}>
                <div className="flex items-start justify-between gap-3">
                  <span className={left ? "grayscale" : ""}>
                    <Avatar name={student.fullName} size="lg" />
                  </span>
                  <span className={`rounded-full px-3 py-1 text-[0.82rem] font-bold ${left ? "bg-ink/10 text-ink" : "bg-pen-tint text-pen-dark"}`}>
                    {left ? "Left" : (student.yearGroup ?? "Year not set")}
                  </span>
                </div>
                <h2 className="mt-4 text-[1.25rem]">{student.fullName}</h2>
                <p className="mt-1 text-[0.95rem] text-ink-soft">
                  {student.parents.length > 0 ? `Parent: ${student.parents.join(", ")}` : "No parent linked yet"}
                </p>
                <p className="mt-4 flex items-center gap-2 border-t border-hairline pt-3.5 text-[0.88rem] font-semibold text-ink-soft">
                  <KeyRound aria-hidden="true" className="size-4" />
                  {left
                    ? `Access off${student.leftAt ? ` since ${shortDate.format(new Date(student.leftAt))}` : ""}`
                    : student.hasOwnLogin
                      ? "Has their own login"
                      : "Uses the parent login"}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
