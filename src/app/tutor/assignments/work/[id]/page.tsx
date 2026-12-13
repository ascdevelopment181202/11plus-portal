import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, FileText } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { ConfirmButton } from "@/components/confirm-button";
import { requireRole } from "@/lib/auth";
import { stampUK } from "@/lib/dates";
import { getHandInBySubmission } from "@/lib/work";
import { askAgain, takeFeedbackBack } from "../../actions";
import { FeedbackForm } from "./feedback-form";

export const metadata: Metadata = { title: "Mark handed-in work" };

/** One piece of handed-in work: what the family sent on the left, the tutor's mark and feedback on the right. */
export default async function MarkWorkPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("tutor");
  const work = await getHandInBySubmission((await params).id);
  if (!work?.submissionId) notFound();
  const firstName = work.studentName.split(" ")[0];
  const returnedAt = work.feedback?.returnedAt ?? null;

  return (
    <>
      <BackLink href="/tutor/assignments?show=mark">To mark</BackLink>
      <header className="mb-5">
        <h1 className="text-[2rem] break-words sm:text-[2.4rem]">{work.studentName}</h1>
        <p className="mt-1 text-[1.02rem] break-words text-ink-soft">
          {work.title}
          {work.submittedAt ? ` · handed in ${stampUK(work.submittedAt)}${work.submittedBy ? ` by ${work.submittedBy}` : ""}` : " · not handed in yet"}
        </p>
        <p className="mt-3 flex flex-wrap gap-2">
          <a href={`/files/${work.assignmentId}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-full border border-hairline bg-white/60 px-4 text-[0.9rem] font-semibold text-ink-soft hover:bg-white hover:text-ink">
            <ExternalLink aria-hidden="true" className="size-4" />
            Open the blank worksheet
          </a>
          <Link href={`/tutor/students/${work.studentId}`} className="inline-flex h-10 items-center rounded-full border border-hairline bg-white/60 px-4 text-[0.9rem] font-semibold text-ink-soft hover:bg-white hover:text-ink">
            {firstName}&apos;s page
          </Link>
        </p>
      </header>

      {!work.submittedAt ? (
        <p className="glass rounded-(--radius-panel) p-6 text-[1.02rem]">
          {firstName}&apos;s family can add to this and hand it in again. It will appear under &ldquo;To mark&rdquo; when they do.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] xl:items-start">
          <section aria-labelledby="handed-heading" className="glass rounded-(--radius-panel) p-4">
            <h2 id="handed-heading" className="px-1 pb-3 text-[1.2rem]">
              What {firstName} handed in
              {work.photos.length > 0 ? (
                <span className="ml-2 text-[0.95rem] font-semibold text-ink-soft">
                  {work.photos.length} {work.photos.length === 1 ? "page" : "pages"}
                </span>
              ) : null}
            </h2>
            {work.typedAnswer ? (
              <div className="mb-3 rounded-(--radius-card) bg-white/70 px-4 py-3.5">
                <p className="text-[0.88rem] font-semibold text-ink-soft">Typed answers</p>
                <p className="mt-1 text-[1.02rem] break-words whitespace-pre-line">{work.typedAnswer}</p>
              </div>
            ) : null}
            <ul className="grid gap-3">
              {work.photos.map((photo, index) => (
                <li key={photo.id}>
                  {photo.isImage ? (
                    <a href={`/files/work/${photo.id}`} target="_blank" rel="noreferrer" aria-label={`Open page ${index + 1} full size`}>
                      {/* A private, signed-in address: the image optimiser must not fetch or cache it. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={`/files/work/${photo.id}`} alt={`${firstName}'s work, page ${index + 1}`} className="w-full rounded-(--radius-card) border border-hairline bg-white" />
                    </a>
                  ) : (
                    <a href={`/files/work/${photo.id}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-(--radius-card) bg-white/65 px-4 py-4 font-semibold hover:bg-white">
                      <FileText aria-hidden="true" className="size-5 text-pen-dark" />
                      Open page {index + 1} ({photo.fileName})
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <div className="grid gap-4 xl:sticky xl:top-5">
            <FeedbackForm submissionId={work.submissionId} firstName={firstName} score={work.feedback?.score ?? null} outOf={work.feedback?.outOf ?? null} comment={work.feedback?.comment ?? ""} returnedAt={returnedAt} />
            <div className="flex flex-wrap gap-2 px-1 pb-28">
              {returnedAt ? (
                <form action={takeFeedbackBack}>
                  <input type="hidden" name="submissionId" value={work.submissionId} />
                  <ConfirmButton label="Take the feedback back" question="Hide your feedback from the family again?" confirmLabel="Yes, take it back" />
                </form>
              ) : null}
              <form action={askAgain}>
                <input type="hidden" name="submissionId" value={work.submissionId} />
                <ConfirmButton label={`Ask ${firstName} to do it again`} question="Remove your feedback and let the family add to it and hand in again?" confirmLabel="Yes, ask again" tone="danger" />
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
