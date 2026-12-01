// Creates, resets and removes logins for parents and children.
//
// Only the tutor may call this. It is the one place in the system that uses
// administrator rights, and those rights never leave Supabase: the secret key is
// provided to this function by the platform and is not in the app or the code store.
//
// Request body (JSON), one of:
//   { action: "create_parent",  studentId, fullName, email, phone? }
//   { action: "create_child",   studentId, username }
//   { action: "reset_password", userId }
//   { action: "remove_login",   userId, studentId }
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const USERNAME_DOMAIN = "portal-login.invalid";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** A password that is easy to read out and type: no look-alike characters. */
function temporaryPassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]);
  return `${chars.slice(0, 5).join("")}-${chars.slice(5).join("")}`;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const authHeader = req.headers.get("Authorization") ?? "";

  // 1. Who is calling? Checked as the caller, so the normal security rules apply.
  const caller = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: who } = await caller.auth.getUser();
  if (!who?.user) return json({ error: "You are not signed in." }, 401);
  const { data: me } = await caller.from("profiles").select("role").eq("id", who.user.id).maybeSingle();
  if (me?.role !== "tutor") return json({ error: "Only the tutor can manage logins." }, 403);

  // 2. From here on the caller is known to be the tutor.
  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({ error: "The request was not understood." }, 400);
  }
  const text = (key: string) => (typeof body[key] === "string" ? (body[key] as string).trim() : "");

  switch (body.action) {
    case "create_parent": {
      const studentId = text("studentId");
      const fullName = text("fullName");
      const email = text("email").toLowerCase();
      const phone = text("phone") || null;
      if (!studentId || !fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return json({ error: "Enter the parent's name and a valid email address." }, 400);
      }

      // A parent who already has a login (a brother or sister is taught too) is linked, not duplicated.
      const { data: existing } = await admin.from("profiles").select("id, role").eq("email", email).maybeSingle();
      if (existing) {
        if (existing.role !== "parent") return json({ error: "That email address belongs to another kind of login." }, 409);
        const { error } = await admin.from("student_parents").upsert({ student_id: studentId, parent_id: existing.id });
        if (error) return json({ error: "Could not link that parent." }, 500);
        return json({ userId: existing.id, alreadyHadLogin: true });
      }

      const password = temporaryPassword();
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (createError || !created.user) return json({ error: "Could not create that login. Check the email address." }, 400);

      const userId = created.user.id;
      const { error: profileError } = await admin
        .from("profiles")
        .insert({ id: userId, role: "parent", full_name: fullName, email, phone });
      const { error: linkError } = profileError
        ? { error: profileError }
        : await admin.from("student_parents").insert({ student_id: studentId, parent_id: userId });
      if (profileError || linkError) {
        await admin.auth.admin.deleteUser(userId); // leave nothing half-made
        return json({ error: "Could not save that parent." }, 500);
      }
      return json({ userId, temporaryPassword: password });
    }

    case "create_child": {
      const studentId = text("studentId");
      const username = text("username").toLowerCase().replace(/\s+/g, ".");
      if (!studentId || !/^[a-z0-9][a-z0-9._-]{2,29}$/.test(username)) {
        return json({ error: "A username needs 3 to 30 letters or numbers. Dots are allowed." }, 400);
      }
      const { data: student } = await admin.from("students").select("full_name, user_id").eq("id", studentId).maybeSingle();
      if (!student) return json({ error: "That student was not found." }, 404);
      if (student.user_id) return json({ error: "This student already has a login." }, 409);

      const email = `${username}@${USERNAME_DOMAIN}`;
      const password = temporaryPassword();
      const { data: created, error: createError } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (createError || !created.user) return json({ error: "That username is already taken. Try another." }, 409);

      const userId = created.user.id;
      const { error: profileError } = await admin
        .from("profiles")
        .insert({ id: userId, role: "student", full_name: student.full_name, email });
      const { error: linkError } = profileError
        ? { error: profileError }
        : await admin.from("students").update({ user_id: userId }).eq("id", studentId);
      if (profileError || linkError) {
        await admin.auth.admin.deleteUser(userId);
        return json({ error: "Could not save that login." }, 500);
      }
      return json({ userId, username, temporaryPassword: password });
    }

    case "reset_password": {
      const userId = text("userId");
      const { data: target } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
      if (!target || target.role === "tutor") return json({ error: "That login was not found." }, 404);
      const password = temporaryPassword();
      const { error } = await admin.auth.admin.updateUserById(userId, { password });
      if (error) return json({ error: "Could not set a new password." }, 500);
      return json({ userId, temporaryPassword: password });
    }

    case "remove_login": {
      const userId = text("userId");
      const studentId = text("studentId");
      const { data: target } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
      if (!target || target.role === "tutor") return json({ error: "That login was not found." }, 404);

      if (target.role === "parent") {
        await admin.from("student_parents").delete().eq("student_id", studentId).eq("parent_id", userId);
        const { count } = await admin
          .from("student_parents")
          .select("student_id", { count: "exact", head: true })
          .eq("parent_id", userId);
        // A parent with another child here keeps their login.
        if ((count ?? 0) > 0) return json({ userId, loginKept: true });
      }
      const { error } = await admin.auth.admin.deleteUser(userId); // the profile row goes with it
      if (error) return json({ error: "Could not remove that login." }, 500);
      return json({ userId, loginKept: false });
    }

    default:
      return json({ error: "Unknown action." }, 400);
  }
});
