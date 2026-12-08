import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, Clock } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { getTest } from "@/lib/tests";

export const metadata: Metadata = { title: "Preview test" };

/** The test as a student will see it, with the option to show the answers and marking notes. */
export default async function PreviewPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ answers?: string }> }) {
  const [{ id }, { answers }] = await Promise.all([params, searchParams]);
  const test = await getTest(id);
  if (!test) notFound();
  const showAnswers = answers === "1";
  const total = test.questions.reduce((sum, question) => sum + question.marks, 0);
  const tab = (active: boolean) => `inline-flex h-11 items-center rounded-full px-5 font-semibold whitespace-nowrap ${active ? "bg-white text-pen-dark shadow-[0_1px_2px_rgb(19_28_51/0.06),0_10px_20px_-12px_rgb(19_28_51/0.35)]" : "text-ink-soft hover:bg-white/55 hover:text-ink"}`;

  return (
    <>
      <BackLink href={`/tutor/mock-tests/${test.id}`}>Edit this test</BackLink>
      <div>
      <nav aria-label="Preview" className="glass mb-5 inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1.5">
        <Link href={`/tutor/mock-tests/${test.id}/preview`} aria-current={showAnswers ? undefined : "page"} className={tab(!showAnswers)}>
          As the student sees it
        </Link>
        <Link href={`/tutor/mock-tests/${test.id}/preview?answers=1`} aria-current={showAnswers ? "page" : undefined} className={tab(showAnswers)}>
          With answers
        </Link>
      </nav>
      </div>

      <article className="glass rounded-(--radius-panel) p-5 sm:p-7">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
          <div className="min-w-0">
            <h1 className="text-[1.9rem] break-words sm:text-[2.2rem]">{test.title}</h1>
            <p className="mt-1 text-ink-soft">
              {test.questions.length} {test.questions.length === 1 ? "question" : "questions"} · {total} {total === 1 ? "mark" : "marks"}
            </p>
          </div>
          <p className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2 text-[1.05rem] font-bold text-white tabular-nums" aria-label={`Time allowed: ${test.minutes} minutes`}>
            <Clock aria-hidden="true" className="size-5" />
            {test.minutes}:00
          </p>
        </header>
        {test.instructions ? <p className="mt-5 max-w-[68ch] rounded-(--radius-card) bg-white/60 px-4 py-3 whitespace-pre-line">{test.instructions}</p> : null}

        {test.questions.length === 0 ? <p className="mt-6 text-ink-soft">This test has no questions yet.</p> : null}
        <ol className="mt-6 grid gap-7">
          {test.questions.map((question, index) => (
            <li key={question.id} className="grid gap-3">
              <div className="flex items-start gap-3">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-pen-tint font-bold text-pen-dark">{index + 1}</span>
                <p className="min-w-0 flex-1 pt-1 text-[1.08rem] leading-relaxed break-words whitespace-pre-line">{question.prompt}</p>
                <span className="shrink-0 pt-1.5 text-[0.88rem] font-semibold text-ink-soft">
                  {question.marks} {question.marks === 1 ? "mark" : "marks"}
                </span>
              </div>
              <div className="pl-12">
                {question.kind === "choice" ? (
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {question.options.map((option, optionIndex) => {
                      const right = showAnswers && question.correct === optionIndex;
                      return (
                        <li key={optionIndex} className={`flex items-center gap-3 rounded-(--radius-control) border px-4 py-3 ${right ? "border-pen bg-pen-tint font-semibold" : "border-hairline bg-white/70"}`}>
                          <span aria-hidden="true" className="font-bold text-ink-soft">{String.fromCharCode(65 + optionIndex)}</span>
                          <span className="min-w-0 flex-1 break-words">{option}</span>
                          {right ? <Check aria-label="Correct answer" className="size-5 shrink-0 text-pen-dark" /> : null}
                        </li>
                      );
                    })}
                  </ul>
                ) : question.kind === "short" ? (
                  <div aria-hidden="true" className="h-12 max-w-sm rounded-(--radius-control) border border-hairline bg-white/70" />
                ) : (
                  <div aria-hidden="true" className="h-28 rounded-(--radius-control) border border-hairline bg-white/70" />
                )}
                {showAnswers && question.kind === "short" ? (
                  <p className="mt-2 font-semibold text-pen-dark">Accepted: {question.accepted.join(" or ")}</p>
                ) : null}
                {showAnswers && question.markScheme ? (
                  <p className="mt-2 rounded-(--radius-card) bg-[#fff6d6] px-4 py-3 text-[0.97rem] whitespace-pre-line">
                    <span className="font-bold">{question.kind === "written" ? "Marking notes: " : "Explanation: "}</span>
                    {question.markScheme}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </article>
    </>
  );
}
