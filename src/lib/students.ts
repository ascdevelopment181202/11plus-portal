import "server-only";
import { createClient } from "@/lib/supabase/server";

export type StudentSummary = {
  id: string;
  fullName: string;
  yearGroup: string | null;
};

/**
 * Current students the signed-in person is allowed to see, by name.
 * The database rules do the filtering: the tutor gets everyone,
 * a parent or child gets only their own family.
 */
export async function listCurrentStudents(): Promise<StudentSummary[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("students")
    .select("id, full_name, year_group")
    .eq("status", "current")
    .order("full_name");
  if (error) throw new Error(`Could not load students: ${error.message}`);
  return data.map((row) => ({ id: row.id, fullName: row.full_name, yearGroup: row.year_group }));
}
