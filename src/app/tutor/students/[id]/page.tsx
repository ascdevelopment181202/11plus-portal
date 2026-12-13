import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, FileText, MessageSquareText, Pencil, PlayCircle, type LucideIcon } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { ConfirmButton } from "@/components/confirm-button";
import { hourLabel, longDayName, shortDay, stampUK, todayInUK, weekdayName } from "@/lib/dates";
import { listWorkForStudent, type StudentWork } from "@/lib/library";
import { countMessagesForStudent } from "@/lib/messages";
import { listUpcomingLessons } from "@/lib/schedule";
import { getStudentProfile } from "@/lib/students";
import { setStudentStatus } from "../actions";
import { ChildLoginPanel, ParentsPanel } from "./panels";
import { RecordsPanel } from "./records-panel";

export const metadata: Metadata = { title: "Student" };

const longDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/London" });

export default async function StudentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const student = await getStudentProfile(id);
  if (!student) notFound();
  const [upcoming, sent, work] = await Promise.all([listUpcomingLessons(todayInUK(), student.id), countMessagesForStudent(student.id), listWorkForStudent(student.id)]);
  const worksheets = work.filter((entry) => entry.kind === "document");
  const videos = work.filter((entry) => entry.kind === "video");
  /** "3 given, 2 opened, 1 to come" for worksheets; "watched" for videos. */
  const summary = (entries: StudentWork[], seen: string, none: string) => {
    if (entries.length === 0) return none;
    const given = entries.filter((entry) => !entry.upcoming).length;
    const opened = entries.filter((entry) => entry.openedBy.length > 0).length;
    return `${given} given, ${opened} ${seen}${entries.length > given ? `, ${entries.length - given} to come` : ""}`;
  };
  const workText = summary(worksheets, "opened", "Nothing given yet");
  const videoText = summary(videos, "watched", "None given yet");
  const messagesText = sent.count === 0 ? "None sent yet" : `${sent.count} sent, latest ${stampUK(sent.latest!)}`;
  const next = upcoming[0];
  const lessonsText = next
    ? `Next: ${weekdayName(next.day).slice(0, 3)} ${shortDay(next.day)}, ${hourLabel(next.startHour)}${next.status === "unconfirmed" ? " ?" : ""}. ${upcoming.length} coming up`
    : "None booked yet";

  const left = student.status === "left";
  const firstName = student.fullName.split(" ")[0];

  return (
    <>
      <BackLink href={left ? "/tutor/students?show=left" : "/tutor/students"}>{left ? "Ex-students" : "Students"}</BackLink>

      <header className="glass mb-5 rounded-(--radius-panel) p-5 sm:p-7">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
          <Avatar name={student.fullName} size="lg" />
          <div className="min-w-0 grow">
            <h1 className="text-[2rem] sm:text-[2.4rem]">{student.fullName}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {left ? (
                <span className="rounded-full bg-ink/10 px-3 py-1 text-[0.85rem] font-bold">
                  Ex-student{student.leftAt ? `, left ${longDate.format(new Date(student.leftAt))}` : ""}
                </span>
              ) : (
                <span className="rounded-full bg-pen-tint px-3 py-1 text-[0.85rem] font-bold text-pen-dark">Current student</span>
              )}
              <span className="rounded-full bg-white/75 px-3 py-1 text-[0.85rem] font-semibold text-ink-soft">{student.yearGroup ?? "Year not set"}</span>
              {student.groups.map((group) => (
                <span key={group.id} className="rounded-full bg-white/75 px-3 py-1 text-[0.85rem] font-semibold text-ink-soft">
                  {group.name}
                </span>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/tutor/students/${student.id}/edit`} className="inline-flex h-10 items-center gap-2 rounded-full border border-hairline bg-white/60 px-4 text-[0.9rem] font-semibold text-ink-soft hover:bg-white hover:text-ink">
              <Pencil aria-hidden="true" className="size-4" />
              Edit details
            </Link>
            <form action={setStudentStatus}>
              <input type="hidden" name="studentId" value={student.id} />
              <input type="hidden" name="status" value={left ? "current" : "left"} />
              {left ? (
                <ConfirmButton label="Bring back" question={`Make ${firstName} a current student again?`} confirmLabel="Yes, bring back" />
              ) : (
                <ConfirmButton label="Mark as left" question={`Has ${firstName} left?`} confirmLabel="Yes, mark as left" tone="danger" />
              )}
            </form>
          </div>
        </div>
        {left ? (
          <p className="mt-5 rounded-(--radius-control) bg-white/70 px-4 py-3 text-[0.96rem]">
            {firstName}&apos;s family can no longer see anything in the portal. Their details are kept here in case they return.
          </p>
        ) : null}
        {student.notes ? <p className="mt-5 max-w-[70ch] whitespace-pre-line text-ink-soft">{student.notes}</p> : null}
      </header>

      <div className="grid gap-5 xl:grid-cols-2">
        <ParentsPanel student={student} />
        <ChildLoginPanel student={student} />
      </div>

      <section aria-labelledby="sent-heading" className="glass mt-5 rounded-(--radius-panel) p-5 sm:p-6">
        <h2 id="sent-heading" className="text-[1.25rem]">What {firstName} has been sent</h2>
        <p className="mt-1 text-ink-soft">A record of every lesson, piece of work and video for this student will build up here.</p>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <Record icon={CalendarDays} tint="bg-[#dfe7ff] text-[#3550b8]" label="Lessons" value={lessonsText} />
          <Record icon={MessageSquareText} tint="bg-[#ece4ff] text-[#5b3fb5]" label="Messages" value={messagesText} />
          <Record icon={FileText} tint="bg-pen-tint text-pen-dark" label="Assignments" value={workText} />
          <Record icon={PlayCircle} tint="bg-[#ffe3d4] text-[#b4532a]" label="Videos" value={videoText} />
        </dl>
        <GivenList heading={`Worksheets given to ${firstName}`} entries={worksheets} video={false} />
        <GivenList heading={`Videos given to ${firstName}`} entries={videos} video />
      </section>

      <RecordsPanel studentId={student.id} fullName={student.fullName} left={left} />
    </>
  );
}

/** Everything of one kind this student has been given, and whether the family has opened or watched it. */
function GivenList({ heading, entries, video }: { heading: string; entries: StudentWork[]; video: boolean }) {
  if (entries.length === 0) return null;
  return (
    <>
      <h3 className="mt-6 text-[1.08rem]">{heading}</h3>
      <ul className="mt-2 grid gap-1.5">
        {entries.map((entry) => (
          <li key={entry.assignmentId} className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-(--radius-card) bg-white/55 px-4 py-3">
            <p className="min-w-0 basis-64 grow">
              <a href={`/files/${entry.assignmentId}`} target="_blank" rel="noreferrer" className="font-bold hover:text-pen-dark">
                {entry.title}
              </a>
              <span className="block text-[0.88rem] text-ink-soft">
                {entry.upcoming ? "Arrives" : "Given"} {shortDay(entry.availableOn)}
                {entry.occurrences > 1 ? ` · ${entry.occurrence} of ${entry.occurrences}` : ""}
                {entry.dueOn ? `, to finish by ${longDayName(entry.dueOn)}` : ""}
              </span>
            </p>
            <p className={`text-[0.9rem] ${entry.openedBy.length > 0 ? "font-semibold text-pen-dark" : "text-ink-soft"}`}>
              {entry.upcoming
                ? "Not visible to the family yet"
                : entry.openedBy.length > 0
                  ? `${video ? "Watched" : "Opened"} by ${entry.openedBy.map((reader) => `${reader.name}, ${stampUK(reader.at)}`).join("; ")}`
                  : video
                    ? "Not watched yet"
                    : "Not opened yet"}
            </p>
            {entry.work && !entry.upcoming ? (
              entry.work.submissionId && (entry.work.status === "handed_in" || entry.work.status === "returned") ? (
                <Link href={`/tutor/assignments/work/${entry.work.submissionId}`} className={`inline-flex h-9 items-center rounded-full px-3.5 text-[0.86rem] font-semibold ${entry.work.status === "handed_in" ? "bg-pen text-white hover:bg-pen-dark" : "bg-pen-tint text-pen-dark hover:bg-white"}`}>
                  {entry.work.status === "handed_in" ? "Handed in: mark it" : entry.work.score !== null ? `Returned, ${entry.work.score} out of ${entry.work.outOf}` : "Marked and returned"}
                </Link>
              ) : (
                <p className="basis-full text-[0.88rem] text-ink-soft">To be handed back: not handed in yet</p>
              )
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}

function Record({ icon: Icon, tint, label, value }: { icon: LucideIcon; tint: string; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3.5 rounded-(--radius-card) bg-white/55 p-4">
      <span className={`inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] ${tint}`}>
        <Icon aria-hidden="true" className="size-5" strokeWidth={1.9} />
      </span>
      <div>
        <dt className="font-bold">{label}</dt>
        <dd className="text-[0.95rem] text-ink-soft">{value}</dd>
      </div>
    </div>
  );
}
