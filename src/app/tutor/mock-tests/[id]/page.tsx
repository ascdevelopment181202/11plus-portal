import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, Clock, Send } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { ConfirmButton } from "@/components/confirm-button";
import { longDayName, shortDay, stampUK } from "@/lib/dates";
import { getTest } from "@/lib/tests";
import { deleteTest, takeBackTest } from "../actions";
import { TestEditor } from "./test-editor";

export const metadata: Metadata = { title: "Edit test" };

export default async function TestPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ given?: string; already?: string }> }) {
  const [{ id }, { given, already }] = await Promise.all([params, searchParams]);
  const test = await getTest(id);
  if (!test) notFound();
  const added = Number(given);
  const skipped = Number(already);

  return (
    <>
      <BackLink href="/tutor/mock-tests">Mock tests</BackLink>
      <TestEditor key={test.id} test={{ id: test.id, title: test.title, instructions: test.instructions, minutes: test.minutes, status: test.status, allowOnScreen: test.allowOnScreen, questions: test.questions }} givenTo={test.given.length} />

      <section id="given" aria-labelledby="given-heading" className="glass mt-5 scroll-mt-6 rounded-(--radius-panel) p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="given-heading" className="text-[1.25rem]">
            Given to <span className="ml-1 text-[0.95rem] font-semibold text-ink-soft">{test.given.length}</span>
          </h2>
          {test.status === "ready" ? (
            <Link href={`/tutor/mock-tests/${test.id}/assign`} className="inline-flex h-11 items-center gap-2 rounded-full bg-pen px-5 text-[0.95rem] font-semibold text-white hover:bg-pen-dark">
              <Send aria-hidden="true" className="size-4.5" />
              Give to students
            </Link>
          ) : null}
        </div>
        {Number.isFinite(added) && given !== undefined ? (
          <p role="status" className="mt-3 rounded-(--radius-control) bg-pen-tint px-4 py-3 font-semibold text-pen-dark">
            {added > 0 ? `Given to ${added} ${added === 1 ? "student" : "students"}.` : "Nobody new was given this test."}
            {skipped > 0 ? ` ${skipped} already had it and ${skipped === 1 ? "was" : "were"} left as ${skipped === 1 ? "is" : "they are"}.` : ""}
          </p>
        ) : null}
        {test.given.length === 0 ? (
          <p className="mt-3 text-ink-soft">
            {test.status === "ready" ? "Nobody yet. Press “Give to students” to choose who sits it." : "Finish the test and mark it as ready. Then you can choose who sits it."}
          </p>
        ) : (
          <ul className="mt-4 grid gap-2">
            {test.given.map((entry) => (
              <li key={entry.assignmentId} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-(--radius-card) bg-white/55 p-3.5">
                <Avatar name={entry.studentName} size="sm" />
                <p className="min-w-0 basis-56 grow">
                  <Link href={`/tutor/students/${entry.studentId}`} className="font-bold hover:text-pen-dark">
                    {entry.studentName}
                  </Link>
                  <span className="block text-[0.9rem] text-ink-soft">
                    {entry.upcoming ? "Opens" : "Given"} {shortDay(entry.availableOn)}
                    {entry.dueOn ? `, to sit by ${longDayName(entry.dueOn)}` : ""}
                  </span>
                </p>
                {entry.status === "handed_in" && entry.attemptId ? (
                  <Link href={`/tutor/mock-tests/attempt/${entry.attemptId}`} className="inline-flex h-10 items-center gap-2 rounded-full bg-pen px-4 text-[0.9rem] font-semibold text-white hover:bg-pen-dark" aria-label={`Mark ${entry.studentName}'s test`}>
                    Handed in {entry.submittedAt ? stampUK(entry.submittedAt) : ""}: mark it
                  </Link>
                ) : entry.status === "marked" && entry.attemptId ? (
                  <Link href={`/tutor/mock-tests/attempt/${entry.attemptId}`} className="inline-flex h-10 items-center gap-2 rounded-full border border-pen/30 bg-pen-tint px-4 text-[0.9rem] font-bold text-pen-dark hover:bg-white" aria-label={`See ${entry.studentName}'s marked test`}>
                    {entry.score} out of {entry.outOf}
                  </Link>
                ) : (
                  <p className="flex items-center gap-2 text-[0.92rem] text-ink-soft">
                    {entry.upcoming ? <CalendarClock aria-hidden="true" className="size-4 shrink-0" /> : <Clock aria-hidden="true" className="size-4 shrink-0" />}
                    {entry.upcoming ? "Not visible to the family yet" : entry.status === "in_progress" ? `Started ${entry.mode === "screen" ? "on screen" : "on paper"}, not handed in` : "Not started"}
                  </p>
                )}
                <form action={takeBackTest}>
                  <input type="hidden" name="assignmentId" value={entry.assignmentId} />
                  <button type="submit" className="inline-flex h-9 items-center rounded-full px-3 text-[0.86rem] font-semibold text-ink-soft hover:text-alert" aria-label={`Take the test back from ${entry.studentName}`}>
                    Take back
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form action={deleteTest} className="mt-5 px-1">
        <input type="hidden" name="id" value={test.id} />
        <ConfirmButton
          label="Delete this test"
          question={test.given.length > 0 ? `Delete it, and take it away from ${test.given.length} ${test.given.length === 1 ? "student" : "students"}?` : "Delete this test for good?"}
          confirmLabel="Yes, delete it"
          tone="danger"
        />
      </form>
    </>
  );
}
