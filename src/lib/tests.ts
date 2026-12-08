import "server-only";
import { todayInUK } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

type One<T> = T | T[] | null;
const one = <T,>(value: One<T>): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);

import type { Question, QuestionKind, TestStatus } from "@/lib/test-rules";

export type { Question, QuestionKind, TestStatus } from "@/lib/test-rules";

export type TestSummary = {
  id: string;
  title: string;
  minutes: number;
  status: TestStatus;
  questions: number;
  marks: number;
  givenTo: number;
  updatedAt: string;
};

export type TestGiven = { assignmentId: string; studentId: string; studentName: string; availableOn: string; upcoming: boolean; dueOn: string | null; note: string | null };

export type TestDetail = {
  id: string;
  title: string;
  instructions: string;
  minutes: number;
  status: TestStatus;
  questions: Question[];
  given: TestGiven[];
};

/** Every test the tutor has written, most recently changed first. */
export async function listTests(): Promise<TestSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mock_tests")
    .select("id, title, minutes, status, updated_at, test_questions(marks), test_assignments(id)")
    .order("updated_at", { ascending: false });
  if (error) throw new Error(`Could not load the tests: ${error.message}`);
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    minutes: row.minutes,
    status: row.status as TestStatus,
    questions: (row.test_questions as { marks: number }[]).length,
    marks: (row.test_questions as { marks: number }[]).reduce((sum, question) => sum + question.marks, 0),
    givenTo: (row.test_assignments as unknown[]).length,
    updatedAt: row.updated_at,
  }));
}

/** One test with its questions, answers and who it has been given to. Tutor only. */
export async function getTest(id: string): Promise<TestDetail | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("mock_tests")
    .select(
      "id, title, instructions, minutes, status, test_questions(id, position, kind, prompt, options, marks, test_answer_keys(correct_option, accepted, mark_scheme)), test_assignments(id, student_id, available_on, due_on, note, students(full_name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not load the test: ${error.message}`);
  if (!data) return null;

  type Key = { correct_option: number | null; accepted: string[]; mark_scheme: string | null };
  type QuestionRow = { id: string; position: number; kind: QuestionKind; prompt: string; options: unknown; marks: number; test_answer_keys: One<Key> };
  type GivenRow = { id: string; student_id: string; available_on: string; due_on: string | null; note: string | null; students: One<{ full_name: string }> };
  const today = todayInUK();

  return {
    id: data.id,
    title: data.title,
    instructions: data.instructions ?? "",
    minutes: data.minutes,
    status: data.status as TestStatus,
    questions: (data.test_questions as unknown as QuestionRow[])
      .sort((a, b) => a.position - b.position)
      .map((row) => {
        const key = one(row.test_answer_keys);
        return {
          id: row.id,
          kind: row.kind,
          prompt: row.prompt,
          options: Array.isArray(row.options) ? row.options.map(String) : [],
          correct: key?.correct_option ?? null,
          accepted: key?.accepted ?? [],
          markScheme: key?.mark_scheme ?? "",
          marks: row.marks,
        };
      }),
    given: (data.test_assignments as unknown as GivenRow[])
      .map((row) => ({
        assignmentId: row.id,
        studentId: row.student_id,
        studentName: one(row.students)?.full_name ?? "Unknown student",
        availableOn: row.available_on,
        upcoming: row.available_on > today,
        dueOn: row.due_on,
        note: row.note,
      }))
      .sort((a, b) => a.studentName.localeCompare(b.studentName)),
  };
}
