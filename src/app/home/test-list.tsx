import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { longDayName } from "@/lib/dates";
import type { FamilyTest } from "@/lib/sittings";

const STATUS: Record<FamilyTest["status"], { label: string; tone: string; action: string }> = {
  not_started: { label: "To do", tone: "bg-pen text-white", action: "Open" },
  in_progress: { label: "Started", tone: "bg-[#fff1b8] text-ink", action: "Carry on" },
  handed_in: { label: "Handed in", tone: "bg-ink/8 text-ink", action: "View" },
  marked: { label: "Marked", tone: "bg-pen-tint text-pen-dark", action: "See the result" },
};

/** The mock tests one child has been given, and where each has got to. */
export function TestList({ tests }: { tests: FamilyTest[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {tests.map((test) => {
        const status = STATUS[test.status];
        return (
          <li key={test.assignmentId} className="min-w-0 rounded-(--radius-card) bg-white/55 p-4">
            <div className="flex items-start gap-3.5">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[#e3ebff] text-[#3d55b5]">
                <ClipboardCheck aria-hidden="true" className="size-5" strokeWidth={1.9} />
              </span>
              <div className="min-w-0 flex-1">
                <h4 className="text-[1.05rem] leading-snug font-bold break-words">
                  {test.title}
                  <span className={`ml-2 rounded-full px-2 py-0.5 align-middle text-[0.72rem] font-bold ${status.tone}`}>{status.label}</span>
                </h4>
                <p className="text-[0.88rem] text-ink-soft">
                  {test.minutes} minutes
                  {test.status === "marked" && test.score !== null ? ` · ${test.score} out of ${test.outOf}` : ""}
                </p>
                {test.dueOn && (test.status === "not_started" || test.status === "in_progress") ? <p className="mt-0.5 text-[0.92rem] font-semibold">To sit by {longDayName(test.dueOn)}</p> : null}
                {test.note && test.status === "not_started" ? <p className="mt-1.5 text-[0.98rem] break-words whitespace-pre-line">{test.note}</p> : null}
              </div>
            </div>
            <div className="mt-3">
              <Link
                href={`/home/tests/${test.assignmentId}`}
                className={`inline-flex h-11 items-center rounded-full px-5 text-[0.92rem] font-semibold ${test.status === "handed_in" ? "border border-hairline bg-white/70 hover:bg-white" : "bg-pen text-white hover:bg-pen-dark"}`}
                aria-label={`${status.action}: ${test.title}`}
              >
                {status.action}
              </Link>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
