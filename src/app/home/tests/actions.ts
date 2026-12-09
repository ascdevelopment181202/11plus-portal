"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { sizeLabel } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "test-uploads";
const MAX_SHEET_BYTES = 15 * 1024 * 1024;
const SHEET_TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif", pdf: "application/pdf" };
const isId = (value: string) => /^[0-9a-f-]{36}$/i.test(value);
const extension = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

/**
 * Starts a test for a child: on paper (the usual way) or on screen if the tutor allows it for
 * this test. Starting is what releases the questions, so it cannot be undone by the family.
 */
export async function startSitting(formData: FormData): Promise<void> {
  await requireRole("parent", "student");
  const assignmentId = String(formData.get("assignmentId") ?? "");
  const mode = formData.get("mode") === "screen" ? "screen" : "paper";
  if (!isId(assignmentId)) redirect("/home");
  const supabase = await createClient();
  const { data: assignment } = await supabase.from("test_assignments").select("id, test_id, student_id, mock_tests(minutes)").eq("id", assignmentId).maybeSingle();
  const test = assignment?.mock_tests as unknown as { minutes: number } | { minutes: number }[] | null;
  const minutes = (Array.isArray(test) ? test[0] : test)?.minutes;
  if (assignment && minutes) {
    // If it has been started already (a second tap, or the other parent), this does nothing.
    await supabase.from("test_attempts").upsert({ assignment_id: assignment.id, test_id: assignment.test_id, student_id: assignment.student_id, mode, minutes }, { onConflict: "assignment_id", ignoreDuplicates: true });
  }
  revalidatePath("/home");
  redirect(`/home/tests/${assignmentId}`);
}

export type SheetTarget = { path: string; url: string; mime: string } | { error: string };

/** Step 1 of adding photos of the answer sheet: a one-off address for each photo to be sent to. */
export async function startSheetUploads(attemptId: string, files: { name: string; size: number }[]): Promise<SheetTarget[]> {
  await requireRole("parent", "student");
  if (!isId(attemptId)) return files.map(() => ({ error: "That test could not be found." }));
  const supabase = await createClient();
  return Promise.all(
    files.slice(0, 12).map(async (file): Promise<SheetTarget> => {
      const mime = SHEET_TYPES[extension(file.name)];
      if (!mime) return { error: "Use a photo (JPG, PNG or HEIC) or a PDF." };
      if (file.size > MAX_SHEET_BYTES) return { error: `This file is too large (${sizeLabel(file.size)}). The limit is ${sizeLabel(MAX_SHEET_BYTES)}.` };
      if (file.size === 0) return { error: "This file is empty." };
      const path = `attempts/${attemptId}/${randomUUID()}.${extension(file.name)}`;
      // The storage rules refuse this unless the test belongs to their child and is not handed in yet.
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error || !data) return { error: "The upload could not be started. Please try again." };
      return { path, url: data.signedUrl, mime };
    }),
  );
}

/** Step 2: records each photo that arrived against the test. */
export async function finishSheetUploads(attemptId: string, files: { path: string; name: string }[]): Promise<{ error?: string }> {
  await requireRole("parent", "student");
  if (!isId(attemptId)) return { error: "That test could not be found." };
  const supabase = await createClient();
  const rows = [];
  for (const file of files.slice(0, 12)) {
    if (!new RegExp(`^attempts/${attemptId}/[0-9a-f-]{36}\\.[a-z]{3,4}$`).test(file.path)) continue;
    const { data: info } = await supabase.storage.from(BUCKET).info(file.path);
    if (!info) continue;
    rows.push({ attempt_id: attemptId, file_path: file.path, file_name: file.name.slice(0, 200), mime_type: info.contentType ?? SHEET_TYPES[extension(file.name)] ?? "application/octet-stream", size_bytes: info.size ?? 0 });
  }
  if (rows.length === 0) return { error: "The photos did not arrive. Please try again." };
  const { error } = await supabase.from("test_uploads").insert(rows);
  if (error) return { error: "The photos could not be added. Please try again." };
  revalidatePath("/home/tests");
  return {};
}

/** Removes one photo, before handing in. */
export async function removeSheet(formData: FormData): Promise<void> {
  await requireRole("parent", "student");
  const id = String(formData.get("id") ?? "");
  if (!isId(id)) return;
  const supabase = await createClient();
  const { data: upload } = await supabase.from("test_uploads").select("file_path").eq("id", id).maybeSingle();
  if (!upload) return;
  const { error } = await supabase.from("test_uploads").delete().eq("id", id);
  if (!error) await supabase.storage.from(BUCKET).remove([upload.file_path]);
  revalidatePath("/home/tests");
}

/** Hands the test in. After this the family cannot change anything; it goes to the tutor. */
export async function handIn(formData: FormData): Promise<void> {
  await requireRole("parent", "student");
  const attemptId = String(formData.get("attemptId") ?? "");
  const assignmentId = String(formData.get("assignmentId") ?? "");
  if (isId(attemptId)) {
    const supabase = await createClient();
    await supabase.rpc("hand_in_test", { p_attempt: attemptId });
  }
  revalidatePath("/home");
  redirect(isId(assignmentId) ? `/home/tests/${assignmentId}` : "/home");
}

/**
 * Saves one answer during an on-screen sitting. The database refuses it once the time is up
 * (plus a minute's grace for a slow connection) or once the test is handed in.
 */
export async function saveAnswer(attemptId: string, questionId: string, value: { choice?: number | null; answer?: string }): Promise<{ saved: boolean }> {
  await requireRole("parent", "student");
  if (!isId(attemptId) || !isId(questionId)) return { saved: false };
  const choice = Number.isInteger(value.choice) && (value.choice as number) >= 0 && (value.choice as number) <= 5 ? (value.choice as number) : null;
  const answer = typeof value.answer === "string" ? value.answer.slice(0, 4000) : null;
  const supabase = await createClient();
  const { error } = await supabase.from("test_responses").upsert({ attempt_id: attemptId, question_id: questionId, choice, answer, updated_at: new Date().toISOString() }, { onConflict: "attempt_id,question_id" });
  return { saved: !error };
}
