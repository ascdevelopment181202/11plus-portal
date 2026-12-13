import type { Metadata } from "next";
import { Suspense } from "react";
import {
  CalendarDays,
  FileText,
  PlayCircle,
  type LucideIcon,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { hourLabel, longDayName, todayInUK } from "@/lib/dates";
import { listInvoicesForFamily } from "@/lib/invoices";
import { listWorkForFamily, type FamilyWork } from "@/lib/library";
import { listMessagesForFamily } from "@/lib/messages";
import { listUpcomingLessons, type Lesson } from "@/lib/schedule";
import { listTestsForFamily } from "@/lib/sittings";
import { listCurrentStudents } from "@/lib/students";
import { Avatar } from "@/components/avatar";
import { Brand } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";
import { InvoiceList } from "./invoice-list";
import { MessageList } from "./message-list";
import { TestList } from "./test-list";
import { VideoList } from "./video-list";
import { WorkList } from "./work-list";

export const metadata: Metadata = { title: "Home" };

/** Home screen for parents and children. Written to be read easily on a phone. */
export default function FamilyHomePage() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-2xl px-5 pb-14">
      <header className="flex items-center justify-between py-4">
        <Brand />
        <SignOutButton />
      </header>
      <main>
        <Suspense fallback={<HomeSkeleton />}>
          <FamilyHome />
        </Suspense>
      </main>
    </div>
  );
}

async function FamilyHome() {
  const user = await requireRole("parent", "student");
  const [children, upcoming, messages, work, tests, invoices] = await Promise.all([
    listCurrentStudents(),
    listUpcomingLessons(todayInUK()),
    listMessagesForFamily(user.id),
    listWorkForFamily(user.id),
    listTestsForFamily(),
    // Invoices are for the grown-ups: a child signed in with their own username is not shown them.
    user.role === "parent" ? listInvoicesForFamily() : [],
  ]);
  const firstName = user.fullName.split(" ")[0];

  if (children.length === 0) {
    return (
      <>
        <h1 className="mt-6 text-[2.2rem]">Hello, {firstName}</h1>
        <div className="glass mt-7 rounded-(--radius-panel) p-7">
          <h2 className="text-[1.3rem]">
            There is nothing to show on this account
          </h2>
          <p className="mt-2 text-ink-soft">
            This usually means lessons have finished. If you think this is a
            mistake, message your tutor.
          </p>
        </div>
      </>
    );
  }

  const isChild = user.role === "student";

  return (
    <>
      <h1 className="mt-6 text-[2.4rem] sm:text-[2.9rem]">
        Hello, {firstName}
      </h1>
      <p className="mt-1.5 text-[1.05rem] text-ink-soft">
        {isChild
          ? "Here is what you have to do."
          : "Here is what is coming up for your family."}
      </p>

      <div className="mt-7 space-y-5">
        {children.map((child) => {
          const theirs = work.filter(
            (entry) =>
              entry.studentId === child.id && entry.kind === "document",
          );
          const videos = work.filter(
            (entry) => entry.studentId === child.id && entry.kind === "video",
          );
          return (
            <section
              key={child.id}
              aria-label={child.fullName}
              className="glass rounded-(--radius-panel) p-2"
            >
              {isChild ? null : (
                <div className="flex items-center gap-3.5 px-4 pt-3 pb-1">
                  <Avatar name={child.fullName} size="lg" />
                  <div className="min-w-0">
                    <h2 className="truncate text-[1.3rem]">{child.fullName}</h2>
                    {child.yearGroup ? (
                      <p className="text-[0.92rem] text-ink-soft">
                        {child.yearGroup}
                      </p>
                    ) : null}
                  </div>
                </div>
              )}
              <dl className="grid gap-2 p-2 sm:grid-cols-3">
                <Tile
                  icon={CalendarDays}
                  tint="bg-[#dfe7ff] text-[#3550b8]"
                  label="Next lesson"
                  value={nextLessonText(
                    upcoming.filter((lesson) => lesson.studentId === child.id),
                  )}
                />
                <Tile
                  icon={FileText}
                  tint="bg-pen-tint text-pen-dark"
                  label="Worksheets"
                  value={countText(theirs, "worksheet")}
                />
                <Tile
                  icon={PlayCircle}
                  tint="bg-[#ffe3d4] text-[#b4532a]"
                  label="Videos"
                  value={countText(videos, "video")}
                />
              </dl>
              {theirs.length > 0 ? (
                <div className="px-2 pb-2">
                  <h3 className="px-2 pt-2 pb-2 text-[1.1rem]">
                    {isChild
                      ? "Your worksheets"
                      : `${child.fullName.split(" ")[0]}'s worksheets`}
                  </h3>
                  <WorkList work={theirs} />
                </div>
              ) : null}
              {tests.some((test) => test.studentId === child.id) ? (
                <div className="px-2 pb-2">
                  <h3 className="px-2 pt-2 pb-2 text-[1.1rem]">
                    {isChild
                      ? "Your mock tests"
                      : `${child.fullName.split(" ")[0]}'s mock tests`}
                  </h3>
                  <TestList
                    tests={tests.filter((test) => test.studentId === child.id)}
                  />
                </div>
              ) : null}
              {videos.length > 0 ? (
                <div className="px-2 pb-2">
                  <h3 className="px-2 pt-2 pb-2 text-[1.1rem]">
                    {isChild
                      ? "Your videos"
                      : `${child.fullName.split(" ")[0]}'s videos`}
                  </h3>
                  <VideoList videos={videos} />
                </div>
              ) : null}
              {invoices.some((invoice) => invoice.studentId === child.id) ? (
                <div className="px-2 pb-2">
                  <h3 className="px-2 pt-2 pb-2 text-[1.1rem]">Invoices for {child.fullName.split(" ")[0]}&apos;s lessons</h3>
                  <InvoiceList invoices={invoices.filter((invoice) => invoice.studentId === child.id)} />
                </div>
              ) : null}
            </section>
          );
        })}

        <section
          aria-labelledby="messages-heading"
          className="glass rounded-(--radius-panel) p-2"
        >
          <h2 id="messages-heading" className="px-4 pt-3 pb-1 text-[1.3rem]">
            {isChild ? "Messages from your tutor" : "Messages from the tutor"}
          </h2>
          {messages.length > 0 ? (
            <MessageList messages={messages} showNames={children.length > 1} />
          ) : (
            <p className="px-4 pt-1 pb-4 text-ink-soft">
              No messages yet. When your tutor sends one, it appears here.
            </p>
          )}
        </section>
      </div>
    </>
  );
}

/** "Monday 7 December at 5:00pm", with a note if the family has not confirmed it yet. */
function nextLessonText(lessons: Lesson[]): string {
  const next = lessons[0];
  if (!next) return "No lesson booked yet";
  return `${longDayName(next.day)} at ${hourLabel(next.startHour)}${next.status === "unconfirmed" ? " (to be confirmed)" : ""}`;
}

function countText(work: FamilyWork[], noun: string): string {
  if (work.length === 0)
    return noun === "video" ? "No videos yet" : "Nothing given yet";
  const fresh = work.filter((entry) => entry.unopened).length;
  return `${work.length} ${work.length === 1 ? noun : `${noun}s`}${fresh > 0 ? `, ${fresh} new` : ""}`;
}

function Tile({
  icon: Icon,
  tint,
  label,
  value,
}: {
  icon: LucideIcon;
  tint: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-center gap-3.5 rounded-(--radius-card) bg-white/55 p-4 sm:flex-col sm:items-start sm:gap-4">
      <span
        className={`inline-flex size-12 shrink-0 items-center justify-center rounded-[15px] ${tint}`}
      >
        <Icon aria-hidden="true" className="size-6" strokeWidth={1.9} />
      </span>
      <div className="min-w-0">
        <dt className="text-[1.02rem] font-bold">{label}</dt>
        <dd className="text-[0.95rem] text-ink-soft">{value}</dd>
      </div>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton mt-6 h-10 w-52" />
      <div className="skeleton mt-8 h-56 w-full rounded-(--radius-panel)!" />
    </div>
  );
}
