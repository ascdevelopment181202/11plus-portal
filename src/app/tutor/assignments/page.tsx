import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { AssignmentsPreview } from "@/components/section-previews";

export const metadata: Metadata = { title: "Assignments" };

export default function Page() {
  return (
    <>
      <PageHeader title="Assignments" lead="Worksheets and homework you have sent." />
      <EmptyState icon={FileText} title="Nothing sent yet" preview={<AssignmentsPreview />}>
        <p>Send several files at once to one student or a whole group. You will see exactly which families received each one.</p>
      </EmptyState>
    </>
  );
}
