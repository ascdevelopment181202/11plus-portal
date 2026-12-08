/** Shared by the server and the test editor in the browser. */

export type QuestionKind = "choice" | "short" | "written";
export type TestStatus = "draft" | "ready";

export type Question = {
  id: string;
  kind: QuestionKind;
  prompt: string;
  /** Multiple choice: the choices, in order. */
  options: string[];
  /** Multiple choice: which choice is right (0 is the first), or null if not set yet. */
  correct: number | null;
  /** Short answer: every answer that counts as right. */
  accepted: string[];
  /** Marking notes or explanation. The student sees this only in review, after the test. */
  markScheme: string;
  marks: number;
};

/**
 * What stops a test being given out, in plain words. An empty list means it is ready.
 * Used on the server before a test is marked ready, and in the editor as she types.
 */
export function problemsWith(test: { title: string; questions: Question[] }): string[] {
  const problems: string[] = [];
  if (!test.title.trim()) problems.push("Give the test a title.");
  if (test.questions.length === 0) problems.push("Add at least one question.");
  test.questions.forEach((question, index) => {
    const label = `Question ${index + 1}`;
    if (!question.prompt.trim()) problems.push(`${label} has no wording yet.`);
    if (question.kind === "choice") {
      const filled = question.options.filter((option) => option.trim()).length;
      if (filled < 2) problems.push(`${label} needs at least two choices.`);
      else if (question.options.some((option) => !option.trim())) problems.push(`${label} has an empty choice. Fill it in or remove it.`);
      if (question.correct === null || question.correct >= question.options.length) problems.push(`${label}: tick which choice is correct.`);
    }
    if (question.kind === "short" && question.accepted.filter((answer) => answer.trim()).length === 0) problems.push(`${label} needs at least one accepted answer.`);
  });
  return problems;
}
