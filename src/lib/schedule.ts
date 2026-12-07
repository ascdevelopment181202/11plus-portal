import "server-only";
import { addDays, daysInMonth, hourInUK, todayInUK } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export type LessonStatus = "confirmed" | "unconfirmed" | "cancelled";

export type Lesson = {
  id: string;
  day: string;
  startHour: number;
  status: LessonStatus;
  studentId: string;
  studentName: string;
};

/** Hours shown in each block of the grid, as on her spreadsheet. 13:00 is the lunch break. */
export const ALL_HOURS = [9, 10, 11, 12, 14, 15, 16, 17, 18, 19, 20];

type Row = {
  id: string;
  day: string;
  start_hour: number;
  status: LessonStatus;
  student_id: string;
  students: { full_name: string } | { full_name: string }[] | null;
};

function toLesson(row: Row): Lesson {
  const student = Array.isArray(row.students) ? row.students[0] : row.students;
  return {
    id: row.id,
    day: row.day,
    startHour: row.start_hour,
    status: row.status,
    studentId: row.student_id,
    studentName: student?.full_name ?? "Unknown student",
  };
}

const COLUMNS = "id, day, start_hour, status, student_id, students(full_name)";

/** Everything the tutor's month grid needs. */
export async function getMonthSchedule(month: string): Promise<{ lessons: Lesson[]; notTeaching: string[] }> {
  const days = daysInMonth(month);
  const first = days[0];
  const last = days[days.length - 1];
  const supabase = await createClient();
  const [lessons, closed] = await Promise.all([
    supabase.from("lessons").select(COLUMNS).gte("day", first).lte("day", last),
    supabase.from("not_teaching_days").select("day").gte("day", first).lte("day", last),
  ]);
  if (lessons.error) throw new Error(`Could not load the schedule: ${lessons.error.message}`);
  if (closed.error) throw new Error(`Could not load the schedule: ${closed.error.message}`);
  return {
    lessons: (lessons.data as Row[]).map(toLesson),
    notTeaching: closed.data.map((row) => row.day),
  };
}

/**
 * Lessons from a date onward that are still going ahead or awaiting confirmation,
 * soonest first. The database rules limit a family to its own child.
 */
export async function listUpcomingLessons(from: string, studentId?: string, limit = 60): Promise<Lesson[]> {
  const supabase = await createClient();
  let query = supabase
    .from("lessons")
    .select(COLUMNS)
    .gte("day", from)
    .lte("day", addDays(from, 120))
    .neq("status", "cancelled")
    .order("day")
    .order("start_hour")
    .limit(limit);
  if (studentId) query = query.eq("student_id", studentId);
  const { data, error } = await query;
  if (error) throw new Error(`Could not load lessons: ${error.message}`);
  // A lesson earlier today that has already finished is no longer "upcoming".
  const hour = from === todayInUK() ? hourInUK() : -1;
  return (data as Row[]).map(toLesson).filter((lesson) => lesson.day > from || lesson.startHour >= hour);
}
