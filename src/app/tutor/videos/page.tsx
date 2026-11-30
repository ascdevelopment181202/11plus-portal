import type { Metadata } from "next";
import { PlayCircle } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { VideosPreview } from "@/components/section-previews";

export const metadata: Metadata = { title: "Videos" };

export default function Page() {
  return (
    <>
      <PageHeader title="Videos" lead="Lesson videos you have sent to students." />
      <EmptyState icon={PlayCircle} title="No videos sent yet" preview={<VideosPreview />}>
        <p>Every video you send is recorded under the student it went to, so you can always check what a family has received.</p>
      </EmptyState>
    </>
  );
}
