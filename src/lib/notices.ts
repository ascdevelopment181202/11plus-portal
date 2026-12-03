import "server-only";
import { hourLabel, longDayName } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";

export type NoticeKind = "reminder" | "confirm" | "cancelled";
export type NoticeStatus = "waiting" | "sent" | "failed";

export type Notice = {
  id: string;
  kind: NoticeKind;
  status: NoticeStatus;
  lessonDay: string;
  lessonHour: number;
  body: string;
  studentName: string;
  parentName: string;
  email: string | null;
  phone: string | null;
  sentVia: string | null;
  sentAt: string | null;
};

export type Channels = { email: boolean; text: boolean; whatsapp: boolean };

type One<T> = T | T[] | null;
const one = <T,>(value: One<T>): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);

/** The wording of each kind of notice. Short enough to fit one text message as well as an email. */
export function noticeWording(kind: NoticeKind, firstName: string, day: string, hour: number): string {
  const when = `${longDayName(day)} at ${hourLabel(hour)}`;
  if (kind === "confirm") return `From 11+ by Maithili: please confirm ${firstName}'s lesson on ${when}. Reply to let me know.`;
  if (kind === "cancelled") return `From 11+ by Maithili: ${firstName}'s lesson on ${when} is not going ahead. You will not be charged for it.`;
  return `Reminder from 11+ by Maithili: ${firstName}'s lesson is on ${when}.`;
}

/** The record of lesson notices, newest lesson first. */
export async function listNotices(): Promise<Notice[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lesson_notices")
    .select("id, kind, status, lesson_day, lesson_hour, body, sent_via, sent_at, students(full_name), profiles(full_name, email, phone)")
    .order("lesson_day", { ascending: false })
    .order("lesson_hour")
    .limit(300);
  if (error) throw new Error(`Could not load lesson notices: ${error.message}`);
  type Row = {
    id: string;
    kind: NoticeKind;
    status: NoticeStatus;
    lesson_day: string;
    lesson_hour: number;
    body: string;
    sent_via: string | null;
    sent_at: string | null;
    students: One<{ full_name: string }>;
    profiles: One<{ full_name: string; email: string | null; phone: string | null }>;
  };
  return (data as unknown as Row[]).map((row) => ({
    id: row.id,
    kind: row.kind,
    status: row.status,
    lessonDay: row.lesson_day,
    lessonHour: row.lesson_hour,
    body: row.body,
    studentName: one(row.students)?.full_name ?? "Unknown student",
    parentName: one(row.profiles)?.full_name ?? "Unknown parent",
    email: one(row.profiles)?.email ?? null,
    phone: one(row.profiles)?.phone ?? null,
    sentVia: row.sent_via,
    sentAt: row.sent_at,
  }));
}

/** Whether automatic sending is switched on for each route. All are off until a sending service is set up. */
export async function getChannels(): Promise<Channels> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("notice_channels").select("channel, enabled");
  if (error) throw new Error(`Could not load the notice settings: ${error.message}`);
  const on = (channel: string) => data.some((row) => row.channel === channel && row.enabled);
  return { email: on("email"), text: on("text"), whatsapp: on("whatsapp") };
}
