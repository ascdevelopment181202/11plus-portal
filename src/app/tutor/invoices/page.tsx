import type { Metadata } from "next";
import { ReceiptText } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { InvoicesPreview } from "@/components/section-previews";

export const metadata: Metadata = { title: "Invoices" };

export default function Page() {
  return (
    <>
      <PageHeader title="Invoices" lead="Monthly invoices, made from your schedule." />
      <EmptyState icon={ReceiptText} title="No invoices yet" preview={<InvoicesPreview />}>
        <p>Once the lessons for next month are in the schedule, an invoice is prepared for each family.</p>
      </EmptyState>
    </>
  );
}
