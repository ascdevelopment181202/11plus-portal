/** A calm placeholder for a screen or list with nothing in it yet. */
export function EmptyState({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-(--radius-card) border border-dashed border-line bg-surface px-6 py-10 sm:px-10">
      <h2 className="text-[1.3rem]">{title}</h2>
      <div className="mt-2 max-w-[58ch] text-ink-soft">{children}</div>
    </div>
  );
}
