import type { Metadata } from "next";
import { ClipboardCheck } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { MockTestsPreview } from "@/components/section-previews";

export const metadata: Metadata = { title: "Mock tests" };

export default function Page() {
  return (
    <>
      <PageHeader title="Mock tests" lead="Timed tests and assessments you have written." />
      <EmptyState icon={ClipboardCheck} title="No tests written yet" preview={<MockTestsPreview />}>
        <p>Write your own questions, add the answers and marking scheme, set a time limit and choose who sits it.</p>
      </EmptyState>
    </>
  );
}
