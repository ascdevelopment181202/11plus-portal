export function PageHeader({ title, lead }: { title: string; lead?: string }) {
  return (
    <header className="mb-7">
      <h1 className="text-[2rem] sm:text-[2.4rem]">{title}</h1>
      {lead ? <p className="mt-2 max-w-[60ch] text-[1.02rem] text-ink-soft">{lead}</p> : null}
    </header>
  );
}
