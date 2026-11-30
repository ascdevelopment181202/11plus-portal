import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { SchedulePreview } from "@/components/section-previews";

export const metadata: Metadata = { title: "Schedule" };

export default function Page() {
  return (
    <>
      <PageHeader title="Schedule" lead="Your week of lessons, laid out like your spreadsheet." />
      <EmptyState icon={CalendarDays} title="No lessons entered yet" preview={<SchedulePreview />}>
        <p>Each lesson is added on its own, with no repeating appointments. Every parent is told about each lesson.</p>
      </EmptyState>
    </>
  );
}
