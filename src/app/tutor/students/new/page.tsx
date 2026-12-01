import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { listGroups } from "@/lib/students";
import { NewStudentForm } from "./new-student-form";

export const metadata: Metadata = { title: "Add a student" };

export default async function NewStudentPage() {
  const groups = await listGroups();
  return (
    <>
      <BackLink href="/tutor/students">Students</BackLink>
      <PageHeader title="Add a student" lead="Add the student, then their parents. Logins are created for you." />
      <NewStudentForm groups={groups} />
    </>
  );
}
