import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getFamilyRecord } from "@/lib/family-record";
import { createClient } from "@/lib/supabase/server";

/**
 * Downloads everything held about one child and their family as a single data file (JSON),
 * for answering a parent's request for a copy of their data. Tutor only. Each download is
 * noted in the data log.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  const refused = () => new NextResponse("Not available.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  if (user.role !== "tutor") return refused();
  const record = await getFamilyRecord((await params).id);
  if (!record) return refused();
  const supabase = await createClient();
  await supabase.from("data_actions").insert({ action: "export", detail: `A copy of the records for ${record.student.name} was downloaded.` });
  const fileName = `${record.student.name.replace(/[^\w]+/g, "-")}-records-${record.preparedAt.slice(0, 10)}.json`;
  return new NextResponse(JSON.stringify(record, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="${fileName}"`, "Cache-Control": "private, no-store" },
  });
}
