import type { Metadata } from "next";
import { LibrarySection } from "./section";

export const metadata: Metadata = { title: "Assignments" };

export default async function AssignmentsPage({ searchParams }: { searchParams: Promise<{ show?: string; given?: string }> }) {
  const { show, given } = await searchParams;
  return (
    <LibrarySection
      kind="document"
      title="Assignments"
      lead="Keep every worksheet in one library. Upload it once, then give it to any student or group as often as you like."
      show={show}
      given={given}
    />
  );
}
