"use client";

import { Printer } from "lucide-react";

export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="inline-flex h-12 items-center gap-2 rounded-(--radius-control) bg-pen px-5 font-semibold text-white hover:bg-pen-dark">
      <Printer aria-hidden="true" className="size-5" />
      {label}
    </button>
  );
}
