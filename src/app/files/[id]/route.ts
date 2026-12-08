import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { KINDS, type ResourceKind } from "@/lib/files";
import { createClient } from "@/lib/supabase/server";

/**
 * Opens a library file: a worksheet or a video. There are no public file addresses: every
 * request is checked here and by the database rules. A worksheet is then handed a private
 * link that lasts one minute. A video is never handed a link at all (see below).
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
    // (For a video, only the first piece counts, so playing it through is one record, not hundreds.)
    const firstPiece = !request.headers.get("range") || /^bytes=0-/.test(request.headers.get("range") ?? "");
    if (file && user.role !== "tutor" && firstPiece) {
      await supabase.from("assignment_opens").upsert({ assignment_id: id }, { onConflict: "assignment_id,user_id", ignoreDuplicates: true });
    }
  }
  if (!file) return notFound();

  const bucket = supabase.storage.from(KINDS[file.kind].bucket);

  if (file.kind === "video") {
    // A video is never handed over as a link. The portal fetches it from private storage and
    // passes the picture through, piece by piece, checking who is asking every time. So there
    // is no address a family could copy and send to someone else: this one only works while
    // signed in as a person the video was given to.
    const { data: link, error } = await bucket.createSignedUrl(file.file_path, 60);
    if (error || !link) return notFound();
    const range = request.headers.get("range");
    const upstream = await fetch(link.signedUrl, { headers: range ? { range } : undefined, cache: "no-store" });
    if (!upstream.ok || !upstream.body) return notFound();
    const headers = new Headers({
      "Content-Type": upstream.headers.get("content-type") ?? "video/mp4",
      "Accept-Ranges": "bytes",
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    });
    for (const name of ["content-length", "content-range"]) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  }

  // A worksheet is meant to be opened, printed and saved, so it gets a private link that lasts one minute.
  const download = request.nextUrl.searchParams.get("download") === "1";
  const { data: link, error } = await bucket.createSignedUrl(file.file_path, 60, download ? { download: file.file_name } : undefined);
  if (error || !link) return notFound();
  return NextResponse.redirect(link.signedUrl, { status: 307, headers: { "Cache-Control": "no-store" } });
}

const notFound = () => new NextResponse("This file is not available.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
