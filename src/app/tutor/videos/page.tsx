import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata: Metadata = { title: "Videos" };

export default function Page() {
  return (
    <>
      <PageHeader title="Videos" lead="Lesson videos you have sent to students." />
      <EmptyState title="No videos sent yet">
        <p>Every video you send is recorded under the student it went to, so you can always check what a family has received.</p>
      </EmptyState>
    </>
  );
}
