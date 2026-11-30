import "server-only";
import { createClient } from "@/lib/supabase/server";

export type StudentSummary = {
  id: string;
  fullName: string;
  yearGroup: string | null;
};

export type TutorStudent = StudentSummary & {
  parents: string[];
  hasOwnLogin: boolean;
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

/** The tutor's view of current students, with each child's parents and whether the child has a login. */
export async function listCurrentStudentsForTutor(): Promise<TutorStudent[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("students")
    .select("id, full_name, year_group, user_id, student_parents(profiles(full_name))")
    .eq("status", "current")
    .order("full_name");
  if (error) throw new Error(`Could not load students: ${error.message}`);

  type Link = { profiles: { full_name: string } | { full_name: string }[] | null };
  return data.map((row) => ({
    id: row.id,
    fullName: row.full_name,
    yearGroup: row.year_group,
    hasOwnLogin: row.user_id !== null,
    parents: (row.student_parents as Link[])
      .flatMap((link) => (Array.isArray(link.profiles) ? link.profiles : link.profiles ? [link.profiles] : []))
      .map((parent) => parent.full_name)
      .sort(),
  }));
}
