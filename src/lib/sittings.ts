import "server-only";
import type { QuestionKind } from "@/lib/test-rules";
import { createClient } from "@/lib/supabase/server";

type One<T> = T | T[] | null;
const one = <T,>(value: One<T>): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);

export type SittingMode = "paper" | "screen";
/** Where a test has got to for one student. */
export type SittingStatus = "not_started" | "in_progress" | "handed_in" | "marked";

type AttemptRow = { id: string; mode: SittingMode; minutes: number; started_at: string; submitted_at: string | null; marked_at: string | null; score: number | null; out_of: number | null; feedback: string | null };

export const statusOf = (attempt: Pick<AttemptRow, "submitted_at" | "marked_at"> | null): SittingStatus =>
  !attempt ? "not_started" : attempt.marked_at ? "marked" : attempt.submitted_at ? "handed_in" : "in_progress";

export type FamilyTest = {
  assignmentId: string;
  studentId: string;
  title: string;
  minutes: number;
  note: string | null;
  dueOn: string | null;
  status: SittingStatus;
  mode: SittingMode | null;
  score: number | null;
  outOf: number | null;
};

/** The tests given to the signed-in family's children. The database rules return only their own. */
export async function listTestsForFamily(): Promise<FamilyTest[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("test_assignments")
    .select("id, student_id, note, due_on, available_on, mock_tests(title, minutes), test_attempts(id, mode, minutes, started_at, submitted_at, marked_at, score, out_of, feedback)")
    .order("available_on", { ascending: false });
  if (error) throw new Error(`Could not load the tests: ${error.message}`);
  type Row = { id: string; student_id: string; note: string | null; due_on: string | null; mock_tests: One<{ title: string; minutes: number }>; test_attempts: One<AttemptRow> };
  return (data as unknown as Row[])
    .filter((row) => one(row.mock_tests))
    .map((row) => {
      const attempt = one(row.test_attempts);
      return {
        assignmentId: row.id,
        studentId: row.student_id,
        title: one(row.mock_tests)!.title,
        minutes: one(row.mock_tests)!.minutes,
        note: row.note,
        dueOn: row.due_on,
        status: statusOf(attempt),
        mode: attempt?.mode ?? null,
        score: attempt?.score ?? null,
        outOf: attempt?.out_of ?? null,
      };
    });
}

export type SittingQuestion = {
  id: string;
  kind: QuestionKind;
  prompt: string;
  options: string[];
  marks: number;
  /** What was answered on screen, if anything. */
  choice: number | null;
  answer: string;
  /** Filled in once marked (family) or always (tutor). */
  awarded: number | null;
  autoMarked: boolean;
  comment: string;
  /** The answers. For a family these arrive only after the result is released. */
  correct: number | null;
  accepted: string[];
  markScheme: string;
};

export type SheetPhoto = { id: string; fileName: string; isImage: boolean };

export type Sitting = {
  assignmentId: string;
  testId: string;
  studentId: string;
  studentName: string;
  title: string;
  instructions: string;
  minutes: number;
  allowOnScreen: boolean;
  note: string | null;
  dueOn: string | null;
  status: SittingStatus;
  attempt: { id: string; mode: SittingMode; startedAt: string; endsAt: string; submittedAt: string | null; markedAt: string | null; score: number | null; outOf: number | null; feedback: string } | null;
  /** Empty until the sitting has started: the database does not release the questions before then. */
  questions: SittingQuestion[];
  photos: SheetPhoto[];
};

const SITTING_COLUMNS =
  "id, test_id, student_id, note, due_on, students(full_name), mock_tests(title, instructions, minutes, allow_on_screen), test_attempts(id, mode, minutes, started_at, submitted_at, marked_at, score, out_of, feedback)";
type SittingRow = {
  id: string;
  test_id: string;
  student_id: string;
  note: string | null;
  due_on: string | null;
  students: One<{ full_name: string }>;
  mock_tests: One<{ title: string; instructions: string | null; minutes: number; allow_on_screen: boolean }>;
  test_attempts: One<AttemptRow>;
};

async function build(supabase: Awaited<ReturnType<typeof createClient>>, row: SittingRow): Promise<Sitting | null> {
  const test = one(row.mock_tests);
  if (!test) return null;
  const attempt = one(row.test_attempts);
  let questions: SittingQuestion[] = [];
  let photos: SheetPhoto[] = [];
  // A comment the tutor has written but not released yet. Only she can read it.
  let draftComment = "";

  if (attempt) {
    const [questionRows, responses, marks, uploads, draft] = await Promise.all([
      supabase.from("test_questions").select("id, position, kind, prompt, options, marks, test_answer_keys(correct_option, accepted, mark_scheme)").eq("test_id", row.test_id).order("position"),
      supabase.from("test_responses").select("question_id, answer, choice").eq("attempt_id", attempt.id),
      supabase.from("test_marks").select("question_id, awarded, auto, comment").eq("attempt_id", attempt.id),
      supabase.from("test_uploads").select("id, file_name, mime_type").eq("attempt_id", attempt.id).order("created_at"),
      supabase.from("test_comment_drafts").select("comment").eq("attempt_id", attempt.id).maybeSingle(),
    ]);
    draftComment = draft.data?.comment ?? "";
    type Key = { correct_option: number | null; accepted: string[]; mark_scheme: string | null };
    type QuestionRow = { id: string; kind: QuestionKind; prompt: string; options: unknown; marks: number; test_answer_keys: One<Key> };
    questions = ((questionRows.data ?? []) as unknown as QuestionRow[]).map((question) => {
      const response = responses.data?.find((entry) => entry.question_id === question.id);
      const mark = marks.data?.find((entry) => entry.question_id === question.id);
      const key = one(question.test_answer_keys);
      return {
        id: question.id,
        kind: question.kind,
        prompt: question.prompt,
        options: Array.isArray(question.options) ? question.options.map(String) : [],
        marks: question.marks,
        choice: response?.choice ?? null,
        answer: response?.answer ?? "",
        awarded: mark?.awarded ?? null,
        autoMarked: mark?.auto ?? false,
        comment: mark?.comment ?? "",
        correct: key?.correct_option ?? null,
        accepted: key?.accepted ?? [],
        markScheme: key?.mark_scheme ?? "",
      };
    });
    photos = (uploads.data ?? []).map((upload) => ({ id: upload.id, fileName: upload.file_name, isImage: upload.mime_type.startsWith("image/") }));
  }

  return {
    assignmentId: row.id,
    testId: row.test_id,
    studentId: row.student_id,
    studentName: one(row.students)?.full_name ?? "",
    title: test.title,
    instructions: test.instructions ?? "",
    minutes: test.minutes,
    allowOnScreen: test.allow_on_screen,
    note: row.note,
    dueOn: row.due_on,
    status: statusOf(attempt),
    attempt: attempt
      ? {
          id: attempt.id,
          mode: attempt.mode,
          startedAt: attempt.started_at,
          endsAt: new Date(Date.parse(attempt.started_at) + attempt.minutes * 60000).toISOString(),
          submittedAt: attempt.submitted_at,
          markedAt: attempt.marked_at,
          score: attempt.score,
          outOf: attempt.out_of,
          feedback: attempt.feedback ?? draftComment,
        }
      : null,
    questions,
    photos,
  };
}

/** One test for one student, by the id of the assignment. What comes back depends on who is asking. */
export async function getSitting(assignmentId: string): Promise<Sitting | null> {
  if (!/^[0-9a-f-]{36}$/i.test(assignmentId)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("test_assignments").select(SITTING_COLUMNS).eq("id", assignmentId).maybeSingle();
  return data ? build(supabase, data as unknown as SittingRow) : null;
}

/** The same, found by the sitting itself. Used by the tutor's marking screen. */
export async function getSittingByAttempt(attemptId: string): Promise<Sitting | null> {
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) return null;
  const supabase = await createClient();
  const { data: attempt } = await supabase.from("test_attempts").select("assignment_id").eq("id", attemptId).maybeSingle();
  return attempt ? getSitting(attempt.assignment_id) : null;
}
