import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Shows one photo of a completed answer sheet. Only the tutor and the family whose child sat
 * the test can reach it: the database rules decide, and the private link lasts one minute.
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await getCurrentUser();
  const notFound = () => new NextResponse("This photo is not available.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();
  const supabase = await createClient();
  const { data: upload } = await supabase.from("test_uploads").select("file_path").eq("id", id).maybeSingle();
  if (!upload) return notFound();
  const { data: link, error } = await supabase.storage.from("test-uploads").createSignedUrl(upload.file_path, 60);
  if (error || !link) return notFound();
  return NextResponse.redirect(link.signedUrl, { status: 307, headers: { "Cache-Control": "no-store" } });
}
