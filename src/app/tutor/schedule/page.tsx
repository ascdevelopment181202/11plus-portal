import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addMonths, daysInMonth, isMonth, mondayOf, monthName, todayInUK } from "@/lib/dates";
import { getMonthSchedule } from "@/lib/schedule";
import { listCurrentStudents } from "@/lib/students";
import { ScheduleGrid } from "./schedule-grid";
import { ScheduleTools } from "./tools";

export const metadata: Metadata = { title: "Schedule" };

export default async function SchedulePage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const requested = (await searchParams).month ?? "";
  const today = todayInUK();
  const month = isMonth(requested) ? requested : today.slice(0, 7);

  const arrow = "inline-flex size-11 items-center justify-center rounded-full text-ink-soft hover:bg-white hover:text-ink";

  return (
    <>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-[2.2rem] sm:text-[2.7rem]">Schedule</h1>
          <p className="mt-1 text-ink-soft">The whole month across, time slots down, one student per slot.</p>
        </div>
        <nav aria-label="Change month" className="glass flex items-center gap-1 rounded-full p-1.5">
          <Link href={`/tutor/schedule?month=${addMonths(month, -1)}`} aria-label={`Previous month, ${monthName(addMonths(month, -1))}`} className={arrow}>
            <ChevronLeft aria-hidden="true" className="size-5" />
          </Link>
          <h2 className="min-w-44 px-2 text-center text-[1.15rem]">{monthName(month)}</h2>
          <Link href={`/tutor/schedule?month=${addMonths(month, 1)}`} aria-label={`Next month, ${monthName(addMonths(month, 1))}`} className={arrow}>
            <ChevronRight aria-hidden="true" className="size-5" />
          </Link>
          {month !== today.slice(0, 7) ? (
            <Link href="/tutor/schedule" className="mr-1 inline-flex h-11 items-center rounded-full bg-white px-4 font-semibold text-pen-dark hover:bg-pen-tint">
              This month
            </Link>
          ) : null}
        </nav>
      </header>

      {/* The title and month switcher appear at once; the grid follows as soon as the lessons arrive. */}
      <Suspense key={month} fallback={<GridSkeleton />}>
        <MonthGrid month={month} today={today} />
      </Suspense>
    </>
  );
}

async function MonthGrid({ month, today }: { month: string; today: string }) {
  const [{ lessons, notTeaching }, students] = await Promise.all([getMonthSchedule(month), listCurrentStudents()]);
  const days = daysInMonth(month);
  const weeks = [...new Set(days.map(mondayOf))];

  const going = lessons.filter((lesson) => lesson.status === "confirmed").length;
  const waiting = lessons.filter((lesson) => lesson.status === "unconfirmed").length;
  const crossed = lessons.filter((lesson) => lesson.status === "cancelled").length;

  return (
    <>
      <ScheduleTools key={month} month={month} weeks={weeks} />

      <ScheduleGrid key={month} days={days} today={today} lessons={lessons} notTeaching={notTeaching} students={students} />

      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 px-2 text-[0.9rem] text-ink-soft">
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-5 w-9 rounded-md bg-white shadow-[0_1px_2px_rgb(19_28_51/0.15)]" />
          Going ahead ({going})
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-5 w-9 rounded-md bg-[#fff1b8]" />
          Not confirmed, shown with a ? ({waiting})
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-5 w-9 rounded-md bg-white/50 text-center text-[0.8rem] leading-5 line-through">Ab</span>
          Not happening, never charged ({crossed})
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="inline-block h-5 w-9 rounded-md bg-[#e3f4ec]" />
          Your usual hours
        </span>
      </div>
      <p className="mt-2 px-2 text-[0.9rem] text-ink-soft">Press any slot to add a student or change a lesson. Each lesson is entered on its own: nothing repeats by itself.</p>
    </>
  );
}

function GridSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the month">
      <div className="mb-5 flex gap-2">
        <div className="skeleton h-11 w-56 rounded-full!" />
        <div className="skeleton h-11 w-36 rounded-full!" />
        <div className="skeleton h-11 w-52 rounded-full!" />
      </div>
      <div className="skeleton h-[41rem] w-full rounded-(--radius-panel)!" />
    </div>
  );
}
