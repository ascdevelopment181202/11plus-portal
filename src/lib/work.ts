import "server-only";
import { createClient } from "@/lib/supabase/server";

type One<T> = T | T[] | null;
const one = <T,>(value: One<T>): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);
const isId = (value: string) => /^[0-9a-f-]{36}$/i.test(value);

/**
 * Where a worksheet that is to be handed back has got to.
 *   to_do      nothing added yet
 *   started    a photo or some typing has been added, not handed in
 *   handed_in  with the tutor, waiting for her feedback
 *   returned   the tutor has given it back with her feedback
 */
export type WorkStatus = "to_do" | "started" | "handed_in" | "returned";

export type WorkPhoto = { id: string; fileName: string; isImage: boolean };

type FeedbackRow = { score: number | null; out_of: number | null; comment: string | null; returned_at: string | null };
export type SubmissionSummaryRow = { id: string; submitted_at: string | null; work_feedback: One<{ score: number | null; out_of: number | null; returned_at: string | null }> };

/** The columns to ask for, alongside an assignment, to know where its hand-in has got to. */
export const SUBMISSION_SUMMARY = "work_submissions(id, submitted_at, work_feedback(score, out_of, returned_at))";

export type WorkSummary = { submissionId: string | null; status: WorkStatus; score: number | null; outOf: number | null };

/** Boils a submission (if there is one) down to a status and, once returned, the mark. */
export function summarise(row: One<SubmissionSummaryRow>): WorkSummary {
  const submission = one(row);
  const feedback = submission ? one(submission.work_feedback) : null;
  const returned = Boolean(submission?.submitted_at && feedback?.returned_at);
  return {
    submissionId: submission?.id ?? null,
    status: !submission ? "to_do" : !submission.submitted_at ? "started" : returned ? "returned" : "handed_in",
    score: returned ? (feedback?.score ?? null) : null,
    outOf: returned ? (feedback?.out_of ?? null) : null,
  };
}

export type HandIn = {
  assignmentId: string;
  studentId: string;
  studentName: string;
  title: string;
  fileName: string;
  note: string | null;
  dueOn: string | null;
  allowTyped: boolean;
  status: WorkStatus;
  submissionId: string | null;
  typedAnswer: string;
  submittedAt: string | null;
  submittedBy: string | null;
  photos: WorkPhoto[];
  /** The tutor's feedback. A family receives this only once it has been returned. */
  feedback: { score: number | null; outOf: number | null; comment: string; returnedAt: string | null; updatedAt: string | null } | null;
};

type HandInRow = {
  id: string;
  student_id: string;
  note: string | null;
  due_on: string | null;
  hand_in: boolean;
  allow_typed: boolean;
  library_items: One<{ title: string; file_name: string }>;
  students: One<{ full_name: string }>;
  work_submissions: One<{
    id: string;
    typed_answer: string | null;
    submitted_at: string | null;
    submitted_by: string | null;
    work_uploads: { id: string; file_name: string; mime_type: string; created_at: string }[];
    work_feedback: One<FeedbackRow & { updated_at: string }>;
  }>;
};
const HAND_IN_COLUMNS =
  "id, student_id, note, due_on, hand_in, allow_typed, library_items(title, file_name), students(full_name), work_submissions(id, typed_answer, submitted_at, submitted_by, work_uploads(id, file_name, mime_type, created_at), work_feedback(score, out_of, comment, returned_at, updated_at))";

async function toHandIn(supabase: Awaited<ReturnType<typeof createClient>>, row: HandInRow): Promise<HandIn | null> {
  const item = one(row.library_items);
  if (!item || !row.hand_in) return null;
  const submission = one(row.work_submissions);
  const feedback = submission ? one(submission.work_feedback) : null;
  let submittedBy: string | null = null;
  if (submission?.submitted_by) {
    const { data } = await supabase.from("profiles").select("full_name").eq("id", submission.submitted_by).maybeSingle();
    submittedBy = data?.full_name ?? null;
  }
  return {
    assignmentId: row.id,
    studentId: row.student_id,
    studentName: one(row.students)?.full_name ?? "",
    title: item.title,
    fileName: item.file_name,
    note: row.note,
    dueOn: row.due_on,
    allowTyped: row.allow_typed,
    ...summarise(submission ? { id: submission.id, submitted_at: submission.submitted_at, work_feedback: feedback } : null),
    typedAnswer: submission?.typed_answer ?? "",
    submittedAt: submission?.submitted_at ?? null,
    submittedBy,
    photos: (submission?.work_uploads ?? [])
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .map((upload) => ({ id: upload.id, fileName: upload.file_name, isImage: /^image\/(jpeg|png|webp)$/.test(upload.mime_type) })),
    feedback: feedback ? { score: feedback.score, outOf: feedback.out_of, comment: feedback.comment ?? "", returnedAt: feedback.returned_at, updatedAt: feedback.updated_at } : null,
  };
}

/**
 * One worksheet that is to be handed back, by the id of the assignment. What comes back depends
 * on who is asking: the database gives a family only its own child's, and no feedback until returned.
 */
export async function getHandIn(assignmentId: string): Promise<HandIn | null> {
  if (!isId(assignmentId)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("assignments").select(HAND_IN_COLUMNS).eq("id", assignmentId).maybeSingle();
  return data ? toHandIn(supabase, data as unknown as HandInRow) : null;
}

/** The same, found by the handed-in work itself. Used by the tutor's marking screen. */
export async function getHandInBySubmission(submissionId: string): Promise<HandIn | null> {
  if (!isId(submissionId)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("work_submissions").select("assignment_id").eq("id", submissionId).maybeSingle();
  return data ? getHandIn(data.assignment_id) : null;
}

export type MarkingRow = {
  submissionId: string;
  studentId: string;
  studentName: string;
  title: string;
  submittedAt: string;
  photos: number;
  typed: boolean;
  /** Feedback has been written but not returned yet. */
  drafted: boolean;
  returnedAt: string | null;
  score: number | null;
  outOf: number | null;
};

/** For the tutor: everything handed in. Work waiting for her comes first, oldest first; then what she has returned, newest first. */
export async function listHandedIn(): Promise<{ waiting: MarkingRow[]; returned: MarkingRow[] }> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("work_submissions")
    .select("id, student_id, typed_answer, submitted_at, students(full_name), assignments(library_items(title)), work_uploads(id), work_feedback(score, out_of, returned_at)")
    .not("submitted_at", "is", null)
    .order("submitted_at", { ascending: true })
    .limit(500);
  if (error) throw new Error(`Could not load the handed-in work: ${error.message}`);
  type Row = {
    id: string;
    student_id: string;
    typed_answer: string | null;
    submitted_at: string;
    students: One<{ full_name: string }>;
    assignments: One<{ library_items: One<{ title: string }> }>;
    work_uploads: { id: string }[];
    work_feedback: One<{ score: number | null; out_of: number | null; returned_at: string | null }>;
  };
  const rows = (data as unknown as Row[]).map((row): MarkingRow => {
    const feedback = one(row.work_feedback);
    return {
      submissionId: row.id,
      studentId: row.student_id,
      studentName: one(row.students)?.full_name ?? "Unknown student",
      title: one(one(row.assignments)?.library_items ?? null)?.title ?? "Removed worksheet",
      submittedAt: row.submitted_at,
      photos: row.work_uploads.length,
      typed: Boolean(row.typed_answer?.trim()),
      drafted: Boolean(feedback && !feedback.returned_at),
      returnedAt: feedback?.returned_at ?? null,
      score: feedback?.score ?? null,
      outOf: feedback?.out_of ?? null,
    };
  });
  return {
    waiting: rows.filter((row) => !row.returnedAt),
    returned: rows.filter((row) => row.returnedAt).sort((a, b) => b.returnedAt!.localeCompare(a.returnedAt!)),
  };
}

/** The stored photo paths for these assignments, so the files can be removed when the work is taken back. */
export async function photoPathsFor(supabase: Awaited<ReturnType<typeof createClient>>, filter: { assignmentId?: string; batchId?: string }): Promise<string[]> {
  let query = supabase.from("assignments").select("work_submissions(work_uploads(file_path))");
  if (filter.assignmentId) query = query.eq("id", filter.assignmentId);
  else if (filter.batchId) query = query.eq("batch_id", filter.batchId);
  else return [];
  const { data } = await query;
  type Row = { work_submissions: One<{ work_uploads: { file_path: string }[] }> };
  return ((data ?? []) as unknown as Row[]).flatMap((row) => one(row.work_submissions)?.work_uploads.map((upload) => upload.file_path) ?? []);
}
