"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { ALL_HOURS, type LessonStatus } from "@/lib/schedule";
import { createClient } from "@/lib/supabase/server";

export type ImportResult = {
  error?: string;
  summary?: {
    month: string | null;
    added: number;
    alreadyThere: number;
    slotTaken: number;
    /** Names on the sheet that could not be matched to exactly one current student. */
    unmatched: string[];
  };
};

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Reads a schedule spreadsheet laid out like hers and adds its lessons:
 * dates across one header row, one-hour time slots down the first column, one student's
 * name per cell. A name ending in "?" is not yet confirmed; a struck-through name is not happening.
 */
export async function importSchedule(_previous: ImportResult, formData: FormData): Promise<ImportResult> {
  await requireRole("tutor");
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose your schedule spreadsheet first." };
  if (file.size > 900_000) return { error: "That file is too large to be a schedule sheet." };
  if (!file.name.toLowerCase().endsWith(".xlsx")) return { error: "Save the schedule as an Excel file (.xlsx) and try again." };

  // Loaded only when a sheet is actually brought in, so it never slows the schedule screen.
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await workbook.xlsx.load((await file.arrayBuffer()) as any);
  } catch {
    return { error: "That file could not be read. Check it is an Excel file (.xlsx)." };
  }
  const sheet = workbook.worksheets[0];
  if (!sheet) return { error: "The spreadsheet has no sheets in it." };

  // 1. Find the header row: the row with the most date cells. Map each column to its date.
  let dateColumns = new Map<number, string>();
  sheet.eachRow((row) => {
    const found = new Map<number, string>();
    row.eachCell((cell, column) => {
      if (cell.value instanceof Date) {
        const d = cell.value;
        found.set(column, `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`);
      }
    });
    if (found.size > dateColumns.size) dateColumns = found;
  });
  if (dateColumns.size < 7) {
    return { error: "No row of dates was found. The sheet needs the dates across the top, as in your monthly schedule." };
  }

  // 2. Current students, for matching names.
  const supabase = await createClient();
  const { data: students, error: studentsError } = await supabase.from("students").select("id, full_name").eq("status", "current");
  if (studentsError) return { error: "The student list could not be loaded. Please try again." };
  const normal = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
  const match = (name: string): string | null => {
    const wanted = normal(name);
    const exact = students.filter((s) => normal(s.full_name) === wanted);
    if (exact.length === 1) return exact[0].id;
    const starts = students.filter((s) => normal(s.full_name).startsWith(`${wanted} `) || normal(s.full_name).split(" ")[0] === wanted);
    return starts.length === 1 ? starts[0].id : null;
  };

  // 3. Walk the time-slot rows.
  type Found = { day: string; start_hour: number; student_id: string; status: LessonStatus };
  const found: Found[] = [];
  const unmatched = new Set<string>();
  sheet.eachRow((row) => {
    const label = String(row.getCell(1).text ?? "");
    const time = label.match(/^\s*(\d{1,2}):\d{2}/);
    if (!time) return;
    const hour = Number(time[1]);
    if (!ALL_HOURS.includes(hour)) return;

    for (const [column, day] of dateColumns) {
      const cell = row.getCell(column);
      const raw = String(cell.text ?? "").trim();
      if (!raw || /^\d{1,2}:\d{2}/.test(raw) || /lunch/i.test(raw)) continue;
      const unconfirmed = raw.endsWith("?");
      const name = raw.replace(/\?+$/, "").trim();
      const studentId = match(name);
      if (!studentId) {
        unmatched.add(name);
        continue;
      }
      const status: LessonStatus = cell.font?.strike ? "cancelled" : unconfirmed ? "unconfirmed" : "confirmed";
      found.push({ day, start_hour: hour, student_id: studentId, status });
    }
  });

  // 4. Add what is not already there. A slot that already holds a lesson is never overwritten.
  const days = [...dateColumns.values()].sort();
  const { data: existing, error: existingError } = await supabase
    .from("lessons")
    .select("day, start_hour, student_id")
    .gte("day", days[0])
    .lte("day", days[days.length - 1]);
  if (existingError) return { error: "The schedule could not be loaded. Please try again." };
  const bySlot = new Map(existing.map((row) => [`${row.day}|${row.start_hour}`, row.student_id]));

  const toAdd: Found[] = [];
  let alreadyThere = 0;
  let slotTaken = 0;
  for (const lesson of found) {
    const key = `${lesson.day}|${lesson.start_hour}`;
    const current = bySlot.get(key);
    if (current === undefined) {
      toAdd.push(lesson);
      bySlot.set(key, lesson.student_id);
    } else if (current === lesson.student_id) alreadyThere += 1;
    else slotTaken += 1;
  }
  if (toAdd.length > 0) {
    const { error } = await supabase.from("lessons").insert(toAdd);
    if (error) return { error: "The lessons could not be added. Please try again." };
  }

  revalidatePath("/tutor/schedule");
  return {
    summary: {
      month: days[Math.floor(days.length / 2)]?.slice(0, 7) ?? null,
      added: toAdd.length,
      alreadyThere,
      slotTaken,
      unmatched: [...unmatched].sort(),
    },
  };
}
