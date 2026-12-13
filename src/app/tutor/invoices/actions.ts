"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { isDay, isMonth, todayInUK } from "@/lib/dates";
import { getBusinessDetails, getMonthLessons, listPrices, type BusinessDetails, type MonthLessons } from "@/lib/invoices";
import { penceFrom, priceOn, type Price } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export type InvoiceActionResult = { error?: string; notice?: string };
type Supabase = Awaited<ReturnType<typeof createClient>>;

const isId = (value: string) => /^[0-9a-f-]{36}$/i.test(value);
const refresh = () => {
  revalidatePath("/tutor/invoices", "layout");
  revalidatePath("/home", "layout");
};
/** "11 Plus 04/01/2027", the wording on her own invoices. */
const lessonLine = (day: string) => `11 Plus ${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;

/** The details copied onto an invoice: who it is billed to and the business details as they are now. */
async function snapshot(supabase: Supabase, student: { id: string; name: string; year: string }, business: BusinessDetails) {
  const { data: links } = await supabase.from("student_parents").select("profiles(email, created_at)").eq("student_id", student.id);
  type Link = { profiles: { email: string | null; created_at: string } | { email: string | null; created_at: string }[] | null };
  const parents = ((links ?? []) as unknown as Link[]).flatMap((link) => (Array.isArray(link.profiles) ? link.profiles : link.profiles ? [link.profiles] : [])).sort((a, b) => a.created_at.localeCompare(b.created_at));
  return {
    bill_to_name: `Parents of ${student.name}`,
    bill_to_year: student.year,
    bill_to_email: parents.find((parent) => parent.email)?.email ?? "",
    business_name: business.businessName,
    business_address: business.address,
    account_name: business.accountName,
    sort_code: business.sortCode,
    account_number: business.accountNumber,
    payment_note: business.paymentNote,
  };
}

/** Replaces an invoice's lesson lines with what the schedule says now. Lines added by hand are left alone. */
async function fillFromSchedule(supabase: Supabase, invoiceId: string, lessons: MonthLessons, prices: Price[]): Promise<string | null> {
  const rows = [];
  for (const day of lessons.confirmed) {
    const price = priceOn(day, prices, lessons.pricePence);
    if (price === null) return `There is no lesson price for ${lessonLine(day).slice(8)}. Add one in Settings.`;
    rows.push({ invoice_id: invoiceId, lesson_day: day, description: lessonLine(day), quantity: 1, unit_pence: price });
  }
  await supabase.from("invoice_lines").delete().eq("invoice_id", invoiceId).not("lesson_day", "is", null);
  if (rows.length > 0) {
    const { error } = await supabase.from("invoice_lines").insert(rows);
    if (error) return "The lesson lines could not be written. Please try again.";
  }
  return null;
}

/**
 * Prepares the invoices for a month from the schedule: a new draft for each student with
 * lessons going ahead and no invoice yet, and existing drafts brought up to date. Invoices
 * already sent or paid are never touched.
 */
export async function prepareInvoices(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const month = String(formData.get("month") ?? "");
  if (!isMonth(month)) redirect("/tutor/invoices");
  const supabase = await createClient();
  const [lessons, prices, business, { data: existing }, { data: numbers }] = await Promise.all([
    getMonthLessons(month),
    listPrices(),
    getBusinessDetails(),
    supabase.from("invoices").select("id, student_id, status").eq("month", `${month}-01`),
    supabase.from("invoices").select("number").like("number", `${month.replace("-", "")}-%`),
  ]);
  // Numbers run 202701-01, 202701-02 and so on within the month, carrying on from the highest so far.
  let next = Math.max(0, ...(numbers ?? []).map((row) => Number(row.number.split("-")[1]) || 0)) + 1;
  let made = 0;
  let updated = 0;
  let problem = "";
  for (const student of lessons) {
    const invoice = existing?.find((row) => row.student_id === student.studentId);
    if (invoice && invoice.status !== "draft") continue;
    if (!invoice && student.confirmed.length === 0) continue;
    const details = await snapshot(supabase, { id: student.studentId, name: student.studentName, year: student.yearGroup }, business);
    let invoiceId = invoice?.id;
    if (invoiceId) {
      await supabase.from("invoices").update(details).eq("id", invoiceId);
      updated += 1;
    } else {
      const { data: created, error } = await supabase
        .from("invoices")
        .insert({ student_id: student.studentId, month: `${month}-01`, number: `${month.replace("-", "")}-${String(next).padStart(2, "0")}`, ...details })
        .select("id")
        .single();
      if (error || !created) {
        problem ||= `The invoice for ${student.studentName} could not be made.`;
        continue;
      }
      invoiceId = created.id;
      next += 1;
      made += 1;
    }
    problem ||= (await fillFromSchedule(supabase, invoiceId!, student, prices)) ?? "";
  }
  refresh();
  const query = new URLSearchParams({ month, made: String(made), updated: String(updated) });
  if (problem) query.set("problem", problem);
  redirect(`/tutor/invoices?${query}`);
}

/** Changes a draft's number or date. */
export async function updateInvoice(_previous: InvoiceActionResult, formData: FormData): Promise<InvoiceActionResult> {
  await requireRole("tutor");
  const id = String(formData.get("id") ?? "");
  const number = String(formData.get("number") ?? "").trim().slice(0, 30);
  const issuedOn = String(formData.get("issuedOn") ?? "");
  if (!isId(id)) return { error: "That invoice could not be found." };
  if (!number) return { error: "Give the invoice a number." };
  if (!isDay(issuedOn)) return { error: "The invoice date is not a valid date." };
  const supabase = await createClient();
  const { data, error } = await supabase.from("invoices").update({ number, issued_on: issuedOn }).eq("id", id).eq("status", "draft").select("id");
  if (error?.code === "23505") return { error: `Another invoice already has the number ${number}.` };
  if (error || !data?.length) return { error: "The invoice could not be changed. Only a draft can be changed." };
  refresh();
  return { notice: "Saved." };
}

/** Adds a line to a draft, or changes one. The database refuses this once the invoice is sent. */
export async function saveLine(_previous: InvoiceActionResult, formData: FormData): Promise<InvoiceActionResult> {
  await requireRole("tutor");
  const invoiceId = String(formData.get("invoiceId") ?? "");
  const lineId = String(formData.get("lineId") ?? "");
  const description = String(formData.get("description") ?? "").trim().slice(0, 120);
  const unitPence = penceFrom(String(formData.get("price") ?? ""));
  const quantity = Number(formData.get("quantity") ?? 1);
  if (!isId(invoiceId)) return { error: "That invoice could not be found." };
  if (!description) return { error: "Describe what the line is for." };
  if (unitPence === null) return { error: "The price should be an amount in pounds, for example 35 or 35.50. Use a minus sign for a discount." };
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return { error: "The quantity should be a whole number from 1 to 99." };
  const supabase = await createClient();
  if (isId(lineId)) {
    const { data, error } = await supabase.from("invoice_lines").update({ description, unit_pence: unitPence, quantity }).eq("id", lineId).eq("invoice_id", invoiceId).select("id");
    if (error || !data?.length) return { error: "The line could not be changed. Only a draft can be changed." };
  } else {
    const { count } = await supabase.from("invoice_lines").select("id", { count: "exact", head: true }).eq("invoice_id", invoiceId);
    if ((count ?? 0) >= 40) return { error: "An invoice can hold up to 40 lines." };
    const { error } = await supabase.from("invoice_lines").insert({ invoice_id: invoiceId, description, unit_pence: unitPence, quantity, position: count ?? 0 });
    if (error) return { error: "The line could not be added. Only a draft can be changed." };
  }
  refresh();
  return { notice: isId(lineId) ? "Saved." : "Line added." };
}

export async function removeLine(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const lineId = String(formData.get("lineId") ?? "");
  if (!isId(lineId)) return;
  const supabase = await createClient();
  await supabase.from("invoice_lines").delete().eq("id", lineId);
  refresh();
}

/**
 * Moves an invoice on: send it to the family, mark it paid, mark it not paid after all, or
 * reopen it as a draft (which hides it from the family again so it can be changed).
 */
export async function setInvoiceStatus(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const id = String(formData.get("id") ?? "");
  const step = String(formData.get("step") ?? "");
  if (!isId(id)) return;
  const supabase = await createClient();
  const now = new Date().toISOString();
  if (step === "send") {
    await sendDrafts(supabase, [id]);
  } else if (step === "paid") {
    await supabase.from("invoices").update({ status: "paid", paid_at: now }).eq("id", id).eq("status", "sent");
  } else if (step === "unpaid") {
    await supabase.from("invoices").update({ status: "sent", paid_at: null }).eq("id", id).eq("status", "paid");
  } else if (step === "reopen") {
    await supabase.from("invoices").update({ status: "draft", sent_at: null, paid_at: null }).eq("id", id);
  }
  refresh();
}

/** Sends drafts: copies the latest business details on, dates them, and lets the family see them. */
async function sendDrafts(supabase: Supabase, ids: string[]): Promise<number> {
  const business = await getBusinessDetails();
  const { data } = await supabase
    .from("invoices")
    .update({ status: "sent", sent_at: new Date().toISOString(), business_name: business.businessName, business_address: business.address, account_name: business.accountName, sort_code: business.sortCode, account_number: business.accountNumber, payment_note: business.paymentNote })
    .in("id", ids)
    .eq("status", "draft")
    .select("id");
  return data?.length ?? 0;
}

/** Sends every draft for the month that has something on it. */
export async function sendAllDrafts(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const month = String(formData.get("month") ?? "");
  if (!isMonth(month)) return;
  const supabase = await createClient();
  const { data } = await supabase.from("invoices").select("id, invoice_lines(id)").eq("month", `${month}-01`).eq("status", "draft");
  const ready = (data ?? []).filter((invoice) => (invoice.invoice_lines as unknown[]).length > 0).map((invoice) => invoice.id);
  const sent = ready.length > 0 ? await sendDrafts(supabase, ready) : 0;
  refresh();
  redirect(`/tutor/invoices?month=${month}&sent=${sent}`);
}

/** Removes a draft for good. An invoice that has been sent has to be reopened first. */
export async function deleteInvoice(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const id = String(formData.get("id") ?? "");
  const month = String(formData.get("month") ?? "");
  if (!isId(id)) return;
  const supabase = await createClient();
  await supabase.from("invoices").delete().eq("id", id).eq("status", "draft");
  refresh();
  redirect(`/tutor/invoices${isMonth(month) ? `?month=${month}` : ""}`);
}

/** Saves the business details printed on invoices. */
export async function saveBusinessDetails(_previous: InvoiceActionResult, formData: FormData): Promise<InvoiceActionResult> {
  await requireRole("tutor");
  const field = (name: string, max: number) => String(formData.get(name) ?? "").trim().slice(0, max);
  const businessName = field("businessName", 120);
  if (!businessName) return { error: "Give the name to print at the top of each invoice." };
  const supabase = await createClient();
  const { error } = await supabase.from("business_details").upsert({
    id: true,
    business_name: businessName,
    address: field("address", 400),
    account_name: field("accountName", 120),
    sort_code: field("sortCode", 12),
    account_number: field("accountNumber", 12),
    payment_note: field("paymentNote", 300),
    updated_at: new Date().toISOString(),
  });
  if (error) return { error: "Your details could not be saved. Please try again." };
  revalidatePath("/tutor/settings");
  return { notice: "Saved. New invoices, and drafts when you send them, will use these details." };
}

/** Adds a lesson price that applies from a date. Earlier invoices are not affected. */
export async function addPrice(_previous: InvoiceActionResult, formData: FormData): Promise<InvoiceActionResult> {
  await requireRole("tutor");
  const pence = penceFrom(String(formData.get("price") ?? ""));
  const fromDay = String(formData.get("fromDay") ?? "");
  if (pence === null || pence < 0) return { error: "The price should be an amount in pounds, for example 35 or 37.50." };
  if (!isDay(fromDay)) return { error: "Choose the date the price starts from." };
  const supabase = await createClient();
  const { error } = await supabase.from("lesson_prices").upsert({ from_day: fromDay, price_pence: pence }, { onConflict: "from_day" });
  if (error) return { error: "The price could not be saved. Please try again." };
  revalidatePath("/tutor/settings");
  return { notice: fromDay > todayInUK() ? "Saved. Lessons from that date will be charged at the new price." : "Saved. Lessons from that date are charged at this price on invoices prepared from now on." };
}

export async function removePrice(formData: FormData): Promise<void> {
  await requireRole("tutor");
  const id = String(formData.get("id") ?? "");
  if (!isId(id)) return;
  const supabase = await createClient();
  // The list must never be left empty, or there would be nothing to charge.
  const { count } = await supabase.from("lesson_prices").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 1) await supabase.from("lesson_prices").delete().eq("id", id);
  revalidatePath("/tutor/settings");
}
