"use client";

import { useState, useTransition } from "react";
import { Check, FileText, Zap } from "lucide-react";
import type { SheetPhoto, SittingMode, SittingQuestion } from "@/lib/sittings";
import { saveMarking, type ActionResult } from "../../actions";

type Mark = { awarded: number | null; comment: string };

/**
 * Marking one sitting. For a paper test the photos of the answer sheet sit beside the
 * questions with the correct answers, and each question is one press: right or wrong.
 */
export function MarkingForm({ attemptId, mode, released, feedback: initialFeedback, photos, questions }: { attemptId: string; mode: SittingMode; released: boolean; feedback: string; photos: SheetPhoto[]; questions: SittingQuestion[] }) {
  const [marks, setMarks] = useState<Record<string, Mark>>(() => Object.fromEntries(questions.map((question) => [question.id, { awarded: question.awarded, comment: question.comment }])));
  const [feedback, setFeedback] = useState(initialFeedback);
  const [isReleased, setIsReleased] = useState(released);
  const [dirty, setDirty] = useState(false);
  const [result, setResult] = useState<ActionResult>({});
  const [saving, startSaving] = useTransition();

  const set = (id: string, patch: Partial<Mark>) => {
    setMarks((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
    setDirty(true);
    setResult({});
  };
  const done = questions.filter((question) => marks[question.id].awarded !== null && !Number.isNaN(marks[question.id].awarded)).length;
  const score = questions.reduce((sum, question) => sum + (marks[question.id].awarded || 0), 0);
  const outOf = questions.reduce((sum, question) => sum + question.marks, 0);

  function save(release: boolean) {
    startSaving(async () => {
      const saved = await saveMarking(attemptId, { marks: questions.map((question) => ({ questionId: question.id, awarded: marks[question.id].awarded, comment: marks[question.id].comment })), feedback, release });
      setResult(saved);
      if (!saved.error) {
        setDirty(false);
        setIsReleased(release);
      }
    });
  }

  const pill = "inline-flex h-11 min-w-11 items-center justify-center rounded-full border px-3.5 font-bold tabular-nums transition-colors";

  return (
    <div className={`grid grid-cols-1 gap-5 ${photos.length > 0 ? "xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-start" : ""}`}>
      {photos.length > 0 ? (
        <section aria-labelledby="sheet-heading" className="glass rounded-(--radius-panel) p-4 xl:sticky xl:top-5 xl:max-h-[calc(100vh-2.5rem)] xl:overflow-y-auto">
          <h2 id="sheet-heading" className="px-1 pb-3 text-[1.2rem]">
            The answer sheet <span className="ml-1 text-[0.95rem] font-semibold text-ink-soft">{photos.length} {photos.length === 1 ? "page" : "pages"}</span>
          </h2>
          <ul className="grid gap-3">
            {photos.map((photo, index) => (
              <li key={photo.id}>
                {photo.isImage ? (
                  <a href={`/files/sheet/${photo.id}`} target="_blank" rel="noreferrer" aria-label={`Open page ${index + 1} full size`}>
                    {/* A private, signed-in address: the image optimiser must not fetch or cache it. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/files/sheet/${photo.id}`} alt={`Answer sheet, page ${index + 1}`} className="w-full rounded-(--radius-card) border border-hairline bg-white" />
                  </a>
                ) : (
                  <a href={`/files/sheet/${photo.id}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-(--radius-card) bg-white/65 px-4 py-4 font-semibold hover:bg-white">
                    <FileText aria-hidden="true" className="size-5 text-pen-dark" />
                    Open page {index + 1} ({photo.fileName})
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-label="Questions" className="grid gap-3">
        {questions.map((question, index) => {
          const mark = marks[question.id];
          const few = question.marks <= 5;
          return (
            <article key={question.id} aria-label={`Question ${index + 1}`} className="glass rounded-(--radius-panel) p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-pen-tint font-bold text-pen-dark">{index + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[1.02rem] break-words whitespace-pre-line">{question.prompt}</p>
                  <p className="mt-1.5 font-semibold text-pen-dark">
                    {question.kind === "choice"
                      ? question.correct === null
                        ? "No correct answer set"
                        : `Correct: ${String.fromCharCode(65 + question.correct)}. ${question.options[question.correct] ?? ""}`
                      : question.kind === "short"
                        ? `Correct: ${question.accepted.join(" or ")}`
                        : "Written answer: you decide the mark"}
                  </p>
                  {question.markScheme ? <p className="mt-1.5 rounded-[12px] bg-[#fff6d6] px-3.5 py-2 text-[0.94rem] whitespace-pre-line">{question.markScheme}</p> : null}
                  {mode === "screen" ? (
                    <p className="mt-2 rounded-[12px] bg-white/70 px-3.5 py-2.5 text-[0.98rem] whitespace-pre-line">
                      <span className="font-semibold">Their answer: </span>
                      {question.kind === "choice" ? (question.choice === null ? "No answer" : `${String.fromCharCode(65 + question.choice)}. ${question.options[question.choice] ?? ""}`) : question.answer || "No answer"}
                    </p>
                  ) : null}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 sm:pl-12">
                {few ? (
                  <div role="radiogroup" aria-label={`Mark for question ${index + 1}, out of ${question.marks}`} className="flex flex-wrap gap-1.5">
                    {Array.from({ length: question.marks + 1 }, (_, value) => (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={mark.awarded === value}
                        onClick={() => set(question.id, { awarded: value })}
                        className={`${pill} ${mark.awarded === value ? (value === question.marks ? "border-pen bg-pen text-white" : value === 0 ? "border-alert bg-alert text-white" : "border-ink bg-ink text-white") : "border-hairline bg-white/75 hover:bg-white"}`}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                ) : (
                  <input type="number" inputMode="numeric" min={0} max={question.marks} value={mark.awarded === null || Number.isNaN(mark.awarded) ? "" : mark.awarded} aria-label={`Mark for question ${index + 1}, out of ${question.marks}`} onChange={(event) => set(question.id, { awarded: event.target.value === "" ? null : event.target.valueAsNumber })} className="field h-11! w-20! text-center" />
                )}
                <span className="text-[0.92rem] font-semibold text-ink-soft">out of {question.marks}</span>
                {question.autoMarked && mark.awarded === question.awarded ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-ink/8 px-2.5 py-1 text-[0.8rem] font-bold">
                    <Zap aria-hidden="true" className="size-3.5" />
                    Marked automatically
                  </span>
                ) : null}
                <label className="sr-only" htmlFor={`note-${question.id}`}>Note for question {index + 1}</label>
                <input id={`note-${question.id}`} value={mark.comment} maxLength={1000} placeholder="Note for the student (optional)" onChange={(event) => set(question.id, { comment: event.target.value })} className="field h-11! min-w-48 flex-1 text-[0.95rem]" />
              </div>
            </article>
          );
        })}

        <div className="glass rounded-(--radius-panel) p-4 sm:p-5">
          <label htmlFor="overall" className="mb-1.5 block font-semibold">Overall comment for the family (optional)</label>
          <textarea id="overall" rows={3} maxLength={2000} value={feedback} onChange={(event) => { setFeedback(event.target.value); setDirty(true); setResult({}); }} className="field h-auto! w-full py-3! leading-relaxed" />
        </div>
      </section>

      <div role="region" aria-label="Save marking" className="glass-strong fixed inset-x-3 bottom-24 z-10 mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 rounded-(--radius-panel) px-5 py-3 lg:bottom-5 lg:left-[20rem]">
        <div className="mr-auto min-w-0">
          <p className="font-bold tabular-nums">
            {score} out of {outOf} <span className="font-semibold text-ink-soft">· {done} of {questions.length} marked</span>
          </p>
          <p role="status" className={`text-[0.9rem] ${result.error ? "font-semibold text-alert" : "text-ink-soft"}`}>
            {result.error ?? (dirty ? "You have changes that are not saved yet." : (result.notice ?? (isReleased ? "Released. The family can see the result." : "Not released. The family cannot see any marks yet.")))}
          </p>
        </div>
        <button type="button" disabled={saving} onClick={() => save(false)} className="inline-flex h-11 items-center rounded-full border border-hairline bg-white/70 px-4 font-semibold hover:bg-white disabled:opacity-60">
          {isReleased ? "Take the result back" : saving ? "Saving" : "Save, do not release"}
        </button>
        <button type="button" disabled={saving || done < questions.length || (isReleased && !dirty)} onClick={() => save(true)} className="inline-flex h-11 items-center gap-2 rounded-full bg-pen px-5 font-semibold text-white hover:bg-pen-dark disabled:opacity-50" title={done < questions.length ? "Mark every question first" : undefined}>
          <Check aria-hidden="true" className="size-4.5" />
          {isReleased ? "Save and release again" : "Release the result"}
        </button>
      </div>
    </div>
  );
}
