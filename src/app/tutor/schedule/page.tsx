import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata: Metadata = { title: "Schedule" };

export default function Page() {
  return (
    <>
      <PageHeader title="Schedule" lead="Your week of lessons, laid out like your spreadsheet." />
      <EmptyState title="No lessons entered yet">
        <p>Each lesson is added on its own, with no repeating appointments. Every parent is told about each lesson.</p>
      </EmptyState>
    </>
  );
}
