import type { Metadata } from "next";
import { CalendarDays, FileText, PlayCircle } from "lucide-react";
import { Brand } from "@/components/brand";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

const points = [
  { icon: CalendarDays, title: "Lessons", text: "See when the next lesson is." },
  { icon: FileText, title: "Homework", text: "Open, print or complete the work that has been set." },
  { icon: PlayCircle, title: "Videos", text: "Watch lesson videos made for your child." },
];

export default function LoginPage() {
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-6xl items-center gap-10 px-5 py-10 lg:grid-cols-[1.05fr_27rem] lg:gap-16 lg:px-10">
      {/* Shown on larger screens only: what the portal is for. */}
      <section className="hidden lg:block">
        <Brand />
        <h1 className="mt-10 max-w-[13ch] text-[3.6rem] leading-[1.02]">
          Everything for 11+ preparation, in one calm place.
        </h1>
        <ul className="mt-10 grid max-w-xl gap-3">
          {points.map(({ icon: Icon, title, text }) => (
            <li key={title} className="glass flex items-center gap-4 rounded-(--radius-card) px-5 py-4">
              <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-white text-pen shadow-[inset_0_1px_0_#fff,0_8px_18px_-10px_rgb(19_28_51/0.35)]">
                <Icon aria-hidden="true" className="size-5" strokeWidth={1.9} />
              </span>
              <p>
                <span className="font-bold">{title}.</span> <span className="text-ink-soft">{text}</span>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto w-full max-w-[27rem]">
        <div className="glass-strong rounded-(--radius-panel) p-7 sm:p-10">
          <div className="lg:hidden">
            <Brand />
          </div>
          <h2 className="mt-8 text-[2.1rem] font-extrabold lg:mt-0">Welcome back</h2>
          <p className="mt-2 mb-8 text-ink-soft">Sign in to see lessons, homework and videos.</p>
          <LoginForm />
        </div>
        <p className="mt-6 px-4 text-center text-[0.92rem] text-ink-soft">
          Forgotten your details? Message your tutor and she will send you new ones.
        </p>
      </section>
    </main>
  );
}
