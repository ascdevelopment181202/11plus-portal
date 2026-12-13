import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { requireRole } from "@/lib/auth";
import { todayInUK } from "@/lib/dates";
import { getBusinessDetails, listPrices } from "@/lib/invoices";
import { BusinessForm, PricePanel } from "./forms";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" lead="The details printed on your invoices, and what a lesson costs." />
      <Suspense
        fallback={
          <div aria-busy="true" aria-label="Loading" className="grid gap-5 xl:grid-cols-2">
            <div className="skeleton h-96 w-full rounded-(--radius-panel)!" />
            <div className="skeleton h-64 w-full rounded-(--radius-panel)!" />
          </div>
        }
      >
        <Panels />
      </Suspense>
    </>
  );
}

async function Panels() {
  await requireRole("tutor");
  const [details, prices] = await Promise.all([getBusinessDetails(), listPrices()]);
  const today = todayInUK();
  // The price in force today is the newest one that has already started.
  const current = prices.find((price) => price.fromDay <= today) ?? null;
  return (
    <div className="grid gap-5 pb-28 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] xl:items-start">
      <BusinessForm details={details} />
      <PricePanel prices={prices} currentId={current?.id ?? null} today={today} />
    </div>
  );
}
