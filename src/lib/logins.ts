import "server-only";
import { createClient } from "@/lib/supabase/server";

type Request =
  | { action: "create_parent"; studentId: string; fullName: string; email: string; phone?: string }
  | { action: "create_child"; studentId: string; username: string }
  | { action: "reset_password"; userId: string }
  | { action: "remove_login"; userId: string; studentId: string };

export type LoginResult = {
  error?: string;
  userId?: string;
  username?: string;
  /** Present only when a new password was made. Shown to the tutor once and never stored. */
  temporaryPassword?: string;
  alreadyHadLogin?: boolean;
  loginKept?: boolean;
};

/**
 * Asks the tutor-only "manage-logins" function (supabase/functions/manage-logins) to create,
 * reset or remove a login. The function checks again that the caller is the tutor.
 */
export async function manageLogins(request: Request): Promise<LoginResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.functions.invoke<LoginResult>("manage-logins", { body: request });
  if (error) {
    // The function replies with a plain-English message in its body when it refuses.
    const context = (error as { context?: Response }).context;
    const body = context ? await context.json().catch(() => null) : null;
    return { error: body?.error ?? "That did not work. Please try again." };
  }
  return data ?? { error: "That did not work. Please try again." };
}
