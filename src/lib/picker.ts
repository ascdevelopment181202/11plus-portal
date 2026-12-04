import "server-only";
import type { PickerGroup, PickerStudent } from "@/components/student-picker";
import { createClient } from "@/lib/supabase/server";

/** The current students and the groups, for the "who is it for?" tick list. */
export async function getPickerData(): Promise<{ students: PickerStudent[]; groups: PickerGroup[] }> {
  const supabase = await createClient();
  const [students, groups] = await Promise.all([
    supabase.from("students").select("id, full_name, year_group, student_groups(group_id)").eq("status", "current").order("full_name"),
    supabase.from("groups").select("id, name").order("name"),
  ]);
  if (students.error || groups.error) throw new Error("Could not load the students.");
  return {
    students: students.data.map((row) => ({
      id: row.id,
      fullName: row.full_name,
      yearGroup: row.year_group,
      groupIds: (row.student_groups as { group_id: string }[]).map((link) => link.group_id),
    })),
    groups: groups.data,
  };
}
