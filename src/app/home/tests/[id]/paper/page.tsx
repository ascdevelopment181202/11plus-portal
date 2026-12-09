import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { BackLink } from "@/components/back-link";
import { PrintButton } from "@/components/print-button";
import { getSitting } from "@/lib/sittings";

export const metadata: Metadata = { title: "Test paper" };

/** The test paper, laid out for printing: the questions, and nothing that gives away an answer. */
export default function PaperPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div aria-busy="true" aria-label="Loading" className="skeleton mx-auto mt-10 h-96 w-full max-w-3xl rounded-(--radius-panel)!" />}>
      <Paper params={params} />
    </Suspense>
  );
}

async function Paper({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const { id } = await params;
  const sitting = await getSitting(id);
  if (!sitting) notFound();
  // The questions exist for a family only once the test has been started.
  if (!sitting.attempt) redirect(user.role === "tutor" ? "/tutor/mock-tests" : `/home/tests/${id}`);
  const total = sitting.questions.reduce((sum, question) => sum + question.marks, 0);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 print:p-0">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <BackLink href={user.role === "tutor" ? "/tutor/mock-tests" : `/home/tests/${id}`}>Back to the test</BackLink>
        <PrintButton label="Print the test paper" />
      </div>
      <article className="sheet rounded-(--radius-panel) border border-hairline bg-white p-7 text-black shadow-sm sm:p-10">
        <header className="border-b-2 border-black pb-4">
          <p className="text-[0.95rem] font-semibold">11+ by Maithili</p>
          <h1 className="mt-1 text-[1.8rem] leading-tight">{sitting.title}</h1>
          <p className="mt-2 text-[1.02rem]">
            Time allowed: <strong>{sitting.minutes} minutes</strong> · {sitting.questions.length} questions · {total} marks
          </p>
          <p className="mt-1 text-[1.02rem]">Write your answers on the answer sheet, one in each box.</p>
        </header>
        {sitting.instructions ? <p className="mt-4 text-[1.02rem] whitespace-pre-line">{sitting.instructions}</p> : null}
        <ol className="mt-6 grid gap-7">
          {sitting.questions.map((question, index) => (
            <li key={question.id} className="sheet-row flex gap-3">
              <span className="w-8 shrink-0 text-[1.1rem] font-bold">{index + 1}.</span>
              <div className="min-w-0 flex-1">
                <p className="text-[1.1rem] leading-relaxed break-words whitespace-pre-line">{question.prompt}</p>
                {question.kind === "choice" ? (
                  <ul className="mt-2 grid gap-x-8 gap-y-1.5 text-[1.05rem] sm:grid-cols-2 print:grid-cols-2">
                    {question.options.map((option, optionIndex) => (
                      <li key={optionIndex}>
                        <strong className="mr-2">{String.fromCharCode(65 + optionIndex)}</strong>
                        {option}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <span className="shrink-0 text-[0.9rem] whitespace-nowrap">
                [{question.marks} {question.marks === 1 ? "mark" : "marks"}]
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-8 border-t border-black pt-3 text-center text-[0.95rem] font-semibold">End of the test</p>
      </article>
    </div>
  );
}
