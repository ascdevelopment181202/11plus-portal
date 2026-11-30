import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarDays, FileText, PlayCircle, type LucideIcon } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { listCurrentStudents } from "@/lib/students";
import { Avatar } from "@/components/avatar";
import { Brand } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";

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
  const children = await listCurrentStudents();
  const firstName = user.fullName.split(" ")[0];

  if (children.length === 0) {
    return (
      <>
        <h1 className="mt-6 text-[2.2rem]">Hello, {firstName}</h1>
        <div className="glass mt-7 rounded-(--radius-panel) p-7">
          <h2 className="text-[1.3rem]">There is nothing to show on this account</h2>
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
      <h1 className="mt-6 text-[2.2rem]">Hello, {firstName}</h1>
      <p className="mt-1.5 text-[1.02rem] text-ink-soft">
        {isChild ? "Here is what you have to do." : "Here is what is coming up for your family."}
      </p>

      <div className="mt-7 space-y-5">
        {children.map((child) => (
          <section key={child.id} aria-label={child.fullName} className="glass rounded-(--radius-panel) p-2">
            {isChild ? null : (
              <div className="flex items-center gap-3.5 px-4 pt-3 pb-2">
                <Avatar name={child.fullName} size="lg" />
                <div className="min-w-0">
                  <h2 className="truncate text-[1.3rem]">{child.fullName}</h2>
                  {child.yearGroup ? <p className="text-[0.92rem] text-ink-soft">{child.yearGroup}</p> : null}
                </div>
              </div>
            )}
            <dl>
              <Row icon={CalendarDays} label="Next lesson" value="No lesson booked yet" />
              <Row icon={FileText} label="Homework" value="Nothing to do right now" />
              <Row icon={PlayCircle} label="Videos" value="No videos yet" />
            </dl>
          </section>
        ))}
      </div>
    </>
  );
}

function Row({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3.5 rounded-(--radius-card) px-4 py-3">
      <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-white/80 text-pen shadow-[inset_0_1px_0_#fff]">
        <Icon aria-hidden="true" className="size-5" strokeWidth={1.9} />
      </span>
      <div className="min-w-0">
        <dt className="font-semibold">{label}</dt>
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
