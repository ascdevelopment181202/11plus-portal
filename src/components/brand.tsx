/** The portal's name with its "11+" mark. */
export function Brand({ note }: { note?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="inline-flex size-10 items-center justify-center rounded-[13px] bg-linear-to-br from-[#12917c] to-pen-dark text-[0.95rem] font-extrabold tracking-tight text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_8px_16px_-8px_rgb(11_122_104/0.8)]"
      >
        11+
      </span>
      <div className="leading-tight">
        <p className="font-bold tracking-tight">11+ by Maithili</p>
        {note ? <p className="text-[0.86rem] text-ink-soft">{note}</p> : null}
      </div>
    </div>
  );
}
