import Link from "next/link";
import { Play, PlayCircle } from "lucide-react";
import { longDayName, shortDay } from "@/lib/dates";
import { durationLabel } from "@/lib/files";
import type { FamilyWork } from "@/lib/library";

/** The videos one child has been given. Each opens in the portal's own player. */
export function VideoList({ videos }: { videos: FamilyWork[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {videos.map((entry) => (
        <li key={entry.assignmentId} className="min-w-0 rounded-(--radius-card) bg-white/55 p-4">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-[#ffe3d4] text-[#b4532a]">
              <PlayCircle aria-hidden="true" className="size-5" strokeWidth={1.9} />
            </span>
            <div className="min-w-0 flex-1">
              <h4 className={`text-[1.05rem] leading-snug break-words ${entry.unopened ? "font-extrabold" : "font-bold"}`}>
                {entry.title}
                {entry.unopened ? <span className="ml-2 rounded-full bg-pen px-2 py-0.5 align-middle text-[0.72rem] font-bold text-white">New</span> : null}
              </h4>
              <p className="text-[0.88rem] text-ink-soft">
                Given {shortDay(entry.availableOn)}
                {entry.occurrences > 1 ? ` · ${entry.occurrence} of ${entry.occurrences}` : ""}
                {entry.durationSeconds ? ` · ${durationLabel(entry.durationSeconds)}` : ""}
              </p>
              {entry.dueOn ? <p className="mt-0.5 text-[0.92rem] font-semibold">To watch by {longDayName(entry.dueOn)}</p> : null}
              {entry.note ? <p className="mt-1.5 text-[0.98rem] break-words whitespace-pre-line">{entry.note}</p> : null}
            </div>
          </div>
          <div className="mt-3">
            <Link href={`/home/watch/${entry.assignmentId}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-pen px-5 text-[0.92rem] font-semibold text-white hover:bg-pen-dark" aria-label={`Watch ${entry.title}`}>
              <Play aria-hidden="true" className="size-4.5" />
              Watch
            </Link>
          </div>
        </li>
      ))}
    </ul>
  );
}
