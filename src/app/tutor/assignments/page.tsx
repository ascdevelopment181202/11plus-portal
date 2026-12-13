import type { Metadata } from "next";
import { LibrarySection } from "./section";

export const metadata: Metadata = { title: "Assignments" };

export default async function AssignmentsPage({ searchParams }: { searchParams: Promise<{ show?: string; given?: string; returned?: string; older?: string }> }) {
  const { show, given, returned, older } = await searchParams;
  return (
    <LibrarySection
      kind="document"
      title="Assignments"
      lead="Keep every worksheet in one library. Upload it once, then give it to any student or group as often as you like, and mark what comes back."
      show={show}
      given={given}
      returned={returned === "1"}
      older={older === "1"}
    />
  );
}
