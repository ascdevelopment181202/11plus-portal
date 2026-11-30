import type { Metadata } from "next";
import { Users } from "lucide-react";
import { Avatar } from "@/components/avatar";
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
        <EmptyState icon={Users} title="No students yet">
          <p>Students you add will be listed here, each with their parents and their own page.</p>
        </EmptyState>
      ) : (
        <div className="glass rounded-(--radius-panel) p-2">
          <div className="flex items-center justify-between px-4 pt-3 pb-2">
            <h2 className="text-[1.05rem]">Current students</h2>
            <span className="rounded-full bg-white/75 px-3 py-1 text-[0.85rem] font-semibold text-ink-soft">
              {students.length}
            </span>
          </div>
          <ul>
            {students.map((student) => (
              <li
                key={student.id}
                className="flex items-center gap-3.5 rounded-(--radius-card) px-4 py-3 transition-colors hover:bg-white/60"
              >
                <Avatar name={student.fullName} />
                <span className="min-w-0 grow truncate text-[1.02rem] font-semibold">
                  {student.fullName}
                </span>
                <span className="shrink-0 rounded-full bg-pen-tint px-3 py-1 text-[0.85rem] font-semibold text-pen-dark">
                  {student.yearGroup ?? "Year not set"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="mt-4 px-2 text-[0.9rem] text-ink-soft">
        These are sample families for testing. No real students have been added.
      </p>
    </>
  );
}
