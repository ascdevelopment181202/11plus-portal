"use client";

import Link from "next/link";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ClipboardCheck,
  FileText,
  MessageSquareText,
  PlayCircle,
  ReceiptText,
  Settings,
  Users,
} from "lucide-react";

/** The tutor's menu. These are the only sections the portal has. Messages was added at her request on 30 Nov. */
const sections = [
  { href: "/tutor/students", label: "Students", icon: Users },
  { href: "/tutor/schedule", label: "Schedule", icon: CalendarDays },
  { href: "/tutor/messages", label: "Messages", icon: MessageSquareText },
  { href: "/tutor/assignments", label: "Assignments", icon: FileText },
  { href: "/tutor/videos", label: "Videos", icon: PlayCircle },
  { href: "/tutor/mock-tests", label: "Mock tests", icon: ClipboardCheck },
  { href: "/tutor/invoices", label: "Invoices", icon: ReceiptText },
  { href: "/tutor/settings", label: "Settings", icon: Settings },
] as const;

/**
 * One menu, two shapes: a side list on a computer, a floating bar at the bottom of a phone.
 * The links themselves are static. Only the "you are here" highlight needs the current
 * address, so it is filled in a moment later on pages whose address is not known in advance.
 */
export function TutorNav() {
  return (
    <Suspense fallback={<NavList pathname="" />}>
      <ActiveNav />
    </Suspense>
  );
}

function ActiveNav() {
  return <NavList pathname={usePathname()} />;
}

function NavList({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Main menu">
      <ul className="flex gap-1 overflow-x-auto p-1.5 lg:flex-col lg:gap-1 lg:overflow-visible lg:p-0">
        {sections.map(({ href, label, icon: Icon }) => {
          const current = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="shrink-0 grow basis-0 lg:grow-0 lg:basis-auto">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`flex min-w-[4.6rem] flex-col items-center gap-1 rounded-[16px] px-2 py-2 text-[0.72rem] font-semibold whitespace-nowrap transition-colors lg:min-w-0 lg:flex-row lg:gap-3 lg:rounded-(--radius-control) lg:px-3.5 lg:py-2.5 lg:text-[0.98rem] ${
                  current
                    ? "bg-white text-pen-dark shadow-[0_1px_2px_rgb(19_28_51/0.06),0_10px_20px_-12px_rgb(19_28_51/0.35)]"
                    : "text-ink-soft hover:bg-white/55 hover:text-ink"
                }`}
              >
                <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={current ? 2.25 : 1.9} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
