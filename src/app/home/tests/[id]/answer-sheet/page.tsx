import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { BackLink } from "@/components/back-link";
import { PrintButton } from "@/components/print-button";
import { getSitting } from "@/lib/sittings";

export const metadata: Metadata = { title: "Answer sheet" };

/**
 * The answer sheet, laid out for printing: one clearly numbered box for each answer. The child
 * writes in the boxes by hand and the parent uploads a photo. Keeping each answer in its own box
 * is what makes the sheet quick to mark, and later, possible to read automatically.
 */
export default function AnswerSheetPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div aria-busy="true" aria-label="Loading" className="skeleton mx-auto mt-10 h-96 w-full max-w-3xl rounded-(--radius-panel)!" />}>
      <Sheet params={params} />
    </Suspense>
  );
}

async function Sheet({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const { id } = await params;
  const sitting = await getSitting(id);
  if (!sitting) notFound();
  if (!sitting.attempt) redirect(user.role === "tutor" ? "/tutor/mock-tests" : `/home/tests/${id}`);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 print:p-0">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <BackLink href={user.role === "tutor" ? "/tutor/mock-tests" : `/home/tests/${id}`}>Back to the test</BackLink>
        <PrintButton label="Print the answer sheet" />
      </div>
      <article className="sheet rounded-(--radius-panel) border border-hairline bg-white p-7 text-black shadow-sm sm:p-10">
        <header className="border-b-2 border-black pb-4">
          <p className="text-[0.95rem] font-semibold">11+ by Maithili · Answer sheet</p>
          <h1 className="mt-1 text-[1.6rem] leading-tight">{sitting.title}</h1>
          <div className="mt-4 grid grid-cols-[2fr_1fr] gap-6 text-[1.02rem]">
            <p className="flex items-end gap-2">
              Name <span className="h-7 flex-1 border-b border-black font-semibold">{sitting.studentName}</span>
            </p>
            <p className="flex items-end gap-2">
              Date <span className="h-7 flex-1 border-b border-black" />
            </p>
          </div>
          <p className="mt-3 text-[0.98rem]">Write one answer in each box. Keep your working on rough paper, and write clearly.</p>
        </header>
        <ol className="mt-5 grid gap-3">
          {sitting.questions.map((question, index) => (
            <li key={question.id} className="sheet-row flex items-stretch gap-3">
              <span className="flex w-11 shrink-0 items-center justify-center rounded-md border-2 border-black text-[1.15rem] font-bold">{index + 1}</span>
              <div className={`flex-1 rounded-md border-2 border-black ${question.kind === "written" ? "h-40" : "h-14"}`} data-answer-box />
              <span className="w-16 shrink-0 self-center text-[0.85rem]">
                {question.kind === "choice" ? "Letter" : question.kind === "short" ? "Answer" : "Write here"}
                <br />/ {question.marks}
              </span>
            </li>
          ))}
        </ol>
      </article>
    </div>
  );
}
