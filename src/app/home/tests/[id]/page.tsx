import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Check, Clock, FileText, Monitor, PenLine, Printer, X } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { BackLink } from "@/components/back-link";
import { Brand } from "@/components/brand";
import { longDayName, stampUK } from "@/lib/dates";
import { getSitting, type Sitting } from "@/lib/sittings";
import { startSitting } from "../actions";
import { PaperPanel } from "./paper-panel";
import { ScreenSitting } from "./screen-sitting";

export const metadata: Metadata = { title: "Mock test" };

export default function TestHubPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-5 pb-16 sm:px-6">
      <div className="mb-5">
        <Brand />
      </div>
      <BackLink href="/home">Home</BackLink>
      <Suspense fallback={<div aria-busy="true" aria-label="Loading" className="skeleton h-72 w-full rounded-(--radius-panel)!" />}>
        <Hub params={params} />
      </Suspense>
    </div>
  );
}

async function Hub({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("parent", "student");
  const sitting = await getSitting((await params).id);
  if (!sitting) notFound();
  const firstName = sitting.studentName.split(" ")[0];

  return (
    <>
      <header className="glass rounded-(--radius-panel) p-5 sm:p-7">
        <p className="text-[0.9rem] font-semibold text-ink-soft">Mock test for {firstName}</p>
        <h1 className="mt-1 text-[1.9rem] break-words sm:text-[2.2rem]">{sitting.title}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-ink-soft">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <Clock aria-hidden="true" className="size-4.5" />
            {sitting.minutes} minutes
          </span>
          {sitting.dueOn && !sitting.attempt?.submittedAt ? <span>To sit by {longDayName(sitting.dueOn)}</span> : null}
        </p>
        {sitting.note ? <p className="mt-3 rounded-(--radius-card) bg-white/60 px-4 py-3 whitespace-pre-line">{sitting.note}</p> : null}
      </header>

      <div className="mt-5">
        {sitting.status === "not_started" ? <Start sitting={sitting} firstName={firstName} /> : null}
        {sitting.status === "in_progress" && sitting.attempt?.mode === "paper" ? <PaperPanel assignmentId={sitting.assignmentId} attemptId={sitting.attempt.id} firstName={firstName} minutes={sitting.minutes} photos={sitting.photos} /> : null}
        {sitting.status === "in_progress" && sitting.attempt?.mode === "screen" ? (
          <ScreenSitting
            assignmentId={sitting.assignmentId}
            attemptId={sitting.attempt.id}
            endsAt={sitting.attempt.endsAt}
            instructions={sitting.instructions}
            questions={sitting.questions.map((question) => ({ id: question.id, kind: question.kind, prompt: question.prompt, options: question.options, marks: question.marks, choice: question.choice, answer: question.answer }))}
          />
        ) : null}
        {sitting.status === "handed_in" ? <HandedIn sitting={sitting} firstName={firstName} /> : null}
        {sitting.status === "marked" ? <Result sitting={sitting} firstName={firstName} /> : null}
      </div>
    </>
  );
}

const big = "flex w-full items-center gap-4 rounded-(--radius-card) p-4 text-left";

function Start({ sitting, firstName }: { sitting: Sitting; firstName: string }) {
  return (
    <section aria-labelledby="start-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
      <h2 id="start-heading" className="text-[1.3rem]">Before you start</h2>
      <ul className="mt-2 grid gap-1.5 text-[1.02rem]">
        <li>The questions appear when you press start, so only start when {firstName} is ready to sit the test.</li>
        <li>{firstName} has {sitting.minutes} minutes.</li>
        {sitting.instructions ? <li className="whitespace-pre-line">{sitting.instructions}</li> : null}
      </ul>

      <form action={startSitting} className="mt-5">
        <input type="hidden" name="assignmentId" value={sitting.assignmentId} />
        <input type="hidden" name="mode" value="paper" />
        <button type="submit" className={`${big} bg-pen text-white shadow-[0_12px_26px_-14px_rgb(11_122_104/0.9)] hover:bg-pen-dark`}>
          <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-[15px] bg-white/18">
            <PenLine aria-hidden="true" className="size-6" />
          </span>
          <span>
            <span className="block text-[1.12rem] font-bold">Start on paper</span>
            <span className="block text-[0.95rem] text-white/85">Print the test and the answer sheet. {firstName} writes the answers by hand, then you upload a photo of the answer sheet.</span>
          </span>
        </button>
      </form>

      {sitting.allowOnScreen ? (
        <form action={startSitting} className="mt-3">
          <input type="hidden" name="assignmentId" value={sitting.assignmentId} />
          <input type="hidden" name="mode" value="screen" />
          <button type="submit" className={`${big} border border-hairline bg-white/70 hover:bg-white`}>
            <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-[15px] bg-white text-pen-dark">
              <Monitor aria-hidden="true" className="size-6" />
            </span>
            <span>
              <span className="block text-[1.12rem] font-bold">Start on screen instead</span>
              <span className="block text-[0.95rem] text-ink-soft">{firstName} answers on this device against a clock. The time cannot be paused.</span>
            </span>
          </button>
        </form>
      ) : null}
    </section>
  );
}

function HandedIn({ sitting, firstName }: { sitting: Sitting; firstName: string }) {
  return (
    <section aria-labelledby="handed-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
      <h2 id="handed-heading" className="flex items-center gap-2.5 text-[1.3rem]">
        <span className="inline-flex size-9 items-center justify-center rounded-full bg-pen text-white">
          <Check aria-hidden="true" className="size-5" />
        </span>
        Handed in
      </h2>
      <p className="mt-2 text-[1.02rem]">
        {firstName}&apos;s test was handed in on {stampUK(sitting.attempt!.submittedAt!)}. Your tutor will mark it, and the result will appear here.
      </p>
      {sitting.photos.length > 0 ? (
        <>
          <h3 className="mt-5 text-[1.05rem]">What you sent</h3>
          <ul className="mt-2 grid gap-2">
            {sitting.photos.map((photo, index) => (
              <li key={photo.id}>
                <a href={`/files/sheet/${photo.id}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-(--radius-card) bg-white/55 px-4 py-3 font-semibold hover:bg-white/80">
                  <FileText aria-hidden="true" className="size-5 shrink-0 text-pen-dark" />
                  Page {index + 1}
                  <span className="min-w-0 truncate font-normal text-ink-soft">{photo.fileName}</span>
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}

function Result({ sitting, firstName }: { sitting: Sitting; firstName: string }) {
  const attempt = sitting.attempt!;
  return (
    <>
      <section aria-labelledby="result-heading" className="glass rounded-(--radius-panel) p-5 sm:p-7">
        <h2 id="result-heading" className="text-[1.05rem] font-semibold text-ink-soft">{firstName}&apos;s result</h2>
        <p className="mt-1 text-[3rem] leading-none font-extrabold tabular-nums">
          {attempt.score}
          <span className="text-[1.5rem] font-bold text-ink-soft"> out of {attempt.outOf}</span>
        </p>
        <p className="mt-2 text-[0.92rem] text-ink-soft">
          Marked {stampUK(attempt.markedAt!)} · sat {attempt.mode === "paper" ? "on paper" : "on screen"}
        </p>
        {attempt.feedback ? (
          <p className="mt-4 rounded-(--radius-card) bg-white/65 px-4 py-3 text-[1.02rem] whitespace-pre-line">
            <span className="font-bold">From your tutor: </span>
            {attempt.feedback}
          </p>
        ) : null}
        <div className="no-print mt-4 flex flex-wrap gap-2">
          <Link href={`/home/tests/${sitting.assignmentId}/paper`} className="inline-flex h-11 items-center gap-2 rounded-full border border-hairline bg-white/70 px-4 text-[0.92rem] font-semibold hover:bg-white">
            <Printer aria-hidden="true" className="size-4.5" />
            The test paper
          </Link>
          {sitting.photos.map((photo, index) => (
            <a key={photo.id} href={`/files/sheet/${photo.id}`} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-full border border-hairline bg-white/70 px-4 text-[0.92rem] font-semibold hover:bg-white">
              <FileText aria-hidden="true" className="size-4.5" />
              Answer sheet, page {index + 1}
            </a>
          ))}
        </div>
      </section>

      <section aria-labelledby="review-heading" className="glass mt-5 rounded-(--radius-panel) p-5 sm:p-6">
        <h2 id="review-heading" className="text-[1.3rem]">Question by question</h2>
        <ol className="mt-4 grid gap-3">
          {sitting.questions.map((question, index) => {
            const full = question.awarded === question.marks;
            const none = question.awarded === 0;
            return (
              <li key={question.id} className="rounded-(--radius-card) bg-white/55 p-4">
                <div className="flex items-start gap-3">
                  <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full font-bold ${full ? "bg-pen text-white" : none ? "bg-alert-tint text-alert" : "bg-[#fff1b8]"}`}>
                    {full ? <Check aria-label="Correct" className="size-5" /> : none ? <X aria-label="Not correct" className="size-5" /> : index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.86rem] font-semibold text-ink-soft">
                      Question {index + 1} · {question.awarded} out of {question.marks}
                    </p>
                    <p className="mt-0.5 text-[1.03rem] break-words whitespace-pre-line">{question.prompt}</p>
                    {attempt.mode === "screen" && question.kind !== "written" ? (
                      <p className="mt-2 text-[0.98rem]">
                        <span className="font-semibold">{firstName} answered: </span>
                        {question.kind === "choice" ? (question.choice === null ? "No answer" : `${String.fromCharCode(65 + question.choice)}. ${question.options[question.choice] ?? ""}`) : question.answer || "No answer"}
                      </p>
                    ) : null}
                    {attempt.mode === "screen" && question.kind === "written" && question.answer ? (
                      <p className="mt-2 rounded-[12px] bg-white/70 px-3.5 py-2.5 text-[0.98rem] whitespace-pre-line">{question.answer}</p>
                    ) : null}
                    {question.kind === "choice" && question.correct !== null ? (
                      <p className="mt-1.5 font-semibold text-pen-dark">
                        Correct answer: {String.fromCharCode(65 + question.correct)}. {question.options[question.correct]}
                      </p>
                    ) : null}
                    {question.kind === "short" && question.accepted.length > 0 ? <p className="mt-1.5 font-semibold text-pen-dark">Correct answer: {question.accepted[0]}</p> : null}
                    {question.markScheme ? <p className="mt-2 rounded-[12px] bg-[#fff6d6] px-3.5 py-2.5 text-[0.96rem] whitespace-pre-line">{question.markScheme}</p> : null}
                    {question.comment ? (
                      <p className="mt-2 text-[0.98rem]">
                        <span className="font-semibold">Your tutor&apos;s note: </span>
                        {question.comment}
                      </p>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
