import { getClubReport } from "@/lib/club/report";
import { csvParams, sellerCsv } from "@/lib/club/csv";

export async function GET(request: Request) {
  const report = await getClubReport(csvParams(new URL(request.url).searchParams), undefined, false);
  return new Response(sellerCsv(report), { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="club-vendedores-${report.filters.from}-${report.filters.to}.csv"`, "cache-control": "private, no-store" } });
}
