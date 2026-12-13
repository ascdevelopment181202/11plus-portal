import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Download } from "lucide-react";
import { BackLink } from "@/components/back-link";
import { PrintButton } from "@/components/print-button";
import { requireRole } from "@/lib/auth";
import { hourLabel, longDayName, monthName, stampUK } from "@/lib/dates";
import { getFamilyRecord } from "@/lib/family-record";
import { pounds } from "@/lib/money";

export const metadata: Metadata = { title: "Everything held about a family" };

const LESSON: Record<string, string> = { confirmed: "went ahead or is going ahead", unconfirmed: "not confirmed", cancelled: "did not happen" };

/**
 * Everything the portal holds about one child and their family on one page, to read, print or
 * save as a PDF. This is what she gives a parent who asks for a copy of their data.
 */
export default async function FamilyRecordPage({ params }: { params: Promise<{ id: string }> }) {
  await requireRole("tutor");
  const { id } = await params;
  const record = await getFamilyRecord(id);
  if (!record) notFound();
  const { student } = record;
  const none = <p className="text-ink-soft">Nothing held.</p>;
  const seen = (people: { name: string; at: string }[]) => (people.length > 0 ? `Opened by ${people.map((person) => `${person.name}, ${stampUK(person.at)}`).join("; ")}` : "Not opened");

  return (
    <>
      <div className="print:hidden">
        <BackLink href={`/tutor/students/${id}`}>{student.name}</BackLink>
      </div>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[2rem] sm:text-[2.4rem]">Everything held about {student.name}</h1>
          <p className="mt-1 text-ink-soft">and their family, as at {stampUK(record.preparedAt)}. Uploaded photos are counted here; the pictures themselves are on the marking screens.</p>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <PrintButton label="Print or save as PDF" />
          <a href={`/tutor/students/${id}/export`} className="inline-flex h-11 items-center gap-2 rounded-full border border-hairline bg-white/70 px-4 text-[0.92rem] font-semibold hover:bg-white">
            <Download aria-hidden="true" className="size-4.5" />
            Download as a data file
          </a>
        </div>
      </header>

      <div className="grid gap-4 pb-28 print:pb-0">
        <Block title="The child">
          <Facts
            rows={[
              ["Name", student.name],
              ["Year group", student.yearGroup ?? "Not set"],
              ["Status", student.status === "left" ? `Ex-student${student.leftAt ? `, left ${stampUK(student.leftAt)}` : ""}` : "Current student"],
              ["Groups", student.groups.join(", ") || "None"],
              ["Own login", student.ownLoginUsername ? `Username ${student.ownLoginUsername}` : "None"],
              ["Tutor's notes", student.notes ?? "None"],
            ]}
          />
        </Block>
        <Block title="Parents">
          {record.parents.length === 0
            ? none
            : record.parents.map((parent) => <Facts key={parent.name + parent.email} rows={[["Name", parent.name], ["Email (also their sign-in)", parent.email ?? "None"], ["Mobile", parent.mobile ?? "None"]]} />)}
        </Block>
        <Block title={`Lessons (${record.lessons.length})`}>
          {record.lessons.length === 0 ? none : <List items={record.lessons.map((lesson) => `${longDayName(lesson.date)} ${lesson.date.slice(0, 4)}, ${hourLabel(lesson.startHour)}: ${LESSON[lesson.status] ?? lesson.status}`)} />}
        </Block>
        <Block title={`Messages received (${record.messages.length})`}>
          {record.messages.length === 0
            ? none
            : record.messages.map((message) => (
                <div key={message.sentAt + message.title} className="mb-3 last:mb-0">
                  <p className="font-bold">{message.title}</p>
                  <p className="text-[0.9rem] text-ink-soft">Sent {stampUK(message.sentAt)}. {seen(message.openedBy)}.</p>
                  <p className="mt-1 whitespace-pre-line">{message.text}</p>
                </div>
              ))}
        </Block>
        <Block title={`Lesson notices (${record.lessonNotices.length})`}>
          {record.lessonNotices.length === 0 ? none : <List items={record.lessonNotices.map((notice) => `Lesson on ${longDayName(notice.lessonDate)} at ${hourLabel(notice.lessonHour)}, to ${notice.to}: ${notice.status}${notice.sentAt ? `, ${stampUK(notice.sentAt)}${notice.sentVia ? ` (${notice.sentVia})` : ""}` : ""}. "${notice.text}"`)} />}
        </Block>
        <Block title={`Worksheets and videos (${record.worksheetsAndVideos.length})`}>
          {record.worksheetsAndVideos.length === 0
            ? none
            : record.worksheetsAndVideos.map((item, index) => (
                <div key={index} className="mb-3 last:mb-0">
                  <p className="font-bold">
                    {item.title} <span className="font-normal text-ink-soft">({item.kind})</span>
                  </p>
                  <p className="text-[0.9rem] text-ink-soft">
                    Given {longDayName(item.givenOn)}. {seen(item.openedBy)}.{item.handedInAt ? ` Handed in ${stampUK(item.handedInAt)}${item.photosHandedIn > 0 ? `, ${item.photosHandedIn} ${item.photosHandedIn === 1 ? "photo" : "photos"}` : ""}.` : ""}
                    {item.returnedAt ? ` Returned ${stampUK(item.returnedAt)}${item.mark ? `, ${item.mark}` : ""}.` : ""}
                  </p>
                  {item.note ? <p className="mt-1 whitespace-pre-line">Note: {item.note}</p> : null}
                  {item.typedAnswer ? <p className="mt-1 whitespace-pre-line">Typed answers: {item.typedAnswer}</p> : null}
                  {item.feedback ? <p className="mt-1 whitespace-pre-line">Feedback: {item.feedback}</p> : null}
                </div>
              ))}
        </Block>
        <Block title={`Mock tests (${record.mockTests.length})`}>
          {record.mockTests.length === 0
            ? none
            : record.mockTests.map((test, index) => (
                <div key={index} className="mb-3 last:mb-0">
                  <p className="font-bold">{test.title}</p>
                  <p className="text-[0.9rem] text-ink-soft">
                    Given {longDayName(test.givenOn)}.{test.satOn ? ` Sat ${test.how}, started ${stampUK(test.satOn)}.` : " Not sat."}
                    {test.handedInAt ? ` Handed in ${stampUK(test.handedInAt)}${test.photosHandedIn > 0 ? `, ${test.photosHandedIn} ${test.photosHandedIn === 1 ? "photo" : "photos"}` : ""}.` : ""}
                    {test.releasedAt && test.score ? ` Result: ${test.score}.` : ""}
                  </p>
                  {test.comment ? <p className="mt-1 whitespace-pre-line">Comment: {test.comment}</p> : null}
                </div>
              ))}
        </Block>
        <Block title={`Invoices (${record.invoices.length})`}>
          {record.invoices.length === 0
            ? none
            : record.invoices.map((invoice) => (
                <div key={invoice.number} className="mb-3 last:mb-0">
                  <p className="font-bold">
                    {monthName(invoice.month)}: {pounds(invoice.totalPence)} <span className="font-normal text-ink-soft">(invoice {invoice.number}, {invoice.status})</span>
                  </p>
                  <List items={invoice.lines.map((line) => `${line.description}: ${line.quantity} at ${pounds(line.unitPence)}`)} />
                </div>
              ))}
        </Block>
      </div>
    </>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="glass rounded-(--radius-panel) p-5 sm:p-6 print:break-inside-avoid print:rounded-none print:border-0 print:border-b print:border-hairline print:bg-white print:p-0 print:py-4 print:shadow-none">
      <h2 className="mb-2.5 text-[1.2rem]">{title}</h2>
      {children}
    </section>
  );
}

function Facts({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="mb-3 grid gap-x-6 gap-y-1 last:mb-0 sm:grid-cols-[12rem_1fr]">
      {rows.map(([name, value]) => (
        <div key={name} className="contents">
          <dt className="text-ink-soft">{name}</dt>
          <dd className="break-words whitespace-pre-line">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="grid gap-0.5">
      {items.map((item, index) => (
        <li key={index} className="break-words">{item}</li>
      ))}
    </ul>
  );
}
