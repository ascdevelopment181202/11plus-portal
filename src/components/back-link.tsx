import Link from "next/link";
import { ChevronLeft } from "lucide-react";

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="mb-4 -ml-1 inline-flex items-center gap-1 text-[0.95rem] font-semibold text-ink-soft hover:text-ink">
      <ChevronLeft aria-hidden="true" className="size-4" />
      {children}
    </Link>
  );
}
