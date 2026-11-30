import type { Metadata } from "next";
import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { listCurrentStudents } from "@/lib/students";
import { SignOutButton } from "@/components/sign-out-button";

export const metadata: Metadata = { title: "Home" };

/** Home screen for parents and children. Written to be read easily on a phone. */
export default function FamilyHomePage() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-2xl px-5 pb-12">
      <header className="flex items-center justify-between py-4">
        <p className="font-display text-[1.15rem] font-semibold">11+ by Maithili</p>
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
  const children = await listCurrentStudents();
  const firstName = user.fullName.split(" ")[0];

  if (children.length === 0) {
    return (
      <>
        <h1 className="mt-4 text-[2rem]">Hello, {firstName}</h1>
        <div className="mt-6 rounded-(--radius-card) border border-line bg-surface p-6">
          <h2 className="text-[1.25rem]">There is nothing to show on this account</h2>
          <p className="mt-2 text-ink-soft">
            This usually means lessons have finished. If you think this is a mistake, message your
            tutor.
          </p>
        </div>
      </>
    );
  }

  const isChild = user.role === "student";

  return (
    <>
      <h1 className="mt-4 text-[2rem]">Hello, {firstName}</h1>
      <p className="mt-1 text-ink-soft">
        {isChild ? "Here is what you have to do." : "Here is what is coming up for your family."}
      </p>

      <div className="mt-7 space-y-6">
        {children.map((child) => (
          <section
            key={child.id}
            aria-label={child.fullName}
            className="overflow-hidden rounded-(--radius-card) border border-line bg-surface"
          >
            {isChild ? null : (
              <div className="flex items-baseline justify-between gap-4 border-b border-line-soft px-5 py-4">
                <h2 className="text-[1.3rem]">{child.fullName}</h2>
                {child.yearGroup ? <span className="text-ink-soft">{child.yearGroup}</span> : null}
              </div>
            )}
            <dl className="divide-y divide-line-soft">
              <Row label="Next lesson" value="No lesson booked yet" />
              <Row label="Homework" value="Nothing to do right now" />
              <Row label="Videos" value="No videos yet" />
            </dl>
          </section>
        ))}
      </div>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5 px-5 py-4">
      <dt className="font-semibold">{label}</dt>
      <dd className="text-ink-soft">{value}</dd>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton mt-4 h-9 w-48" />
      <div className="skeleton mt-7 h-44 w-full" />
    </div>
  );
}
