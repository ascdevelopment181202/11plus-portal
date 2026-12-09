import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { ConfirmButton } from "@/components/confirm-button";
import { stampUK } from "@/lib/dates";
import { getSittingByAttempt } from "@/lib/sittings";
import { resetSitting } from "../../actions";
import { MarkingForm } from "./marking-form";

export const metadata: Metadata = { title: "Mark a test" };

export default async function MarkPage({ params }: { params: Promise<{ id: string }> }) {
  const sitting = await getSittingByAttempt((await params).id);
  if (!sitting?.attempt) notFound();
  const attempt = sitting.attempt;

  return (
    <>
      <BackLink href={`/tutor/mock-tests/${sitting.testId}#given`}>{sitting.title}</BackLink>
      <header className="mb-5">
        <h1 className="text-[2rem] break-words sm:text-[2.4rem]">{sitting.studentName}</h1>
        <p className="mt-1 text-[1.02rem] text-ink-soft">
          {sitting.title} · sat {attempt.mode === "paper" ? "on paper" : "on screen"}
          {attempt.submittedAt ? ` · handed in ${stampUK(attempt.submittedAt)}` : " · not handed in yet"}
        </p>
      </header>

      {attempt.submittedAt ? (
        <MarkingForm
          key={attempt.id}
          attemptId={attempt.id}
          mode={attempt.mode}
          released={Boolean(attempt.markedAt)}
          feedback={attempt.feedback}
          photos={sitting.photos}
          questions={sitting.questions}
        />
      ) : (
        <p className="glass rounded-(--radius-panel) p-6 text-[1.02rem]">This test has been started but not handed in yet. There is nothing to mark.</p>
      )}

      <form action={resetSitting} className="mt-5 px-1 pb-28">
        <input type="hidden" name="attemptId" value={attempt.id} />
        <input type="hidden" name="testId" value={sitting.testId} />
        <ConfirmButton label="Let this student sit it again" question="Remove this sitting, its answers, photos and marks?" confirmLabel="Yes, start afresh" tone="danger" />
      </form>
    </>
  );
}
