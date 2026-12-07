import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCheck, Clock, ExternalLink, Send } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { BackLink } from "@/components/back-link";
import { shortDay, stampUK } from "@/lib/dates";
import { durationLabel, KINDS, sizeLabel, typeLabel } from "@/lib/files";
import { getItemRecord } from "@/lib/library";

export const metadata: Metadata = { title: "Who has had this" };

/** The delivery record for one worksheet: every student who has had it, how often, and whether it was opened. */
export default async function ItemRecordPage({ params }: { params: Promise<{ id: string }> }) {
  const record = await getItemRecord((await params).id);
  if (!record) notFound();
  const { item, rows } = record;
  const video = item.kind === "video";
  const base = KINDS[item.kind].base;
  const small = "inline-flex h-11 items-center gap-2 rounded-full border border-hairline bg-white/70 px-4 text-[0.92rem] font-semibold hover:bg-white";

  return (
    <>
      <BackLink href={base}>{video ? "Videos" : "Library"}</BackLink>
      <header className="glass rounded-(--radius-panel) p-5 sm:p-7">
        <p className="text-[0.9rem] font-semibold text-ink-soft">{[item.folderName, item.topic, item.yearGroup, typeLabel(item.fileName), video && item.durationSeconds ? durationLabel(item.durationSeconds) : sizeLabel(item.sizeBytes)].filter(Boolean).join(" · ")}</p>
        <h1 className="mt-1 text-[1.9rem] break-words sm:text-[2.2rem]">{item.title}</h1>
        <p className="mt-1 text-ink-soft">Uploaded once, on {stampUK(item.createdAt)}. Every student below uses this one copy.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={`${base}/assign?items=${item.id}`} className="inline-flex h-11 items-center gap-2 rounded-full bg-pen px-5 text-[0.95rem] font-semibold text-white hover:bg-pen-dark">
            <Send aria-hidden="true" className="size-4.5" />
            Give to students
          </Link>
          <a href={`/files/${item.id}?from=library`} target="_blank" rel="noreferrer" className={small}>
            <ExternalLink aria-hidden="true" className="size-4.5" />
            {video ? "Play" : "Open"}
          </a>
        </div>
      </header>

      <section aria-labelledby="record-heading" className="glass mt-5 rounded-(--radius-panel) p-5 sm:p-6">
        <h2 id="record-heading" className="text-[1.25rem]">
          Who has had it <span className="ml-1 text-[0.95rem] font-semibold text-ink-soft">{rows.length}</span>
        </h2>
        {rows.length === 0 ? (
          <p className="mt-3 text-ink-soft">Nobody yet. Press &ldquo;Give to students&rdquo; to give it out.</p>
        ) : (
          <ul className="mt-4 grid gap-2">
            {rows.map((row) => {
              const given = row.times - row.upcoming;
              return (
                <li key={row.studentId} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-(--radius-card) bg-white/55 p-3.5">
                  <Avatar name={row.studentName} size="sm" />
                  <p className="min-w-0 basis-56 grow">
                    <Link href={`/tutor/students/${row.studentId}`} className="font-bold hover:text-pen-dark">
                      {row.studentName}
                    </Link>
                    {row.left ? <span className="ml-2 text-ink-soft">(has left)</span> : null}
                    <span className="block text-[0.9rem] text-ink-soft">
                      {row.times === 1
                        ? `${row.upcoming ? "Arrives" : "Given"} ${shortDay(row.firstOn)}`
                        : `${given} given${row.upcoming ? `, ${row.upcoming} still to come` : ""} · ${shortDay(row.firstOn)} to ${shortDay(row.lastOn)}`}
                    </span>
                  </p>
                  {row.lastOpened ? (
                    <p className="flex items-center gap-2 text-[0.92rem] font-semibold text-pen-dark">
                      <CheckCheck aria-hidden="true" className="size-4.5 shrink-0" />
                      <span>
                        {given > 1 ? `${video ? "Watched" : "Opened"} ${row.opened} of ${given}. Last: ` : video ? "Watched by " : "Opened by "}
                        {row.lastOpened.name}, {stampUK(row.lastOpened.at)}
                      </span>
                    </p>
                  ) : (
                    <p className="flex items-center gap-2 text-[0.92rem] text-ink-soft">
                      <Clock aria-hidden="true" className="size-4 shrink-0" />
                      {given === 0 ? "Not visible to the family yet" : video ? "Not watched yet" : "Not opened yet"}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
