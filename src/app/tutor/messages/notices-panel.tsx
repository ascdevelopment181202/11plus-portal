"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { BellRing, Check, Copy, Mail, MessageCircle } from "lucide-react";
import { hourLabel, longDayName, stampUK } from "@/lib/dates";
import type { Channels, Notice, NoticeKind } from "@/lib/notices";
import { markNoticeSent, prepareNotices, removeNotice, type ActionResult } from "./actions";

const KIND_LABELS: Record<NoticeKind, string> = { reminder: "Reminder", confirm: "Please confirm", cancelled: "Not going ahead" };
const SUBJECTS: Record<NoticeKind, string> = { reminder: "Lesson reminder", confirm: "Please confirm your lesson", cancelled: "Lesson not going ahead" };
const small = "inline-flex h-10 items-center gap-1.5 rounded-full border border-hairline bg-white/70 px-3.5 text-[0.88rem] font-semibold hover:bg-white";

/** Lesson notices: prepare them for a run of dates, send them, and keep the record. */
export function NoticesPanel({ notices, channels, tomorrow }: { notices: Notice[]; channels: Channels; tomorrow: string }) {
  const [from, setFrom] = useState(tomorrow);
  const [to, setTo] = useState("");
  const [state, action, pending] = useActionState<ActionResult, FormData>(prepareNotices, {});

  // Keep the chosen dates in the boxes after the button is pressed.
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  };

  const days = [...new Set(notices.map((notice) => notice.lessonDay))];

  return (
    <div className="grid grid-cols-1 gap-5">
      <section aria-labelledby="prepare-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
        <h2 id="prepare-heading" className="text-[1.25rem]">Prepare notices for parents</h2>
        <p className="mt-1 max-w-[62ch] text-ink-soft">
          Choose the dates. One short note is written for each parent: a reminder for a lesson that is going ahead, a request to
          confirm for a lesson with a question mark, and a note that a crossed-out lesson is not happening.
        </p>
        <form onSubmit={submit} className="mt-4 flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="notice-from" className="mb-1.5 block text-[0.9rem] font-semibold">Lessons from</label>
            <input id="notice-from" name="from" type="date" required value={from} onChange={(e) => setFrom(e.target.value)} className="field h-11! w-44" />
          </div>
          <div>
            <label htmlFor="notice-to" className="mb-1.5 block text-[0.9rem] font-semibold">To (leave empty for one day)</label>
            <input id="notice-to" name="to" type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="field h-11! w-44" />
          </div>
          <button type="submit" disabled={pending} className="inline-flex h-11 items-center rounded-(--radius-control) bg-pen px-5 text-[0.95rem] font-semibold text-white hover:bg-pen-dark disabled:opacity-60">
            {pending ? "Preparing" : "Prepare notices"}
          </button>
        </form>
        {state.error ? (
          <p role="alert" className="mt-3 rounded-(--radius-control) border border-alert/25 bg-alert-tint px-4 py-3 text-[0.95rem] text-alert">{state.error}</p>
        ) : state.notice ? (
          <p role="status" className="mt-3 rounded-(--radius-control) bg-pen-tint px-4 py-3 text-[0.95rem] font-semibold text-pen-dark">{state.notice}</p>
        ) : null}
      </section>

      <section aria-labelledby="sending-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
        <h2 id="sending-heading" className="text-[1.25rem]">How notices are sent</h2>
        <dl className="mt-3 grid gap-2.5 sm:grid-cols-3">
          <Channel name="Email" note="Your chosen route" on={channels.email} />
          <Channel name="Text message" note="Optional extra" on={channels.text} />
          <Channel name="WhatsApp" note="Optional extra" on={channels.whatsapp} />
        </dl>
        <p className="mt-3 max-w-[66ch] text-[0.95rem] text-ink-soft">
          Automatic sending is switched on once the sending service is set up, and nothing goes out by itself before then. Until then, press
          &ldquo;Open in email&rdquo; on a notice to send it from your own email with the wording already filled in, then mark it as sent.
        </p>
      </section>

      {notices.length === 0 ? (
        <div className="glass rounded-(--radius-panel) px-6 py-12 text-center">
          <span className="mx-auto inline-flex size-14 items-center justify-center rounded-[18px] bg-white text-pen">
            <BellRing aria-hidden="true" className="size-6" />
          </span>
          <h2 className="mt-4 text-[1.3rem]">No notices prepared yet</h2>
          <p className="mx-auto mt-1.5 max-w-[44ch] text-ink-soft">Choose the dates above. Every notice stays in this list, so you can always see who was told what.</p>
        </div>
      ) : (
        days.map((day) => (
          <section key={day} aria-label={`Notices for ${longDayName(day)}`} className="glass rounded-(--radius-panel) p-2">
            <h2 className="px-4 pt-3 pb-2 text-[1.1rem]">{longDayName(day)}</h2>
            <ul className="grid gap-2">
              {notices
                .filter((notice) => notice.lessonDay === day)
                .map((notice) => (
                  <NoticeRow key={notice.id} notice={notice} />
                ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function Channel({ name, note, on }: { name: string; note: string; on: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-(--radius-card) bg-white/55 px-4 py-3">
      <dt className="font-semibold">
        {name}
        <span className="block text-[0.82rem] font-normal text-ink-soft">{note}</span>
      </dt>
      <dd className="flex items-center gap-2 text-[0.9rem] font-bold">
        {/* A switch she can see but not move: it is turned on by ASC once the sending service is set up. */}
        <span aria-hidden="true" className={`relative inline-block h-6 w-11 rounded-full ${on ? "bg-pen" : "bg-ink/20"}`}>
          <span className={`absolute top-0.5 size-5 rounded-full bg-white shadow ${on ? "left-[1.4rem]" : "left-0.5"}`} />
        </span>
        {on ? "On" : "Off"}
      </dd>
    </div>
  );
}

function NoticeRow({ notice }: { notice: Notice }) {
  const [copied, setCopied] = useState(false);
  const digits = (notice.phone ?? "").replace(/\D/g, "");
  const waiting = notice.status === "waiting";

  async function copy() {
    try {
      await navigator.clipboard.writeText(notice.body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked by the browser: the wording is on screen to copy by hand.
    }
  }

  return (
    <li className="rounded-(--radius-card) bg-white/55 p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="font-bold">{notice.parentName}</p>
        <p className="text-[0.92rem] text-ink-soft">
          about {notice.studentName}, {hourLabel(notice.lessonHour)}
          {notice.email ? ` · ${notice.email}` : ""}
          {notice.phone ? ` · ${notice.phone}` : ""}
        </p>
        <span className="ml-auto flex items-center gap-2">
          <span className="rounded-full bg-ink/8 px-2.5 py-0.5 text-[0.8rem] font-bold">{KIND_LABELS[notice.kind]}</span>
          <span className={`rounded-full px-2.5 py-0.5 text-[0.8rem] font-bold ${waiting ? "bg-[#fff1b8]" : notice.status === "sent" ? "bg-pen-tint text-pen-dark" : "bg-alert-tint text-alert"}`}>
            {waiting ? "Waiting to send" : notice.status === "sent" ? `Sent${notice.sentAt ? ` ${stampUK(notice.sentAt)}` : ""}` : "Could not be sent"}
          </span>
        </span>
      </div>
      <p className="mt-2 rounded-[12px] bg-white/70 px-3.5 py-2.5 text-[0.98rem]">{notice.body}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {waiting && notice.email ? (
          <a href={`mailto:${notice.email}?subject=${encodeURIComponent(SUBJECTS[notice.kind])}&body=${encodeURIComponent(notice.body)}`} className={small}>
            <Mail aria-hidden="true" className="size-4" />
            Open in email
          </a>
        ) : null}
        {waiting && digits ? (
          <a href={`https://wa.me/${digits}?text=${encodeURIComponent(notice.body)}`} target="_blank" rel="noreferrer" className={small}>
            <MessageCircle aria-hidden="true" className="size-4" />
            Open in WhatsApp
          </a>
        ) : null}
        <button type="button" onClick={copy} className={small}>
          {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
          {copied ? "Copied" : "Copy wording"}
        </button>
        {waiting ? (
          <form action={markNoticeSent}>
            <input type="hidden" name="id" value={notice.id} />
            <button type="submit" className={`${small} border-pen/30 text-pen-dark`}>I have sent this</button>
          </form>
        ) : null}
        <form action={removeNotice} className="ml-auto">
          <input type="hidden" name="id" value={notice.id} />
          <button type="submit" className="inline-flex h-10 items-center rounded-full px-3 text-[0.88rem] font-semibold text-ink-soft hover:text-alert" aria-label={`Remove the notice to ${notice.parentName} about ${notice.studentName}`}>
            Remove
          </button>
        </form>
      </div>
    </li>
  );
}
