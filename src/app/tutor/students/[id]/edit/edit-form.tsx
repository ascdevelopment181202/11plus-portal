"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/button";
import type { Group, StudentProfile } from "@/lib/students";
import { updateStudent, type StudentFormState } from "../../actions";
import { StudentFields } from "../../student-fields";

export function EditStudentForm({ student, groups }: { student: StudentProfile; groups: Group[] }) {
  const [state, formAction, pending] = useActionState<StudentFormState, FormData>(updateStudent, {});
  const values = state.values ?? {
    fullName: student.fullName,
    yearGroup: student.yearGroup ?? "",
    notes: student.notes ?? "",
  };

  return (
    <form action={formAction} className="grid gap-5" noValidate>
      <input type="hidden" name="studentId" value={student.id} />
      {state.error ? (
        <p role="alert" className="rounded-(--radius-control) border border-alert/25 bg-alert-tint px-4 py-3 text-alert">
          {state.error}
        </p>
      ) : null}
      <section className="glass rounded-(--radius-panel) p-6 sm:p-8">
        <StudentFields values={values} groups={groups} selectedGroupIds={student.groups.map((group) => group.id)} />
      </section>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving" : "Save changes"}
        </Button>
        <Link href={`/tutor/students/${student.id}`} className="inline-flex h-13 items-center px-4 font-semibold text-ink-soft hover:text-ink">
          Cancel
        </Link>
      </div>
    </form>
  );
}
