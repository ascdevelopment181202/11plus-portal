"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** The tutor's menu. These are the only sections the portal has. */
const sections = [
  { href: "/tutor/students", label: "Students" },
  { href: "/tutor/schedule", label: "Schedule" },
  { href: "/tutor/assignments", label: "Assignments" },
  { href: "/tutor/videos", label: "Videos" },
  { href: "/tutor/mock-tests", label: "Mock tests" },
  { href: "/tutor/invoices", label: "Invoices" },
  { href: "/tutor/settings", label: "Settings" },
] as const;

export function TutorNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Main menu">
      <ul className="flex gap-1 overflow-x-auto px-3 py-2 lg:flex-col lg:overflow-visible lg:px-3 lg:py-0">
        {sections.map(({ href, label }) => {
          const current = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href} className="shrink-0">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`block rounded-(--radius-control) px-3.5 py-2.5 font-semibold whitespace-nowrap transition-colors ${
                  current
                    ? "bg-pen-tint text-pen-dark"
                    : "text-ink-soft hover:bg-line-soft hover:text-ink"
                }`}
              >
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
