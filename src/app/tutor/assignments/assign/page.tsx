import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { todayInUK } from "@/lib/dates";
import { KINDS } from "@/lib/files";
import { getItems, listHoldings } from "@/lib/library";
import { getPickerData } from "@/lib/picker";
import { AssignForm } from "./assign-form";

export const metadata: Metadata = { title: "Give to students" };

export default async function AssignPage({ searchParams }: { searchParams: Promise<{ items?: string }> }) {
  const ids = ((await searchParams).items ?? "").split(",").slice(0, 50);
  const [items, picker, holdings] = await Promise.all([getItems(ids), getPickerData(), listHoldings(ids)]);
  if (items.length === 0) redirect("/tutor/assignments");
  // Worksheets and videos are given the same way. The wording follows what was chosen.
  const kind = items.every((item) => item.kind === "video") ? "video" : "document";
  const { base, many } = KINDS[kind];

  return (
    <>
      <BackLink href={base}>{kind === "video" ? "Videos" : "Library"}</BackLink>
      <PageHeader title="Give to students" lead={
          kind === "video"
            ? "Tick who this is for. It appears on their home screen to watch inside the portal. The video stays in your library, stored once."
            : "Tick who this is for. It appears on their home screen to open, download and print. The file stays in your library, stored once."
        }
      />
      <AssignForm
        base={base}
        nouns={kind === "video" ? ["video", "videos"] : ["worksheet", many]}
        items={items.map((item) => ({ id: item.id, title: item.title, fileName: item.fileName, sizeBytes: item.sizeBytes, durationSeconds: item.durationSeconds }))} students={picker.students} groups={picker.groups} holdings={holdings} today={todayInUK()} canHandIn={kind === "document"} />
    </>
  );
}
