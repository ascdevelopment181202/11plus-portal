import "server-only";
import { addDays, todayInUK } from "@/lib/dates";
import type { ResourceKind } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";
import { SUBMISSION_SUMMARY, summarise, type SubmissionSummaryRow, type WorkSummary } from "@/lib/work";

type One<T> = T | T[] | null;
const one = <T,>(value: One<T>): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);

export type Folder = { id: string; name: string };

export type LibraryItem = {
  id: string;
  kind: ResourceKind;
  /** For a video, how long it plays for: up to the end of the sound when silence is trimmed. */
  durationSeconds: number | null;
  /** The player stops here (seconds) when the end of the video is silent and trimming is on. */
  playUntil: number | null;
  /** How many seconds of silence were found at the end, whether or not trimming is on. */
  silentSeconds: number | null;
  trimSilence: boolean;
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

const ITEM_COLUMNS = "id, kind, duration_seconds, silence_from_seconds, trim_silence, title, folder_id, topic, year_group, file_name, size_bytes, created_at, library_folders(name), assignments(student_id)";
type ItemRow = {
  id: string;
  kind: ResourceKind;
  duration_seconds: number | null;
  silence_from_seconds: number | string | null;
  trim_silence: boolean;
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
type Timing = { duration_seconds: number | null; silence_from_seconds: number | string | null; trim_silence: boolean };

/** Works out how long a video plays for, given where the silence at its end starts. */
function playback(row: Timing): { durationSeconds: number | null; playUntil: number | null; silentSeconds: number | null } {
  const from = row.silence_from_seconds === null ? null : Number(row.silence_from_seconds);
  const playUntil = from && row.trim_silence ? from : null;
  return {
    durationSeconds: playUntil ? Math.max(1, Math.round(playUntil)) : row.duration_seconds,
    playUntil,
    silentSeconds: from && row.duration_seconds ? Math.max(0, Math.round(row.duration_seconds - from)) : null,
  };
}

const toItem = (row: ItemRow): LibraryItem => ({
  id: row.id,
  kind: row.kind,
  ...playback(row),
  trimSilence: row.trim_silence,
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

/** Everything of one kind in the library (worksheets or videos), newest first, with all the folders. Tutor only. */
export async function getLibrary(kind: ResourceKind): Promise<{ items: LibraryItem[]; folders: Folder[] }> {
  const supabase = await createClient();
  const [items, folders] = await Promise.all([
    supabase.from("library_items").select(ITEM_COLUMNS).eq("kind", kind).order("created_at", { ascending: false }).order("title"),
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

export type SendRow = {
  assignmentId: string;
  itemId: string;
  itemTitle: string;
  studentId: string;
  studentName: string;
  /** The date the family can see it from. */
  availableOn: string;
  occurrence: number;
  /** True while the date has not arrived yet, so the family cannot see it. */
  upcoming: boolean;
  openedBy: Opened[];
  /** Set when the tutor asked for this to be handed back: where that has got to. */
  work: WorkSummary | null;
};

/** One "send": the worksheets given together, in one go, to one or more students. */
export type Send = {
  batchId: string;
  assignedAt: string;
  note: string | null;
  dueOn: string | null;
  itemTitles: string[];
  studentNames: string[];
  rows: SendRow[];
  /** Rows the families can already see, and how many of those have been opened. */
  released: number;
  opened: number;
  /** For a repeat: how many times in all, and the gap in days. 1 and null for a single send. */
  occurrences: number;
  repeatDays: number | null;
  firstOn: string;
  lastOn: string;
};

type AssignmentRow = {
  id: string;
  batch_id: string;
  item_id: string;
  student_id: string;
  note: string | null;
  due_on: string | null;
  assigned_at: string;
  available_on: string;
  occurrence: number;
  occurrences: number;
  repeat_days: number | null;
  hand_in: boolean;
  allow_typed: boolean;
  work_submissions: One<SubmissionSummaryRow>;
  library_items: One<{ title: string; kind: ResourceKind; file_name: string; size_bytes: number } & Timing>;
  students: One<{ full_name: string }>;
  assignment_opens: { user_id: string; opened_at: string }[];
};
const ASSIGNMENT_COLUMNS =
  `id, batch_id, item_id, student_id, note, due_on, assigned_at, available_on, occurrence, occurrences, repeat_days, hand_in, allow_typed, ${SUBMISSION_SUMMARY}, library_items(title, kind, duration_seconds, silence_from_seconds, trim_silence, file_name, size_bytes), students(full_name), assignment_opens(user_id, opened_at)`;

async function namesOf(supabase: Awaited<ReturnType<typeof createClient>>, rows: AssignmentRow[]): Promise<Map<string, string>> {
  const ids = [...new Set(rows.flatMap((row) => row.assignment_opens.map((open) => open.user_id)))];
  const names = new Map<string, string>();
  if (ids.length > 0) {
    const { data } = await supabase.from("profiles").select("id, full_name").in("id", ids);
    for (const person of data ?? []) names.set(person.id, person.full_name);
  }
  return names;
}

const toSendRow = (row: AssignmentRow, names: Map<string, string>, today = todayInUK()): SendRow => ({
  availableOn: row.available_on,
  occurrence: row.occurrence,
  upcoming: row.available_on > today,
  assignmentId: row.id,
  itemId: row.item_id,
  itemTitle: one(row.library_items)?.title ?? "Removed item",
  studentId: row.student_id,
  studentName: one(row.students)?.full_name ?? "Unknown student",
  openedBy: row.assignment_opens
    .sort((a, b) => a.opened_at.localeCompare(b.opened_at))
    .map((open) => ({ name: names.get(open.user_id) ?? "Someone in the family", at: open.opened_at })),
  work: row.hand_in ? summarise(row.work_submissions) : null,
});

/** How far back the "Given to students" list goes unless she asks for everything. */
export const RECENT_SEND_DAYS = 56;

/** How many times work of one kind has been given out, in all. One quick count in the database. */
export async function countSends(kind: ResourceKind): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("count_sends", { p_kind: kind });
  if (error) throw new Error(`Could not count what has been sent: ${error.message}`);
  return data ?? 0;
}

/**
 * What the tutor has given out of one kind, newest send first. By default this is the last
 * eight weeks plus anything still to come, which keeps the screen quick after years of use;
 * pass everything = true for the whole history.
 */
export async function listSends(kind: ResourceKind, everything = false): Promise<Send[]> {
  const supabase = await createClient();
  const since = addDays(todayInUK(), -RECENT_SEND_DAYS);
  // The database hands back at most 1,000 rows at a time, so a long list is read in pages.
  const rows: AssignmentRow[] = [];
  for (let from = 0; ; from += 1000) {
    let query = supabase
      .from("assignments")
      .select(ASSIGNMENT_COLUMNS.replace("library_items(", "library_items!inner("))
      .eq("library_items.kind", kind)
      .order("assigned_at", { ascending: false })
      .order("id")
      .range(from, from + 999);
    if (!everything) query = query.gte("available_on", since);
    const { data, error } = await query;
    if (error) throw new Error(`Could not load what has been sent: ${error.message}`);
    rows.push(...(data as unknown as AssignmentRow[]));
    if (data.length < 1000 || rows.length >= 20000) break;
  }
  const names = await namesOf(supabase, rows);

  const sends = new Map<string, Send>();
  for (const row of rows) {
    let send = sends.get(row.batch_id);
    if (!send) {
      send = {
        batchId: row.batch_id,
        assignedAt: row.assigned_at,
        note: row.note,
        dueOn: null,
        itemTitles: [],
        studentNames: [],
        rows: [],
        released: 0,
        opened: 0,
        occurrences: row.occurrences,
        repeatDays: row.repeat_days,
        firstOn: row.available_on,
        lastOn: row.available_on,
      };
      sends.set(row.batch_id, send);
    }
    const sendRow = toSendRow(row, names);
    send.rows.push(sendRow);
    if (!sendRow.upcoming) send.released += 1;
    if (sendRow.openedBy.length > 0) send.opened += 1;
    if (row.available_on < send.firstOn) send.firstOn = row.available_on;
    if (row.available_on > send.lastOn) send.lastOn = row.available_on;
    if (row.occurrence === 1) send.dueOn = row.due_on;
    if (!send.itemTitles.includes(sendRow.itemTitle)) send.itemTitles.push(sendRow.itemTitle);
    if (!send.studentNames.includes(sendRow.studentName)) send.studentNames.push(sendRow.studentName);
  }
  for (const send of sends.values()) {
    send.itemTitles.sort();
    send.studentNames.sort();
    send.rows.sort((a, b) => a.occurrence - b.occurrence || a.studentName.localeCompare(b.studentName) || a.itemTitle.localeCompare(b.itemTitle));
  }
  return [...sends.values()];
}

export type StudentWork = { assignmentId: string; kind: ResourceKind; title: string; availableOn: string; upcoming: boolean; occurrence: number; occurrences: number; dueOn: string | null; openedBy: Opened[]; work: WorkSummary | null };

/** For a student's page: every worksheet this student has been given, newest first. */
export async function listWorkForStudent(studentId: string): Promise<StudentWork[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("assignments").select(ASSIGNMENT_COLUMNS).eq("student_id", studentId).order("available_on", { ascending: false }).order("assigned_at", { ascending: false });
  if (error) throw new Error(`Could not load the student's work: ${error.message}`);
  const rows = data as unknown as AssignmentRow[];
  const names = await namesOf(supabase, rows);
  return rows.map((row) => ({
    assignmentId: row.id,
    kind: one(row.library_items)?.kind ?? "document",
    title: one(row.library_items)?.title ?? "Removed item",
    availableOn: row.available_on,
    upcoming: row.available_on > todayInUK(),
    occurrence: row.occurrence,
    occurrences: row.occurrences,
    dueOn: row.due_on,
    openedBy: toSendRow(row, names).openedBy,
    work: row.hand_in ? summarise(row.work_submissions) : null,
  }));
}

export type FamilyWork = {
  assignmentId: string;
  kind: ResourceKind;
  durationSeconds: number | null;
  studentId: string;
  title: string;
  fileName: string;
  sizeBytes: number;
  note: string | null;
  dueOn: string | null;
  /** The date it was given (for a repeat, the date this one arrived). */
  availableOn: string;
  occurrence: number;
  occurrences: number;
  unopened: boolean;
  /** Set when the tutor asked for this to be handed back: where that has got to. */
  work: WorkSummary | null;
};

/**
 * Worksheets and videos for the signed-in parent or child, newest first. The database rules return
 * only what was given to their own child.
 */
export async function listWorkForFamily(userId: string): Promise<FamilyWork[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("assignments")
    .select(ASSIGNMENT_COLUMNS)
    .order("available_on", { ascending: false })
    .order("assigned_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Could not load worksheets: ${error.message}`);
  return (data as unknown as AssignmentRow[])
    .filter((row) => one(row.library_items))
    .map((row) => {
      const item = one(row.library_items)!;
      return {
        assignmentId: row.id,
        kind: item.kind,
        durationSeconds: playback(item).durationSeconds,
        studentId: row.student_id,
        title: item.title,
        fileName: item.file_name,
        sizeBytes: item.size_bytes,
        note: row.note,
        dueOn: row.due_on,
        availableOn: row.available_on,
        occurrence: row.occurrence,
        occurrences: row.occurrences,
        unopened: !row.assignment_opens.some((open) => open.user_id === userId),
        work: row.hand_in ? summarise(row.work_submissions) : null,
      };
    });
}

export type Holding = { studentId: string; itemId: string; itemTitle: string; lastOn: string; times: number };

/** Which students already have (or are due to get) any of these worksheets. Used to warn before giving one twice. */
export async function listHoldings(itemIds: string[]): Promise<Holding[]> {
  const wanted = itemIds.filter((id) => /^[0-9a-f-]{36}$/i.test(id));
  if (wanted.length === 0) return [];
  const supabase = await createClient();
  const { data, error } = await supabase.from("assignments").select("student_id, item_id, available_on, library_items(title)").in("item_id", wanted);
  if (error) throw new Error(`Could not check what students already have: ${error.message}`);
  const holdings = new Map<string, Holding>();
  for (const row of data as unknown as { student_id: string; item_id: string; available_on: string; library_items: One<{ title: string }> }[]) {
    const key = `${row.student_id}|${row.item_id}`;
    const existing = holdings.get(key);
    if (existing) {
      existing.times += 1;
      if (row.available_on > existing.lastOn) existing.lastOn = row.available_on;
    } else holdings.set(key, { studentId: row.student_id, itemId: row.item_id, itemTitle: one(row.library_items)?.title ?? "", lastOn: row.available_on, times: 1 });
  }
  return [...holdings.values()];
}

export type ItemRecordRow = { studentId: string; studentName: string; left: boolean; times: number; firstOn: string; lastOn: string; upcoming: number; opened: number; lastOpened: Opened | null };

/** The full record for one worksheet: every student who has had it, how often, and whether it was opened. */
export async function getItemRecord(id: string): Promise<{ item: LibraryItem; rows: ItemRecordRow[] } | null> {
  const [item] = await getItems([id]);
  if (!item) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("assignments")
    .select("student_id, available_on, students(full_name, status), assignment_opens(user_id, opened_at)")
    .eq("item_id", id);
  if (error) throw new Error(`Could not load the record: ${error.message}`);
  type Row = { student_id: string; available_on: string; students: One<{ full_name: string; status: string }>; assignment_opens: { user_id: string; opened_at: string }[] };
  const raw = data as unknown as Row[];
  const ids = [...new Set(raw.flatMap((row) => row.assignment_opens.map((open) => open.user_id)))];
  const names = new Map<string, string>();
  if (ids.length > 0) {
    const { data: people } = await supabase.from("profiles").select("id, full_name").in("id", ids);
    for (const person of people ?? []) names.set(person.id, person.full_name);
  }
  const today = todayInUK();
  const rows = new Map<string, ItemRecordRow>();
  for (const row of raw) {
    let entry = rows.get(row.student_id);
    if (!entry) {
      const student = one(row.students);
      entry = { studentId: row.student_id, studentName: student?.full_name ?? "Unknown student", left: student?.status === "left", times: 0, firstOn: row.available_on, lastOn: row.available_on, upcoming: 0, opened: 0, lastOpened: null };
      rows.set(row.student_id, entry);
    }
    entry.times += 1;
    if (row.available_on > today) entry.upcoming += 1;
    if (row.available_on < entry.firstOn) entry.firstOn = row.available_on;
    if (row.available_on > entry.lastOn) entry.lastOn = row.available_on;
    if (row.assignment_opens.length > 0) entry.opened += 1;
    for (const open of row.assignment_opens) {
      if (!entry.lastOpened || open.opened_at > entry.lastOpened.at) entry.lastOpened = { name: names.get(open.user_id) ?? "Someone in the family", at: open.opened_at };
    }
  }
  return { item, rows: [...rows.values()].sort((a, b) => a.studentName.localeCompare(b.studentName)) };
}
