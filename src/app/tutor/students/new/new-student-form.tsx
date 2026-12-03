"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Button } from "@/components/button";
import { NewLoginCard } from "@/components/new-login-card";
import type { Group } from "@/lib/students";
import { createStudent, type StudentFormState } from "../actions";
import { StudentFields, labelClass } from "../student-fields";

export function NewStudentForm({ groups }: { groups: Group[] }) {
  const [state, formAction, pending] = useActionState<StudentFormState, FormData>(createStudent, {});

  if (state.created) {
    const { studentId, studentName, logins, notes } = state.created;
    return (
      <div className="glass rounded-(--radius-panel) p-6 sm:p-8">
        <h2 className="text-[1.5rem]">{studentName} has been added</h2>
        {logins.length > 0 ? (
          <p className="mt-2 text-ink-soft">Send each person their sign-in details below. They are shown this once.</p>
        ) : (
          <p className="mt-2 text-ink-soft">No logins were created. You can add parents from the student&apos;s page.</p>
        )}
        <div className="mt-5 grid gap-3">
          {logins.map((login) => (
            <NewLoginCard key={login.signInWith} {...login} />
          ))}
          {notes.map((note) => (
            <p key={note} className="rounded-(--radius-control) bg-white/70 px-4 py-3 text-[0.96rem]">
              {note}
            </p>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={`/tutor/students/${studentId}`} className="inline-flex h-12 items-center rounded-(--radius-control) bg-pen px-5 font-semibold text-white hover:bg-pen-dark">
            Open {studentName.split(" ")[0]}&apos;s page
          </Link>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-12 items-center rounded-(--radius-control) border border-hairline bg-white/70 px-5 font-semibold hover:bg-white"
          >
            Add another student
          </button>
        </div>
      </div>
    );
  }

  const v = state.values;
  return (
    <form action={formAction} className="grid gap-5" noValidate>
      {state.error ? (
        <p role="alert" className="rounded-(--radius-control) border border-alert/25 bg-alert-tint px-4 py-3 text-alert">
          {state.error}
        </p>
      ) : null}

      <section className="glass rounded-(--radius-panel) p-6 sm:p-8">
        <h2 className="mb-5 text-[1.25rem]">The student</h2>
        <StudentFields values={v} groups={groups} selectedGroupIds={[]} />
      </section>

      <section className="glass rounded-(--radius-panel) p-6 sm:p-8">
        <h2 className="text-[1.25rem]">Parents</h2>
        <p className="mt-1 mb-5 text-ink-soft">
          Each parent gets their own login. The email address is used to sign in and for lesson notices. The mobile number is for WhatsApp or text.
        </p>
        {[1, 2].map((n) => (
          <fieldset key={n} className={`grid gap-4 sm:grid-cols-3 ${n === 2 ? "mt-5 border-t border-hairline pt-5" : ""}`}>
            <legend className="sr-only">Parent {n}</legend>
            <div>
              <label htmlFor={`parent${n}Name`} className={labelClass}>
                {n === 1 ? "Parent's name" : "Second parent (optional)"}
              </label>
              <input id={`parent${n}Name`} name={`parent${n}Name`} className="field" defaultValue={v?.[`parent${n}Name`]} autoComplete="off" />
            </div>
            <div>
              <label htmlFor={`parent${n}Email`} className={labelClass}>
                Email
              </label>
              <input id={`parent${n}Email`} name={`parent${n}Email`} type="email" className="field" defaultValue={v?.[`parent${n}Email`]} autoComplete="off" />
            </div>
            <div>
              <label htmlFor={`parent${n}Phone`} className={labelClass}>
                Mobile
              </label>
              <input id={`parent${n}Phone`} name={`parent${n}Phone`} type="tel" className="field" placeholder="+44" defaultValue={v?.[`parent${n}Phone`]} autoComplete="off" />
            </div>
          </fieldset>
        ))}
      </section>

      <section className="glass rounded-(--radius-panel) p-6 sm:p-8">
        <h2 className="text-[1.25rem]">The child&apos;s own login (optional)</h2>
        <p className="mt-1 mb-5 text-ink-soft">
          Give the child a simple username if they should sign in themselves. No email address is needed. Leave it empty and they use a parent&apos;s login.
        </p>
        <div className="max-w-sm">
          <label htmlFor="username" className={labelClass}>
            Username
          </label>
          <input id="username" name="username" className="field" placeholder="for example rowan.oakley" defaultValue={v?.username} autoCapitalize="none" autoComplete="off" spellCheck={false} />
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Adding student" : "Add student"}
        </Button>
        <Link href="/tutor/students" className="inline-flex h-13 items-center px-4 font-semibold text-ink-soft hover:text-ink">
          Cancel
        </Link>
      </div>
    </form>
  );
}
