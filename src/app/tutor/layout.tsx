import { Suspense } from "react";
import { requireRole } from "@/lib/auth";
import { Avatar } from "@/components/avatar";
import { Brand } from "@/components/brand";
import { SignOutButton } from "@/components/sign-out-button";
import { TutorNav } from "./nav";

/**
 * Frame for every tutor screen. The menu is plain static markup, so it appears
 * at once and moving between sections feels instant. Only the part that needs
 * to know who is signed in waits for the server.
 */
export default function TutorLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[18.5rem_minmax(0,1fr)]">
      {/*
        The menu and the page are each pinned to their own column and to row 1, rather than
        relying on being the only two children in the right order. A browser extension that
        injects an element into the page cannot then push the page into the menu's column.
      */}

      {/* Computer: floating glass side panel. Phone: floating glass bar at the bottom. */}
      <aside className="glass fixed inset-x-3 bottom-3 z-20 rounded-[22px] print:hidden lg:sticky lg:inset-auto lg:top-4 lg:col-start-1 lg:row-start-1 lg:m-4 lg:mr-0 lg:flex lg:h-[calc(100dvh-2rem)] lg:flex-col lg:rounded-(--radius-panel) lg:p-4">
        <div className="hidden px-2 pt-2 pb-7 lg:block">
          <Brand note="Tutor portal" />
        </div>
        <TutorNav />
        <div className="mt-auto hidden items-center justify-between gap-2 rounded-(--radius-card) bg-white/55 p-2.5 lg:flex">
          <Suspense fallback={<div className="skeleton h-9 w-32" />}>
            <SignedInAs />
          </Suspense>
          <SignOutButton compact />
        </div>
      </aside>

      <div className="min-w-0 lg:col-start-2 lg:row-start-1">
        {/* Phone: brand bar at the top. */}
        <header className="flex items-center justify-between px-5 pt-4 lg:hidden print:hidden">
          <Brand />
          <SignOutButton compact />
        </header>

        <main className="mx-auto w-full max-w-5xl min-w-0 px-5 pt-7 pb-32 sm:px-8 lg:px-10 lg:pt-12 lg:pb-12">
          <Suspense fallback={<ScreenSkeleton />}>
            <TutorOnly>{children}</TutorOnly>
          </Suspense>
        </main>
      </div>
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
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <Avatar name={user.fullName} size="sm" />
      <p className="truncate text-[0.92rem] font-semibold">{user.fullName}</p>
    </div>
  );
}

function ScreenSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="skeleton h-10 w-56" />
      <div className="skeleton mt-3 h-5 w-80 max-w-full" />
      <div className="skeleton mt-8 h-48 w-full rounded-(--radius-panel)!" />
    </div>
  );
}
