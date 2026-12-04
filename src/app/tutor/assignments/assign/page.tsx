import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { getItems } from "@/lib/library";
import { getPickerData } from "@/lib/picker";
import { AssignForm } from "./assign-form";

export const metadata: Metadata = { title: "Give to students" };

export default async function AssignPage({ searchParams }: { searchParams: Promise<{ items?: string }> }) {
  const ids = ((await searchParams).items ?? "").split(",").slice(0, 50);
  const [items, picker] = await Promise.all([getItems(ids), getPickerData()]);
  if (items.length === 0) redirect("/tutor/assignments");

  return (
    <>
      <BackLink href="/tutor/assignments">Library</BackLink>
      <PageHeader title="Give to students" lead="Tick who this is for. It appears on their home screen to open, download and print. The file stays in your library, stored once." />
      <AssignForm items={items.map((item) => ({ id: item.id, title: item.title, fileName: item.fileName, sizeBytes: item.sizeBytes }))} students={picker.students} groups={picker.groups} />
    </>
  );
}
