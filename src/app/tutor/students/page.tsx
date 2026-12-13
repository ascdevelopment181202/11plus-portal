import type { Metadata } from "next";
import Link from "next/link";
import { Plus, UserRoundX, Users } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { getCurrentUser } from "@/lib/auth";
import { countStudents, listStudentsForTutor } from "@/lib/students";
import { StudentList } from "./student-list";

export const metadata: Metadata = { title: "Students" };

export default async function StudentsPage({ searchParams }: { searchParams: Promise<{ show?: string; deleted?: string }> }) {
  const { show, deleted } = await searchParams;
  const showingLeft = show === "left";
  const [user, students, counts] = await Promise.all([
    getCurrentUser(),
    listStudentsForTutor(showingLeft ? "left" : "current"),
    countStudents(),
  ]);

  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Europe/London" }).format(now));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const today = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" }).format(now);

  const tab = (active: boolean) =>
    `inline-flex h-11 items-center gap-2 rounded-full px-5 font-semibold transition-colors ${
      active ? "bg-white text-pen-dark shadow-[0_1px_2px_rgb(19_28_51/0.06),0_10px_20px_-12px_rgb(19_28_51/0.35)]" : "text-ink-soft hover:bg-white/55 hover:text-ink"
    }`;
  const badge = "rounded-full bg-ink/8 px-2 py-0.5 text-[0.8rem] tabular-nums";

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <p className="text-[0.98rem] font-semibold text-pen-dark">
            {greeting}, {user.fullName.split(" ")[0]} <span className="font-normal text-ink-soft">on {today}</span>
          </p>
          <h1 className="mt-1 text-[2.2rem] sm:text-[2.7rem]">Students</h1>
        </div>
        <Link
          href="/tutor/students/new"
          className="inline-flex h-12 items-center gap-2 rounded-(--radius-control) bg-linear-to-b from-[#12917c] to-pen px-5 font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_10px_22px_-10px_rgb(11_122_104/0.75)] hover:from-pen hover:to-pen-dark"
        >
          <Plus aria-hidden="true" className="size-5" />
          Add a student
        </Link>
      </header>

      <nav aria-label="Student lists" className="glass mb-5 inline-flex gap-1 rounded-full p-1.5">
        <Link href="/tutor/students" aria-current={showingLeft ? undefined : "page"} className={tab(!showingLeft)}>
          Current <span className={badge}>{counts.current}</span>
        </Link>
        <Link href="/tutor/students?show=left" aria-current={showingLeft ? "page" : undefined} className={tab(showingLeft)}>
          Ex-students <span className={badge}>{counts.left}</span>
        </Link>
      </nav>

      {deleted === "1" ? (
        <p role="status" className="mb-4 rounded-(--radius-control) bg-pen-tint px-4 py-3 font-semibold text-pen-dark">
          That family&apos;s records have been deleted for good. A note that this was done is kept in Settings, without the child&apos;s name.
        </p>
      ) : null}

      {students.length > 0 ? (
        <StudentList key={showingLeft ? "left" : "current"} students={students} left={showingLeft} />
      ) : showingLeft ? (
        <EmptyState icon={UserRoundX} title="No ex-students">
          <p>When a student leaves, mark them as left on their page. They move here, and their family&apos;s access is switched off.</p>
        </EmptyState>
      ) : (
        <EmptyState icon={Users} title="No students yet">
          <p>Add your first student. You can add their parents and create their logins at the same time.</p>
        </EmptyState>
      )}

      <p className="mt-5 px-2 text-[0.9rem] text-ink-soft">
        {showingLeft
          ? "Ex-students are kept apart from your current list, and their families cannot sign in to see anything."
          : "These are sample families for testing. No real students have been added."}
      </p>
    </>
  );
}
