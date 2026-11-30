import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { SignOutButton } from "@/components/sign-out-button";
import { TutorNav } from "./nav";

/**
 * Frame for every tutor screen. The menu is plain static markup, so it appears
 * at once and moving between sections feels instant. Only the part that needs
 * to know who is signed in waits for the server.
 */
export default function TutorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 z-10 border-b border-line bg-surface lg:h-dvh lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between px-5 pt-4 pb-1 lg:block lg:px-6 lg:pt-7 lg:pb-6">
          <p className="font-display text-[1.15rem] font-semibold">11+ by Maithili</p>
          <p className="hidden text-[0.95rem] text-ink-soft lg:block">Tutor portal</p>
          <div className="lg:hidden">
            <SignOutButton />
          </div>
        </div>
        <TutorNav />
        <div className="absolute bottom-0 hidden w-full border-t border-line-soft p-4 lg:block">
          <Suspense fallback={<div className="skeleton h-5 w-32" />}>
            <SignedInAs />
          </Suspense>
          <SignOutButton className="-ml-3 mt-1" />
        </div>
      </aside>

      <main className="mx-auto w-full max-w-5xl px-5 py-7 sm:px-8 lg:py-10">
        <Suspense fallback={<ScreenSkeleton />}>
          <TutorOnly>{children}</TutorOnly>
        </Suspense>
      </main>
    </div>
  );
}

/** Blocks the screen for anyone who is not the tutor. */
async function TutorOnly({ children }: { children: React.ReactNode }) {
  await requireRole("tutor");
  return children;
}

async function SignedInAs() {
  const user = await requireRole("tutor");
  return <p className="truncate text-[0.95rem] text-ink-soft">Signed in as {user.fullName}</p>;
}

function ScreenSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton h-9 w-56" />
      <div className="skeleton mt-3 h-5 w-80 max-w-full" />
      <div className="skeleton mt-8 h-40 w-full" />
    </div>
  );
}
