import { notFound } from "next/navigation";
import { getClubReport } from "@/lib/club/report";
import type { SearchParams } from "@/lib/club/types";
import Report from "@/components/club/Report";

export const dynamic = "force-dynamic";
export default async function EventPage({ searchParams, params }: { searchParams: Promise<SearchParams>; params: Promise<{ eventId: string }> }) {
  const { eventId } = await params;
  const report = await getClubReport(await searchParams, eventId);
  const event = report.options.events.find(e => e.value === eventId) ?? report.events.find(e => e.externalId === eventId);
  if (!event) notFound();
  return <Report report={report} view="detail" detailName={"label" in event ? event.label : event.name} />;
}
