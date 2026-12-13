import "server-only";
import { createClient } from "@/lib/supabase/server";

type One<T> = T | T[] | null;
const one = <T,>(value: One<T>): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);

export type MessageSummary = {
  id: string;
  subject: string;
  body: string;
  createdAt: string;
  recipients: number;
  /** How many of the recipient students have had the message opened by someone in the family. */
  opened: number;
};

export type MessageRecipient = {
  studentId: string;
  studentName: string;
  left: boolean;
  openedBy: { name: string; at: string }[];
};

export type MessageDetail = { id: string; subject: string; body: string; createdAt: string; recipients: MessageRecipient[] };

type RecipientRow = {
  student_id: string;
  students: One<{ full_name: string; status: string; user_id: string | null; student_parents: { parent_id: string }[] }>;
};
type MessageRow = {
  id: string;
  subject: string;
  body: string;
  created_at: string;
  message_recipients: RecipientRow[];
  message_reads: { user_id: string; read_at: string }[];
};

const TUTOR_COLUMNS =
  "id, subject, body, created_at, message_recipients(student_id, students(full_name, status, user_id, student_parents(parent_id))), message_reads(user_id, read_at)";

/** The people who can open a message on behalf of one student: the child's own login and each parent. */
function familyOf(row: RecipientRow): string[] {
  const student = one(row.students);
  if (!student) return [];
  return [...(student.user_id ? [student.user_id] : []), ...student.student_parents.map((link) => link.parent_id)];
}

/**
 * The tutor's sent messages, newest first (the latest 200), with how many students each went to
 * and how many have opened it. Who belongs to which family is fetched once, not once per
 * recipient, which keeps this quick when every message goes to every student.
 */
export async function listMessagesForTutor(): Promise<MessageSummary[]> {
  const supabase = await createClient();
  const [messages, students] = await Promise.all([
    supabase.from("messages").select("id, subject, body, created_at, message_recipients(student_id), message_reads(user_id)").order("created_at", { ascending: false }).limit(200),
    supabase.from("students").select("id, user_id, student_parents(parent_id)"),
  ]);
  if (messages.error || students.error) throw new Error(`Could not load messages: ${(messages.error ?? students.error)!.message}`);
  const family = new Map<string, string[]>();
  for (const student of students.data) family.set(student.id, [...(student.user_id ? [student.user_id] : []), ...(student.student_parents as { parent_id: string }[]).map((link) => link.parent_id)]);
  type Row = { id: string; subject: string; body: string; created_at: string; message_recipients: { student_id: string }[]; message_reads: { user_id: string }[] };
  return (messages.data as unknown as Row[]).map((row) => {
    const readers = new Set(row.message_reads.map((read) => read.user_id));
    return {
      id: row.id,
      subject: row.subject,
      body: row.body,
      createdAt: row.created_at,
      recipients: row.message_recipients.length,
      opened: row.message_recipients.filter((recipient) => (family.get(recipient.student_id) ?? []).some((id) => readers.has(id))).length,
    };
  });
}

/** One message, with exactly who it went to and who has opened it. */
export async function getMessageForTutor(id: string): Promise<MessageDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from("messages").select(TUTOR_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw new Error(`Could not load the message: ${error.message}`);
  if (!data) return null;
  const row = data as unknown as MessageRow;

  const readerIds = row.message_reads.map((read) => read.user_id);
  const names = new Map<string, string>();
  if (readerIds.length > 0) {
    const { data: people } = await supabase.from("profiles").select("id, full_name").in("id", readerIds);
    for (const person of people ?? []) names.set(person.id, person.full_name);
  }

  return {
    id: row.id,
    subject: row.subject,
    body: row.body,
    createdAt: row.created_at,
    recipients: row.message_recipients
      .map((recipient) => {
        const family = familyOf(recipient);
        const student = one(recipient.students);
        return {
          studentId: recipient.student_id,
          studentName: student?.full_name ?? "Unknown student",
          left: student?.status === "left",
          openedBy: row.message_reads
            .filter((read) => family.includes(read.user_id))
            .sort((a, b) => a.read_at.localeCompare(b.read_at))
            .map((read) => ({ name: names.get(read.user_id) ?? "Someone in the family", at: read.read_at })),
        };
      })
      .sort((a, b) => a.studentName.localeCompare(b.studentName)),
  };
}

/** For a student's page: how many messages they have been sent and when the latest was. */
export async function countMessagesForStudent(studentId: string): Promise<{ count: number; latest: string | null }> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("message_recipients").select("messages(created_at)").eq("student_id", studentId);
  if (error) throw new Error(`Could not load messages: ${error.message}`);
  const dates = (data as unknown as { messages: One<{ created_at: string }> }[])
    .map((row) => one(row.messages)?.created_at)
    .filter((value): value is string => Boolean(value))
    .sort();
  return { count: dates.length, latest: dates[dates.length - 1] ?? null };
}

export type FamilyMessage = {
  id: string;
  subject: string;
  body: string;
  createdAt: string;
  /** First names of this family's children the message is for. Never anyone else's. */
  forNames: string[];
  unread: boolean;
};

/**
 * Messages for the signed-in parent or child, newest first. The database rules return
 * only messages sent to their own child, and only their own child's recipient rows.
 */
export async function listMessagesForFamily(userId: string): Promise<FamilyMessage[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("messages")
    .select("id, subject, body, created_at, message_recipients(students(full_name)), message_reads(user_id)")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`Could not load messages: ${error.message}`);
  type Row = {
    id: string;
    subject: string;
    body: string;
    created_at: string;
    message_recipients: { students: One<{ full_name: string }> }[];
    message_reads: { user_id: string }[];
  };
  return (data as unknown as Row[]).map((row) => ({
    id: row.id,
    subject: row.subject,
    body: row.body,
    createdAt: row.created_at,
    forNames: row.message_recipients
      .map((recipient) => one(recipient.students)?.full_name.split(" ")[0])
      .filter((name): name is string => Boolean(name))
      .sort(),
    unread: !row.message_reads.some((read) => read.user_id === userId),
  }));
}
