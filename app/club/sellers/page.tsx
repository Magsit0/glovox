import type { Metadata } from "next";
import { getClubReport } from "@/lib/club/report";
import type { SearchParams } from "@/lib/club/types";
import Report from "@/components/club/Report";

export const metadata: Metadata = { title: "Club Glovox · Socios y vendedores" };
export const dynamic = "force-dynamic";
export default async function ClubPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return <Report report={await getClubReport(await searchParams)} view="sellers" />;
}
