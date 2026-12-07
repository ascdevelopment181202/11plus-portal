import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { KINDS, type ResourceKind } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";

/**
 * Opens a library file: a worksheet or a video. There are no public file addresses: every
 * request is checked here and by the database rules, then handed a private link that
 * stops working shortly afterwards.
 *
 *   /files/<assignment id>            a family (or the tutor) opening work that was given out
 *   /files/<library item id>?from=library   the tutor opening something in the library
 *   add &download=1 to save the file instead of opening it
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await getCurrentUser();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();

  const supabase = await createClient();
  const fromLibrary = request.nextUrl.searchParams.get("from") === "library";
  type StoredFile = { file_path: string; file_name: string; kind: ResourceKind };
  let file: StoredFile | null = null;

  if (fromLibrary) {
    // The library itself is for the tutor only. Families open work through what they were given.
    if (user.role !== "tutor") return notFound();
    const { data } = await supabase.from("library_items").select("file_path, file_name, kind").eq("id", id).maybeSingle();
    file = data as StoredFile | null;
  } else {
    const { data } = await supabase.from("assignments").select("id, library_items(file_path, file_name, kind)").eq("id", id).maybeSingle();
    const item = data?.library_items as unknown as StoredFile | StoredFile[] | null;
    file = Array.isArray(item) ? (item[0] ?? null) : (item ?? null);
    // Record that the family has opened it. The tutor looking does not count.
    if (file && user.role !== "tutor") {
      await supabase.from("assignment_opens").upsert({ assignment_id: id }, { onConflict: "assignment_id,user_id", ignoreDuplicates: true });
    }
  }
  if (!file) return notFound();

  // Worksheets can be saved; videos are for watching in the portal and are never offered as a download.
  // A video's link has to last long enough to play it through, so it gets 20 minutes, a worksheet one.
  const video = file.kind === "video";
  const download = !video && request.nextUrl.searchParams.get("download") === "1";
  const { data: link, error } = await supabase.storage
    .from(KINDS[file.kind].bucket)
    .createSignedUrl(file.file_path, video ? 20 * 60 : 60, download ? { download: file.file_name } : undefined);
  if (error || !link) return notFound();
  return NextResponse.redirect(link.signedUrl, { status: 307, headers: { "Cache-Control": "no-store" } });
}

const notFound = () => new NextResponse("This file is not available.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
