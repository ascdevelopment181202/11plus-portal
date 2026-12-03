"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { addDays, isDay } from "@/lib/dates";
import { noticeWording, type NoticeKind } from "@/lib/notices";
import { createClient } from "@/lib/supabase/server";

export type ActionResult = { error?: string; notice?: string };

const isId = (value: string) => /^[0-9a-f-]{36}$/i.test(value);

/** Sends one message to the students ticked on the form. Each family sees only its own copy. */
export async function sendMessage(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireRole("tutor");
  const subject = String(formData.get("subject") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const chosen = [...new Set(formData.getAll("student").map(String).filter(isId))];

  if (!subject) return { error: "Give the message a title, so families can see what it is about." };
  if (subject.length > 120) return { error: "The title is too long. Keep it under 120 characters." };
  if (!body) return { error: "Write the message." };
  if (body.length > 4000) return { error: "The message is too long. Keep it under 4,000 characters." };
  if (chosen.length === 0) return { error: "Choose at least one student to send this to." };

  const supabase = await createClient();
  // Only current students can be sent a message, whatever the form says.
  const { data: current } = await supabase.from("students").select("id").eq("status", "current").in("id", chosen);
  const recipients = (current ?? []).map((row) => row.id);
  if (recipients.length === 0) return { error: "Choose at least one current student to send this to." };

  const { data: message, error } = await supabase.from("messages").insert({ subject, body }).select("id").single();
  if (error || !message) return { error: "The message could not be sent. Please try again." };
  const { error: linkError } = await supabase.from("message_recipients").insert(recipients.map((student_id) => ({ message_id: message.id, student_id })));
  if (linkError) {
    await supabase.from("messages").delete().eq("id", message.id);
    return { error: "The message could not be sent. Please try again." };
  }

  revalidatePath("/tutor/messages");
  redirect(`/tutor/messages/${message.id}?sent=1`);
}

/** Takes a message back. It disappears from every family's screen. */
export async function deleteMessage(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const id = String(formData.get("id") ?? "");
  if (isId(id)) {
    const supabase = await createClient();
    await supabase.from("messages").delete().eq("id", id);
  }
  revalidatePath("/tutor/messages");
  redirect("/tutor/messages");
}

/**
 * Writes one notice per parent for every lesson in a run of dates: a reminder for a lesson
 * that is going ahead, a "please confirm" for one with a question mark, and a "not going
 * ahead" for one that is crossed out. Pressing it twice never makes duplicates.
 */
export async function prepareNotices(_previous: ActionResult, formData: FormData): Promise<ActionResult> {
  await requireRole("tutor");
  const from = String(formData.get("from") ?? "");
  const to = String(formData.get("to") ?? "") || from;
  if (!isDay(from) || !isDay(to)) return { error: "Choose the first and last date." };
  if (to < from) return { error: "The last date is before the first date." };
  if (to > addDays(from, 31)) return { error: "Choose a shorter run of dates, up to one month." };

  const supabase = await createClient();
  const { data: lessons, error } = await supabase
    .from("lessons")
    .select("id, day, start_hour, status, student_id, students(full_name, status, student_parents(profiles(id, email, phone)))")
    .gte("day", from)
    .lte("day", to);
  if (error) return { error: "The notices could not be prepared. Please try again." };

  type Parent = { id: string; email: string | null; phone: string | null };
  type Student = { full_name: string; status: string; student_parents: { profiles: Parent | Parent[] | null }[] };
  type Row = { id: string; day: string; start_hour: number; status: string; student_id: string; students: Student | Student[] | null };
  const kinds: Record<string, NoticeKind> = { confirmed: "reminder", unconfirmed: "confirm", cancelled: "cancelled" };

  const rows: object[] = [];
  const noContact = new Set<string>();
  for (const lesson of (lessons ?? []) as unknown as Row[]) {
    const student = Array.isArray(lesson.students) ? lesson.students[0] : lesson.students;
    if (!student || student.status !== "current") continue;
    const kind = kinds[lesson.status];
    for (const link of student.student_parents) {
      const parent = Array.isArray(link.profiles) ? link.profiles[0] : link.profiles;
      if (!parent) continue;
      if (!parent.email?.trim() && !parent.phone?.trim()) {
        noContact.add(parent.id);
        continue;
      }
      rows.push({
        lesson_id: lesson.id,
        student_id: lesson.student_id,
        parent_id: parent.id,
        kind,
        lesson_day: lesson.day,
        lesson_hour: lesson.start_hour,
        body: noticeWording(kind, student.full_name.split(" ")[0], lesson.day, lesson.start_hour),
      });
    }
  }

  let added = 0;
  if (rows.length > 0) {
    const { data: inserted, error: insertError } = await supabase
      .from("lesson_notices")
      .upsert(rows, { onConflict: "lesson_id,parent_id,kind", ignoreDuplicates: true })
      .select("id");
    if (insertError) return { error: "The notices could not be prepared. Please try again." };
    added = inserted?.length ?? 0;
  }

  revalidatePath("/tutor/messages");
  const missing = noContact.size > 0 ? ` ${noContact.size} ${noContact.size === 1 ? "parent has" : "parents have"} no email address or mobile number, so no notice was written for them.` : "";
  if ((lessons ?? []).length === 0) return { notice: "There are no lessons on those dates." };
  if (added === 0) return { notice: `Nothing new to prepare: the notices for those dates are already in the list.${missing}` };
  return { notice: `${added} ${added === 1 ? "notice" : "notices"} prepared.${missing}` };
}

/** Records that the tutor sent a notice herself, from her own email or WhatsApp. */
export async function markNoticeSent(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const id = String(formData.get("id") ?? "");
  if (!isId(id)) return;
  const supabase = await createClient();
  await supabase.from("lesson_notices").update({ status: "sent", sent_via: "by hand", sent_at: new Date().toISOString() }).eq("id", id).eq("status", "waiting");
  revalidatePath("/tutor/messages");
}

export async function removeNotice(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const id = String(formData.get("id") ?? "");
  if (!isId(id)) return;
  const supabase = await createClient();
  await supabase.from("lesson_notices").delete().eq("id", id);
  revalidatePath("/tutor/messages");
}
