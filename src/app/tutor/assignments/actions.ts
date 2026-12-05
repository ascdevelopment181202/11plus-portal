"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { addDays, daysBetween, isDay, todayInUK } from "@/lib/dates";
import { MAX_FILE_BYTES, mimeFor, sizeLabel } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { error?: string; notice?: string };

const BUCKET = "library";
const isId = (value: string) => /^[0-9a-f-]{36}$/i.test(value);
const clean = (value: FormDataEntryValue | null, max: number) => String(value ?? "").trim().slice(0, max) || null;

/** A file name that is safe to store: letters, numbers, dots, dashes and underscores. */
const safeName = (name: string) => name.normalize("NFKD").replace(/[^\w.-]+/g, "-").replace(/-+/g, "-").replace(/^[-.]+/, "").slice(-120) || "file";

export type UploadTarget = { path: string; url: string; mime: string } | { error: string };

/**
 * Step 1 of an upload. For each chosen file, checks it is a kind the library takes and
 * returns a one-off address the browser can send that file to. The files go straight
 * into private storage, so large worksheets do not pass through the website itself.
 */
export async function startUploads(files: { name: string; size: number }[]): Promise<UploadTarget[]> {
  await requireRole("tutor");
  const supabase = await createClient();
  return Promise.all(
    files.slice(0, 50).map(async (file): Promise<UploadTarget> => {
      const mime = mimeFor(file.name);
      if (!mime) return { error: "This kind of file cannot be added. Use PDF, Word, Excel, PowerPoint, a picture or a text file." };
      if (file.size > MAX_FILE_BYTES) return { error: `This file is too large (${sizeLabel(file.size)}). The limit is ${sizeLabel(MAX_FILE_BYTES)}.` };
      if (file.size === 0) return { error: "This file is empty." };
      const path = `documents/${randomUUID()}/${safeName(file.name)}`;
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUploadUrl(path);
      if (error || !data) return { error: "The upload could not be started. Please try again." };
      return { path, url: data.signedUrl, mime };
    }),
  );
}

/**
 * Step 2 of an upload. Adds a library entry for every file that arrived. The size and type
 * are read back from storage, never trusted from the browser.
 */
export async function finishUploads(input: { folder: string; topic: string; yearGroup: string; files: { path: string; name: string; title: string }[] }): Promise<ActionResult> {
  await requireRole("tutor");
  const supabase = await createClient();
  const files = input.files.filter((file) => /^documents\/[0-9a-f-]{36}\/[\w.-]+$/.test(file.path)).slice(0, 50);
  if (files.length === 0) return { error: "No files were uploaded." };

  let folderId: string | null = null;
  const folderName = input.folder.trim().slice(0, 60);
  if (folderName) {
    await supabase.from("library_folders").upsert({ name: folderName }, { onConflict: "name", ignoreDuplicates: true });
    const { data: folder } = await supabase.from("library_folders").select("id").eq("name", folderName).maybeSingle();
    folderId = folder?.id ?? null;
  }

  const rows = [];
  for (const file of files) {
    const { data: info } = await supabase.storage.from(BUCKET).info(file.path);
    if (!info) continue; // the upload did not arrive
    rows.push({
      title: file.title.trim().slice(0, 160) || "Untitled",
      folder_id: folderId,
      topic: input.topic.trim().slice(0, 80) || null,
      year_group: input.yearGroup.trim().slice(0, 20) || null,
      file_path: file.path,
      file_name: file.name.slice(0, 200),
      mime_type: info.contentType ?? mimeFor(file.name) ?? "application/octet-stream",
      size_bytes: info.size ?? 0,
    });
  }
  if (rows.length === 0) return { error: "The files did not arrive. Please try again." };
  const { error } = await supabase.from("library_items").insert(rows);
  if (error) return { error: "The files were uploaded but could not be added to the library. Please try again." };

  revalidatePath("/tutor/assignments");
  return { notice: `${rows.length} ${rows.length === 1 ? "file" : "files"} added to the library.` };
}

/** Changes a library item's title, folder, topic or year group. The file itself is untouched. */
export async function updateItem(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireRole("tutor");
  const id = String(formData.get("id") ?? "");
  const title = clean(formData.get("title"), 160);
  if (!isId(id)) return { error: "That worksheet could not be found." };
  if (!title) return { error: "Give the worksheet a title." };
  const supabase = await createClient();

  let folderId: string | null = null;
  const folderName = clean(formData.get("folder"), 60);
  if (folderName) {
    await supabase.from("library_folders").upsert({ name: folderName }, { onConflict: "name", ignoreDuplicates: true });
    const { data: folder } = await supabase.from("library_folders").select("id").eq("name", folderName).maybeSingle();
    folderId = folder?.id ?? null;
  }
  const { error } = await supabase
    .from("library_items")
    .update({ title, folder_id: folderId, topic: clean(formData.get("topic"), 80), year_group: clean(formData.get("yearGroup"), 20) })
    .eq("id", id);
  if (error) return { error: "The changes could not be saved. Please try again." };
  // A folder with nothing left in it is removed, so the list of folders stays tidy.
  await removeEmptyFolders();
  revalidatePath("/tutor/assignments");
  return { notice: "Saved." };
}

async function removeEmptyFolders() {
  const supabase = await createClient();
  const { data } = await supabase.from("library_folders").select("id, library_items(id)");
  const empty = (data ?? []).filter((folder) => (folder.library_items as unknown[]).length === 0).map((folder) => folder.id);
  if (empty.length > 0) await supabase.from("library_folders").delete().in("id", empty);
}

/** Removes a worksheet from the library for good, and from every student it was given to. */
export async function deleteItem(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const id = String(formData.get("id") ?? "");
  if (!isId(id)) return;
  const supabase = await createClient();
  const { data: item } = await supabase.from("library_items").select("file_path").eq("id", id).maybeSingle();
  if (!item) return;
  const { error } = await supabase.from("library_items").delete().eq("id", id);
  if (!error) await supabase.storage.from(BUCKET).remove([item.file_path]);
  await removeEmptyFolders();
  revalidatePath("/tutor/assignments");
}

/** Gives the chosen worksheets to the chosen students. Nothing is copied: each is a link to the one stored file. */
export async function assignItems(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireRole("tutor");
  const itemIds = [...new Set(formData.getAll("item").map(String).filter(isId))];
  const chosen = [...new Set(formData.getAll("student").map(String).filter(isId))];
  const note = clean(formData.get("note"), 500);
  const due = String(formData.get("due") ?? "");
  if (itemIds.length === 0) return { error: "Choose at least one worksheet from the library first." };
  if (chosen.length === 0) return { error: "Choose at least one student to give this to." };
  if (due && !isDay(due)) return { error: "The date to finish by is not a valid date." };

  const supabase = await createClient();
  const [{ data: students }, { data: items }] = await Promise.all([
    supabase.from("students").select("id").eq("status", "current").in("id", chosen),
    supabase.from("library_items").select("id").in("id", itemIds),
  ]);
  if (!students?.length) return { error: "Choose at least one current student to give this to." };
  if (!items?.length) return { error: "Those worksheets are no longer in the library." };

  // When it starts, and whether it repeats. Every repeat is written now with the date it appears.
  const today = todayInUK();
  const start = String(formData.get("start") ?? "") || today;
  if (!isDay(start)) return { error: "The date to give it from is not a valid date." };
  if (start < today) return { error: "The date to give it from cannot be in the past." };
  if (due && due < start) return { error: "The date to finish by is before the date it is given." };
  const gap = Number(formData.get("repeat") ?? 0);
  const repeating = [1, 2, 7, 14].includes(gap);
  const times = repeating ? Number(formData.get("times") ?? 0) : 1;
  if (repeating && (!Number.isInteger(times) || times < 2 || times > 30)) return { error: "Choose how many times to give it: between 2 and 30." };
  if (items.length * students.length * times > 3000) return { error: "That is too much to give in one go. Choose fewer worksheets, students or repeats." };
  // Each repeat gets the same number of days to finish as the first one.
  const daysToFinish = due ? daysBetween(start, due).length - 1 : null;

  const batch = randomUUID();
  const rows = [];
  for (let n = 0; n < times; n += 1) {
    const availableOn = addDays(start, n * (repeating ? gap : 0));
    for (const item of items) {
      for (const student of students) {
        rows.push({
          batch_id: batch,
          item_id: item.id,
          student_id: student.id,
          note,
          due_on: daysToFinish === null ? null : addDays(availableOn, daysToFinish),
          available_on: availableOn,
          occurrence: n + 1,
          occurrences: times,
          repeat_days: repeating ? gap : null,
        });
      }
    }
  }
  const { error } = await supabase.from("assignments").insert(rows);
  if (error) return { error: "The work could not be given out. Please try again." };

  revalidatePath("/tutor/assignments");
  redirect(`/tutor/assignments?show=sent&given=${items.length}x${students.length}${times > 1 ? `x${times}` : ""}`);
}

/** Stops a repeat: everything that has not arrived yet is removed. What families already have stays. */
export async function stopRepeat(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const batchId = String(formData.get("batchId") ?? "");
  if (!isId(batchId)) return;
  const supabase = await createClient();
  await supabase.from("assignments").delete().eq("batch_id", batchId).gt("available_on", todayInUK());
  revalidatePath("/tutor/assignments");
}

/** Takes work back: one worksheet from one student, or a whole send. The library file is untouched. */
export async function takeBack(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const assignmentId = String(formData.get("assignmentId") ?? "");
  const batchId = String(formData.get("batchId") ?? "");
  const supabase = await createClient();
  if (isId(assignmentId)) await supabase.from("assignments").delete().eq("id", assignmentId);
  else if (isId(batchId)) await supabase.from("assignments").delete().eq("batch_id", batchId);
  revalidatePath("/tutor/assignments");
}
