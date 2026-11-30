import type { Metadata } from "next";
import { Brand } from "@/components/brand";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-5 py-10">
      <div className="w-full max-w-[27rem]">
        <div className="glass-strong rounded-(--radius-panel) p-7 sm:p-10">
          <Brand />
          <h1 className="mt-8 text-[2.1rem]">Welcome back</h1>
          <p className="mt-2 mb-8 text-ink-soft">
            Sign in to see lessons, homework and videos.
          </p>
          <LoginForm />
        </div>
        <p className="mt-6 px-4 text-center text-[0.92rem] text-ink-soft">
          Forgotten your details? Message your tutor and she will send you new ones.
        </p>
      </div>
    </main>
  );
}
