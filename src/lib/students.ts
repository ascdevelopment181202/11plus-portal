import "server-only";
import { createClient } from "@/lib/supabase/server";

export type StudentStatus = "current" | "left";

export type StudentSummary = {
  id: string;
  fullName: string;
  yearGroup: string | null;
};

export type TutorStudent = StudentSummary & {
  parents: string[];
  hasOwnLogin: boolean;
  leftAt: string | null;
};

export type Parent = {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
};

export type Group = { id: string; name: string };

export type StudentProfile = StudentSummary & {
  status: StudentStatus;
  leftAt: string | null;
  notes: string | null;
  parents: Parent[];
  groups: Group[];
  /** The child's own login, if they have one. */
  login: { userId: string; username: string } | null;
};

/** Supabase returns a joined row as an object or a one-item list depending on the relation. */
function one<T>(value: T | T[] | null): T | null {
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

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

/** The tutor's list of current students or ex-students, with parents' names. */
export async function listStudentsForTutor(status: StudentStatus): Promise<TutorStudent[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("students")
    .select("id, full_name, year_group, user_id, left_at, student_parents(profiles(full_name))")
    .eq("status", status)
    .order("full_name");
  if (error) throw new Error(`Could not load students: ${error.message}`);

  type Link = { profiles: { full_name: string } | { full_name: string }[] | null };
  return data.map((row) => ({
    id: row.id,
    fullName: row.full_name,
    yearGroup: row.year_group,
    hasOwnLogin: row.user_id !== null,
    leftAt: row.left_at,
    parents: (row.student_parents as Link[])
      .map((link) => one(link.profiles)?.full_name)
      .filter((name): name is string => Boolean(name))
      .sort(),
  }));
}

/** How many students are in each list, for the tab labels. */
export async function countStudents(): Promise<Record<StudentStatus, number>> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("students").select("status");
  if (error) throw new Error(`Could not count students: ${error.message}`);
  return {
    current: data.filter((row) => row.status === "current").length,
    left: data.filter((row) => row.status === "left").length,
  };
}

/** Everything on one student's page. Returns null if the student does not exist (or is not yours to see). */
export async function getStudentProfile(id: string): Promise<StudentProfile | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data: row, error } = await supabase
    .from("students")
    .select(
      "id, full_name, year_group, status, left_at, notes, user_id, student_parents(profiles(id, full_name, email, phone)), student_groups(groups(id, name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Could not load the student: ${error.message}`);
  if (!row) return null;

  type ParentRow = { id: string; full_name: string; email: string | null; phone: string | null };
  const parents = (row.student_parents as { profiles: ParentRow | ParentRow[] | null }[])
    .map((link) => one(link.profiles))
    .filter((parent): parent is ParentRow => parent !== null)
    .map((parent) => ({ id: parent.id, fullName: parent.full_name, email: parent.email, phone: parent.phone }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  const groups = (row.student_groups as { groups: Group | Group[] | null }[])
    .map((link) => one(link.groups))
    .filter((group): group is Group => group !== null)
    .sort((a, b) => a.name.localeCompare(b.name));

  let login: StudentProfile["login"] = null;
  if (row.user_id) {
    const { data: child } = await supabase.from("profiles").select("email").eq("id", row.user_id).maybeSingle();
    login = { userId: row.user_id, username: (child?.email ?? "").split("@")[0] };
  }

  return {
    id: row.id,
    fullName: row.full_name,
    yearGroup: row.year_group,
    status: row.status as StudentStatus,
    leftAt: row.left_at,
    notes: row.notes,
    parents,
    groups,
    login,
  };
}

export async function listGroups(): Promise<Group[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("groups").select("id, name").order("name");
  if (error) throw new Error(`Could not load groups: ${error.message}`);
  return data;
}
