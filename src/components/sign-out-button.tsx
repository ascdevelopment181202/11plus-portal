import { LogOut } from "lucide-react";
import { signOut } from "@/app/login/actions";

export function SignOutButton({ compact = false }: { compact?: boolean }) {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className={`inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-full border border-hairline bg-white/60 text-[0.9rem] font-semibold whitespace-nowrap text-ink-soft transition-colors hover:bg-white hover:text-ink ${compact ? "w-10" : "px-3.5"}`}
      >
        <LogOut aria-hidden="true" className="size-4" strokeWidth={2} />
        <span className={compact ? "sr-only" : ""}>Sign out</span>
      </button>
    </form>
  );
}
