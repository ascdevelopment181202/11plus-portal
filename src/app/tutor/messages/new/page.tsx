import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { createClient } from "@/lib/supabase/server";
import { ComposeForm } from "./compose-form";

export const metadata: Metadata = { title: "Write a message" };

export default async function NewMessagePage() {
  const supabase = await createClient();
  const [students, groups] = await Promise.all([
    supabase.from("students").select("id, full_name, year_group, student_groups(group_id)").eq("status", "current").order("full_name"),
    supabase.from("groups").select("id, name").order("name"),
  ]);
  if (students.error || groups.error) throw new Error("Could not load the students.");

  return (
    <>
      <BackLink href="/tutor/messages">Messages</BackLink>
      <PageHeader title="Write a message" lead="Tick the students this is for. Each family sees it on their home screen, and nobody sees who else received it." />
      <ComposeForm
        students={students.data.map((row) => ({
          id: row.id,
          fullName: row.full_name,
          yearGroup: row.year_group,
          groupIds: (row.student_groups as { group_id: string }[]).map((link) => link.group_id),
        }))}
        groups={groups.data}
      />
    </>
  );
}
