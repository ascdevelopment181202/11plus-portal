import type { LucideIcon } from "lucide-react";

/** A calm placeholder for a screen or list with nothing in it yet. */
export function EmptyState({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="glass rounded-(--radius-panel) px-6 py-12 text-center sm:px-10 sm:py-16">
      <span className="mx-auto inline-flex size-16 items-center justify-center rounded-[20px] bg-white/80 text-pen shadow-[inset_0_1px_0_#fff,0_10px_24px_-12px_rgb(19_28_51/0.3)]">
        <Icon aria-hidden="true" className="size-7" strokeWidth={1.75} />
      </span>
      <h2 className="mt-5 text-[1.35rem]">{title}</h2>
      <div className="mx-auto mt-2 max-w-[46ch] text-ink-soft">{children}</div>
    </div>
  );
}
