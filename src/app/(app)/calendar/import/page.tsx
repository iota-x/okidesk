import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { ImportForm } from "@/components/features/import/import-form";

export const metadata: Metadata = { title: "Import schedule · Okidesk" };

export default function ImportPage() {
  return (
    <>
      <PageHeader title="Import schedule" back={{ href: "/calendar", label: "Calendar" }} subtitle="Add your syllabus or module outline. We will find the dates for you to review." />
      <ImportForm />
    </>
  );
}
