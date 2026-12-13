"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { isDay, todayInUK } from "@/lib/dates";
import { problemsWith, type Question, type QuestionKind } from "@/lib/test-rules";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { error?: string; notice?: string; problems?: string[] };

const isId = (value: string) => /^[0-9a-f-]{36}$/i.test(value);
const KINDS: QuestionKind[] = ["choice", "short", "written"];

/** Starts a new, empty test and opens it for writing. */
export async function createTest(): Promise<void> {
  await requireRole("tutor");
  const supabase = await createClient();
  const { data, error } = await supabase.from("mock_tests").insert({ title: "Untitled test", minutes: 30 }).select("id").single();
  if (error || !data) throw new Error("The test could not be created.");
  revalidatePath("/tutor/mock-tests");
  redirect(`/tutor/mock-tests/${data.id}`);
}

export type TestPayload = { title: string; instructions: string; minutes: number; allowOnScreen: boolean; questions: Question[]; ready: boolean };

/** Tidies what the editor sends, so nothing odd reaches the database. */
function cleanQuestions(input: unknown): Question[] | null {
  if (!Array.isArray(input) || input.length > 150) return null;
  const questions: Question[] = [];
  for (const raw of input as Partial<Question>[]) {
    if (!raw || typeof raw.id !== "string" || !isId(raw.id) || !KINDS.includes(raw.kind as QuestionKind)) return null;
    const kind = raw.kind as QuestionKind;
    const options = kind === "choice" && Array.isArray(raw.options) ? raw.options.slice(0, 6).map((option) => String(option).slice(0, 300)) : [];
    const correct = kind === "choice" && Number.isInteger(raw.correct) && (raw.correct as number) >= 0 && (raw.correct as number) < options.length ? (raw.correct as number) : null;
    const accepted = kind === "short" && Array.isArray(raw.accepted) ? [...new Set(raw.accepted.map((answer) => String(answer).trim().slice(0, 200)).filter(Boolean))].slice(0, 20) : [];
    const marks = Number.isInteger(raw.marks) ? Math.min(Math.max(raw.marks as number, 1), 50) : 1;
    questions.push({ id: raw.id, kind, prompt: String(raw.prompt ?? "").slice(0, 4000), options, correct, accepted, markScheme: String(raw.markScheme ?? "").slice(0, 4000), marks });
  }
  return new Set(questions.map((question) => question.id)).size === questions.length ? questions : null;
}

/**
 * Saves the whole test: its details, its questions in order, and the answers. A draft can be
 * saved half-finished (every question just needs some wording). To be marked ready, or to stay
 * ready, it has to be complete.
 */
export async function saveTest(id: string, payload: TestPayload): Promise<ActionResult> {
  await requireRole("tutor");
  if (!isId(id)) return { error: "That test could not be found." };
  const title = String(payload.title ?? "").trim().slice(0, 120);
  const instructions = String(payload.instructions ?? "").trim().slice(0, 2000);
  const minutes = Number(payload.minutes);
  const questions = cleanQuestions(payload.questions);
  if (!questions) return { error: "The test could not be saved. Refresh the page and try again." };
  if (!title) return { error: "Give the test a title." };
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 240) return { error: "The time allowed must be between 1 and 240 minutes." };
  const blank = questions.findIndex((question) => !question.prompt.trim());
  if (blank >= 0) return { error: `Question ${blank + 1} has no wording yet. Write the question, or remove it.` };

  const problems = problemsWith({ title, questions });
  if (payload.ready && problems.length > 0) return { error: "This test is not ready to give out yet.", problems };

  const supabase = await createClient();
  const { data: test } = await supabase.from("mock_tests").select("id, test_questions(id)").eq("id", id).maybeSingle();
  if (!test) return { error: "That test could not be found." };
  const existing = new Set((test.test_questions as { id: string }[]).map((question) => question.id));

  // A question id that already belongs to a different test must never be taken over.
  const fresh = questions.filter((question) => !existing.has(question.id)).map((question) => question.id);
  if (fresh.length > 0) {
    const { data: clash } = await supabase.from("test_questions").select("id").in("id", fresh);
    if (clash && clash.length > 0) return { error: "The test could not be saved. Refresh the page and try again." };
  }

  const { error: testError } = await supabase
    .from("mock_tests")
    .update({ title, instructions: instructions || null, minutes, allow_on_screen: payload.allowOnScreen === true, status: payload.ready ? "ready" : "draft", updated_at: new Date().toISOString() })
    .eq("id", id);
  if (testError) return { error: "The test could not be saved. Please try again." };

  const removed = [...existing].filter((questionId) => !questions.some((question) => question.id === questionId));
  if (removed.length > 0) await supabase.from("test_questions").delete().in("id", removed);

  if (questions.length > 0) {
    const { error: questionError } = await supabase.from("test_questions").upsert(
      questions.map((question, index) => ({ id: question.id, test_id: id, position: index + 1, kind: question.kind, prompt: question.prompt.trim(), options: question.options, marks: question.marks })),
      { onConflict: "id" },
    );
    if (questionError) return { error: "The questions could not be saved. Please try again." };
    const { error: keyError } = await supabase.from("test_answer_keys").upsert(
      questions.map((question) => ({ question_id: question.id, correct_option: question.correct, accepted: question.accepted, mark_scheme: question.markScheme.trim() || null })),
      { onConflict: "question_id" },
    );
    if (keyError) return { error: "The answers could not be saved. Please try again." };
  }

  revalidatePath("/tutor/mock-tests");
  return { notice: payload.ready ? "Saved. This test is ready to give out." : "Saved as a draft." };
}

/** Makes a copy of a test, as a draft, with fresh questions. Nothing is shared with the original. */
export async function duplicateTest(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const id = String(formData.get("id") ?? "");
  if (!isId(id)) return;
  const supabase = await createClient();
  const { data: source } = await supabase
    .from("mock_tests")
    .select("title, instructions, minutes, test_questions(position, kind, prompt, options, marks, test_answer_keys(correct_option, accepted, mark_scheme))")
    .eq("id", id)
    .maybeSingle();
  if (!source) return;
  const { data: copy } = await supabase
    .from("mock_tests")
    .insert({ title: `${source.title} (copy)`.slice(0, 120), instructions: source.instructions, minutes: source.minutes })
    .select("id")
    .single();
  if (!copy) return;
  type Key = { correct_option: number | null; accepted: string[]; mark_scheme: string | null };
  type Row = { position: number; kind: string; prompt: string; options: unknown; marks: number; test_answer_keys: Key | Key[] | null };
  const rows = (source.test_questions as unknown as Row[]).map((row) => ({ ...row, newId: randomUUID() }));
  if (rows.length > 0) {
    await supabase.from("test_questions").insert(rows.map((row) => ({ id: row.newId, test_id: copy.id, position: row.position, kind: row.kind, prompt: row.prompt, options: row.options, marks: row.marks })));
    await supabase.from("test_answer_keys").insert(
      rows.map((row) => {
        const key = Array.isArray(row.test_answer_keys) ? row.test_answer_keys[0] : row.test_answer_keys;
        return { question_id: row.newId, correct_option: key?.correct_option ?? null, accepted: key?.accepted ?? [], mark_scheme: key?.mark_scheme ?? null };
      }),
    );
  }
  revalidatePath("/tutor/mock-tests");
  redirect(`/tutor/mock-tests/${copy.id}`);
}

/** Removes a test for good, and takes it away from every student it was given to. */
export async function deleteTest(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const id = String(formData.get("id") ?? "");
  if (isId(id)) {
    const supabase = await createClient();
    await supabase.from("mock_tests").delete().eq("id", id);
  }
  revalidatePath("/tutor/mock-tests");
  redirect("/tutor/mock-tests");
}

/** Gives a finished test to the chosen students. A student who already has it is left as they are. */
export async function assignTest(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireRole("tutor");
  const id = String(formData.get("id") ?? "");
  const chosen = [...new Set(formData.getAll("student").map(String).filter(isId))];
  const note = String(formData.get("note") ?? "").trim().slice(0, 500) || null;
  const today = todayInUK();
  const start = String(formData.get("start") ?? "") || today;
  const due = String(formData.get("due") ?? "");
  if (!isId(id)) return { error: "That test could not be found." };
  if (chosen.length === 0) return { error: "Choose at least one student to give this to." };
  if (!isDay(start)) return { error: "The date to give it from is not a valid date." };
  if (start < today) return { error: "The date to give it from cannot be in the past." };
  if (due && !isDay(due)) return { error: "The date to finish by is not a valid date." };
  if (due && due < start) return { error: "The date to finish by is before the date it is given." };

  const supabase = await createClient();
  const { data: test } = await supabase.from("mock_tests").select("status").eq("id", id).maybeSingle();
  if (!test) return { error: "That test could not be found." };
  if (test.status !== "ready") return { error: "Finish the test and mark it as ready before giving it out." };
  const { data: students } = await supabase.from("students").select("id").eq("status", "current").in("id", chosen);
  if (!students?.length) return { error: "Choose at least one current student to give this to." };

  const batch = randomUUID();
  const { data: added, error } = await supabase
    .from("test_assignments")
    .upsert(
      students.map((student) => ({ batch_id: batch, test_id: id, student_id: student.id, note, available_on: start, due_on: due || null })),
      { onConflict: "test_id,student_id", ignoreDuplicates: true },
    )
    .select("id");
  if (error) return { error: "The test could not be given out. Please try again." };

  revalidatePath("/tutor/mock-tests");
  redirect(`/tutor/mock-tests/${id}?given=${added?.length ?? 0}&already=${students.length - (added?.length ?? 0)}#given`);
}

/** Takes a test back from one student. */
export async function takeBackTest(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const assignmentId = String(formData.get("assignmentId") ?? "");
  if (!isId(assignmentId)) return;
  const supabase = await createClient();
  await supabase.from("test_assignments").delete().eq("id", assignmentId);
  revalidatePath("/tutor/mock-tests");
}

export type MarkingPayload = { marks: { questionId: string; awarded: number | null; comment: string }[]; feedback: string; release: boolean };

/**
 * Saves the tutor's marking of one sitting. It can be saved part-way. Releasing the result
 * needs a mark for every question; it then adds up the score and shows the family the result,
 * the correct answers and the marking notes.
 */
export async function saveMarking(attemptId: string, payload: MarkingPayload): Promise<ActionResult> {
  await requireRole("tutor");
  if (!isId(attemptId) || !Array.isArray(payload.marks)) return { error: "That sitting could not be found." };
  const supabase = await createClient();
  const { data: attempt } = await supabase.from("test_attempts").select("id, test_id, submitted_at").eq("id", attemptId).maybeSingle();
  if (!attempt) return { error: "That sitting could not be found." };
  if (!attempt.submitted_at) return { error: "This test has not been handed in yet." };
  const { data: questions } = await supabase.from("test_questions").select("id, marks").eq("test_id", attempt.test_id).order("position");
  if (!questions?.length) return { error: "This test has no questions." };

  const rows = [];
  for (const [index, question] of questions.entries()) {
    const given = payload.marks.find((mark) => mark.questionId === question.id);
    if (!given || given.awarded === null || Number.isNaN(given.awarded)) continue;
    if (!Number.isInteger(given.awarded) || given.awarded < 0 || given.awarded > question.marks) return { error: `Question ${index + 1}: the mark must be a whole number from 0 to ${question.marks}.` };
    rows.push({ attempt_id: attemptId, question_id: question.id, awarded: given.awarded, auto: false, comment: String(given.comment ?? "").trim().slice(0, 1000) || null });
  }
  if (payload.release && rows.length < questions.length) return { error: `Give a mark for every question before releasing the result. ${questions.length - rows.length} still to mark.` };

  if (rows.length > 0) {
    const { error } = await supabase.from("test_marks").upsert(rows, { onConflict: "attempt_id,question_id" });
    if (error) return { error: "The marks could not be saved. Please try again." };
  }
  const feedback = String(payload.feedback ?? "").trim().slice(0, 2000) || null;
  const { error: attemptError } = await supabase
    .from("test_attempts")
    .update(
      payload.release
        ? { feedback, marked_at: new Date().toISOString(), score: rows.reduce((sum, row) => sum + row.awarded, 0), out_of: questions.reduce((sum, question) => sum + question.marks, 0) }
        : { feedback: null, marked_at: null, score: null, out_of: null },
    )
    .eq("id", attemptId);
  if (attemptError) return { error: "The marking could not be saved. Please try again." };
  // Until the result is released, her overall comment is kept where only she can read it.
  const { error: draftError } =
    payload.release || !feedback
      ? await supabase.from("test_comment_drafts").delete().eq("attempt_id", attemptId)
      : await supabase.from("test_comment_drafts").upsert({ attempt_id: attemptId, comment: feedback, updated_at: new Date().toISOString() }, { onConflict: "attempt_id" });
  if (draftError) return { error: "Your comment could not be saved. Please try again." };

  revalidatePath("/tutor/mock-tests");
  return { notice: payload.release ? "Result released. The family can see it now." : "Marks saved. The family cannot see them yet." };
}

/** Lets a student sit a test again: removes the sitting, its answers, marks and photos. */
export async function resetSitting(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const attemptId = String(formData.get("attemptId") ?? "");
  const testId = String(formData.get("testId") ?? "");
  if (isId(attemptId)) {
    const supabase = await createClient();
    const { data: uploads } = await supabase.from("test_uploads").select("file_path").eq("attempt_id", attemptId);
    await supabase.from("test_attempts").delete().eq("id", attemptId);
    if (uploads?.length) await supabase.storage.from("test-uploads").remove(uploads.map((upload) => upload.file_path));
  }
  revalidatePath("/tutor/mock-tests");
  redirect(isId(testId) ? `/tutor/mock-tests/${testId}#given` : "/tutor/mock-tests");
}
