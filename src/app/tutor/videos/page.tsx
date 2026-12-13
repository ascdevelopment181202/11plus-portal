import type { Metadata } from "next";
import { LibrarySection } from "../assignments/section";

export const metadata: Metadata = { title: "Videos" };

export default async function VideosPage({ searchParams }: { searchParams: Promise<{ show?: string; given?: string; older?: string }> }) {
  const { show, given, older } = await searchParams;
  return (
    <LibrarySection
      kind="video"
      title="Videos"
      lead="Keep every lesson video in one library. Upload it once, add new ones whenever you like, and give any video to any student or group."
      show={show}
      given={given}
      older={older === "1"}
    />
  );
}
