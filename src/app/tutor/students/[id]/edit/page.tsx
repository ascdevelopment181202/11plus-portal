import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { getStudentProfile, listGroups } from "@/lib/students";
import { EditStudentForm } from "./edit-form";

export const metadata: Metadata = { title: "Edit student" };

export default async function EditStudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [student, groups] = await Promise.all([getStudentProfile(id), listGroups()]);
  if (!student) notFound();

  return (
    <>
      <BackLink href={`/tutor/students/${student.id}`}>{student.fullName}</BackLink>
      <PageHeader title="Edit details" />
      <EditStudentForm student={student} groups={groups} />
    </>
  );
}
