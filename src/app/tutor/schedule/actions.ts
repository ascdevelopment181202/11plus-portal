"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { addDays, daysBetween, isDay, mondayOf } from "@/lib/dates";
import { ALL_HOURS, type LessonStatus } from "@/lib/schedule";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { error?: string; notice?: string };

const STATUSES: LessonStatus[] = ["confirmed", "unconfirmed", "cancelled"];
const refresh = () => revalidatePath("/tutor/schedule");

/** Puts a student in a slot, or changes who is in it or whether it is going ahead. */
export async function saveLesson(input: { day: string; startHour: number; studentId: string; status: LessonStatus }): Promise<ActionResult> {
  await requireRole("tutor");
  if (!isDay(input.day) || !ALL_HOURS.includes(input.startHour) || !STATUSES.includes(input.status)) {
    return { error: "That slot could not be saved." };
  }
  if (!input.studentId) return { error: "Choose a student for this lesson." };

  const supabase = await createClient();
  const { error } = await supabase.from("lessons").upsert(
    {
      day: input.day,
      start_hour: input.startHour,
      student_id: input.studentId,
      status: input.status,
      restore_status: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "day,start_hour" },
  );
  if (error) return { error: "The lesson could not be saved. Please try again." };
  refresh();
  return {};
}

export async function removeLesson(lessonId: string): Promise<ActionResult> {
  await requireRole("tutor");
  const supabase = await createClient();
  const { error } = await supabase.from("lessons").delete().eq("id", lessonId);
  if (error) return { error: "The lesson could not be removed. Please try again." };
  refresh();
  return {};
}

/**
 * Marks a run of dates as "not teaching" (every lesson on them is crossed out, so nobody
 * is charged), or undoes the mark and puts those lessons back as they were.
 */
export async function setNotTeaching(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireRole("tutor");
  const from = String(formData.get("from") ?? "");
  const to = String(formData.get("to") ?? "") || from;
  const teachingAgain = formData.get("mode") === "teaching";
  if (!isDay(from) || !isDay(to)) return { error: "Choose the first and last date." };
  if (to < from) return { error: "The last date is before the first date." };
  const days = daysBetween(from, to);
  if (days.length > 120) return { error: "Choose a shorter run of dates, up to four months." };

  const supabase = await createClient();

  if (teachingAgain) {
    await supabase.from("not_teaching_days").delete().gte("day", from).lte("day", to);
    // Put back only the lessons that were crossed out by the mark, each to what it was before.
    for (const status of ["confirmed", "unconfirmed"] as const) {
      await supabase
        .from("lessons")
        .update({ status, restore_status: null })
        .gte("day", from)
        .lte("day", to)
        .eq("status", "cancelled")
        .eq("restore_status", status);
    }
    refresh();
    return { notice: `${days.length === 1 ? "That date is" : `Those ${days.length} dates are`} back to normal, and the lessons have been put back.` };
  }

  const { error } = await supabase.from("not_teaching_days").upsert(days.map((day) => ({ day })));
  if (error) return { error: "Those dates could not be marked. Please try again." };
  let crossedOut = 0;
  for (const status of ["confirmed", "unconfirmed"] as const) {
    const { data } = await supabase
      .from("lessons")
      .update({ status: "cancelled", restore_status: status })
      .gte("day", from)
      .lte("day", to)
      .eq("status", status)
      .select("id");
    crossedOut += data?.length ?? 0;
  }
  refresh();
  return {
    notice: `${days.length === 1 ? "1 date" : `${days.length} dates`} marked as not teaching. ${
      crossedOut === 0 ? "There were no lessons to cross out." : `${crossedOut} ${crossedOut === 1 ? "lesson was" : "lessons were"} crossed out, so nobody is charged for them.`
    }`,
  };
}

/**
 * Copies one week's lessons into the following week. This is a one-off copy made when she
 * asks for it: nothing repeats on its own. Slots that are already filled, and dates marked
 * as not teaching, are left alone.
 */
export async function copyWeek(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireRole("tutor");
  const chosen = String(formData.get("week") ?? "");
  if (!isDay(chosen)) return { error: "Choose the week to copy." };
  const monday = mondayOf(chosen);
  const nextMonday = addDays(monday, 7);

  const supabase = await createClient();
  const [source, target, closed] = await Promise.all([
    supabase.from("lessons").select("student_id, day, start_hour, status").gte("day", monday).lte("day", addDays(monday, 6)).neq("status", "cancelled"),
    supabase.from("lessons").select("day, start_hour").gte("day", nextMonday).lte("day", addDays(nextMonday, 6)),
    supabase.from("not_teaching_days").select("day").gte("day", nextMonday).lte("day", addDays(nextMonday, 6)),
  ]);
  if (source.error || target.error || closed.error) return { error: "The week could not be copied. Please try again." };
  if (source.data.length === 0) return { error: "There are no lessons in that week to copy." };

  const taken = new Set(target.data.map((row) => `${row.day}|${row.start_hour}`));
  const notTeaching = new Set(closed.data.map((row) => row.day));
  const copies = source.data
    .map((row) => ({ student_id: row.student_id, day: addDays(row.day, 7), start_hour: row.start_hour, status: row.status }))
    .filter((row) => !taken.has(`${row.day}|${row.start_hour}`) && !notTeaching.has(row.day));
  const skipped = source.data.length - copies.length;

  if (copies.length > 0) {
    const { error } = await supabase.from("lessons").insert(copies);
    if (error) return { error: "The week could not be copied. Please try again." };
  }
  refresh();
  return {
    notice: `${copies.length} ${copies.length === 1 ? "lesson" : "lessons"} copied into the following week.${
      skipped > 0 ? ` ${skipped} left out because the slot was already filled or the date is marked as not teaching.` : ""
    }`,
  };
}
