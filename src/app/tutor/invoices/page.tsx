import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata: Metadata = { title: "Invoices" };

export default function Page() {
  return (
    <>
      <PageHeader title="Invoices" lead="Monthly invoices, made from your schedule." />
      <EmptyState title="No invoices yet">
        <p>Once the lessons for next month are in the schedule, an invoice is prepared for each family.</p>
      </EmptyState>
    </>
  );
}
