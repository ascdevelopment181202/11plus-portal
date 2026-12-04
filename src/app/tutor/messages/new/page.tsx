import type { Metadata } from "next";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/page-header";
import { getPickerData } from "@/lib/picker";
import { ComposeForm } from "./compose-form";

export const metadata: Metadata = { title: "Write a message" };

export default async function NewMessagePage() {
  const { students, groups } = await getPickerData();
  return (
    <>
      <BackLink href="/tutor/messages">Messages</BackLink>
      <PageHeader title="Write a message" lead="Tick the students this is for. Each family sees it on their home screen, and nobody sees who else received it." />
      <ComposeForm students={students} groups={groups} />
    </>
  );
}
