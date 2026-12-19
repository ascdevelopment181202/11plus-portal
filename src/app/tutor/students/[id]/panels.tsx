"use client";

import { useActionState, useState } from "react";
import { KeyRound, Mail, Phone, Plus } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { NewLoginCard } from "@/components/new-login-card";
import type { Parent, StudentProfile } from "@/lib/students";
import {
  addParent,
  createChildLogin,
  removeLogin,
  resetPassword,
  updateParent,
  type LoginActionState,
} from "../actions";
import { labelClass } from "../student-fields";
import { EmailText } from "@/components/email-text";

const smallButton =
  "inline-flex h-10 items-center gap-2 rounded-full border border-hairline bg-white/60 px-4 text-[0.9rem] font-semibold text-ink-soft transition-colors hover:bg-white hover:text-ink disabled:opacity-60";
const primarySmall =
  "inline-flex h-11 items-center gap-2 rounded-full bg-pen px-5 text-[0.95rem] font-semibold text-white transition-colors hover:bg-pen-dark disabled:opacity-60";

function Feedback({ state }: { state: LoginActionState }) {
  return (
    <>
      {state.error ? (
        <p role="alert" className="mt-3 rounded-(--radius-control) border border-alert/25 bg-alert-tint px-4 py-3 text-[0.95rem] text-alert">
          {state.error}
        </p>
      ) : null}
      {state.notice ? <p role="status" className="mt-3 rounded-(--radius-control) bg-pen-tint px-4 py-3 text-[0.95rem] font-semibold text-pen-dark">{state.notice}</p> : null}
      {state.login ? (
        <div className="mt-3">
          <NewLoginCard {...state.login} />
        </div>
      ) : null}
    </>
  );
}

/** One parent: contact details, with edit, new password and remove. */
function ParentRow({ parent, studentId }: { parent: Parent; studentId: string }) {
  const [editing, setEditing] = useState(false);
  const [saveState, saveAction, saving] = useActionState<LoginActionState, FormData>(updateParent, {});
  const [resetState, resetAction, resetting] = useActionState<LoginActionState, FormData>(resetPassword, {});

  return (
    <li className="rounded-(--radius-card) bg-white/55 p-4">
      {editing ? (
        <form action={saveAction} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="userId" value={parent.id} />
          <div>
            <label htmlFor={`name-${parent.id}`} className={labelClass}>Name</label>
            <input id={`name-${parent.id}`} name="fullName" className="field" defaultValue={parent.fullName} required />
          </div>
          <div>
            <label htmlFor={`phone-${parent.id}`} className={labelClass}>Mobile</label>
            <input id={`phone-${parent.id}`} name="phone" type="tel" className="field" defaultValue={parent.phone ?? ""} />
          </div>
          <div className="flex gap-2 sm:col-span-2">
            <button type="submit" disabled={saving} className={primarySmall}>{saving ? "Saving" : "Save"}</button>
            <button type="button" onClick={() => setEditing(false)} className={smallButton}>Done</button>
          </div>
          <div className="sm:col-span-2"><Feedback state={saveState} /></div>
        </form>
      ) : (
        <>
          <p className="text-[1.08rem] font-bold">{parent.fullName}</p>
          <dl className="mt-1.5 grid gap-1 text-[0.96rem] text-ink-soft">
            <div className="flex items-center gap-2">
              <dt><Phone aria-label="Mobile" className="size-4" /></dt>
              <dd>{parent.phone ?? "No mobile number yet"}</dd>
            </div>
            <div className="flex items-center gap-2">
              <dt><Mail aria-label="Signs in with" className="size-4" /></dt>
              <dd>{parent.email ? <EmailText value={parent.email} /> : null}</dd>
            </div>
          </dl>
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setEditing(true)} className={smallButton}>Edit</button>
            <form action={resetAction}>
              <input type="hidden" name="userId" value={parent.id} />
              <input type="hidden" name="who" value={parent.fullName} />
              <input type="hidden" name="signInWith" value={parent.email ?? ""} />
              <button type="submit" disabled={resetting} className={smallButton}>
                <KeyRound aria-hidden="true" className="size-4" />
                {resetting ? "Making a new password" : "New password"}
              </button>
            </form>
            <form action={removeLogin}>
              <input type="hidden" name="userId" value={parent.id} />
              <input type="hidden" name="studentId" value={studentId} />
              <ConfirmButton label="Remove" question={`Remove ${parent.fullName}?`} confirmLabel="Yes, remove" tone="danger" />
            </form>
          </div>
          <Feedback state={resetState} />
        </>
      )}
    </li>
  );
}

export function ParentsPanel({ student }: { student: StudentProfile }) {
  const [adding, setAdding] = useState(false);
  const [state, formAction, pending] = useActionState<LoginActionState, FormData>(addParent, {});

  return (
    <section aria-labelledby="parents-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 id="parents-heading" className="text-[1.25rem]">Parents</h2>
        {student.parents.length < 2 && !adding ? (
          <button type="button" onClick={() => setAdding(true)} className={smallButton}>
            <Plus aria-hidden="true" className="size-4" />
            Add a parent
          </button>
        ) : null}
      </div>

      {student.parents.length === 0 && !adding ? (
        <p className="text-ink-soft">No parent has been added yet. Add one so they can sign in and receive lesson notices.</p>
      ) : (
        <ul className="grid gap-3">
          {student.parents.map((parent) => (
            <ParentRow key={parent.id} parent={parent} studentId={student.id} />
          ))}
        </ul>
      )}

      {adding ? (
        <form action={formAction} className="mt-4 grid gap-3 rounded-(--radius-card) bg-white/55 p-4 sm:grid-cols-3">
          <input type="hidden" name="studentId" value={student.id} />
          <div>
            <label htmlFor="new-parent-name" className={labelClass}>Parent&apos;s name</label>
            <input id="new-parent-name" name="fullName" className="field" autoComplete="off" required />
          </div>
          <div>
            <label htmlFor="new-parent-email" className={labelClass}>Email</label>
            <input id="new-parent-email" name="email" type="email" className="field" autoComplete="off" required />
          </div>
          <div>
            <label htmlFor="new-parent-phone" className={labelClass}>Mobile</label>
            <input id="new-parent-phone" name="phone" type="tel" className="field" placeholder="+44" autoComplete="off" />
          </div>
          <div className="flex gap-2 sm:col-span-3">
            <button type="submit" disabled={pending} className={primarySmall}>{pending ? "Adding" : "Add parent"}</button>
            <button type="button" onClick={() => setAdding(false)} className={smallButton}>Done</button>
          </div>
        </form>
      ) : null}
      <Feedback state={state} />
    </section>
  );
}

export function ChildLoginPanel({ student }: { student: StudentProfile }) {
  const [createState, createAction, creating] = useActionState<LoginActionState, FormData>(createChildLogin, {});
  const [resetState, resetAction, resetting] = useActionState<LoginActionState, FormData>(resetPassword, {});
  const firstName = student.fullName.split(" ")[0];

  return (
    <section aria-labelledby="child-login-heading" className="glass rounded-(--radius-panel) p-5 sm:p-6">
      <h2 id="child-login-heading" className="text-[1.25rem]">{firstName}&apos;s own login</h2>
      {student.login ? (
        <>
          <p className="mt-2 text-ink-soft">
            {firstName} signs in with the username <span className="font-bold text-ink">{student.login.username}</span>.
          </p>
          <div className="mt-3.5 flex flex-wrap items-center gap-2">
            <form action={resetAction}>
              <input type="hidden" name="userId" value={student.login.userId} />
              <input type="hidden" name="who" value={student.fullName} />
              <input type="hidden" name="signInWith" value={student.login.username} />
              <button type="submit" disabled={resetting} className={smallButton}>
                <KeyRound aria-hidden="true" className="size-4" />
                {resetting ? "Making a new password" : "New password"}
              </button>
            </form>
            <form action={removeLogin}>
              <input type="hidden" name="userId" value={student.login.userId} />
              <input type="hidden" name="studentId" value={student.id} />
              <ConfirmButton label="Remove login" question={`Remove ${firstName}'s login?`} confirmLabel="Yes, remove" tone="danger" />
            </form>
          </div>
          <Feedback state={resetState} />
        </>
      ) : (
        <>
          <p className="mt-2 text-ink-soft">
            {firstName} uses a parent&apos;s login at the moment. Give them a username if they should sign in themselves. No email address is needed.
          </p>
          <form action={createAction} className="mt-4 flex flex-wrap items-end gap-3">
            <input type="hidden" name="studentId" value={student.id} />
            <input type="hidden" name="studentName" value={student.fullName} />
            <div className="min-w-56 grow sm:max-w-xs">
              <label htmlFor="child-username" className={labelClass}>Username</label>
              <input id="child-username" name="username" className="field" autoCapitalize="none" autoComplete="off" spellCheck={false} required />
            </div>
            <button type="submit" disabled={creating} className={`${primarySmall} h-13!`}>{creating ? "Creating" : "Create login"}</button>
          </form>
          <Feedback state={createState} />
        </>
      )}
    </section>
  );
}
