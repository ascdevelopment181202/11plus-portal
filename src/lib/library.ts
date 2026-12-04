import "server-only";
import { createClient } from "@/lib/supabase/server";

type One<T> = T | T[] | null;
const one = <T,>(value: One<T>): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);

export type Folder = { id: string; name: string };

export type LibraryItem = {
  id: string;
  title: string;
  folderId: string | null;
  folderName: string | null;
  topic: string | null;
  yearGroup: string | null;
  fileName: string;
  sizeBytes: number;
  createdAt: string;
  /** How many different students this has been given to. */
  givenTo: number;
};

const ITEM_COLUMNS = "id, title, folder_id, topic, year_group, file_name, size_bytes, created_at, library_folders(name), assignments(student_id)";
type ItemRow = {
  id: string;
  title: string;
  folder_id: string | null;
  topic: string | null;
  year_group: string | null;
  file_name: string;
  size_bytes: number;
  created_at: string;
  library_folders: One<{ name: string }>;
  assignments: { student_id: string }[];
};
const toItem = (row: ItemRow): LibraryItem => ({
  id: row.id,
  title: row.title,
  folderId: row.folder_id,
  folderName: one(row.library_folders)?.name ?? null,
  topic: row.topic,
  yearGroup: row.year_group,
  fileName: row.file_name,
  sizeBytes: row.size_bytes,
  createdAt: row.created_at,
  givenTo: new Set(row.assignments.map((a) => a.student_id)).size,
});

/** Everything in the library (documents), newest first, with the folders. Tutor only. */
export async function getLibrary(): Promise<{ items: LibraryItem[]; folders: Folder[] }> {
  const supabase = await createClient();
  const [items, folders] = await Promise.all([
    supabase.from("library_items").select(ITEM_COLUMNS).eq("kind", "document").order("created_at", { ascending: false }).order("title"),
    supabase.from("library_folders").select("id, name").order("name"),
  ]);
  if (items.error || folders.error) throw new Error(`Could not load the library: ${(items.error ?? folders.error)!.message}`);
  return { items: (items.data as unknown as ItemRow[]).map(toItem), folders: folders.data };
}

/** The chosen library items, for the "give to students" screen. */
export async function getItems(ids: string[]): Promise<LibraryItem[]> {
  const wanted = ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (wanted.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("library_items").select(ITEM_COLUMNS).in("id", wanted).order("title");
  if (error) throw new Error(`Could not load the worksheets: ${error.message}`);
  return (data as unknown as ItemRow[]).map(toItem);
}

export type Opened = { name: string; at: string };

export type SendRow = { assignmentId: string; itemId: string; itemTitle: string; studentId: string; studentName: string; openedBy: Opened[] };

/** One "send": the worksheets given together, in one go, to one or more students. */
export type Send = {
  batchId: string;
  assignedAt: string;
  note: string | null;
  dueOn: string | null;
  itemTitles: string[];
  studentNames: string[];
  rows: SendRow[];
  opened: number;
};

type AssignmentRow = {
  id: string;
  batch_id: string;
  item_id: string;
  student_id: string;
  note: string | null;
  due_on: string | null;
  assigned_at: string;
  library_items: One<{ title: string; file_name: string; size_bytes: number }>;
  students: One<{ full_name: string }>;
  assignment_opens: { user_id: string; opened_at: string }[];
};
const ASSIGNMENT_COLUMNS =
  "id, batch_id, item_id, student_id, note, due_on, assigned_at, library_items(title, file_name, size_bytes), students(full_name), assignment_opens(user_id, opened_at)";

async function namesOf(supabase: Awaited<ReturnType<typeof createClient>>, rows: AssignmentRow[]): Promise<Map<string, string>> {
  const ids = [...new Set(rows.flatMap((row) => row.assignment_opens.map((open) => open.user_id)))];
  const names = new Map<string, string>();
  if (ids.length > 0) {
    const { data } = await supabase.from("profiles").select("id, full_name").in("id", ids);
    for (const person of data ?? []) names.set(person.id, person.full_name);
  }
  return names;
}

const toSendRow = (row: AssignmentRow, names: Map<string, string>): SendRow => ({
  assignmentId: row.id,
  itemId: row.item_id,
  itemTitle: one(row.library_items)?.title ?? "Removed worksheet",
  studentId: row.student_id,
  studentName: one(row.students)?.full_name ?? "Unknown student",
  openedBy: row.assignment_opens
    .sort((a, b) => a.opened_at.localeCompare(b.opened_at))
    .map((open) => ({ name: names.get(open.user_id) ?? "Someone in the family", at: open.opened_at })),
});

/** Everything the tutor has given out, newest send first. */
export async function listSends(): Promise<Send[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("assignments").select(ASSIGNMENT_COLUMNS).order("assigned_at", { ascending: false }).limit(1000);
  if (error) throw new Error(`Could not load what has been sent: ${error.message}`);
  const rows = data as unknown as AssignmentRow[];
  const names = await namesOf(supabase, rows);

  const sends = new Map<string, Send>();
  for (const row of rows) {
    let send = sends.get(row.batch_id);
    if (!send) {
      send = { batchId: row.batch_id, assignedAt: row.assigned_at, note: row.note, dueOn: row.due_on, itemTitles: [], studentNames: [], rows: [], opened: 0 };
      sends.set(row.batch_id, send);
    }
    const sendRow = toSendRow(row, names);
    send.rows.push(sendRow);
    if (sendRow.openedBy.length > 0) send.opened += 1;
    if (!send.itemTitles.includes(sendRow.itemTitle)) send.itemTitles.push(sendRow.itemTitle);
    if (!send.studentNames.includes(sendRow.studentName)) send.studentNames.push(sendRow.studentName);
  }
  for (const send of sends.values()) {
    send.itemTitles.sort();
    send.studentNames.sort();
    send.rows.sort((a, b) => a.studentName.localeCompare(b.studentName) || a.itemTitle.localeCompare(b.itemTitle));
  }
  return [...sends.values()];
}

export type StudentWork = { assignmentId: string; title: string; assignedAt: string; dueOn: string | null; openedBy: Opened[] };

/** For a student's page: every worksheet this student has been given, newest first. */
export async function listWorkForStudent(studentId: string): Promise<StudentWork[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("assignments").select(ASSIGNMENT_COLUMNS).eq("student_id", studentId).order("assigned_at", { ascending: false });
  if (error) throw new Error(`Could not load the student's work: ${error.message}`);
  const rows = data as unknown as AssignmentRow[];
  const names = await namesOf(supabase, rows);
  return rows.map((row) => ({
    assignmentId: row.id,
    title: one(row.library_items)?.title ?? "Removed worksheet",
    assignedAt: row.assigned_at,
    dueOn: row.due_on,
    openedBy: toSendRow(row, names).openedBy,
  }));
}

export type FamilyWork = {
  assignmentId: string;
  studentId: string;
  title: string;
  fileName: string;
  sizeBytes: number;
  note: string | null;
  dueOn: string | null;
  assignedAt: string;
  unopened: boolean;
};

/**
 * Worksheets for the signed-in parent or child, newest first. The database rules return
 * only what was given to their own child.
 */
export async function listWorkForFamily(userId: string): Promise<FamilyWork[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("assignments").select(ASSIGNMENT_COLUMNS).order("assigned_at", { ascending: false }).limit(200);
  if (error) throw new Error(`Could not load worksheets: ${error.message}`);
  return (data as unknown as AssignmentRow[])
    .filter((row) => one(row.library_items))
    .map((row) => {
      const item = one(row.library_items)!;
      return {
        assignmentId: row.id,
        studentId: row.student_id,
        title: item.title,
        fileName: item.file_name,
        sizeBytes: item.size_bytes,
        note: row.note,
        dueOn: row.due_on,
        assignedAt: row.assigned_at,
        unopened: !row.assignment_opens.some((open) => open.user_id === userId),
      };
    });
}
