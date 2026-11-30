/**
 * Faint, wordless sketches shown above the empty message in each section.
 * They are decoration only and are hidden from screen readers by EmptyState.
 */
import { FileText, Play } from "lucide-react";

const bar = "h-2.5 rounded-full bg-ink/10";
const tile = "rounded-[14px] bg-white/70 shadow-[inset_0_1px_0_#fff]";

export function SchedulePreview() {
  const blocks = [
    ["bg-[#bfe9df]", "", "bg-[#cfd9ff]", "", "bg-[#ffdcc9]"],
    ["", "bg-[#e0d5ff]", "", "bg-[#bfe9df]", ""],
    ["bg-[#ffdcc9]", "bg-[#cfd9ff]", "", "", "bg-[#e0d5ff]"],
    ["", "", "bg-[#bfe9df]", "bg-[#ffdcc9]", ""],
  ];
  return (
    <div className="grid grid-cols-[2.5rem_repeat(5,1fr)] gap-2">
      <span />
      {["Mon", "Tue", "Wed", "Thu", "Fri"].map((day) => (
        <span key={day} className="text-center text-[0.78rem] font-semibold text-ink-soft">
          {day}
        </span>
      ))}
      {blocks.map((row, r) => (
        <div key={r} className="contents">
          <span className="pt-2 text-right text-[0.72rem] text-ink-soft">{r + 4}pm</span>
          {row.map((colour, c) => (
            <span key={c} className={`h-11 rounded-[12px] ${colour || "bg-white/45"}`} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function AssignmentsPreview() {
  return (
    <div className="space-y-2.5">
      {["w-40", "w-56", "w-32", "w-48"].map((width, i) => (
        <div key={i} className={`flex items-center gap-3.5 p-3 ${tile}`}>
          <span className="inline-flex size-10 items-center justify-center rounded-[12px] bg-pen-tint text-pen">
            <FileText className="size-5" strokeWidth={1.9} />
          </span>
          <div className="grow space-y-2">
            <div className={`${bar} ${width} max-w-full`} />
            <div className={`${bar} w-24 opacity-60`} />
          </div>
          <div className="flex -space-x-2">
            {["bg-[#a9c0ff]", "bg-[#ffc9ae]", "bg-[#8fe0cd]"].slice(0, 3 - (i % 2)).map((c) => (
              <span key={c} className={`size-7 rounded-full border-2 border-white ${c}`} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function VideosPreview() {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {["from-[#bfe9df] to-[#cfd9ff]", "from-[#e0d5ff] to-[#ffdcc9]", "from-[#cfd9ff] to-[#e0d5ff]"].map((g, i) => (
        <div key={g} className={`p-2 ${tile} ${i === 2 ? "hidden sm:block" : ""}`}>
          <div className={`flex h-24 items-center justify-center rounded-[10px] bg-linear-to-br ${g}`}>
            <span className="inline-flex size-10 items-center justify-center rounded-full bg-white/85 text-pen-dark">
              <Play className="size-4 translate-x-px fill-current" />
            </span>
          </div>
          <div className={`${bar} mt-3 w-3/4`} />
          <div className={`${bar} mt-2 mb-1 w-1/2 opacity-60`} />
        </div>
      ))}
    </div>
  );
}

export function MockTestsPreview() {
  return (
    <div className="grid grid-cols-[1fr_auto] gap-4">
      <div className="space-y-2.5">
        {[1, 2, 3].map((n) => (
          <div key={n} className={`flex items-center gap-3 p-3 ${tile}`}>
            <span className="inline-flex size-8 items-center justify-center rounded-full bg-pen-tint text-[0.85rem] font-bold text-pen-dark">
              {n}
            </span>
            <div className="grow space-y-2">
              <div className={`${bar} w-5/6`} />
              <div className={`${bar} w-1/2 opacity-60`} />
            </div>
          </div>
        ))}
      </div>
      <div className={`flex w-28 flex-col items-center justify-center gap-1 self-start p-4 ${tile}`}>
        <svg viewBox="0 0 40 40" className="size-16 -rotate-90">
          <circle cx="20" cy="20" r="16" fill="none" stroke="rgb(19 28 51 / 0.1)" strokeWidth="4" />
          <circle cx="20" cy="20" r="16" fill="none" stroke="#0b7a68" strokeWidth="4" strokeLinecap="round" strokeDasharray="100.5" strokeDashoffset="34" />
        </svg>
        <span className="text-[0.95rem] font-bold tabular-nums">28:00</span>
      </div>
    </div>
  );
}

export function InvoicesPreview() {
  return (
    <div className={`p-4 ${tile}`}>
      <div className="flex items-center justify-between">
        <div className={`${bar} w-32`} />
        <span className="rounded-full bg-pen-tint px-3 py-1 text-[0.75rem] font-bold text-pen-dark">Ready</span>
      </div>
      <div className="mt-4 space-y-3">
        {["w-44", "w-36", "w-52", "w-40"].map((w) => (
          <div key={w} className="flex items-center justify-between border-t border-hairline pt-3">
            <div className={`${bar} ${w} max-w-[60%]`} />
            <div className={`${bar} w-14`} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SettingsPreview() {
  return (
    <div className="space-y-2.5">
      {[true, false, true].map((on, i) => (
        <div key={i} className={`flex items-center justify-between p-4 ${tile}`}>
          <div className="space-y-2">
            <div className={`${bar} w-40`} />
            <div className={`${bar} w-56 max-w-full opacity-60`} />
          </div>
          <span className={`flex h-7 w-12 items-center rounded-full p-1 ${on ? "justify-end bg-pen" : "bg-ink/15"}`}>
            <span className="size-5 rounded-full bg-white shadow" />
          </span>
        </div>
      ))}
    </div>
  );
}
