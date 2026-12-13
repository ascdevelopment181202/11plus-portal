"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Download, FileSearch, ShieldCheck, Trash2 } from "lucide-react";
import { deleteFamily, type DataActionState } from "../data-actions";

const quiet = "inline-flex h-11 items-center gap-2 rounded-full border border-hairline bg-white/70 px-4 text-[0.92rem] font-semibold hover:bg-white";

/**
 * Data protection tools for one family: see or download everything held about them, and, once
 * the child has left, delete it all for good. Deleting asks for the child's name to be typed.
 */
export function RecordsPanel({ studentId, fullName, left }: { studentId: string; fullName: string; left: boolean }) {
  const [asking, setAsking] = useState(false);
  const [typed, setTyped] = useState("");
  const [state, action, pending] = useActionState<DataActionState, FormData>(deleteFamily, {});
  const firstName = fullName.split(" ")[0];
  const matches = typed.trim().toLowerCase() === fullName.trim().toLowerCase();

  return (
    <section aria-labelledby="records-heading" className="glass mt-5 rounded-(--radius-panel) p-5 sm:p-6">
      <h2 id="records-heading" className="flex items-center gap-2.5 text-[1.25rem]">
        <ShieldCheck aria-hidden="true" className="size-5 text-pen-dark" />
        This family&apos;s records
      </h2>
      <p className="mt-1 max-w-[70ch] text-ink-soft">
        If a parent asks what you hold about them or {firstName}, this is the whole of it, ready to print or send.
        {left ? "" : ` Records can be deleted once ${firstName} has left.`}
      </p>
      <div className="mt-4 flex flex-wrap gap-2.5">
        <Link href={`/tutor/students/${studentId}/record`} className={quiet}>
          <FileSearch aria-hidden="true" className="size-4.5" />
          See everything held
        </Link>
        <a href={`/tutor/students/${studentId}/export`} className={quiet}>
          <Download aria-hidden="true" className="size-4.5" />
          Download as a data file
        </a>
        {left && !asking ? (
          <button type="button" onClick={() => setAsking(true)} className={`${quiet} text-alert`}>
            <Trash2 aria-hidden="true" className="size-4.5" />
            Delete all records for good
          </button>
        ) : null}
      </div>

      {left && asking ? (
        <form action={action} className="mt-4 rounded-(--radius-card) border border-alert/25 bg-alert-tint p-4">
          <input type="hidden" name="studentId" value={studentId} />
          <h3 className="text-[1.05rem] text-alert">Delete everything about {fullName}?</h3>
          <p className="mt-1 text-[0.95rem]">
            This removes {firstName}&apos;s details, lessons, messages, work, uploaded photos, test results and invoices, and the family&apos;s logins. A parent with another child here keeps their login. Your library is not touched. It cannot be undone, so download a copy first if you may need one.
          </p>
          <label htmlFor="typed-name" className="mt-3 mb-1.5 block font-semibold">To confirm, type {fullName}</label>
          <input id="typed-name" name="typedName" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" className="field w-full sm:max-w-sm" />
          {state.error ? <p role="alert" className="mt-3 font-semibold text-alert">{state.error}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="submit" disabled={!matches || pending} className="inline-flex h-11 items-center rounded-full bg-alert px-5 text-[0.95rem] font-semibold text-white hover:bg-[#8a1f17] disabled:cursor-not-allowed disabled:opacity-50">
              {pending ? "Deleting" : "Delete for good"}
            </button>
            <button type="button" onClick={() => { setAsking(false); setTyped(""); }} className={quiet}>
              Cancel
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
