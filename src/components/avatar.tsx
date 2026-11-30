/** A round badge with a person's initials. The tint is picked from the name, so it stays the same every visit. */
const tints = [
  "from-[#8fe0cd] to-[#4fb7a1]",
  "from-[#a9c0ff] to-[#6f8fe8]",
  "from-[#ffc9ae] to-[#f29a72]",
  "from-[#d2c2ff] to-[#9d86e6]",
  "from-[#ffe19a] to-[#e9b949]",
];

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");
  const tint = tints[[...name].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % tints.length];
  const box = { sm: "size-9 text-[0.8rem]", md: "size-11 text-[0.9rem]", lg: "size-14 text-[1.1rem]" }[size];

  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-linear-to-br font-bold text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.6)] ${tint} ${box}`}
    >
      {initials}
    </span>
  );
}
