"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import type { QuestionKind } from "@/lib/test-rules";
import { handIn, saveAnswer } from "../actions";

type Q = { id: string; kind: QuestionKind; prompt: string; options: string[]; marks: number; choice: number | null; answer: string };

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * Sitting a test on screen, against the clock. Every answer is saved as it is given, so a
 * closed tab or a flat battery loses nothing. The clock is the server's: it started when
 * the test was started and cannot be paused, and answers are refused once time is up.
 */
export function ScreenSitting({ assignmentId, attemptId, endsAt, instructions, questions }: { assignmentId: string; attemptId: string; endsAt: string; instructions: string; questions: Q[] }) {
  const [answers, setAnswers] = useState(() => Object.fromEntries(questions.map((question) => [question.id, { choice: question.choice, answer: question.answer }])));
  const [left, setLeft] = useState<number | null>(null);
  const [state, setState] = useState<"saved" | "saving" | "failed">("saved");
  const [confirming, setConfirming] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const pending = useRef(0);
  const waiting = useRef(new Set<string>());
  const done = useRef(false);

  // When time runs out the test hands itself in.
  useEffect(() => {
    const tick = () => {
      const seconds = Math.max(0, Math.round((Date.parse(endsAt) - Date.now()) / 1000));
      setLeft(seconds);
      if (seconds === 0 && !done.current) {
        done.current = true;
        form.current?.requestSubmit();
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [endsAt]);

  const store = useCallback(
    async (questionId: string, value: { choice: number | null; answer: string }) => {
      pending.current += 1;
      setState("saving");
      const result = await saveAnswer(attemptId, questionId, value);
      pending.current -= 1;
      if (!result.saved) setState("failed");
      else if (pending.current === 0 && waiting.current.size === 0) setState("saved");
    },
    [attemptId],
  );

  function change(questionId: string, value: { choice: number | null; answer: string }, wait: number) {
    setAnswers((current) => ({ ...current, [questionId]: value }));
    clearTimeout(timers.current[questionId]);
    setState("saving"); // from the first keystroke, so "saved" is never shown while an answer is still waiting to go
    waiting.current.add(questionId);
    timers.current[questionId] = setTimeout(() => {
      waiting.current.delete(questionId);
      void store(questionId, value);
    }, wait);
  }

  const answered = questions.filter((question) => (question.kind === "choice" ? answers[question.id].choice !== null : answers[question.id].answer.trim() !== "")).length;
  const low = left !== null && left <= 120;

  return (
    <>
      <div role="timer" aria-live="off" className={`glass-strong sticky top-3 z-10 flex items-center gap-4 rounded-full py-2 pr-5 pl-3 ${low ? "outline-2 outline-alert" : ""}`}>
        <span className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-[1.15rem] font-bold tabular-nums ${low ? "bg-alert text-white" : "bg-ink text-white"}`}>
          <Clock aria-hidden="true" className="size-5" />
          {left === null ? "…" : clock(left)}
        </span>
        <span className="text-[0.95rem] font-semibold">
          {answered} of {questions.length} answered
        </span>
        <span role="status" className={`ml-auto text-[0.88rem] ${state === "failed" ? "font-semibold text-alert" : "text-ink-soft"}`}>
          {state === "saved" ? "All answers saved" : state === "saving" ? "Saving" : "Not saved. Check your connection."}
        </span>
      </div>

      <section aria-label="The test" className="glass mt-4 rounded-(--radius-panel) p-5 sm:p-7">
        {instructions ? <p className="mb-6 rounded-(--radius-card) bg-white/60 px-4 py-3 whitespace-pre-line">{instructions}</p> : null}
        <ol className="grid gap-8">
          {questions.map((question, index) => {
            const value = answers[question.id];
            return (
              <li key={question.id}>
                <div className="flex items-start gap-3">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-pen-tint font-bold text-pen-dark">{index + 1}</span>
                  <p id={`q-${question.id}`} className="min-w-0 flex-1 pt-1 text-[1.1rem] leading-relaxed break-words whitespace-pre-line">{question.prompt}</p>
                  <span className="shrink-0 pt-1.5 text-[0.88rem] font-semibold text-ink-soft">
                    {question.marks} {question.marks === 1 ? "mark" : "marks"}
                  </span>
                </div>
                <div className="mt-3 sm:pl-12">
                  {question.kind === "choice" ? (
                    <div role="radiogroup" aria-labelledby={`q-${question.id}`} className="grid gap-2 sm:grid-cols-2">
                      {question.options.map((option, optionIndex) => (
                        <label key={optionIndex} className="flex min-h-13 cursor-pointer items-center gap-3 rounded-(--radius-control) border border-hairline bg-white/70 px-4 py-2.5 has-checked:border-pen has-checked:bg-pen-tint has-checked:font-semibold">
                          <input type="radio" name={`choice-${question.id}`} checked={value.choice === optionIndex} onChange={() => change(question.id, { choice: optionIndex, answer: "" }, 0)} className="size-5 shrink-0 accent-(--color-pen)" />
                          <span aria-hidden="true" className="font-bold text-ink-soft">{String.fromCharCode(65 + optionIndex)}</span>
                          <span className="min-w-0 break-words">{option}</span>
                        </label>
                      ))}
                    </div>
                  ) : question.kind === "short" ? (
                    <input value={value.answer} maxLength={200} autoComplete="off" aria-labelledby={`q-${question.id}`} onChange={(event) => change(question.id, { choice: null, answer: event.target.value }, 600)} className="field w-full max-w-sm" />
                  ) : (
                    <textarea value={value.answer} rows={5} maxLength={4000} aria-labelledby={`q-${question.id}`} onChange={(event) => change(question.id, { choice: null, answer: event.target.value }, 800)} className="field h-auto! w-full py-3! leading-relaxed" />
                  )}
                </div>
              </li>
            );
          })}
        </ol>

        <form ref={form} action={handIn} className="mt-8 border-t border-hairline pt-5">
          <input type="hidden" name="attemptId" value={attemptId} />
          <input type="hidden" name="assignmentId" value={assignmentId} />
          {!confirming ? (
            <button type="button" onClick={() => setConfirming(true)} className="inline-flex h-13 items-center rounded-(--radius-control) bg-pen px-6 text-[1.02rem] font-semibold text-white hover:bg-pen-dark">
              Hand in
            </button>
          ) : (
            <div role="group" aria-label="Hand in?" className="flex flex-wrap items-center gap-3 rounded-(--radius-control) bg-white/80 p-3 pl-4">
              <p className="font-semibold">
                {answered < questions.length ? `${questions.length - answered} ${questions.length - answered === 1 ? "question has" : "questions have"} no answer. ` : ""}
                Hand in now? You cannot change it afterwards.
              </p>
              <button type="submit" disabled={state === "saving"} className="inline-flex h-11 items-center rounded-full bg-pen px-5 font-semibold text-white hover:bg-pen-dark disabled:opacity-60">
                Yes, hand it in
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="inline-flex h-11 items-center rounded-full border border-hairline bg-white px-4 font-semibold text-ink-soft hover:text-ink">
                Keep going
              </button>
            </div>
          )}
        </form>
      </section>
    </>
  );
}
