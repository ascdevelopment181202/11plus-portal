"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { sizeLabel } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "work-uploads";
const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
const PHOTO_TYPES: Record<string, string> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", heic: "image/heic", heif: "image/heif", pdf: "application/pdf" };
const isId = (value: string) => /^[0-9a-f-]{36}$/i.test(value);
const extension = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";
type Supabase = Awaited<ReturnType<typeof createClient>>;

/**
 * Finds the family's hand-in for a worksheet, starting one if there is none yet. The database
 * allows this only for a worksheet the tutor asked to have back, given to their own child.
 */
async function openSubmission(supabase: Supabase, assignmentId: string): Promise<string | null> {
  if (!isId(assignmentId)) return null;
  const find = () => supabase.from("work_submissions").select("id, submitted_at").eq("assignment_id", assignmentId).maybeSingle();
  let { data: submission } = await find();
  if (!submission) {
    const { data: assignment } = await supabase.from("assignments").select("id, student_id").eq("id", assignmentId).maybeSingle();
    if (!assignment) return null;
    // If the other parent started it a moment ago, this does nothing and the lookup below finds theirs.
    await supabase.from("work_submissions").upsert({ assignment_id: assignment.id, student_id: assignment.student_id }, { onConflict: "assignment_id", ignoreDuplicates: true });
    ({ data: submission } = await find());
  }
  return submission && !submission.submitted_at ? submission.id : null;
}

export type PhotoTarget = { path: string; url: string; mime: string } | { error: string };

/** Step 1 of adding photos of finished work: a one-off address for each photo to be sent to. */
export async function startWorkUploads(assignmentId: string, files: { name: string; size: number }[]): Promise<PhotoTarget[]> {
  await requireRole("parent", "student");
  const supabase = await createClient();
  const submissionId = await openSubmission(supabase, assignmentId);
  if (!submissionId) return files.map(() => ({ error: "This work cannot be added to. It may already be handed in." }));
  return Promise.all(
    files.slice(0, 12).map(async (file): Promise<PhotoTarget> => {
      const mime = PHOTO_TYPES[extension(file.name)];
      if (!mime) return { error: "Use a photo (JPG, PNG or HEIC) or a PDF." };
      if (file.size > MAX_PHOTO_BYTES) return { error: `This file is too large (${sizeLabel(file.size)}). The limit is ${sizeLabel(MAX_PHOTO_BYTES)}.` };
      if (file.size === 0) return { error: "This file is empty." };
      const path = `work/${submissionId}/${randomUUID()}.${extension(file.name)}`;
      // The storage rules refuse this unless the work belongs to their child and is not handed in yet.
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error || !data) return { error: "The upload could not be started. Please try again." };
      return { path, url: data.signedUrl, mime };
    }),
  );
}

/** Step 2: records each photo that arrived against the work. */
export async function finishWorkUploads(assignmentId: string, files: { path: string; name: string }[]): Promise<{ error?: string }> {
  await requireRole("parent", "student");
  const supabase = await createClient();
  const submissionId = await openSubmission(supabase, assignmentId);
  if (!submissionId) return { error: "This work cannot be added to. It may already be handed in." };
  const rows = [];
  for (const file of files.slice(0, 12)) {
    if (!new RegExp(`^work/${submissionId}/[0-9a-f-]{36}\\.[a-z]{3,4}$`).test(file.path)) continue;
    const { data: info } = await supabase.storage.from(BUCKET).info(file.path);
    if (!info) continue;
    rows.push({ submission_id: submissionId, file_path: file.path, file_name: file.name.slice(0, 200), mime_type: info.contentType ?? PHOTO_TYPES[extension(file.name)] ?? "application/octet-stream", size_bytes: info.size ?? 0 });
  }
  if (rows.length === 0) return { error: "The photos did not arrive. Please try again." };
  const { error } = await supabase.from("work_uploads").insert(rows);
  if (error) return { error: "The photos could not be added. Please try again." };
  revalidatePath("/home", "layout");
  return {};
}

/** Removes one photo, before handing in. */
export async function removeWorkPhoto(formData: FormData): Promise<void> {
  await requireRole("parent", "student");
  const id = String(formData.get("id") ?? "");
  if (!isId(id)) return;
  const supabase = await createClient();
  const { data: upload } = await supabase.from("work_uploads").select("file_path").eq("id", id).maybeSingle();
  if (!upload) return;
  // The database refuses this once the work is handed in, and then the file is left alone too.
  const { data: removed } = await supabase.from("work_uploads").delete().eq("id", id).select("id");
  if (removed?.length) await supabase.storage.from(BUCKET).remove([upload.file_path]);
  revalidatePath("/home", "layout");
}

/** Saves what has been typed so far. Only where the tutor allowed typing for this worksheet. */
export async function saveTyped(assignmentId: string, text: string): Promise<{ saved: boolean }> {
  await requireRole("parent", "student");
  const supabase = await createClient();
  const submissionId = await openSubmission(supabase, assignmentId);
  if (!submissionId) return { saved: false };
  const { data } = await supabase.from("work_submissions").update({ typed_answer: text.slice(0, 8000) || null }).eq("id", submissionId).select("id");
  return { saved: Boolean(data?.length) };
}

/** Hands the work in. After this the family cannot change it; it goes to the tutor. */
export async function handInWork(formData: FormData): Promise<void> {
  await requireRole("parent", "student");
  const assignmentId = String(formData.get("assignmentId") ?? "");
  if (!isId(assignmentId)) redirect("/home");
  const supabase = await createClient();
  const { data: submission } = await supabase.from("work_submissions").select("id").eq("assignment_id", assignmentId).maybeSingle();
  if (submission) await supabase.rpc("hand_in_work", { p_submission: submission.id });
  revalidatePath("/home", "layout");
  redirect(`/home/work/${assignmentId}`);
}
