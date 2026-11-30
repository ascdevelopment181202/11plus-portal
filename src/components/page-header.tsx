export function PageHeader({ title, lead }: { title: string; lead?: string }) {
  return (
    <header className="mb-7">
      <h1 className="text-[1.9rem] sm:text-[2.2rem]">{title}</h1>
      {lead ? <p className="mt-1.5 max-w-[60ch] text-ink-soft">{lead}</p> : null}
    </header>
  );
}
