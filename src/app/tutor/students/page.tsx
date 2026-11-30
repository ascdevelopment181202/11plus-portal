import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { listCurrentStudents } from "@/lib/students";

export const metadata: Metadata = { title: "Students" };

export default async function StudentsPage() {
  const students = await listCurrentStudents();

  return (
    <>
      <PageHeader title="Students" lead="Everyone you are teaching at the moment." />
      {students.length === 0 ? (
        <EmptyState title="No students yet">
          <p>Students you add will be listed here, each with their parents and their own page.</p>
        </EmptyState>
      ) : (
        <ul className="divide-y divide-line-soft overflow-hidden rounded-(--radius-card) border border-line bg-surface">
          {students.map((student) => (
            <li key={student.id} className="flex items-baseline justify-between gap-4 px-5 py-4">
              <span className="font-semibold">{student.fullName}</span>
              <span className="text-[0.95rem] text-ink-soft">{student.yearGroup ?? "Year not set"}</span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-[0.95rem] text-ink-soft">
        {students.length} current {students.length === 1 ? "student" : "students"}. These are sample
        families for testing.
      </p>
    </>
  );
}
