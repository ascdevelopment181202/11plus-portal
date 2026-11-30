import type { Metadata } from "next";
import { Settings } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { SettingsPreview } from "@/components/section-previews";

export const metadata: Metadata = { title: "Settings" };

export default function Page() {
  return (
    <>
      <PageHeader title="Settings" lead="Your details and how the portal behaves." />
      <EmptyState icon={Settings} title="Nothing to set up yet" preview={<SettingsPreview />}>
        <p>Your sign-in details and notification choices will be managed here.</p>
      </EmptyState>
    </>
  );
}
