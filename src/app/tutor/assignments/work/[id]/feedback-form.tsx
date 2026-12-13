"use client";

import { useActionState, useState } from "react";
import { CheckCheck, Send } from "lucide-react";
import { stampUK } from "@/lib/dates";
import { saveFeedback, type ActionResult } from "../../actions";

/** The tutor's mark (optional) and written feedback for one piece of handed-in work. */
export function FeedbackForm({ submissionId, firstName, score, outOf, comment, returnedAt }: { submissionId: string; firstName: string; score: number | null; outOf: number | null; comment: string; returnedAt: string | null }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(saveFeedback, {});
  // Held here so that what she has typed stays in place if the save is refused.
  const [values, setValues] = useState({ score: score === null ? "" : String(score), outOf: outOf === null ? "" : String(outOf), comment });
  const set = (name: keyof typeof values) => (event: { target: { value: string } }) => setValues((current) => ({ ...current, [name]: event.target.value }));
  const number = "field w-24! text-center text-[1.15rem] font-bold tabular-nums";

  return (
    <form action={action} aria-labelledby="feedback-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
      <input type="hidden" name="submissionId" value={submissionId} />
      <h2 id="feedback-heading" className="text-[1.2rem]">Your feedback</h2>
      {returnedAt ? (
        <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-pen-tint px-3.5 py-1.5 text-[0.9rem] font-bold text-pen-dark">
          <CheckCheck aria-hidden="true" className="size-4.5" />
          Returned to the family {stampUK(returnedAt)}
        </p>
      ) : (
        <p className="mt-1 text-[0.95rem] text-ink-soft">The family sees none of this until you return it.</p>
      )}

      <fieldset className="mt-5">
        <legend className="mb-1.5 font-semibold">Mark (optional)</legend>
        <div className="flex flex-wrap items-center gap-2.5">
          <input name="score" type="number" inputMode="numeric" min={0} max={1000} value={values.score} onChange={set("score")} aria-label="Mark" className={number} />
          <span className="font-semibold text-ink-soft">out of</span>
          <input name="outOf" type="number" inputMode="numeric" min={1} max={1000} value={values.outOf} onChange={set("outOf")} aria-label="Out of" className={number} />
        </div>
      </fieldset>

      <label htmlFor="comment" className="mt-5 mb-1.5 block font-semibold">Written feedback for {firstName}</label>
      <textarea id="comment" name="comment" rows={7} maxLength={4000} value={values.comment} onChange={set("comment")} placeholder="For example: Lovely clear working on questions 1 to 6. Have another look at 7 and 9: remember to line up the decimal points." className="field h-auto! w-full py-3! leading-relaxed" />

      {state.error ? (
        <p role="alert" className="mt-4 rounded-(--radius-control) border border-alert/25 bg-alert-tint px-4 py-3 text-[0.95rem] text-alert">{state.error}</p>
      ) : null}
      {state.notice ? <p role="status" className="mt-4 rounded-(--radius-control) bg-pen-tint px-4 py-3 text-[0.95rem] font-semibold text-pen-dark">{state.notice}</p> : null}

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        {returnedAt ? (
          <button type="submit" name="intent" value="save" disabled={pending} className="inline-flex h-13 items-center gap-2 rounded-(--radius-control) bg-pen px-6 text-[1.02rem] font-semibold text-white hover:bg-pen-dark disabled:opacity-60">
            {pending ? "Saving" : "Save changes"}
          </button>
        ) : (
          <>
            <button type="submit" name="intent" value="return" disabled={pending} className="inline-flex h-13 items-center gap-2 rounded-(--radius-control) bg-linear-to-b from-[#12917c] to-pen px-6 text-[1.02rem] font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_10px_22px_-10px_rgb(11_122_104/0.75)] hover:from-pen hover:to-pen-dark disabled:opacity-60">
              <Send aria-hidden="true" className="size-5" />
              {pending ? "Saving" : "Return to the family"}
            </button>
            <button type="submit" name="intent" value="save" disabled={pending} className="inline-flex h-13 items-center rounded-(--radius-control) border border-hairline bg-white/70 px-5 font-semibold hover:bg-white disabled:opacity-60">
              Save, do not return yet
            </button>
          </>
        )}
      </div>
    </form>
  );
}
