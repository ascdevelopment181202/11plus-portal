import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCheck, Clock } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { ConfirmButton } from "@/components/confirm-button";
import { stampUK } from "@/lib/dates";
import { getMessageForTutor } from "@/lib/messages";
import { deleteMessage } from "../actions";

export const metadata: Metadata = { title: "Message" };

export default async function MessagePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ sent?: string }> }) {
  const [{ id }, { sent }] = await Promise.all([params, searchParams]);
  const message = await getMessageForTutor(id);
  if (!message) notFound();
  const opened = message.recipients.filter((recipient) => recipient.openedBy.length > 0).length;

  return (
    <>
      <BackLink href="/tutor/messages">Messages</BackLink>
      {sent ? (
        <p role="status" className="mb-4 rounded-(--radius-control) bg-pen-tint px-4 py-3 font-semibold text-pen-dark">
          Sent to {message.recipients.length} {message.recipients.length === 1 ? "student" : "students"}. It is on their home screens now.
        </p>
      ) : null}

      <article className="glass rounded-(--radius-panel) p-5 sm:p-7">
        <p className="text-[0.9rem] font-semibold text-ink-soft">Sent {stampUK(message.createdAt)}</p>
        <h1 className="mt-1 text-[1.9rem] sm:text-[2.2rem]">{message.subject}</h1>
        <p className="mt-4 max-w-[68ch] text-[1.05rem] leading-relaxed whitespace-pre-line">{message.body}</p>
      </article>

      <section aria-labelledby="who-heading" className="glass mt-5 rounded-(--radius-panel) p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="who-heading" className="text-[1.25rem]">Who it went to</h2>
          <p className="font-semibold text-ink-soft">
            Opened by {opened} of {message.recipients.length}
          </p>
        </div>
        <ul className="mt-4 grid gap-2">
          {message.recipients.map((recipient) => (
            <li key={recipient.studentId} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-(--radius-card) bg-white/55 p-3.5">
              <Avatar name={recipient.studentName} size="sm" />
              <Link href={`/tutor/students/${recipient.studentId}`} className="font-bold hover:text-pen-dark">
                {recipient.studentName}
                {recipient.left ? <span className="ml-2 font-normal text-ink-soft">(has left)</span> : null}
              </Link>
              {recipient.openedBy.length > 0 ? (
                <p className="ml-auto flex items-center gap-2 text-[0.92rem] font-semibold text-pen-dark">
                  <CheckCheck aria-hidden="true" className="size-4.5 shrink-0" />
                  <span>Opened by {recipient.openedBy.map((reader) => `${reader.name}, ${stampUK(reader.at)}`).join("; ")}</span>
                </p>
              ) : (
                <p className="ml-auto flex items-center gap-2 text-[0.92rem] text-ink-soft">
                  <Clock aria-hidden="true" className="size-4 shrink-0" />
                  Not opened yet
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>

      <form action={deleteMessage} className="mt-5 px-1">
        <input type="hidden" name="id" value={message.id} />
        <ConfirmButton label="Take this message back" question="Remove it from every family's screen?" confirmLabel="Yes, remove it" tone="danger" />
      </form>
    </>
  );
}
