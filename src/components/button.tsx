import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "quiet";

const styles: Record<Variant, string> = {
  primary: "bg-pen text-white hover:bg-pen-dark disabled:bg-pen/60",
  quiet: "border border-line bg-surface text-ink hover:border-ink-soft/50",
};

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      {...props}
      className={`inline-flex h-13 items-center justify-center rounded-(--radius-control) px-6 text-[1.05rem] font-semibold transition-colors disabled:cursor-not-allowed ${styles[variant]} ${className}`}
    />
  );
}
