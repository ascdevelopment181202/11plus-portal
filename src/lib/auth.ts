import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Role = "tutor" | "parent" | "student";

export type CurrentUser = {
  id: string;
  role: Role;
  fullName: string;
};

/** Where each kind of person lands after signing in. */
export function homePathFor(role: Role): string {
  return role === "tutor" ? "/tutor/students" : "/home";
}

/**
 * Names and roles change very rarely, so each person's profile is remembered for a minute
 * on the server. This saves a database round trip on every screen. It only affects which
 * screen someone is shown: what they can read or change is always decided by the database.
 */
const PROFILE_TTL_MS = 60_000;
const profileCache = new Map<string, { user: CurrentUser; expires: number }>();

/**
 * The signed-in person, or a redirect to the sign-in screen.
 * Wrapped in React's cache() so a page that asks several times makes one lookup.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) redirect("/login");

  const remembered = profileCache.get(userId);
  if (remembered && remembered.expires > Date.now()) return remembered.user;

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, full_name")
    .eq("id", userId)
    .maybeSingle();
  if (!profile) redirect("/login?reason=no-profile");

  const user: CurrentUser = { id: profile.id, role: profile.role as Role, fullName: profile.full_name };
  profileCache.set(userId, { user, expires: Date.now() + PROFILE_TTL_MS });
  return user;
});

/**
 * Use at the top of any screen or action that only some roles may use.
 * Someone with the wrong role is sent to their own home screen.
 */
export async function requireRole(...allowed: Role[]): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!allowed.includes(user.role)) redirect(homePathFor(user.role));
  return user;
}
