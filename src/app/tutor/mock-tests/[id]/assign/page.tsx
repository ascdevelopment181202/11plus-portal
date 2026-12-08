import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { todayInUK } from "@/lib/dates";
import { getPickerData } from "@/lib/picker";
import { getTest } from "@/lib/tests";
import { AssignTestForm } from "./assign-test-form";

export const metadata: Metadata = { title: "Give a test to students" };

export default async function AssignTestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [test, picker] = await Promise.all([getTest(id), getPickerData()]);
  if (!test) notFound();
  if (test.status !== "ready") redirect(`/tutor/mock-tests/${test.id}`);
  const total = test.questions.reduce((sum, question) => sum + question.marks, 0);

  return (
    <>
      <BackLink href={`/tutor/mock-tests/${test.id}`}>{test.title}</BackLink>
      <PageHeader title="Give this test to students" lead="Tick who sits it. Each student sits it once, against the clock, from the date you choose." />
      <AssignTestForm
        test={{ id: test.id, title: test.title, questions: test.questions.length, marks: total, minutes: test.minutes }}
        students={picker.students}
        groups={picker.groups}
        already={test.given.map((entry) => entry.studentId)}
        today={todayInUK()}
      />
    </>
  );
}
