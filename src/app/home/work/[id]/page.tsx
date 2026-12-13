import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CheckCircle2, ExternalLink, FileText, Hourglass, MessageSquareQuote } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { BackLink } from "@/components/back-link";
import { Brand } from "@/components/brand";
import { longDayName, stampUK } from "@/lib/dates";
import { getHandIn, type HandIn } from "@/lib/work";
import { HandInPanel } from "./hand-in-panel";

export const metadata: Metadata = { title: "Hand in work" };

export default function WorkPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 pt-5 pb-16 sm:px-6">
      <div className="mb-5">
        <Brand />
      </div>
      <BackLink href="/home">Home</BackLink>
      <Suspense fallback={<div aria-busy="true" aria-label="Loading" className="skeleton h-72 w-full rounded-(--radius-panel)!" />}>
        <Work params={params} />
      </Suspense>
    </div>
  );
}

async function Work({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("parent", "student");
  const work = await getHandIn((await params).id);
  if (!work) notFound();
  const firstName = work.studentName.split(" ")[0];
  const open = work.status === "to_do" || work.status === "started";

  return (
    <>
      <header className="glass rounded-(--radius-panel) p-5 sm:p-7">
        <p className="text-[0.9rem] font-semibold text-ink-soft">Worksheet for {firstName}</p>
        <h1 className="mt-1 text-[1.9rem] break-words sm:text-[2.2rem]">{work.title}</h1>
        {work.dueOn && open ? <p className="mt-2 font-semibold">To hand in by {longDayName(work.dueOn)}</p> : null}
        {work.note ? <p className="mt-3 rounded-(--radius-card) bg-white/60 px-4 py-3 whitespace-pre-line">{work.note}</p> : null}
        {open ? null : (
          <a href={`/files/${work.assignmentId}`} target="_blank" rel="noreferrer" className="mt-4 inline-flex h-11 items-center gap-2 rounded-full border border-hairline bg-white/70 px-4 text-[0.92rem] font-semibold hover:bg-white">
            <ExternalLink aria-hidden="true" className="size-4.5" />
            Open the worksheet
          </a>
        )}
      </header>

      <div className="mt-5 grid gap-5">
        {open ? <HandInPanel assignmentId={work.assignmentId} firstName={firstName} allowTyped={work.allowTyped} photos={work.photos} typedAnswer={work.typedAnswer} /> : null}
        {work.status === "handed_in" ? (
          <section aria-labelledby="state-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
            <h2 id="state-heading" className="flex items-center gap-2.5 text-[1.3rem]">
              <Hourglass aria-hidden="true" className="size-6 text-pen-dark" />
              Handed in
            </h2>
            <p className="mt-2 text-[1.02rem]">
              {work.submittedAt ? `Handed in ${stampUK(work.submittedAt)}. ` : ""}Your tutor will look at it and write back here. There is nothing more to do.
            </p>
          </section>
        ) : null}
        {work.status === "returned" && work.feedback ? <Returned work={work} firstName={firstName} /> : null}
        {open ? null : <WhatWasHandedIn work={work} firstName={firstName} />}
      </div>
    </>
  );
}

function Returned({ work, firstName }: { work: HandIn; firstName: string }) {
  const feedback = work.feedback!;
  return (
    <section aria-labelledby="feedback-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
      <h2 id="feedback-heading" className="flex items-center gap-2.5 text-[1.3rem]">
        <CheckCircle2 aria-hidden="true" className="size-6 text-pen-dark" />
        Marked by your tutor
      </h2>
      {feedback.score !== null && feedback.outOf !== null ? (
        <p className="mt-4 inline-flex items-baseline gap-2 rounded-(--radius-card) bg-pen-tint px-5 py-3 text-pen-dark">
          <span className="text-[2.4rem] leading-none font-extrabold tabular-nums">{feedback.score}</span>
          <span className="text-[1.1rem] font-bold">out of {feedback.outOf}</span>
        </p>
      ) : null}
      {feedback.comment ? (
        <div className="mt-4 flex gap-3 rounded-(--radius-card) bg-white/65 p-4">
          <MessageSquareQuote aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-pen-dark" />
          <p className="min-w-0 text-[1.05rem] break-words whitespace-pre-line">{feedback.comment}</p>
        </div>
      ) : (
        <p className="mt-3 text-ink-soft">No written comment this time.</p>
      )}
      {feedback.returnedAt ? (
        <p className="mt-3 text-[0.9rem] text-ink-soft">
          Returned to {firstName} {stampUK(feedback.returnedAt)}
        </p>
      ) : null}
    </section>
  );
}

function WhatWasHandedIn({ work, firstName }: { work: HandIn; firstName: string }) {
  return (
    <section aria-labelledby="handed-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
      <h2 id="handed-heading" className="text-[1.2rem]">What {firstName} handed in</h2>
      {work.photos.length > 0 ? (
        <ul className="mt-3 grid gap-2">
          {work.photos.map((photo, index) => (
            <li key={photo.id}>
              <a href={`/files/work/${photo.id}`} target="_blank" rel="noreferrer" className="flex min-h-12 items-center gap-3 rounded-(--radius-card) bg-white/60 px-4 py-2.5 font-semibold hover:bg-white">
                <FileText aria-hidden="true" className="size-5 shrink-0 text-pen-dark" />
                <span className="min-w-0 truncate">
                  Page {index + 1} <span className="ml-1.5 font-normal text-ink-soft">{photo.fileName}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {work.typedAnswer ? <p className="mt-3 rounded-(--radius-card) bg-white/60 px-4 py-3 break-words whitespace-pre-line">{work.typedAnswer}</p> : null}
    </section>
  );
}
