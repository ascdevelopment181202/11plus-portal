import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { BackLink } from "@/components/back-link";
import { Brand } from "@/components/brand";
import { ProtectedPlayer } from "@/components/protected-player";
import { longDayName, shortDay, todayInUK } from "@/lib/dates";
import { durationLabel } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Watch" };

type Item = { title: string; kind: string; duration_seconds: number | null; silence_from_seconds: number | string | null; trim_silence: boolean };

/**
 * The portal's own player. A family reaches a video only through an assignment given to
 * their child, and the database rules decide whether that assignment exists for them.
 */
export default function WatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 pt-5 pb-12 sm:px-6">
      <div className="mb-5">
        <Brand />
      </div>
      <BackLink href="/home">Home</BackLink>
      <Suspense
        fallback={
          <div
            aria-busy="true"
            aria-label="Loading"
            className="skeleton aspect-video w-full rounded-(--radius-panel)!"
          />
        }
      >
        <Player params={params} />
      </Suspense>
    </div>
  );
}

async function Player({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("parent", "student");
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data } = await supabase
    .from("assignments")
    .select(
      "id, note, due_on, students(full_name), library_items(title, kind, duration_seconds, silence_from_seconds, trim_silence)",
    )
    .eq("id", id)
    .maybeSingle();
  const raw = data?.library_items as unknown as Item | Item[] | null;
  const item = Array.isArray(raw) ? raw[0] : raw;
  if (!data || !item || item.kind !== "video") notFound();
  const student = data.students as unknown as
    { full_name: string } | { full_name: string }[] | null;
  const firstName = (
    Array.isArray(student) ? student[0] : student
  )?.full_name.split(" ")[0];

  // If the end of the video is silent, it stops when the sound ends.
  const playUntil = item.trim_silence && item.silence_from_seconds ? Number(item.silence_from_seconds) : null;
  const seconds = playUntil ? Math.round(playUntil) : item.duration_seconds;

  return (
    <article className="glass rounded-(--radius-panel) p-3 sm:p-5">
      {/* Plays here, inside the portal. Every piece of the video is checked against who is signed in, the viewer's name is shown over it, and no download exists. */}
      <ProtectedPlayer src={`/files/${data.id}`} title={item.title} watermark={`${user.fullName} · ${shortDay(todayInUK())}`} playUntil={playUntil} />
      <div className="px-2 pt-4 pb-2">
        <h1 className="text-[1.6rem] break-words sm:text-[1.9rem]">
          {item.title}
        </h1>
        <p className="mt-1 text-ink-soft">
          {[
            firstName ? `For ${firstName}` : null,
            seconds ? durationLabel(seconds) : null,
            data.due_on ? `to watch by ${longDayName(data.due_on)}` : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {data.note ? (
          <p className="mt-3 max-w-[68ch] text-[1.02rem] whitespace-pre-line">
            {data.note}
          </p>
        ) : null}
      </div>
    </article>
  );
}
