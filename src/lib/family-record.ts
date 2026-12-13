import "server-only";
import { listInvoicesForMonth, type Invoice } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";
import { getStudentProfile } from "@/lib/students";

type One<T> = T | T[] | null;
const one = <T,>(value: One<T>): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);

/**
 * Everything the portal holds about one child and their family, gathered in one place. Used
 * when a parent asks for a copy of their data (a "subject access request"), and shown to the
 * tutor before she deletes a family's records. Tutor only.
 */
export type FamilyRecord = {
  preparedAt: string;
  student: { name: string; yearGroup: string | null; status: string; leftAt: string | null; notes: string | null; groups: string[]; ownLoginUsername: string | null };
  parents: { name: string; email: string | null; mobile: string | null }[];
  lessons: { date: string; startHour: number; status: string }[];
  messages: { sentAt: string; title: string; text: string; openedBy: { name: string; at: string }[] }[];
  lessonNotices: { lessonDate: string; lessonHour: number; to: string; text: string; status: string; sentVia: string | null; sentAt: string | null }[];
  worksheetsAndVideos: { title: string; kind: string; givenOn: string; note: string | null; openedBy: { name: string; at: string }[]; handedInAt: string | null; typedAnswer: string | null; photosHandedIn: number; mark: string | null; feedback: string | null; returnedAt: string | null }[];
  mockTests: { title: string; givenOn: string; satOn: string | null; how: string | null; handedInAt: string | null; photosHandedIn: number; score: string | null; comment: string | null; releasedAt: string | null }[];
  invoices: { number: string; month: string; date: string; status: string; totalPence: number; lines: { description: string; quantity: number; unitPence: number }[] }[];
};

export async function getFamilyRecord(studentId: string): Promise<FamilyRecord | null> {
  const profile = await getStudentProfile(studentId);
  if (!profile) return null;
  const supabase = await createClient();
  const familyIds = [...profile.parents.map((parent) => parent.id), ...(profile.login ? [profile.login.userId] : [])];

  const [lessons, recipients, notices, assignments, tests, invoices] = await Promise.all([
    supabase.from("lessons").select("day, start_hour, status").eq("student_id", studentId).order("day").order("start_hour"),
    supabase.from("message_recipients").select("messages(id, subject, body, created_at, message_reads(user_id, read_at))").eq("student_id", studentId),
    supabase.from("lesson_notices").select("lesson_day, lesson_hour, parent_id, body, status, sent_via, sent_at").eq("student_id", studentId).order("lesson_day"),
    supabase
      .from("assignments")
      .select("note, available_on, library_items(title, kind), assignment_opens(user_id, opened_at), work_submissions(typed_answer, submitted_at, work_uploads(id), work_feedback(score, out_of, comment, returned_at))")
      .eq("student_id", studentId)
      .order("available_on"),
    supabase
      .from("test_assignments")
      .select("available_on, mock_tests(title), test_attempts(mode, started_at, submitted_at, marked_at, score, out_of, feedback, test_uploads(id))")
      .eq("student_id", studentId)
      .order("available_on"),
    supabase.from("invoices").select("id, month").eq("student_id", studentId).order("month"),
  ]);
  const failed = [lessons, recipients, notices, assignments, tests, invoices].find((result) => result.error);
  if (failed?.error) throw new Error(`Could not gather the family's records: ${failed.error.message}`);

  const names = new Map(profile.parents.map((parent) => [parent.id, parent.fullName]));
  if (profile.login) names.set(profile.login.userId, `${profile.fullName} (own login)`);
  const who = (userId: string) => names.get(userId) ?? "Someone in the family";
  const inFamily = <T extends { user_id: string }>(rows: T[]) => rows.filter((row) => familyIds.includes(row.user_id));

  type MessageRow = { messages: One<{ subject: string; body: string; created_at: string; message_reads: { user_id: string; read_at: string }[] }> };
  type AssignmentRow = {
    note: string | null;
    available_on: string;
    library_items: One<{ title: string; kind: string }>;
    assignment_opens: { user_id: string; opened_at: string }[];
    work_submissions: One<{ typed_answer: string | null; submitted_at: string | null; work_uploads: { id: string }[]; work_feedback: One<{ score: number | null; out_of: number | null; comment: string | null; returned_at: string | null }> }>;
  };
  type TestRow = {
    available_on: string;
    mock_tests: One<{ title: string }>;
    test_attempts: One<{ mode: string; started_at: string; submitted_at: string | null; marked_at: string | null; score: number | null; out_of: number | null; feedback: string | null; test_uploads: { id: string }[] }>;
  };

  // Invoices are read month by month through the same code the screens use, so the sums match.
  const months = [...new Set((invoices.data ?? []).map((row) => row.month.slice(0, 7)))];
  const theirInvoices: Invoice[] = (await Promise.all(months.map((month) => listInvoicesForMonth(month)))).flat().filter((invoice) => invoice.studentId === studentId);

  return {
    preparedAt: new Date().toISOString(),
    student: { name: profile.fullName, yearGroup: profile.yearGroup, status: profile.status, leftAt: profile.leftAt, notes: profile.notes, groups: profile.groups.map((group) => group.name), ownLoginUsername: profile.login?.username ?? null },
    parents: profile.parents.map((parent) => ({ name: parent.fullName, email: parent.email, mobile: parent.phone })),
    lessons: (lessons.data ?? []).map((lesson) => ({ date: lesson.day, startHour: lesson.start_hour, status: lesson.status })),
    messages: ((recipients.data ?? []) as unknown as MessageRow[])
      .map((row) => one(row.messages))
      .filter((message) => message !== null)
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((message) => ({ sentAt: message.created_at, title: message.subject, text: message.body, openedBy: inFamily(message.message_reads).map((read) => ({ name: who(read.user_id), at: read.read_at })) })),
    lessonNotices: (notices.data ?? []).map((notice) => ({ lessonDate: notice.lesson_day, lessonHour: notice.lesson_hour, to: who(notice.parent_id), text: notice.body, status: notice.status, sentVia: notice.sent_via, sentAt: notice.sent_at })),
    worksheetsAndVideos: ((assignments.data ?? []) as unknown as AssignmentRow[]).map((row) => {
      const submission = one(row.work_submissions);
      const feedback = submission ? one(submission.work_feedback) : null;
      return {
        title: one(row.library_items)?.title ?? "Removed item",
        kind: one(row.library_items)?.kind === "video" ? "video" : "worksheet",
        givenOn: row.available_on,
        note: row.note,
        openedBy: inFamily(row.assignment_opens).map((open) => ({ name: who(open.user_id), at: open.opened_at })),
        handedInAt: submission?.submitted_at ?? null,
        typedAnswer: submission?.typed_answer ?? null,
        photosHandedIn: submission?.work_uploads.length ?? 0,
        mark: feedback && feedback.score !== null ? `${feedback.score} out of ${feedback.out_of}` : null,
        feedback: feedback?.comment ?? null,
        returnedAt: feedback?.returned_at ?? null,
      };
    }),
    mockTests: ((tests.data ?? []) as unknown as TestRow[]).map((row) => {
      const attempt = one(row.test_attempts);
      return {
        title: one(row.mock_tests)?.title ?? "Removed test",
        givenOn: row.available_on,
        satOn: attempt?.started_at ?? null,
        how: attempt ? (attempt.mode === "paper" ? "on paper" : "on screen") : null,
        handedInAt: attempt?.submitted_at ?? null,
        photosHandedIn: attempt?.test_uploads.length ?? 0,
        score: attempt && attempt.score !== null ? `${attempt.score} out of ${attempt.out_of}` : null,
        comment: attempt?.feedback ?? null,
        releasedAt: attempt?.marked_at ?? null,
      };
    }),
    invoices: theirInvoices.map((invoice) => ({ number: invoice.number, month: invoice.month, date: invoice.issuedOn, status: invoice.status, totalPence: invoice.totalPence, lines: invoice.lines.map((line) => ({ description: line.description, quantity: line.quantity, unitPence: line.unitPence })) })),
  };
}

/** Where a family's uploaded photos are stored, so they can be removed with the family's records. */
export async function familyPhotoPaths(studentId: string): Promise<{ bucket: string; paths: string[] }[]> {
  const supabase = await createClient();
  const [work, tests] = await Promise.all([
    supabase.from("work_submissions").select("work_uploads(file_path)").eq("student_id", studentId),
    supabase.from("test_attempts").select("test_uploads(file_path)").eq("student_id", studentId),
  ]);
  return [
    { bucket: "work-uploads", paths: ((work.data ?? []) as { work_uploads: { file_path: string }[] }[]).flatMap((row) => row.work_uploads.map((upload) => upload.file_path)) },
    { bucket: "test-uploads", paths: ((tests.data ?? []) as { test_uploads: { file_path: string }[] }[]).flatMap((row) => row.test_uploads.map((upload) => upload.file_path)) },
  ];
}

export type Retention = { months: number; overdue: { id: string; name: string; leftAt: string }[]; log: { action: "export" | "delete"; detail: string; at: string }[] };

/** The retention setting, the ex-students whose records are now older than it, and the data log. */
export async function getRetention(): Promise<Retention> {
  const supabase = await createClient();
  const [settings, leavers, log] = await Promise.all([
    supabase.from("portal_settings").select("keep_leavers_months").maybeSingle(),
    supabase.from("students").select("id, full_name, left_at").eq("status", "left").not("left_at", "is", null).order("left_at"),
    supabase.from("data_actions").select("action, detail, created_at").order("created_at", { ascending: false }).limit(20),
  ]);
  const months = settings.data?.keep_leavers_months ?? 12;
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - months);
  return {
    months,
    overdue: (leavers.data ?? []).filter((student) => new Date(student.left_at!) < cutoff).map((student) => ({ id: student.id, name: student.full_name, leftAt: student.left_at! })),
    log: (log.data ?? []).map((row) => ({ action: row.action, detail: row.detail, at: row.created_at })),
  };
}
