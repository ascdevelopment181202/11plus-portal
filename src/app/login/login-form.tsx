"use client";

import { useActionState, useState } from "react";
import { signIn, type LoginState } from "./actions";
import { Button } from "@/components/button";

const initialState: LoginState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(signIn, initialState);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      {state.error ? (
        <p
          role="alert"
          className="rounded-(--radius-control) border border-alert/30 bg-alert-tint px-4 py-3 text-alert"
        >
          {state.error}
        </p>
      ) : null}

      <div>
        <label htmlFor="name" className="mb-1.5 block font-semibold">
          Email or username
        </label>
        <input
          id="name"
          name="name"
          type="text"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          defaultValue={state.name}
          required
          className="h-13 w-full rounded-(--radius-control) border border-line bg-surface px-4 text-[1.05rem] placeholder:text-ink-soft/60"
        />
      </div>

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label htmlFor="password" className="font-semibold">
            Password
          </label>
          <button
            type="button"
            onClick={() => setShowPassword((shown) => !shown)}
            aria-pressed={showPassword}
            className="text-[0.95rem] text-pen underline underline-offset-4"
          >
            {showPassword ? "Hide password" : "Show password"}
          </button>
        </div>
        <input
          id="password"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          required
          className="h-13 w-full rounded-(--radius-control) border border-line bg-surface px-4 text-[1.05rem]"
        />
      </div>

      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Signing in" : "Sign in"}
      </Button>
    </form>
  );
}
