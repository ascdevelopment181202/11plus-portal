import type { Metadata } from "next";
import { Users } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { getCurrentUser } from "@/lib/auth";
import { listCurrentStudentsForTutor } from "@/lib/students";
import { StudentList } from "./student-list";

export const metadata: Metadata = { title: "Students" };

export default async function StudentsPage() {
  const [user, students] = await Promise.all([getCurrentUser(), listCurrentStudentsForTutor()]);

  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/London" }).format(now));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" }).format(now);
  const families = new Set(students.flatMap((student) => student.parents)).size;

  return (
    <>
      <header className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <p className="text-[0.98rem] font-semibold text-pen-dark">
            {greeting}, {user.fullName.split(" ")[0]}
          </p>
          <h1 className="mt-1 text-[2.2rem] sm:text-[2.7rem]">Students</h1>
        </div>
        <p className="text-[0.98rem] text-ink-soft">{today}</p>
      </header>

      {students.length === 0 ? (
        <EmptyState icon={Users} title="No students yet">
          <p>Students you add will be listed here, each with their parents and their own page.</p>
        </EmptyState>
      ) : (
        <>
          <dl className="mb-5 grid grid-cols-2 gap-4">
            <Count label={students.length === 1 ? "current student" : "current students"} value={students.length} />
            <Count label={families === 1 ? "family" : "families"} value={families} />
          </dl>
          <StudentList students={students} />
        </>
      )}
      <p className="mt-5 px-2 text-[0.9rem] text-ink-soft">
        These are sample families for testing. No real students have been added.
      </p>
    </>
  );
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="glass flex items-baseline gap-2.5 rounded-(--radius-card) px-5 py-4">
      <dd className="text-[1.9rem] leading-none font-extrabold tracking-tight tabular-nums">{value}</dd>
      <dt className="text-[0.98rem] text-ink-soft">{label}</dt>
    </div>
  );
}
