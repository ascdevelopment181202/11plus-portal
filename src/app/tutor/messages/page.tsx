import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MessageSquareText, PenLine } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { addDays, stampUK, todayInUK } from "@/lib/dates";
import { listMessagesForTutor } from "@/lib/messages";
import { getChannels, listNotices } from "@/lib/notices";
import { NoticesPanel } from "./notices-panel";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const showingNotices = (await searchParams).show === "notices";

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-[2.2rem] sm:text-[2.7rem]">Messages</h1>
          <p className="mt-1.5 max-w-[56ch] text-[1.02rem] text-ink-soft">
            Write a message once and choose exactly who receives it. No family can see who else it went to.
          </p>
        </div>
        <Link
          href="/tutor/messages/new"
          className="inline-flex h-12 items-center gap-2 rounded-(--radius-control) bg-linear-to-b from-[#12917c] to-pen px-5 font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_10px_22px_-10px_rgb(11_122_104/0.75)] hover:from-pen hover:to-pen-dark"
        >
          <PenLine aria-hidden="true" className="size-5" />
          Write a message
        </Link>
      </header>

      {/* The title appears at once; the lists follow as soon as they arrive. */}
      <Suspense
        key={showingNotices ? "notices" : "messages"}
        fallback={
          <div aria-busy="true" aria-label="Loading">
            <div className="skeleton h-14 w-80 max-w-full rounded-full!" />
            <div className="skeleton mt-5 h-28 w-full rounded-(--radius-panel)!" />
            <div className="skeleton mt-3 h-28 w-full rounded-(--radius-panel)!" />
          </div>
        }
      >
        <Lists showingNotices={showingNotices} />
      </Suspense>
    </>
  );
}

async function Lists({ showingNotices }: { showingNotices: boolean }) {
  const [messages, notices, channels] = await Promise.all([listMessagesForTutor(), listNotices(), getChannels()]);
  const waiting = notices.filter((notice) => notice.status === "waiting").length;

  const tab = (active: boolean) =>
    `inline-flex h-11 items-center gap-1.5 rounded-full px-3.5 text-[0.95rem] font-semibold whitespace-nowrap transition-colors sm:gap-2 sm:px-5 sm:text-base ${
      active ? "bg-white text-pen-dark shadow-[0_1px_2px_rgb(19_28_51/0.06),0_10px_20px_-12px_rgb(19_28_51/0.35)]" : "text-ink-soft hover:bg-white/55 hover:text-ink"
    }`;
  const badge = "rounded-full bg-ink/8 px-2 py-0.5 text-[0.8rem] tabular-nums";

  return (
    <>
      <nav aria-label="Message lists" className="glass mb-5 inline-flex max-w-full gap-1 overflow-x-auto rounded-full p-1.5">
        <Link href="/tutor/messages" aria-current={showingNotices ? undefined : "page"} className={tab(!showingNotices)}>
          Sent messages <span className={badge}>{messages.length}</span>
        </Link>
        <Link href="/tutor/messages?show=notices" aria-current={showingNotices ? "page" : undefined} className={tab(showingNotices)}>
          Lesson notices <span className={badge}>{waiting}</span>
        </Link>
      </nav>

      {showingNotices ? (
        <NoticesPanel notices={notices} channels={channels} tomorrow={addDays(todayInUK(), 1)} />
      ) : messages.length === 0 ? (
        <EmptyState icon={MessageSquareText} title="No messages sent yet">
          <p>Write your first message and tick the students it is for. It appears on those families&apos; home screens straight away.</p>
        </EmptyState>
      ) : (
        <ul className="grid gap-3">
          {messages.map((message) => {
            const all = message.opened === message.recipients && message.recipients > 0;
            return (
              <li key={message.id}>
                <Link href={`/tutor/messages/${message.id}`} className="glass lift block rounded-(--radius-panel) p-5 sm:flex sm:items-center sm:gap-6">
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.86rem] font-semibold text-ink-soft">{stampUK(message.createdAt)}</p>
                    <h2 className="mt-0.5 truncate text-[1.2rem]">{message.subject}</h2>
                    <p className="mt-1 line-clamp-1 text-ink-soft">{message.body}</p>
                  </div>
                  <div className="mt-4 shrink-0 sm:mt-0 sm:w-52">
                    <p className="text-[0.92rem] font-semibold">
                      Sent to {message.recipients} {message.recipients === 1 ? "student" : "students"}
                    </p>
                    <div aria-hidden="true" className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10">
                      <div className="h-full rounded-full bg-pen" style={{ width: `${message.recipients ? (message.opened / message.recipients) * 100 : 0}%` }} />
                    </div>
                    <p className={`mt-1.5 text-[0.88rem] ${all ? "font-semibold text-pen-dark" : "text-ink-soft"}`}>
                      {all ? "Opened by everyone" : `Opened by ${message.opened} of ${message.recipients}`}
                    </p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
