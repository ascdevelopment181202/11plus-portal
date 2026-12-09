"use client";

import { useState } from "react";

/**
 * A button for actions that should not happen by accident. The first press asks
 * the question in place; only the second press submits the surrounding form.
 */
export function ConfirmButton({
  label,
  question,
  confirmLabel,
  tone = "neutral",
}: {
  label: string;
  question: string;
  confirmLabel: string;
  /** "primary" makes the first button the main green button, for the step that finishes something. */
  tone?: "neutral" | "danger" | "primary";
}) {
  const [asking, setAsking] = useState(false);
  const base = "inline-flex h-10 items-center rounded-full px-4 text-[0.9rem] font-semibold transition-colors";

  if (!asking) {
    return (
      <button
        type="button"
        onClick={() => setAsking(true)}
        className={tone === "primary" ? "inline-flex h-12 items-center rounded-(--radius-control) bg-pen px-6 font-semibold text-white hover:bg-pen-dark" : `${base} border border-hairline bg-white/60 text-ink-soft hover:bg-white hover:text-ink`}
      >
        {label}
      </button>
    );
  }
  return (
    <span role="group" aria-label={question} className="inline-flex flex-wrap items-center gap-2 rounded-(--radius-control) bg-white/80 p-2 pl-3.5">
      <span className="text-[0.92rem] font-semibold">{question}</span>
      <button type="submit" className={`${base} ${tone === "danger" ? "bg-alert text-white hover:bg-[#8a1f17]" : "bg-pen text-white hover:bg-pen-dark"}`}>
        {confirmLabel}
      </button>
      <button type="button" onClick={() => setAsking(false)} className={`${base} border border-hairline bg-white text-ink-soft hover:text-ink`}>
        Cancel
      </button>
    </span>
  );
}
