"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { toLoginEmail } from "@/lib/login-name";

export type LoginState = { error?: string; name?: string };

export async function signIn(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const name = String(formData.get("name") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!name || !password) {
    return { name, error: "Enter your email or username, and your password." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: toLoginEmail(name),
    password,
  });

  if (error) {
    const tooMany = error.status === 429;
    return {
      name,
      error: tooMany
        ? "Too many attempts. Wait a minute, then try again."
        : "Those details do not match. Check them and try again, or ask your tutor to reset your password.",
    };
  }

  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
