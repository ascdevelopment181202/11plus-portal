import "server-only";
import { addMonths, daysInMonth, todayInUK } from "@/lib/dates";
import type { Price } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

type One<T> = T | T[] | null;
const one = <T,>(value: One<T>): T | null => (Array.isArray(value) ? (value[0] ?? null) : value);
const isId = (value: string) => /^[0-9a-f-]{36}$/i.test(value);

/** draft: only the tutor sees it. sent: the family sees it. paid: settled. */
export type InvoiceStatus = "draft" | "sent" | "paid";

export type InvoiceLine = { id: string; description: string; quantity: number; unitPence: number; fromSchedule: boolean };

export type BusinessDetails = { businessName: string; address: string; accountName: string; sortCode: string; accountNumber: string; paymentNote: string };

export type Invoice = {
  id: string;
  studentId: string;
  studentName: string;
  /** "2027-01" */
  month: string;
  number: string;
  issuedOn: string;
  status: InvoiceStatus;
  sentAt: string | null;
  paidAt: string | null;
  billTo: { name: string; year: string; email: string };
  business: BusinessDetails;
  lines: InvoiceLine[];
  totalPence: number;
};

type InvoiceRow = {
  id: string;
  student_id: string;
  month: string;
  number: string;
  issued_on: string;
  status: InvoiceStatus;
  sent_at: string | null;
  paid_at: string | null;
  bill_to_name: string;
  bill_to_year: string;
  bill_to_email: string;
  business_name: string;
  business_address: string;
  account_name: string;
  sort_code: string;
  account_number: string;
  payment_note: string;
  students: One<{ full_name: string }>;
  invoice_lines: { id: string; description: string; quantity: number; unit_pence: number; lesson_day: string | null; position: number; created_at: string }[];
};
const INVOICE_COLUMNS =
  "id, student_id, month, number, issued_on, status, sent_at, paid_at, bill_to_name, bill_to_year, bill_to_email, business_name, business_address, account_name, sort_code, account_number, payment_note, students(full_name), invoice_lines(id, description, quantity, unit_pence, lesson_day, position, created_at)";

function toInvoice(row: InvoiceRow): Invoice {
  // Lesson lines first, in date order; then lines added by hand, in the order they were added.
  const lines = [...row.invoice_lines].sort(
    (a, b) => Number(a.lesson_day === null) - Number(b.lesson_day === null) || (a.lesson_day ?? "").localeCompare(b.lesson_day ?? "") || a.position - b.position || a.created_at.localeCompare(b.created_at),
  );
  return {
    id: row.id,
    studentId: row.student_id,
    studentName: one(row.students)?.full_name ?? "Unknown student",
    month: row.month.slice(0, 7),
    number: row.number,
    issuedOn: row.issued_on,
    status: row.status,
    sentAt: row.sent_at,
    paidAt: row.paid_at,
    billTo: { name: row.bill_to_name, year: row.bill_to_year, email: row.bill_to_email },
    business: { businessName: row.business_name, address: row.business_address, accountName: row.account_name, sortCode: row.sort_code, accountNumber: row.account_number, paymentNote: row.payment_note },
    lines: lines.map((line) => ({ id: line.id, description: line.description, quantity: line.quantity, unitPence: line.unit_pence, fromSchedule: line.lesson_day !== null })),
    totalPence: lines.reduce((sum, line) => sum + line.quantity * line.unit_pence, 0),
  };
}

/** One invoice. The database gives a family only its own child's, and never a draft. */
export async function getInvoice(id: string): Promise<Invoice | null> {
  if (!isId(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("invoices").select(INVOICE_COLUMNS).eq("id", id).maybeSingle();
  return data ? toInvoice(data as unknown as InvoiceRow) : null;
}

/** For the tutor: every invoice for one month ("2027-01"), by student name. */
export async function listInvoicesForMonth(month: string): Promise<Invoice[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("invoices").select(INVOICE_COLUMNS).eq("month", `${month}-01`);
  if (error) throw new Error(`Could not load the invoices: ${error.message}`);
  return (data as unknown as InvoiceRow[]).map(toInvoice).sort((a, b) => a.studentName.localeCompare(b.studentName));
}

/** For a family: the invoices sent to them, newest month first. Drafts never reach them. */
export async function listInvoicesForFamily(): Promise<Invoice[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("invoices").select(INVOICE_COLUMNS).neq("status", "draft").order("month", { ascending: false }).limit(60);
  if (error) throw new Error(`Could not load invoices: ${error.message}`);
  return (data as unknown as InvoiceRow[]).map(toInvoice);
}

export type MonthLessons = {
  studentId: string;
  studentName: string;
  yearGroup: string;
  pricePence: number | null;
  /** Dates of lessons that are going ahead: these are charged. */
  confirmed: string[];
  /** Lessons still shown with a "?": left off until she confirms them. */
  unconfirmed: number;
};

/** What the schedule holds for one month, for each current student with any lesson in it. */
export async function getMonthLessons(month: string): Promise<MonthLessons[]> {
  const days = daysInMonth(month);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("lessons")
    .select("day, status, student_id, students(full_name, year_group, status, price_pence)")
    .gte("day", days[0])
    .lte("day", days[days.length - 1])
    .neq("status", "cancelled")
    .order("day")
    .order("start_hour");
  if (error) throw new Error(`Could not load the schedule: ${error.message}`);
  type Row = { day: string; status: "confirmed" | "unconfirmed"; student_id: string; students: One<{ full_name: string; year_group: string | null; status: string; price_pence: number | null }> };
  const byStudent = new Map<string, MonthLessons>();
  for (const row of data as unknown as Row[]) {
    const student = one(row.students);
    if (!student || student.status !== "current") continue;
    let entry = byStudent.get(row.student_id);
    if (!entry) {
      entry = { studentId: row.student_id, studentName: student.full_name, yearGroup: student.year_group ?? "", pricePence: student.price_pence, confirmed: [], unconfirmed: 0 };
      byStudent.set(row.student_id, entry);
    }
    if (row.status === "confirmed") entry.confirmed.push(row.day);
    else entry.unconfirmed += 1;
  }
  return [...byStudent.values()].sort((a, b) => a.studentName.localeCompare(b.studentName));
}

const EMPTY_DETAILS: BusinessDetails = { businessName: "", address: "", accountName: "", sortCode: "", accountNumber: "", paymentNote: "" };

/** The tutor's business details as typed in Settings. Tutor only. */
export async function getBusinessDetails(): Promise<BusinessDetails> {
  const supabase = await createClient();
  const { data } = await supabase.from("business_details").select("business_name, address, account_name, sort_code, account_number, payment_note").maybeSingle();
  if (!data) return EMPTY_DETAILS;
  return { businessName: data.business_name, address: data.address, accountName: data.account_name, sortCode: data.sort_code, accountNumber: data.account_number, paymentNote: data.payment_note };
}

/** The lesson price list, newest first. Tutor only. */
export async function listPrices(): Promise<(Price & { id: string })[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("lesson_prices").select("id, from_day, price_pence").order("from_day", { ascending: false });
  if (error) throw new Error(`Could not load the prices: ${error.message}`);
  return data.map((row) => ({ id: row.id, fromDay: row.from_day, pricePence: row.price_pence }));
}

/** The month invoices are normally prepared for: next month. */
export const nextMonth = () => addMonths(todayInUK().slice(0, 7), 1);
