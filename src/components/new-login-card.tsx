"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { EmailText } from "@/components/email-text";

type Props = { who: string; signInWith: string; password: string };

/**
 * Shows sign-in details the tutor has just created, with one button that copies a
 * ready-to-send note. The password is shown this once and is not stored anywhere.
 */
export function NewLoginCard({ who, signInWith, password }: Props) {
  const [copied, setCopied] = useState(false);
  const note = `Your 11+ portal sign-in\nSign in with: ${signInWith}\nPassword: ${password}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(note);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Clipboard blocked by the browser: the details are on screen to copy by hand.
    }
  }

  return (
    <div className="rounded-(--radius-card) border border-pen/25 bg-pen-tint/70 p-4">
      <p className="font-bold">Sign-in details for {who}</p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[0.98rem]">
        <dt className="text-ink-soft">Sign in with</dt>
        <dd className="font-semibold"><EmailText value={signInWith} /></dd>
        <dt className="text-ink-soft">Password</dt>
        <dd className="font-mono text-[1.05rem] font-bold tracking-wide">{password}</dd>
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button type="button" onClick={copy} className="inline-flex h-10 items-center gap-2 rounded-full bg-pen px-4 text-[0.9rem] font-semibold text-white hover:bg-pen-dark">
          {copied ? <Check aria-hidden="true" className="size-4" /> : <Copy aria-hidden="true" className="size-4" />}
          {copied ? "Copied" : "Copy to send"}
        </button>
        <p className="text-[0.88rem] text-ink-soft">Shown once only. Send it by WhatsApp or text now.</p>
      </div>
    </div>
  );
}
