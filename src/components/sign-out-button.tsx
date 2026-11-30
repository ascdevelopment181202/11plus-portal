import { signOut } from "@/app/login/actions";

export function SignOutButton({ className = "" }: { className?: string }) {
  return (
    <form action={signOut}>
      <button
        type="submit"
        className={`rounded-(--radius-control) px-3 py-2 text-[0.95rem] font-semibold text-ink-soft hover:bg-line-soft hover:text-ink ${className}`}
      >
        Sign out
      </button>
    </form>
  );
}
