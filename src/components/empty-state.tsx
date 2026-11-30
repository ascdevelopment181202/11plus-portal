import type { LucideIcon } from "lucide-react";

/**
 * A placeholder for a section with nothing in it yet. The faint picture above the
 * message shows what the section will look like once it is in use.
 */
export function EmptyState({
  icon: Icon,
  title,
  preview,
  children,
}: {
  icon: LucideIcon;
  title: string;
  preview?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="glass overflow-hidden rounded-(--radius-panel)">
      {preview ? (
        <div aria-hidden="true" className="fade-down pointer-events-none h-52 px-5 pt-5 select-none sm:h-60 sm:px-8 sm:pt-7">
          {preview}
        </div>
      ) : null}
      <div className={`px-6 pb-12 text-center sm:px-10 sm:pb-14 ${preview ? "-mt-10" : "pt-12"}`}>
        <span className="relative mx-auto inline-flex size-16 items-center justify-center rounded-[20px] bg-white text-pen shadow-[inset_0_1px_0_#fff,0_14px_28px_-12px_rgb(19_28_51/0.35)]">
          <Icon aria-hidden="true" className="size-7" strokeWidth={1.75} />
        </span>
        <h2 className="mt-5 text-[1.45rem]">{title}</h2>
        <div className="mx-auto mt-2 max-w-[46ch] text-ink-soft">{children}</div>
      </div>
    </div>
  );
}
