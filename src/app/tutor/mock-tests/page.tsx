import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ClipboardCheck, Clock, Eye, Pencil, Plus, Send } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { MockTestsPreview } from "@/components/section-previews";
import { stampUK } from "@/lib/dates";
import { listTests } from "@/lib/tests";
import { createTest, duplicateTest } from "./actions";

export const metadata: Metadata = { title: "Mock tests" };

const small = "inline-flex h-10 items-center gap-1.5 rounded-full border border-hairline bg-white/70 px-3.5 text-[0.88rem] font-semibold whitespace-nowrap hover:bg-white";

export default function MockTestsPage() {
  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="text-[2.2rem] sm:text-[2.7rem]">Mock tests</h1>
          <p className="mt-1.5 max-w-[58ch] text-[1.02rem] text-ink-soft">Write your own timed tests, with the answers and marking notes, and give them to any student or group.</p>
        </div>
        <form action={createTest}>
          <button
            type="submit"
            className="inline-flex h-12 items-center gap-2 rounded-(--radius-control) bg-linear-to-b from-[#12917c] to-pen px-5 font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_10px_22px_-10px_rgb(11_122_104/0.75)] hover:from-pen hover:to-pen-dark"
          >
            <Plus aria-hidden="true" className="size-5" />
            Write a new test
          </button>
        </form>
      </header>

      <Suspense
        fallback={
          <div aria-busy="true" aria-label="Loading">
            <div className="skeleton h-28 w-full rounded-(--radius-panel)!" />
            <div className="skeleton mt-3 h-28 w-full rounded-(--radius-panel)!" />
          </div>
        }
      >
        <TestList />
      </Suspense>
    </>
  );
}

async function TestList() {
  const tests = await listTests();
  if (tests.length === 0) {
    return (
      <EmptyState icon={ClipboardCheck} title="No tests written yet" preview={<MockTestsPreview />}>
        <p>Write your own questions, add the answers and marking notes, set a time limit and choose who sits it.</p>
      </EmptyState>
    );
  }
  return (
    <ul className="grid gap-3">
      {tests.map((test) => (
        <li key={test.id} className="glass flex flex-wrap items-center gap-x-6 gap-y-4 rounded-(--radius-panel) p-5">
          <div className="min-w-0 flex-1 basis-72">
            <p className="flex flex-wrap items-center gap-2 text-[0.86rem] font-semibold text-ink-soft">
              <span className={`rounded-full px-2.5 py-0.5 text-[0.8rem] font-bold ${test.status === "ready" ? "bg-pen-tint text-pen-dark" : "bg-[#fff1b8] text-ink"}`}>{test.status === "ready" ? "Ready" : "Draft"}</span>
              Changed {stampUK(test.updatedAt)}
            </p>
            <h2 className="mt-1 text-[1.25rem] break-words">
              <Link href={`/tutor/mock-tests/${test.id}`} className="hover:text-pen-dark">
                {test.title}
              </Link>
            </h2>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-ink-soft">
              <span>
                {test.questions} {test.questions === 1 ? "question" : "questions"}
              </span>
              <span>
                {test.marks} {test.marks === 1 ? "mark" : "marks"}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock aria-hidden="true" className="size-4" />
                {test.minutes} minutes
              </span>
            </p>
            <p className={`mt-0.5 text-[0.9rem] ${test.givenTo > 0 ? "font-semibold text-pen-dark" : "text-ink-soft"}`}>
              {test.givenTo > 0 ? `Given to ${test.givenTo} ${test.givenTo === 1 ? "student" : "students"}` : "Not given out yet"}
            </p>
            {test.toMark > 0 ? (
              <Link href={`/tutor/mock-tests/${test.id}#given`} className="mt-1.5 inline-flex h-9 items-center rounded-full bg-[#fff1b8] px-3.5 text-[0.88rem] font-bold hover:bg-[#ffe78a]">
                {test.toMark} handed in, to mark
              </Link>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {test.status === "ready" ? (
              <Link href={`/tutor/mock-tests/${test.id}/assign`} className={`${small} border-pen/30 text-pen-dark`} aria-label={`Give ${test.title} to students`}>
                <Send aria-hidden="true" className="size-4" />
                Give to students
              </Link>
            ) : null}
            <Link href={`/tutor/mock-tests/${test.id}`} className={small} aria-label={`Edit ${test.title}`}>
              <Pencil aria-hidden="true" className="size-4" />
              Edit
            </Link>
            <Link href={`/tutor/mock-tests/${test.id}/preview`} className={small} aria-label={`Preview ${test.title}`}>
              <Eye aria-hidden="true" className="size-4" />
              Preview
            </Link>
            <form action={duplicateTest}>
              <input type="hidden" name="id" value={test.id} />
              <button type="submit" className={small} aria-label={`Make a copy of ${test.title}`}>
                Make a copy
              </button>
            </form>
          </div>
        </li>
      ))}
    </ul>
  );
}
