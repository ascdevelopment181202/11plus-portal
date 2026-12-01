"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { manageLogins } from "@/lib/logins";
import { createClient } from "@/lib/supabase/server";

/** A login the tutor has just created or reset, to pass on to the family. Never stored. */
export type NewLogin = { who: string; signInWith: string; password: string };

export type StudentFormState = {
  error?: string;
  /** What was typed, so nothing is lost when there is an error. */
  values?: Record<string, string>;
  created?: { studentId: string; studentName: string; logins: NewLogin[]; notes: string[] };
};

export type LoginActionState = { error?: string; notice?: string; login?: NewLogin };

const PHONE = /^\+?[\d\s()-]{7,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const field = (formData: FormData, name: string) => String(formData.get(name) ?? "").trim();

/** Puts the student in exactly the chosen groups, creating a new group if a name was typed. */
async function saveGroups(studentId: string, formData: FormData) {
  const supabase = await createClient();
  const groupIds = formData.getAll("groups").map(String);
  const newGroup = field(formData, "newGroup");
  if (newGroup) {
    const { data: existing } = await supabase.from("groups").select("id").ilike("name", newGroup).maybeSingle();
    const { data: made } = existing
      ? { data: existing }
      : await supabase.from("groups").insert({ name: newGroup }).select("id").single();
    if (made) groupIds.push(made.id);
  }
  await supabase.from("student_groups").delete().eq("student_id", studentId);
  if (groupIds.length > 0) {
    await supabase
      .from("student_groups")
      .insert([...new Set(groupIds)].map((group_id) => ({ student_id: studentId, group_id })));
  }
}

export async function createStudent(_previous: StudentFormState, formData: FormData): Promise<StudentFormState> {
  await requireRole("tutor");
  const values = Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const fullName = field(formData, "fullName");
  if (!fullName) return { values, error: "Enter the student's name." };

  const parents = [1, 2]
    .map((n) => ({
      fullName: field(formData, `parent${n}Name`),
      email: field(formData, `parent${n}Email`).toLowerCase(),
      phone: field(formData, `parent${n}Phone`),
    }))
    .filter((parent) => parent.fullName || parent.email || parent.phone);
  for (const parent of parents) {
    if (!parent.fullName || !EMAIL.test(parent.email)) {
      return { values, error: "Each parent needs a name and a valid email address. The email is only used to sign in." };
    }
    if (parent.phone && !PHONE.test(parent.phone)) {
      return { values, error: `Check the mobile number for ${parent.fullName}.` };
    }
  }

  const supabase = await createClient();
  const { data: student, error } = await supabase
    .from("students")
    .insert({ full_name: fullName, year_group: field(formData, "yearGroup") || null, notes: field(formData, "notes") || null })
    .select("id")
    .single();
  if (error || !student) return { values, error: "The student could not be saved. Please try again." };

  await saveGroups(student.id, formData);

  const logins: NewLogin[] = [];
  const notes: string[] = [];
  for (const parent of parents) {
    const result = await manageLogins({ action: "create_parent", studentId: student.id, ...parent });
    if (result.error) notes.push(`${parent.fullName} was not added: ${result.error}`);
    else if (result.alreadyHadLogin) notes.push(`${parent.fullName} already has a login and has been linked to ${fullName}.`);
    else if (result.temporaryPassword) logins.push({ who: parent.fullName, signInWith: parent.email, password: result.temporaryPassword });
  }

  const username = field(formData, "username");
  if (username) {
    const result = await manageLogins({ action: "create_child", studentId: student.id, username });
    if (result.error) notes.push(`${fullName}'s own login was not created: ${result.error}`);
    else if (result.temporaryPassword && result.username) {
      logins.push({ who: fullName, signInWith: result.username, password: result.temporaryPassword });
    }
  }

  revalidatePath("/tutor/students", "layout");
  return { created: { studentId: student.id, studentName: fullName, logins, notes } };
}

export async function updateStudent(_previous: StudentFormState, formData: FormData): Promise<StudentFormState> {
  await requireRole("tutor");
  const values = Object.fromEntries([...formData.entries()].filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const id = field(formData, "studentId");
  const fullName = field(formData, "fullName");
  if (!fullName) return { values, error: "Enter the student's name." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("students")
    .update({ full_name: fullName, year_group: field(formData, "yearGroup") || null, notes: field(formData, "notes") || null })
    .eq("id", id);
  if (error) return { values, error: "The changes could not be saved. Please try again." };
  await saveGroups(id, formData);

  revalidatePath("/tutor/students", "layout");
  redirect(`/tutor/students/${id}`);
}

/** Marks a student as having left (their family's access stops at once) or brings them back. */
export async function setStudentStatus(formData: FormData) {
  await requireRole("tutor");
  const id = field(formData, "studentId");
  const leaving = field(formData, "status") === "left";
  const supabase = await createClient();
  await supabase
    .from("students")
    .update({ status: leaving ? "left" : "current", left_at: leaving ? new Date().toISOString() : null })
    .eq("id", id);
  revalidatePath("/tutor/students", "layout");
}

export async function addParent(_previous: LoginActionState, formData: FormData): Promise<LoginActionState> {
  await requireRole("tutor");
  const studentId = field(formData, "studentId");
  const fullName = field(formData, "fullName");
  const email = field(formData, "email").toLowerCase();
  const phone = field(formData, "phone");
  if (!fullName || !EMAIL.test(email)) return { error: "Enter the parent's name and a valid email address." };
  if (phone && !PHONE.test(phone)) return { error: "Check the mobile number." };

  const result = await manageLogins({ action: "create_parent", studentId, fullName, email, phone });
  if (result.error) return { error: result.error };
  revalidatePath("/tutor/students", "layout");
  if (result.alreadyHadLogin) return { notice: `${fullName} already has a login, and can now see this student too.` };
  return { login: { who: fullName, signInWith: email, password: result.temporaryPassword! } };
}

export async function updateParent(_previous: LoginActionState, formData: FormData): Promise<LoginActionState> {
  await requireRole("tutor");
  const fullName = field(formData, "fullName");
  const phone = field(formData, "phone");
  if (!fullName) return { error: "Enter the parent's name." };
  if (phone && !PHONE.test(phone)) return { error: "Check the mobile number." };
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: fullName, phone: phone || null })
    .eq("id", field(formData, "userId"))
    .eq("role", "parent");
  if (error) return { error: "The changes could not be saved." };
  revalidatePath("/tutor/students", "layout");
  return { notice: "Saved." };
}

export async function createChildLogin(_previous: LoginActionState, formData: FormData): Promise<LoginActionState> {
  await requireRole("tutor");
  const result = await manageLogins({
    action: "create_child",
    studentId: field(formData, "studentId"),
    username: field(formData, "username"),
  });
  if (result.error) return { error: result.error };
  revalidatePath("/tutor/students", "layout");
  return { login: { who: field(formData, "studentName"), signInWith: result.username!, password: result.temporaryPassword! } };
}

export async function resetPassword(_previous: LoginActionState, formData: FormData): Promise<LoginActionState> {
  await requireRole("tutor");
  const result = await manageLogins({ action: "reset_password", userId: field(formData, "userId") });
  if (result.error) return { error: result.error };
  return { login: { who: field(formData, "who"), signInWith: field(formData, "signInWith"), password: result.temporaryPassword! } };
}

export async function removeLogin(formData: FormData) {
  await requireRole("tutor");
  await manageLogins({
    action: "remove_login",
    userId: field(formData, "userId"),
    studentId: field(formData, "studentId"),
  });
  revalidatePath("/tutor/students", "layout");
}
