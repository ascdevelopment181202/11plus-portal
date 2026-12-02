"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Search, X } from "lucide-react";
import { hourLabel, isWeekend, longDayName, shortDay, slotLabel, weekdayName } from "@/lib/dates";
import type { Lesson, LessonStatus } from "@/lib/schedule";
import { removeLesson, saveLesson } from "./actions";

type Student = { id: string; fullName: string };
type Row = { hour: number; block: "evening" | "daytime" } | { lunch: true } | { gap: true };

/** The rows of the grid, in the order of her spreadsheet: evenings first, then the daytime block. */
const ROWS: Row[] = [
  ...[16, 17, 18, 19, 20].map((hour) => ({ hour, block: "evening" as const })),
  { gap: true },
  ...[9, 10, 11, 12].map((hour) => ({ hour, block: "daytime" as const })),
  { lunch: true },
  ...[14, 15, 16].map((hour) => ({ hour, block: "daytime" as const })),
];

const STATUS_LABELS: Record<LessonStatus, { label: string; help: string }> = {
  confirmed: { label: "Going ahead", help: "Charged on the invoice" },
  unconfirmed: { label: "Not confirmed ?", help: "Left off the invoice until confirmed" },
  cancelled: { label: "Not happening", help: "Crossed out and never charged" },
};

/**
 * 16:00 appears in both blocks on her sheet. A 4pm lesson is shown in the evening rows on
 * a weekday and in the daytime rows at the weekend, so it only ever appears once.
 */
function showsHere(day: string, hour: number, block: "evening" | "daytime") {
  if (hour !== 16) return true;
  return isWeekend(day) ? block === "daytime" : block === "evening";
}

/** First names, as on her sheet. Two students with the same first name also get an initial. */
function shortNames(students: Student[], lessons: Lesson[]) {
  const all = new Map<string, string>([...students.map((s) => [s.id, s.fullName] as const), ...lessons.map((l) => [l.studentId, l.studentName] as const)]);
  const firstCount = new Map<string, number>();
  for (const name of all.values()) firstCount.set(name.split(" ")[0], (firstCount.get(name.split(" ")[0]) ?? 0) + 1);
  const result = new Map<string, string>();
  for (const [id, name] of all) {
    const [first, ...rest] = name.split(" ");
    result.set(id, (firstCount.get(first) ?? 0) > 1 && rest.length > 0 ? `${first} ${rest[rest.length - 1][0]}.` : first);
  }
  return result;
}

export function ScheduleGrid({
  days,
  today,
  lessons,
  notTeaching,
  students,
}: {
  days: string[];
  today: string;
  lessons: Lesson[];
  notTeaching: string[];
  students: Student[];
}) {
  const [editing, setEditing] = useState<{ day: string; hour: number } | null>(null);
  const bySlot = useMemo(() => new Map(lessons.map((lesson) => [`${lesson.day}|${lesson.startHour}`, lesson])), [lessons]);
  const closed = useMemo(() => new Set(notTeaching), [notTeaching]);
  const names = useMemo(() => shortNames(students, lessons), [students, lessons]);
  const scroller = useRef<HTMLDivElement>(null);

  // Open the grid at today's column when this month is showing.
  useEffect(() => {
    const column = scroller.current?.querySelector<HTMLElement>("[data-today]");
    const timeColumn = scroller.current?.querySelector<HTMLElement>("thead th");
    // Line today's column up exactly beside the fixed time column.
    if (column && timeColumn && scroller.current) scroller.current.scrollLeft = Math.max(0, column.offsetLeft - timeColumn.offsetWidth);
  }, []);

  return (
    <>
      <div ref={scroller} className="glass overflow-x-auto rounded-(--radius-panel) [scrollbar-width:thin]" tabIndex={0} role="region" aria-label="Month schedule, scrolls sideways">
        <table className="border-separate border-spacing-0 text-[0.92rem]">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-20 min-w-[7.6rem] rounded-tl-(--radius-panel) bg-white px-3 py-2 text-left align-bottom font-bold">
                Time
              </th>
              {days.map((day) => {
                const isToday = day === today;
                return (
                  <th
                    key={day}
                    scope="col"
                    data-today={isToday ? "" : undefined}
                    className={`min-w-[6.9rem] border-l border-hairline px-2 pt-2.5 pb-2 text-center font-normal ${
                      isToday ? "bg-pen-tint" : isWeekend(day) ? "bg-[#e8eeff]/70" : "bg-white/60"
                    }`}
                  >
                    <span className="block text-[0.98rem] font-bold">{shortDay(day)}</span>
                    <span className="block text-[0.82rem] text-ink-soft">{weekdayName(day)}</span>
                    {closed.has(day) ? (
                      <span className="mt-1 inline-block rounded-full bg-ink/10 px-2 py-0.5 text-[0.7rem] font-bold">Not teaching</span>
                    ) : isToday ? (
                      <span className="mt-1 inline-block rounded-full bg-pen px-2 py-0.5 text-[0.7rem] font-bold text-white">Today</span>
                    ) : null}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row, index) => {
              if ("gap" in row) {
                return (
                  <tr key="gap" aria-hidden="true">
                    <td className="sticky left-0 z-10 h-4 bg-white" />
                    <td colSpan={days.length} className="h-4 border-y border-hairline bg-white/30" />
                  </tr>
                );
              }
              if ("lunch" in row) {
                return (
                  <tr key="lunch">
                    <th scope="row" className="sticky left-0 z-10 bg-white px-3 py-1.5 text-left text-[0.85rem] font-semibold text-ink-soft">
                      Lunch break
                    </th>
                    <td colSpan={days.length} className="border-t border-hairline bg-white/30" />
                  </tr>
                );
              }
              const { hour, block } = row;
              return (
                <tr key={`${block}-${hour}`}>
                  <th scope="row" className={`sticky left-0 z-10 bg-white px-3 py-0 text-left font-semibold whitespace-nowrap tabular-nums ${index === ROWS.length - 1 ? "rounded-bl-(--radius-panel)" : ""}`}>
                    {slotLabel(hour)}
                  </th>
                  {days.map((day) => {
                    const here = showsHere(day, hour, block);
                    const lesson = here ? bySlot.get(`${day}|${hour}`) : undefined;
                    // Her usual hours: evenings on weekdays, daytime at weekends.
                    const usual = here && (isWeekend(day) ? block === "daytime" : block === "evening");
                    const isClosed = closed.has(day);
                    const label = `${longDayName(day)}, ${hourLabel(hour)}`;
                    return (
                      <td key={day} className={`h-12 border-t border-l border-hairline p-1 ${isClosed ? "bg-ink/5" : usual ? "bg-[#e3f4ec]/70" : "bg-[#e8eeff]/45"}`}>
                        {!here ? null : lesson ? (
                          <button
                            type="button"
                            onClick={() => setEditing({ day, hour })}
                            aria-label={`${label}: ${lesson.studentName}, ${STATUS_LABELS[lesson.status].label.toLowerCase()}. Change`}
                            title={lesson.studentName}
                            className={`block h-full w-full truncate rounded-[10px] px-2 text-left font-semibold transition-colors ${
                              lesson.status === "cancelled"
                                ? "bg-white/50 text-ink-soft line-through decoration-2 hover:bg-white"
                                : lesson.status === "unconfirmed"
                                  ? "bg-[#fff1b8] hover:bg-[#ffe98f]"
                                  : "bg-white shadow-[0_1px_2px_rgb(19_28_51/0.08)] hover:bg-pen-tint"
                            }`}
                          >
                            {names.get(lesson.studentId)}
                            {lesson.status === "unconfirmed" ? " ?" : ""}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setEditing({ day, hour })}
                            aria-label={`${label}: empty. Add a lesson`}
                            className="block h-full w-full rounded-[10px] text-transparent transition-colors hover:bg-white/80 hover:text-pen focus-visible:bg-white/80 focus-visible:text-pen"
                          >
                            +
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editing ? (
        <SlotEditor
          key={`${editing.day}|${editing.hour}`}
          day={editing.day}
          hour={editing.hour}
          lesson={bySlot.get(`${editing.day}|${editing.hour}`)}
          students={students}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}

/** The pop-up for one slot: choose the student, say whether it is going ahead, or remove it. */
function SlotEditor({ day, hour, lesson, students, onClose }: { day: string; hour: number; lesson?: Lesson; students: Student[]; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [studentId, setStudentId] = useState(lesson?.studentId ?? "");
  const [status, setStatus] = useState<LessonStatus>(lesson?.status ?? "confirmed");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  // A student who has since left can still be shown on an old lesson.
  const choices = lesson && !students.some((s) => s.id === lesson.studentId) ? [{ id: lesson.studentId, fullName: lesson.studentName }, ...students] : students;
  const shown = choices.filter((s) => s.fullName.toLowerCase().includes(query.trim().toLowerCase()));

  const run = (action: () => Promise<{ error?: string }>) =>
    startTransition(async () => {
      const result = await action();
      if (result.error) setError(result.error);
      else onClose();
    });

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && onClose()}
      aria-labelledby="slot-title"
      className="glass-strong m-auto w-[min(30rem,calc(100vw-1.5rem))] rounded-(--radius-panel) p-0 text-ink backdrop:bg-ink/35 backdrop:backdrop-blur-[2px]"
    >
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="slot-title" className="text-[1.3rem]">
              {longDayName(day)}
            </h2>
            <p className="text-ink-soft">
              {hourLabel(hour)} to {hourLabel(hour + 1)}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex size-10 items-center justify-center rounded-full border border-hairline bg-white/70 hover:bg-white">
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <fieldset className="mt-5">
          <legend className="mb-2 font-semibold">Student</legend>
          {choices.length > 6 ? (
            <div className="relative mb-2">
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-soft" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a student" aria-label="Find a student" className="field h-11! pl-10!" />
            </div>
          ) : null}
          <div className="grid max-h-52 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {shown.map((student) => (
              <label
                key={student.id}
                className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-(--radius-control) border border-hairline bg-white/70 px-3.5 font-semibold has-checked:border-pen has-checked:bg-pen-tint has-checked:text-pen-dark"
              >
                <input type="radio" name="student" value={student.id} checked={studentId === student.id} onChange={() => setStudentId(student.id)} className="size-4 accent-(--color-pen)" />
                {student.fullName}
              </label>
            ))}
            {shown.length === 0 ? <p className="px-1 py-2 text-ink-soft sm:col-span-2">No student matches that name.</p> : null}
          </div>
        </fieldset>

        <fieldset className="mt-5">
          <legend className="mb-2 font-semibold">Is it going ahead?</legend>
          <div className="grid gap-1.5">
            {(Object.keys(STATUS_LABELS) as LessonStatus[]).map((value) => (
              <label
                key={value}
                className="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-(--radius-control) border border-hairline bg-white/70 px-3.5 has-checked:border-pen has-checked:bg-pen-tint"
              >
                <input type="radio" name="status" value={value} checked={status === value} onChange={() => setStatus(value)} className="size-4 accent-(--color-pen)" />
                <span>
                  <span className={`font-semibold ${value === "cancelled" ? "line-through decoration-2" : ""}`}>{STATUS_LABELS[value].label}</span>
                  <span className="block text-[0.85rem] text-ink-soft">{STATUS_LABELS[value].help}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {error ? (
          <p role="alert" className="mt-4 rounded-(--radius-control) border border-alert/25 bg-alert-tint px-4 py-3 text-[0.95rem] text-alert">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => run(() => saveLesson({ day, startHour: hour, studentId, status }))}
            className="inline-flex h-12 items-center rounded-(--radius-control) bg-pen px-6 font-semibold text-white hover:bg-pen-dark disabled:opacity-60"
          >
            {pending ? "Saving" : lesson ? "Save changes" : "Add lesson"}
          </button>
          {lesson ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => removeLesson(lesson.id))}
              className="inline-flex h-12 items-center rounded-(--radius-control) border border-hairline bg-white/70 px-5 font-semibold text-alert hover:bg-white disabled:opacity-60"
            >
              Remove from schedule
            </button>
          ) : null}
        </div>
      </div>
    </dialog>
  );
}
