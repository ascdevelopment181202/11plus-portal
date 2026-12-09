"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, CircleDot, Copy, Eye, PenLine, Plus, Trash2, Type } from "lucide-react";
import { problemsWith, type Question, type QuestionKind, type TestStatus } from "@/lib/test-rules";
import { saveTest, type ActionResult } from "../actions";

type Draft = { id: string; title: string; instructions: string; minutes: number; status: TestStatus; allowOnScreen: boolean; questions: Question[] };

const KIND_LABELS: Record<QuestionKind, string> = { choice: "Multiple choice", short: "Short answer", written: "Written answer" };
const KIND_HELP: Record<QuestionKind, string> = {
  choice: "The student picks one. Marked automatically.",
  short: "The student types a word or number. Marked automatically against the answers you accept.",
  written: "The student writes a longer answer. You mark it yourself.",
};
const tool = "inline-flex size-10 items-center justify-center rounded-full text-ink-soft hover:bg-white hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent";

const blank = (kind: QuestionKind): Question => ({
  id: crypto.randomUUID(),
  kind,
  prompt: "",
  options: kind === "choice" ? ["", "", "", ""] : [],
  correct: null,
  accepted: [],
  markScheme: "",
  marks: 1,
});

/** Write a test: its details, its questions in order, the answers and the marking notes. */
export function TestEditor({ test, givenTo }: { test: Draft; givenTo: number }) {
  const [title, setTitle] = useState(test.title === "Untitled test" ? "" : test.title);
  const [instructions, setInstructions] = useState(test.instructions);
  const [minutes, setMinutes] = useState<number>(test.minutes);
  const [allowOnScreen, setAllowOnScreen] = useState(test.allowOnScreen);
  const [questions, setQuestions] = useState<Question[]>(test.questions);
  const [status, setStatus] = useState<TestStatus>(test.status);
  const [dirty, setDirty] = useState(false);
  const [result, setResult] = useState<ActionResult>({});
  const [saving, startSaving] = useTransition();

  const problems = useMemo(() => problemsWith({ title, questions }), [title, questions]);
  const total = questions.reduce((sum, question) => sum + (question.marks || 0), 0);

  // Warn before leaving with changes that have not been saved.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const touch = () => {
    setDirty(true);
    setResult({});
  };
  const change = (id: string, patch: Partial<Question>) => {
    setQuestions((current) => current.map((question) => (question.id === id ? { ...question, ...patch } : question)));
    touch();
  };
  const add = (kind: QuestionKind) => {
    setQuestions((current) => [...current, blank(kind)]);
    touch();
  };
  const move = (index: number, by: number) => {
    setQuestions((current) => {
      const next = [...current];
      const [question] = next.splice(index, 1);
      next.splice(index + by, 0, question);
      return next;
    });
    touch();
  };

  function save(ready: boolean) {
    startSaving(async () => {
      const saved = await saveTest(test.id, { title, instructions, minutes, allowOnScreen, questions, ready });
      setResult(saved);
      if (!saved.error) {
        setDirty(false);
        setStatus(ready ? "ready" : "draft");
      }
    });
  }

  return (
    <div className="grid grid-cols-1 gap-5 pb-28">
      <section aria-label="About this test" className="glass rounded-(--radius-panel) p-5 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
          <div>
            <label htmlFor="test-title" className="mb-1.5 block font-semibold">Title</label>
            <input id="test-title" value={title} maxLength={120} placeholder="For example: Maths mock test 1" onChange={(e) => { setTitle(e.target.value); touch(); }} className="field w-full text-[1.1rem] font-bold" />
          </div>
          <div>
            <label htmlFor="test-minutes" className="mb-1.5 block font-semibold">Time allowed (minutes)</label>
            <input id="test-minutes" type="number" inputMode="numeric" min={1} max={240} value={Number.isNaN(minutes) ? "" : minutes} onChange={(e) => { setMinutes(e.target.valueAsNumber); touch(); }} className="field w-full" />
          </div>
        </div>
        <label htmlFor="test-instructions" className="mt-4 mb-1.5 block font-semibold">Instructions for the student (optional)</label>
        <textarea id="test-instructions" rows={3} maxLength={2000} value={instructions} placeholder="For example: Answer every question. You may use rough paper. No calculators." onChange={(e) => { setInstructions(e.target.value); touch(); }} className="field h-auto! w-full py-3! leading-relaxed" />

        <fieldset className="mt-4">
          <legend className="mb-1.5 font-semibold">How students sit it</legend>
          <p className="rounded-(--radius-control) bg-white/55 px-4 py-3 text-[0.97rem]">
            <span className="font-semibold">On paper, always.</span> The family prints the test and an answer sheet, the student writes by hand, and the parent uploads a photo of the answer sheet for you to mark.
          </p>
          <label className="mt-2 flex cursor-pointer items-start gap-3 rounded-(--radius-control) border border-hairline bg-white/70 px-4 py-3 has-checked:border-pen has-checked:bg-pen-tint">
            <input type="checkbox" checked={allowOnScreen} onChange={(e) => { setAllowOnScreen(e.target.checked); touch(); }} className="mt-0.5 size-5 shrink-0 accent-(--color-pen)" />
            <span>
              <span className="block font-semibold">Also allow sitting on screen</span>
              <span className="block text-[0.9rem] text-ink-soft">The student can then choose paper or screen. On screen, the clock is enforced and multiple choice and short answers are marked automatically.</span>
            </span>
          </label>
        </fieldset>
      </section>

      {questions.map((question, index) => (
        <section key={question.id} aria-label={`Question ${index + 1}`} className="glass rounded-(--radius-panel) p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h2 className="mr-auto text-[1.2rem]">Question {index + 1}</h2>
            <label className="sr-only" htmlFor={`kind-${question.id}`}>Kind of question {index + 1}</label>
            <select
              id={`kind-${question.id}`}
              value={question.kind}
              onChange={(e) => {
                const kind = e.target.value as QuestionKind;
                change(question.id, { kind, options: kind === "choice" ? (question.options.length >= 2 ? question.options : ["", "", "", ""]) : [], correct: kind === "choice" ? question.correct : null, accepted: kind === "short" ? question.accepted : [] });
              }}
              className="field h-10! w-44! text-[0.92rem]"
            >
              {(Object.keys(KIND_LABELS) as QuestionKind[]).map((kind) => (
                <option key={kind} value={kind}>{KIND_LABELS[kind]}</option>
              ))}
            </select>
            <label className="flex items-center gap-2 text-[0.92rem] font-semibold">
              Marks
              <input type="number" inputMode="numeric" min={1} max={50} value={Number.isNaN(question.marks) ? "" : question.marks} aria-label={`Marks for question ${index + 1}`} onChange={(e) => change(question.id, { marks: e.target.valueAsNumber })} className="field h-10! w-18! px-2! text-center" />
            </label>
            <div className="flex items-center">
              <button type="button" className={tool} disabled={index === 0} onClick={() => move(index, -1)} aria-label={`Move question ${index + 1} up`}><ArrowUp aria-hidden="true" className="size-4.5" /></button>
              <button type="button" className={tool} disabled={index === questions.length - 1} onClick={() => move(index, 1)} aria-label={`Move question ${index + 1} down`}><ArrowDown aria-hidden="true" className="size-4.5" /></button>
              <button
                type="button"
                className={tool}
                aria-label={`Make a copy of question ${index + 1}`}
                onClick={() => {
                  setQuestions((current) => [...current.slice(0, index + 1), { ...question, id: crypto.randomUUID(), options: [...question.options], accepted: [...question.accepted] }, ...current.slice(index + 1)]);
                  touch();
                }}
              >
                <Copy aria-hidden="true" className="size-4.5" />
              </button>
              <button type="button" className={`${tool} hover:text-alert`} aria-label={`Remove question ${index + 1}`} onClick={() => { setQuestions((current) => current.filter((other) => other.id !== question.id)); touch(); }}><Trash2 aria-hidden="true" className="size-4.5" /></button>
            </div>
          </div>
          <p className="mt-1 text-[0.88rem] text-ink-soft">{KIND_HELP[question.kind]}</p>

          <label htmlFor={`prompt-${question.id}`} className="mt-4 mb-1.5 block font-semibold">The question</label>
          <textarea id={`prompt-${question.id}`} rows={3} maxLength={4000} value={question.prompt} onChange={(e) => change(question.id, { prompt: e.target.value })} className="field h-auto! w-full py-3! leading-relaxed" />

          {question.kind === "choice" ? (
            <fieldset className="mt-4">
              <legend className="mb-1.5 font-semibold">Choices. Tick the correct one.</legend>
              <ul className="grid gap-2">
                {question.options.map((option, optionIndex) => (
                  <li key={optionIndex} className="flex items-center gap-2.5">
                    <input type="radio" name={`correct-${question.id}`} checked={question.correct === optionIndex} onChange={() => change(question.id, { correct: optionIndex })} aria-label={`Choice ${String.fromCharCode(65 + optionIndex)} is correct`} className="size-5 shrink-0 accent-(--color-pen)" />
                    <span aria-hidden="true" className="w-5 shrink-0 text-center font-bold text-ink-soft">{String.fromCharCode(65 + optionIndex)}</span>
                    <input value={option} maxLength={300} aria-label={`Question ${index + 1}, choice ${String.fromCharCode(65 + optionIndex)}`} onChange={(e) => change(question.id, { options: question.options.map((other, at) => (at === optionIndex ? e.target.value : other)) })} className={`field h-11! min-w-0 flex-1 ${question.correct === optionIndex ? "border-pen! bg-pen-tint!" : ""}`} />
                    <button
                      type="button"
                      className={tool}
                      disabled={question.options.length <= 2}
                      aria-label={`Remove choice ${String.fromCharCode(65 + optionIndex)}`}
                      onClick={() => change(question.id, { options: question.options.filter((_, at) => at !== optionIndex), correct: question.correct === null ? null : question.correct === optionIndex ? null : question.correct > optionIndex ? question.correct - 1 : question.correct })}
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </button>
                  </li>
                ))}
              </ul>
              {question.options.length < 6 ? (
                <button type="button" onClick={() => change(question.id, { options: [...question.options, ""] })} className="mt-2 inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[0.9rem] font-semibold text-pen-dark hover:bg-white/70">
                  <Plus aria-hidden="true" className="size-4" />
                  Add a choice
                </button>
              ) : null}
            </fieldset>
          ) : null}

          {question.kind === "short" ? (
            <div className="mt-4">
              <label htmlFor={`accepted-${question.id}`} className="mb-1.5 block font-semibold">Answers you accept, one on each line</label>
              <textarea id={`accepted-${question.id}`} rows={2} value={question.accepted.join("\n")} placeholder={"3/4\n0.75"} onChange={(e) => change(question.id, { accepted: e.target.value.split("\n") })} className="field h-auto! w-full py-3! leading-relaxed" />
              <p className="mt-1 text-[0.86rem] text-ink-soft">Capital letters and extra spaces are ignored when marking.</p>
            </div>
          ) : null}

          <label htmlFor={`scheme-${question.id}`} className="mt-4 mb-1.5 block font-semibold">{question.kind === "written" ? "Marking notes" : "Explanation (optional)"}</label>
          <textarea id={`scheme-${question.id}`} rows={2} maxLength={4000} value={question.markScheme} placeholder={question.kind === "written" ? "What a full-mark answer includes." : "How to work it out."} onChange={(e) => change(question.id, { markScheme: e.target.value })} className="field h-auto! w-full py-3! leading-relaxed" />
          <p className="mt-1 text-[0.86rem] text-ink-soft">Only you see this while writing and marking. The student sees it in review, after the test.</p>
        </section>
      ))}

      <section aria-label="Add a question" className="glass rounded-(--radius-panel) border-2 border-dashed border-ink/15 p-5">
        <p className="font-bold">Add a question</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {([["choice", CircleDot], ["short", Type], ["written", PenLine]] as const).map(([kind, Icon]) => (
            <button key={kind} type="button" onClick={() => add(kind)} className="inline-flex h-12 items-center gap-2 rounded-(--radius-control) border border-hairline bg-white/75 px-4 font-semibold hover:bg-white">
              <Icon aria-hidden="true" className="size-5 text-pen-dark" />
              {KIND_LABELS[kind]}
            </button>
          ))}
        </div>
      </section>

      {problems.length > 0 && questions.length > 0 ? (
        <section aria-label="Before it can be given out" className="rounded-(--radius-panel) bg-[#fff6d6] p-5">
          <p className="font-bold">Before this test can be given out</p>
          <ul className="mt-1.5 list-disc pl-5">
            {problems.slice(0, 8).map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
            {problems.length > 8 ? <li>and {problems.length - 8} more.</li> : null}
          </ul>
        </section>
      ) : null}

      <div role="region" aria-label="Save" className="glass-strong fixed inset-x-3 bottom-24 z-10 mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 rounded-(--radius-panel) px-5 py-3 lg:bottom-5 lg:left-[20rem]">
        <div className="mr-auto min-w-0">
          <p className="font-bold">
            {questions.length} {questions.length === 1 ? "question" : "questions"} · {total} {total === 1 ? "mark" : "marks"} · {Number.isNaN(minutes) ? "?" : minutes} min
          </p>
          <p role="status" className={`text-[0.9rem] ${result.error ? "font-semibold text-alert" : "text-ink-soft"}`}>
            {result.error ?? (dirty ? "You have changes that are not saved yet." : (result.notice ?? (status === "ready" ? `Ready to give out${givenTo > 0 ? `. Given to ${givenTo}.` : "."}` : "Draft. Not visible to anyone else.")))}
          </p>
        </div>
        <Link href={`/tutor/mock-tests/${test.id}/preview`} aria-disabled={dirty} onClick={(event) => dirty && event.preventDefault()} className={`inline-flex h-11 items-center gap-2 rounded-full border border-hairline bg-white/70 px-4 font-semibold ${dirty ? "cursor-not-allowed opacity-50" : "hover:bg-white"}`} title={dirty ? "Save first to preview the latest version" : undefined}>
          <Eye aria-hidden="true" className="size-4.5" />
          Preview
        </Link>
        {status === "ready" ? (
          <>
            <button type="button" disabled={saving} onClick={() => save(false)} className="inline-flex h-11 items-center rounded-full px-3 font-semibold text-ink-soft hover:text-ink disabled:opacity-60">Move back to draft</button>
            <button type="button" disabled={saving || !dirty} onClick={() => save(true)} className="inline-flex h-11 items-center gap-2 rounded-full bg-pen px-5 font-semibold text-white hover:bg-pen-dark disabled:opacity-60">{saving ? "Saving" : "Save changes"}</button>
          </>
        ) : (
          <>
            <button type="button" disabled={saving} onClick={() => save(false)} className="inline-flex h-11 items-center rounded-full border border-hairline bg-white/70 px-4 font-semibold hover:bg-white disabled:opacity-60">{saving ? "Saving" : "Save draft"}</button>
            <button type="button" disabled={saving || problems.length > 0} onClick={() => save(true)} className="inline-flex h-11 items-center gap-2 rounded-full bg-pen px-5 font-semibold text-white hover:bg-pen-dark disabled:opacity-50" title={problems.length > 0 ? "Finish the points listed above first" : undefined}>
              <CheckCircle2 aria-hidden="true" className="size-4.5" />
              Save and mark as ready
            </button>
          </>
        )}
      </div>
    </div>
  );
}
