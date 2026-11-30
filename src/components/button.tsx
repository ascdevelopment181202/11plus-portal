import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "quiet";

const styles: Record<Variant, string> = {
  primary:
    "bg-linear-to-b from-[#12917c] to-pen text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_10px_22px_-10px_rgb(11_122_104/0.75)] hover:from-pen hover:to-pen-dark disabled:opacity-60",
  quiet: "border border-hairline bg-white/70 text-ink hover:bg-white",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`inline-flex h-13 items-center justify-center gap-2 rounded-(--radius-control) px-6 text-[1.02rem] font-semibold transition-colors disabled:cursor-not-allowed ${styles[variant]} ${className}`}
    />
  );
}
