"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { familyPhotoPaths } from "@/lib/family-record";
import { manageLogins } from "@/lib/logins";
import { createClient } from "@/lib/supabase/server";
import { getStudentProfile } from "@/lib/students";

export type DataActionState = { error?: string; notice?: string };

/**
 * Deletes everything held about one ex-student and their family, for good: the child's record,
 * lessons, messages received, work, photos handed in, test sittings, invoices, and the logins of
 * the child and of any parent who has no other child here. The library itself is not touched.
 *
 * Guards: only an ex-student can be deleted (so a current family cannot be removed by a slip),
 * and the tutor must type the child's full name.
 */
export async function deleteFamily(_previous: DataActionState, formData: FormData): Promise<DataActionState> {
  await requireRole("tutor");
  const studentId = String(formData.get("studentId") ?? "");
  const typed = String(formData.get("typedName") ?? "").trim();
  const student = await getStudentProfile(studentId);
  if (!student) return { error: "That student could not be found." };
  if (student.status !== "left") return { error: "Only an ex-student's records can be deleted. Mark the student as left first." };
  if (typed.toLowerCase() !== student.fullName.trim().toLowerCase()) return { error: `To confirm, type the name exactly: ${student.fullName}` };

  const supabase = await createClient();
  const photos = await familyPhotoPaths(studentId);

  // 1. Logins. A parent with another child here keeps theirs and simply loses the link to this child.
  for (const userId of [...student.parents.map((parent) => parent.id), ...(student.login ? [student.login.userId] : [])]) {
    const result = await manageLogins({ action: "remove_login", userId, studentId });
    if (result.error) return { error: "A login could not be removed, so nothing else was deleted. Please try again." };
  }
  // 2. The record itself. Everything that belongs to the student goes with it.
  const { error } = await supabase.from("students").delete().eq("id", studentId);
  if (error) return { error: "The logins were removed but the record could not be deleted. Please try again." };
  // 3. The photos the family handed in.
  let photoCount = 0;
  for (const { bucket, paths } of photos) {
    if (paths.length === 0) continue;
    await supabase.storage.from(bucket).remove(paths);
    photoCount += paths.length;
  }
  // 4. A note that it was done, without the child's name.
  await supabase.from("data_actions").insert({ action: "delete", detail: `An ex-student's records were deleted: 1 child, ${student.parents.length} parent ${student.parents.length === 1 ? "login" : "logins"}, ${photoCount} uploaded ${photoCount === 1 ? "photo" : "photos"}.` });

  revalidatePath("/tutor", "layout");
  redirect("/tutor/students?show=left&deleted=1");
}

/** Sets how long ex-students' records are kept before the portal reminds her to delete them. */
export async function saveRetention(_previous: DataActionState, formData: FormData): Promise<DataActionState> {
  await requireRole("tutor");
  const months = Number(formData.get("months"));
  if (!Number.isInteger(months) || months < 1 || months > 84) return { error: "Choose a number of months from 1 to 84." };
  const supabase = await createClient();
  const { error } = await supabase.from("portal_settings").update({ keep_leavers_months: months, updated_at: new Date().toISOString() }).eq("id", true);
  if (error) return { error: "That could not be saved. Please try again." };
  revalidatePath("/tutor/settings");
  return { notice: "Saved." };
}
