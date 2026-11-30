import type { Metadata } from "next";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="squared-paper flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-md">
        <div className="rounded-(--radius-card) border border-line bg-surface p-7 shadow-[0_18px_40px_-24px_rgb(27_36_64/0.35)] sm:p-9">
          <p className="font-display text-[1.05rem] font-semibold text-pen">11+ by Maithili</p>
          <h1 className="mt-1 text-[2rem]">Sign in to your portal</h1>
          <p className="mt-2 mb-7 text-ink-soft">
            Lessons, homework and videos, all in one place.
          </p>
          <LoginForm />
        </div>
        <p className="mt-5 px-2 text-center text-[0.95rem] text-ink-soft">
          Forgotten your details? Message your tutor and she will send you new ones.
        </p>
      </div>
    </main>
  );
}
