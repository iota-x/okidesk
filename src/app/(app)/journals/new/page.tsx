import { AutoCreate } from "@/components/features/journals/auto-create";

export const metadata = { title: "New entry · Okidesk" };

export default async function NewJournalPage(props: PageProps<"/journals/new">) {
  const sp = await props.searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;
  return <AutoCreate module={one(sp.module)} deadline={one(sp.deadline)} />;
}
