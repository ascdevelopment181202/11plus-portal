"use client";

import Link from "next/link";
import { useState } from "react";
import { Download, ExternalLink, FileText } from "lucide-react";
import { longDayName, shortDay } from "@/lib/dates";
import { sizeLabel, typeLabel } from "@/lib/files";
import type { FamilyWork } from "@/lib/library";
import type { WorkStatus } from "@/lib/work";

const button = "inline-flex h-11 items-center gap-2 rounded-full px-4 text-[0.92rem] font-semibold";

/** For a worksheet the tutor wants back: the label beside its title, and what the button to its page says. */
const HAND_IN: Record<WorkStatus, { label: string; tone: string; action: string }> = {
  to_do: { label: "To hand in", tone: "bg-[#fff1b8] text-ink", action: "Hand it in" },
  started: { label: "Started", tone: "bg-[#fff1b8] text-ink", action: "Carry on handing in" },
  handed_in: { label: "Handed in", tone: "bg-ink/8 text-ink", action: "See what was handed in" },
  returned: { label: "Marked", tone: "bg-pen-tint text-pen-dark", action: "See your tutor's feedback" },
};

/** The worksheets one child has been given. Opening or downloading one records that it has been seen. */
export function WorkList({ work }: { work: FamilyWork[] }) {
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const markSeen = (id: string) => setSeen((current) => new Set(current).add(id));

  return (
    <ul className="flex flex-col gap-2">
      {work.map((entry) => {
        const isNew = entry.unopened && !seen.has(entry.assignmentId);
        return (
          <li key={entry.assignmentId} className="min-w-0 rounded-(--radius-card) bg-white/55 p-4">
            <div className="flex items-start gap-3.5">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-pen-tint text-pen-dark">
                <FileText aria-hidden="true" className="size-5" strokeWidth={1.9} />
              </span>
              <div className="min-w-0 flex-1">
                <h4 className={`text-[1.05rem] leading-snug break-words ${isNew ? "font-extrabold" : "font-bold"}`}>
                  {entry.title}
                  {isNew ? <span className="ml-2 rounded-full bg-pen px-2 py-0.5 align-middle text-[0.72rem] font-bold text-white">New</span> : null}
                  {entry.work ? <span className={`ml-2 rounded-full px-2 py-0.5 align-middle text-[0.72rem] font-bold ${HAND_IN[entry.work.status].tone}`}>{HAND_IN[entry.work.status].label}</span> : null}
                </h4>
                <p className="text-[0.88rem] text-ink-soft">
                  Given {shortDay(entry.availableOn)}
                  {entry.occurrences > 1 ? ` · ${entry.occurrence} of ${entry.occurrences}` : ""} · {typeLabel(entry.fileName)}, {sizeLabel(entry.sizeBytes)}
                </p>
                {entry.work?.status === "returned" && entry.work.score !== null ? (
                  <p className="mt-0.5 text-[0.92rem] font-semibold text-pen-dark">
                    {entry.work.score} out of {entry.work.outOf}
                  </p>
                ) : null}
                {entry.dueOn && (!entry.work || entry.work.status === "to_do" || entry.work.status === "started") ? (
                  <p className="mt-0.5 text-[0.92rem] font-semibold">
                    {entry.work ? "To hand in by" : "To finish by"} {longDayName(entry.dueOn)}
                  </p>
                ) : null}
                {entry.note ? <p className="mt-1.5 text-[0.98rem] break-words whitespace-pre-line">{entry.note}</p> : null}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={`/files/${entry.assignmentId}`} target="_blank" rel="noreferrer" onClick={() => markSeen(entry.assignmentId)} className={`${button} bg-pen text-white hover:bg-pen-dark`} aria-label={`Open ${entry.title} to read or print`}>
                <ExternalLink aria-hidden="true" className="size-4.5" />
                Open to read or print
              </a>
              <a href={`/files/${entry.assignmentId}?download=1`} onClick={() => markSeen(entry.assignmentId)} className={`${button} border border-hairline bg-white/70 hover:bg-white`} aria-label={`Download ${entry.title}`}>
                <Download aria-hidden="true" className="size-4.5" />
                Download
              </a>
              {entry.work ? (
                <Link
                  href={`/home/work/${entry.assignmentId}`}
                  className={`${button} ${entry.work.status === "handed_in" ? "border border-hairline bg-white/70 hover:bg-white" : "border border-pen/40 bg-pen-tint text-pen-dark hover:bg-white"}`}
                  aria-label={`${HAND_IN[entry.work.status].action}: ${entry.title}`}
                >
                  {HAND_IN[entry.work.status].action}
                </Link>
              ) : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
