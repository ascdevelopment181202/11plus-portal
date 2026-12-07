// Puts the made-up sample worksheets into the library, and two sample sends.
// Safe to run again: anything already there is left alone.
// Run with: node tests/seed-library.mjs
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { loadEnv } from "./env.mjs";

const env = loadEnv();
async function signedIn(email) {
  const supabase = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { error } = await supabase.auth.signInWithPassword({ email, password: env.DEMO_PASSWORD });
  if (error) throw new Error(`Could not sign in as ${email}: ${error.message}`);
  return supabase;
}

const SHEETS = [
  ["synonyms-set-1.pdf", "Synonyms, set 1", "Verbal reasoning", "Synonyms", "Year 5"],
  ["odd-one-out.pdf", "Odd one out", "Verbal reasoning", "Word groups", "Year 4"],
  ["fractions-practice.pdf", "Fractions practice", "Maths", "Fractions", "Year 5"],
  ["times-tables-sheet.pdf", "Times tables sheet", "Maths", "Times tables", "Year 4"],
  ["comprehension-the-lighthouse.pdf", "Comprehension: The Lighthouse", "English", "Comprehension", "Year 5"],
  ["sequences.pdf", "Sequences", "Non-verbal reasoning", "Sequences", "Year 5"],
];

const tutor = await signedIn("tutor@sample.example");
const ids = {};
for (const [file, title, folder, topic, year] of SHEETS) {
  const { data: existing } = await tutor.from("library_items").select("id").eq("title", title).maybeSingle();
  if (existing) { ids[title] = existing.id; continue; }
  await tutor.from("library_folders").upsert({ name: folder }, { onConflict: "name", ignoreDuplicates: true });
  const { data: folderRow } = await tutor.from("library_folders").select("id").eq("name", folder).single();
  const bytes = readFileSync(`supabase/sample-files/${file}`);
  const path = `documents/${randomUUID()}/${file}`;
  const up = await tutor.storage.from("library").upload(path, bytes, { contentType: "application/pdf" });
  if (up.error) throw new Error(`Upload of ${file} failed: ${up.error.message}`);
  const { data: item, error } = await tutor.from("library_items")
    .insert({ title, folder_id: folderRow.id, topic, year_group: year, file_path: path, file_name: file, mime_type: "application/pdf", size_bytes: bytes.length })
    .select("id").single();
  if (error) throw new Error(error.message);
  ids[title] = item.id;
  console.log("added", title);
}

const { count } = await tutor.from("assignments").select("id", { count: "exact", head: true });
if (count === 0) {
  const { data: students } = await tutor.from("students").select("id, full_name").eq("status", "current");
  const id = (name) => students.find((s) => s.full_name === name).id;
  const first = randomUUID();
  const second = randomUUID();
  const { error } = await tutor.from("assignments").insert([
    ...["Times tables sheet", "Fractions practice"].flatMap((title) =>
      ["Willow Birch", "Ash Birch"].map((name) => ({ batch_id: first, item_id: ids[title], student_id: id(name), note: "Please finish both before Saturday.", due_on: "2026-12-05", assigned_at: "2026-12-02T17:10:00Z" }))),
    { batch_id: second, item_id: ids["Synonyms, set 1"], student_id: id("Rowan Oakley"), note: null, due_on: "2026-12-07", assigned_at: "2026-12-03T18:00:00Z" },
  ]);
  if (error) throw new Error(error.message);
  const hazel = await signedIn("hazel.oakley@sample.example");
  const { data: hers } = await hazel.from("assignments").select("id");
  await hazel.from("assignment_opens").insert(hers.map((a) => ({ assignment_id: a.id })));
  console.log("added sample sends");
}
// Sample lesson videos (short made-up clips) and one sample send of each.
const VIDEOS = [
  ["adding-fractions.mp4", "Adding fractions", "Maths", "Fractions", "Year 5", 14],
  ["nine-times-table-trick.mp4", "The nine times table trick", "Maths", "Times tables", "Year 4", 9],
  ["odd-one-out-method.mp4", "Odd one out: the method", "Verbal reasoning", "Word groups", "Year 5", 11],
];
for (const [file, title, folder, topic, year, seconds] of VIDEOS) {
  const { data: existing } = await tutor.from("library_items").select("id").eq("title", title).eq("kind", "video").maybeSingle();
  if (existing) { ids[title] = existing.id; continue; }
  await tutor.from("library_folders").upsert({ name: folder }, { onConflict: "name", ignoreDuplicates: true });
  const { data: folderRow } = await tutor.from("library_folders").select("id").eq("name", folder).single();
  const bytes = readFileSync(`supabase/sample-files/videos/${file}`);
  const path = `videos/${randomUUID()}/${file}`;
  const up = await tutor.storage.from("videos").upload(path, bytes, { contentType: "video/mp4" });
  if (up.error) throw new Error(`Upload of ${file} failed: ${up.error.message}`);
  const { data: item, error } = await tutor.from("library_items")
    .insert({ kind: "video", duration_seconds: seconds, title, folder_id: folderRow.id, topic, year_group: year, file_path: path, file_name: file, mime_type: "video/mp4", size_bytes: bytes.length })
    .select("id").single();
  if (error) throw new Error(error.message);
  ids[title] = item.id;
  console.log("added video", title);
}
const { count: videoSends } = await tutor.from("assignments").select("id, library_items!inner(kind)", { count: "exact", head: true }).eq("library_items.kind", "video");
if (videoSends === 0) {
  const { data: students } = await tutor.from("students").select("id, full_name").eq("status", "current");
  const id = (name) => students.find((s) => s.full_name === name).id;
  const { error } = await tutor.from("assignments").insert([
    ...["Willow Birch", "Ash Birch"].map((name) => ({ batch_id: ids["Adding fractions"], item_id: ids["Adding fractions"], student_id: id(name), note: "Watch this before the fractions worksheet.", assigned_at: "2026-12-04T16:30:00Z", available_on: "2026-12-04" })),
    { batch_id: ids["Odd one out: the method"], item_id: ids["Odd one out: the method"], student_id: id("Rowan Oakley"), note: null, assigned_at: "2026-12-05T10:15:00Z", available_on: "2026-12-05" },
  ]);
  if (error) throw new Error(error.message);
  console.log("added sample video sends");
}
console.log("library ready");
