import Link from "next/link";
import { Suspense } from "react";
import { CalendarClock, CheckCheck, ChevronRight, Clock, FileText, Inbox, PlayCircle, Repeat } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState } from "@/components/empty-state";
import { AssignmentsPreview, VideosPreview } from "@/components/section-previews";
import { longDayName, shortDay, stampUK } from "@/lib/dates";
import { KINDS, type ResourceKind } from "@/lib/files";
import { countSends, getLibrary, listSends, RECENT_SEND_DAYS, type Send, type SendRow } from "@/lib/library";
import { listHandedIn, type MarkingRow } from "@/lib/work";
import { stopRepeat, takeBack } from "./actions";
import { LibraryPanel } from "./library-panel";

/** "opened" for a worksheet, "watched" for a video. */
const SEEN = { document: { past: "opened", by: "Opened by", not: "Not opened yet", all: "All opened", show: "Show who has opened it" }, video: { past: "watched", by: "Watched by", not: "Not watched yet", all: "All watched", show: "Show who has watched it" } } as const;

/**
 * A whole library section: the Assignments screen (worksheets) and the Videos screen are the
 * same thing for two kinds of item, so they share this.
 */
export function LibrarySection({ kind, title, lead, show, given, returned, older }: { kind: ResourceKind; title: string; lead: string; show?: string; given?: string; returned?: boolean; older?: boolean }) {
  const view: View = show === "sent" ? "sent" : show === "mark" && kind === "document" ? "mark" : "library";
  return (
    <>
      <header className="mb-6">
        <h1 className="text-[2.2rem] sm:text-[2.7rem]">{title}</h1>
        <p className="mt-1.5 max-w-[60ch] text-[1.02rem] text-ink-soft">{lead}</p>
      </header>

      {/* The title appears at once; the lists follow as soon as they arrive. */}
      <Suspense
        key={view}
        fallback={
          <div aria-busy="true" aria-label="Loading">
            <div className="skeleton h-14 w-72 max-w-full rounded-full!" />
            <div className="skeleton mt-5 h-28 w-full rounded-(--radius-panel)!" />
            <div className="skeleton mt-5 h-64 w-full rounded-(--radius-panel)!" />
          </div>
        }
      >
        <Lists kind={kind} view={view} given={given} justReturned={Boolean(returned)} older={Boolean(older)} />
      </Suspense>
    </>
  );
}

type View = "library" | "sent" | "mark";

async function Lists({ kind, view, given, justReturned, older }: { kind: ResourceKind; view: View; given?: string; justReturned: boolean; older: boolean }) {
  const showingSent = view === "sent";
  // Each tab fetches only what it shows; the numbers on the other tabs are quick counts.
  // Only worksheets are handed back, so only the Assignments screen has a "To mark" list.
  const [library, sends, sendCount, handedIn] = await Promise.all([
    getLibrary(kind),
    showingSent ? listSends(kind, older) : null,
    countSends(kind),
    kind === "document" ? listHandedIn() : null,
  ]);
  const { items, folders } = library;
  const { base, one, many } = KINDS[kind];
  const tab = (active: boolean) =>
    `inline-flex h-11 items-center gap-1.5 rounded-full px-3.5 text-[0.95rem] font-semibold whitespace-nowrap transition-colors sm:gap-2 sm:px-5 sm:text-base ${
      active ? "bg-white text-pen-dark shadow-[0_1px_2px_rgb(19_28_51/0.06),0_10px_20px_-12px_rgb(19_28_51/0.35)]" : "text-ink-soft hover:bg-white/55 hover:text-ink"
    }`;
  const badge = "rounded-full bg-ink/8 px-2 py-0.5 text-[0.8rem] tabular-nums";
  const [count, students, repeats] = /^\d+x\d+(x\d+)?$/.test(given ?? "") ? given!.split("x").map(Number) : [0, 0];

  return (
    <>
      <nav aria-label="Lists" className="glass mb-5 inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1.5">
        <Link href={base} aria-current={view === "library" ? "page" : undefined} className={tab(view === "library")}>
          Library <span className={badge}>{items.length}</span>
        </Link>
        <Link href={`${base}?show=sent`} aria-current={showingSent ? "page" : undefined} className={tab(showingSent)}>
          Given<span className="max-sm:sr-only"> to students</span> <span className={badge}>{sendCount}</span>
        </Link>
        {handedIn ? (
          <Link href={`${base}?show=mark`} aria-current={view === "mark" ? "page" : undefined} className={tab(view === "mark")}>
            To mark <span className={handedIn.waiting.length > 0 ? "rounded-full bg-pen px-2 py-0.5 text-[0.8rem] text-white tabular-nums" : badge}>{handedIn.waiting.length}</span>
          </Link>
        ) : null}
      </nav>

      {view === "library" ? (
        <LibraryPanel kind={kind} items={items} folders={folders} />
      ) : view === "mark" && handedIn ? (
        <MarkingList waiting={handedIn.waiting} returned={handedIn.returned} justReturned={justReturned} />
      ) : (
        <>
          {count > 0 ? (
            <p role="status" className="mb-4 rounded-(--radius-control) bg-pen-tint px-4 py-3 font-semibold text-pen-dark">
              {count} {count === 1 ? one : many} given to {students} {students === 1 ? "student" : "students"}
              {repeats ? `, ${repeats} times. Each one appears on its date.` : "."}
            </p>
          ) : null}
          {!sends || sendCount === 0 ? (
            <EmptyState icon={kind === "video" ? PlayCircle : FileText} title="Nothing given out yet" preview={kind === "video" ? <VideosPreview /> : <AssignmentsPreview />}>
              <p>
                Tick {many} in the library and press &ldquo;Give to students&rdquo;. You will see here exactly who received each one and who has {SEEN[kind].past} it.
              </p>
            </EmptyState>
          ) : (
            <>
              <ul className="grid gap-3">
                {sends.map((send) => (
                  <SendCard key={send.batchId} send={send} kind={kind} />
                ))}
              </ul>
              {older ? null : sends.length < sendCount ? (
                <p className="mt-4 px-1 text-ink-soft">
                  Showing the last {RECENT_SEND_DAYS / 7} weeks and anything still to come: {sends.length} of {sendCount}.{" "}
                  <Link href={`${base}?show=sent&older=1`} className="font-semibold text-pen-dark hover:underline">
                    Show everything from the start
                  </Link>
                </p>
              ) : null}
            </>
          )}
        </>
      )}
    </>
  );
}

/** Handed-in work: what is waiting for her first, then what she has already returned. */
function MarkingList({ waiting, returned, justReturned }: { waiting: MarkingRow[]; returned: MarkingRow[]; justReturned: boolean }) {
  if (waiting.length === 0 && returned.length === 0) {
    return (
      <EmptyState icon={Inbox} title="Nothing handed in yet">
        <p>
          When you give a worksheet, choose &ldquo;Yes&rdquo; under &ldquo;Do you want it handed back to you?&rdquo;. The family uploads a photo of the finished page and it appears here for you to mark.
        </p>
      </EmptyState>
    );
  }
  const what = (row: MarkingRow) => [row.photos > 0 ? `${row.photos} ${row.photos === 1 ? "photo" : "photos"}` : "", row.typed ? "typed answers" : ""].filter(Boolean).join(" and ");
  const card = "lift flex flex-wrap items-center gap-x-4 gap-y-1 rounded-(--radius-card) bg-white/60 px-4 py-3.5 hover:bg-white";
  return (
    <div className="grid gap-5">
      {justReturned ? (
        <p role="status" className="rounded-(--radius-control) bg-pen-tint px-4 py-3 font-semibold text-pen-dark">
          Returned. The family can now see your feedback on their home screen.
        </p>
      ) : null}
      <section aria-labelledby="waiting-heading" className="glass rounded-(--radius-panel) p-3">
        <h2 id="waiting-heading" className="px-3 pt-2 pb-2.5 text-[1.2rem]">
          Waiting for you
        </h2>
        {waiting.length === 0 ? (
          <p className="px-3 pb-3 text-ink-soft">You are up to date. Nothing is waiting to be marked.</p>
        ) : (
          <ul className="grid gap-1.5">
            {waiting.map((row) => (
              <li key={row.submissionId}>
                <Link href={`/tutor/assignments/work/${row.submissionId}`} className={card}>
                  <span className="min-w-0 basis-64 grow">
                    <span className="block font-bold">{row.studentName}</span>
                    <span className="block text-[0.92rem] break-words text-ink-soft">{row.title}</span>
                  </span>
                  <span className="text-[0.9rem] text-ink-soft">
                    Handed in {stampUK(row.submittedAt)} · {what(row)}
                    {row.drafted ? " · feedback started" : ""}
                  </span>
                  <span className="ml-auto inline-flex items-center gap-1 font-semibold text-pen-dark">
                    Mark
                    <ChevronRight aria-hidden="true" className="size-4.5" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      {returned.length > 0 ? (
        <section aria-labelledby="returned-heading" className="glass rounded-(--radius-panel) p-3">
          <h2 id="returned-heading" className="px-3 pt-2 pb-2.5 text-[1.2rem]">
            Marked and returned
          </h2>
          <ul className="grid gap-1.5">
            {returned.map((row) => (
              <li key={row.submissionId}>
                <Link href={`/tutor/assignments/work/${row.submissionId}`} className={card}>
                  <span className="min-w-0 basis-64 grow">
                    <span className="block font-bold">{row.studentName}</span>
                    <span className="block text-[0.92rem] break-words text-ink-soft">{row.title}</span>
                  </span>
                  <span className="text-[0.9rem] text-ink-soft">
                    Returned {stampUK(row.returnedAt!)}
                    {row.score !== null ? ` · ${row.score} out of ${row.outOf}` : ""}
                  </span>
                  <ChevronRight aria-hidden="true" className="ml-auto size-4.5 text-ink-soft" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

/** Where a worksheet that was asked for back has got to, in the tutor's words. */
function HandInState({ row }: { row: SendRow }) {
  if (!row.work) return null;
  const { status, submissionId, score, outOf } = row.work;
  if (status === "to_do" || status === "started" || !submissionId) {
    return <p className="basis-full text-[0.88rem] text-ink-soft sm:basis-auto">{status === "started" ? "Hand-in started, not handed in yet" : "To be handed back: not handed in yet"}</p>;
  }
  return (
    <Link href={`/tutor/assignments/work/${submissionId}`} className={`inline-flex h-9 items-center rounded-full px-3.5 text-[0.86rem] font-semibold ${status === "handed_in" ? "bg-pen text-white hover:bg-pen-dark" : "bg-pen-tint text-pen-dark hover:bg-white"}`}>
      {status === "handed_in" ? "Handed in: mark it" : score !== null ? `Returned, ${score} out of ${outOf}` : "Marked and returned"}
    </Link>
  );
}

const list = (names: string[], max: number) => (names.length <= max ? names.join(", ") : `${names.slice(0, max).join(", ")} and ${names.length - max} more`);

const REPEAT_WORDS: Record<number, string> = { 1: "every day", 2: "every 2 days", 7: "every week", 14: "every 2 weeks" };

function SendCard({ send, kind }: { send: Send; kind: ResourceKind }) {
  const seen = SEEN[kind];
  const all = send.released > 0 && send.opened === send.released;
  const repeating = send.occurrences > 1;
  const visible = send.rows.filter((row) => !row.upcoming);
  const comingDates = [...new Set(send.rows.filter((row) => row.upcoming).map((row) => row.availableOn))].sort();
  const notStarted = send.released === 0;
  return (
    <li className="glass rounded-(--radius-panel)">
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-6 gap-y-3 rounded-(--radius-panel) p-5 [&::-webkit-details-marker]:hidden">
          <div className="min-w-0 flex-1 basis-72">
            <p className="text-[0.86rem] font-semibold text-ink-soft">
              {stampUK(send.assignedAt)}
              {send.dueOn ? ` · ${repeating ? "first one" : ""} to finish by ${longDayName(send.dueOn)}` : ""}
            </p>
            <h2 className="mt-0.5 text-[1.15rem] break-words">{list(send.itemTitles, 3)}</h2>
            <p className="mt-0.5 text-ink-soft">To {list(send.studentNames, 4)}</p>
            {repeating ? (
              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-pen-tint px-3 py-1 text-[0.86rem] font-bold text-pen-dark">
                <Repeat aria-hidden="true" className="size-4" />
                Repeats {REPEAT_WORDS[send.repeatDays ?? 0] ?? ""}, {send.occurrences} times, {shortDay(send.firstOn)} to {shortDay(send.lastOn)}
              </p>
            ) : notStarted ? (
              <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-[#fff1b8] px-3 py-1 text-[0.86rem] font-bold">
                <CalendarClock aria-hidden="true" className="size-4" />
                Families see it from {longDayName(send.firstOn)}
              </p>
            ) : null}
          </div>
          <div className="w-full shrink-0 sm:w-52">
            <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-ink/10">
              <div className="h-full rounded-full bg-pen" style={{ width: `${send.released ? (send.opened / send.released) * 100 : 0}%` }} />
            </div>
            <p className={`mt-1.5 text-[0.88rem] ${all ? "font-semibold text-pen-dark" : "text-ink-soft"}`}>
              {notStarted ? "Not given yet" : all ? seen.all : `${send.opened} of ${send.released} ${seen.past}`}
              {repeating && comingDates.length > 0 ? `, ${comingDates.length} still to come` : ""}
            </p>
            <p className="mt-0.5 text-[0.85rem] font-semibold text-pen-dark group-open:hidden">{seen.show}</p>
            <p className="mt-0.5 hidden text-[0.85rem] font-semibold text-pen-dark group-open:block">Hide the detail</p>
          </div>
        </summary>
        <div className="px-3 pb-3">
          {send.note ? <p className="mx-2 mb-3 rounded-[12px] bg-white/70 px-3.5 py-2.5 whitespace-pre-line">Your note: {send.note}</p> : null}
          <ul className="grid gap-1.5">
            {visible.map((row) => (
              <li key={row.assignmentId} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-(--radius-card) bg-white/55 px-4 py-3">
                <p className="min-w-0 basis-64">
                  <Link href={`/tutor/students/${row.studentId}`} className="font-bold hover:text-pen-dark">
                    {row.studentName}
                  </Link>
                  <span className="block text-[0.9rem] text-ink-soft">
                    {row.itemTitle}
                    {repeating ? ` · ${row.occurrence} of ${send.occurrences}, ${shortDay(row.availableOn)}` : ""}
                  </span>
                </p>
                {row.openedBy.length > 0 ? (
                  <p className="flex flex-1 items-center gap-2 text-[0.9rem] font-semibold text-pen-dark">
                    <CheckCheck aria-hidden="true" className="size-4.5 shrink-0" />
                    {seen.by} {row.openedBy.map((reader) => `${reader.name}, ${stampUK(reader.at)}`).join("; ")}
                  </p>
                ) : (
                  <p className="flex flex-1 items-center gap-2 text-[0.9rem] text-ink-soft">
                    <Clock aria-hidden="true" className="size-4 shrink-0" />
                    {seen.not}
                  </p>
                )}
                <HandInState row={row} />
                <form action={takeBack}>
                  <input type="hidden" name="assignmentId" value={row.assignmentId} />
                  <button type="submit" className="inline-flex h-9 items-center rounded-full px-3 text-[0.86rem] font-semibold text-ink-soft hover:text-alert" aria-label={`Take ${row.itemTitle}${repeating ? ` (${row.occurrence} of ${send.occurrences})` : ""} back from ${row.studentName}`}>
                    Take back
                  </button>
                </form>
              </li>
            ))}
          </ul>
          {comingDates.length > 0 ? (
            <div className="mx-1 mt-3 rounded-(--radius-card) bg-white/55 px-4 py-3">
              <p className="flex items-center gap-2 font-semibold">
                <CalendarClock aria-hidden="true" className="size-4.5 text-pen-dark" />
                Still to come
              </p>
              <p className="mt-1 text-[0.95rem] text-ink-soft">
                {comingDates.length <= 8 ? comingDates.map(shortDay).join(", ") : `${comingDates.slice(0, 5).map(shortDay).join(", ")} and ${comingDates.length - 5} more, the last on ${shortDay(comingDates[comingDates.length - 1])}`}
                . Families cannot see these until the date arrives.
              </p>
              {repeating ? (
                <form action={stopRepeat} className="mt-2.5">
                  <input type="hidden" name="batchId" value={send.batchId} />
                  <ConfirmButton label="Stop the repeat" question="Cancel the ones still to come? What families already have stays." confirmLabel="Yes, stop it" tone="danger" />
                </form>
              ) : null}
            </div>
          ) : null}
          <form action={takeBack} className="mt-3 px-1">
            <input type="hidden" name="batchId" value={send.batchId} />
            <ConfirmButton label="Take all of this back" question="Remove it from these students' screens?" confirmLabel="Yes, take it back" tone="danger" />
          </form>
        </div>
      </details>
    </li>
  );
}
