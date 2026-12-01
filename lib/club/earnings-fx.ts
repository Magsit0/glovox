import { getBigQueryClient } from "../bigquery";
import { monthlyPenToClp, parseBcrpDaily, type MonthlyFx, type DailyFx } from "./earnings";
import { warehouseConfig } from "./warehouse";
import { createSourceCache } from "./cache";

const penCache = createSourceCache<DailyFx[]>({ ttlMs: 21600000, retryMs: 60000,
  onError: () => console.error("[club-fx] pen_reference_unavailable") });

async function penReference(today: string): Promise<DailyFx[]> {
  const result = await penCache(today, async () => {
    // Batch all supported years; cache only validated data, not HTML error responses.
    const response = await fetch(`https://estadisticas.bcrp.gob.pe/estadisticas/series/api/PD04638PD/json/2025-01-01/${today}/ing`, {
      // BCRP's web-browser detector appends PHP warnings for generic Node agents.
      headers: { Accept: "application/json", "User-Agent": "curl-compatible GlovoxClubReporting/1.0" },
      cache: "no-store", signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error("FX unavailable");
    const rows = parseBcrpDaily(await response.json());
    if (!rows.length) throw new Error("Empty FX reference");
    return rows;
  });
  return result.value;
}

/** Read public historical PEN observations and the existing governed CLP reference. */
export async function getMonthlyPenToClpRates(year: number, today: string): Promise<MonthlyFx[]> {
  const from = `${year}-01-01`, to = `${year}-12-31` < today ? `${year}-12-31` : today;
  const { project } = warehouseConfig(process.env.BIGQUERY_PROJECT_ID, process.env.CLUB_CORE_DATASET);
  try {
    const [pen, [clp]] = await Promise.all([
      penReference(today),
      getBigQueryClient().query({
        query: `SELECT FORMAT_DATE('%F', fecha) AS day, units_per_usd AS unitsPerUsd
          FROM \`${project}.referencia.tipo_cambio\`
          WHERE currency='CLP' AND fecha BETWEEN @from AND @to`,
        params: { from, to }, location: "US", maximumBytesBilled: "100000000",
      }),
    ]);
    return monthlyPenToClp(clp, pen, from, to);
  } catch {
    // Keep original-currency amounts visible; never invent a historical rate.
    console.error("[club-fx] historical_rates_unavailable");
    return [];
  }
}
