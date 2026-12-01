import type { CountryMonthlyRow } from "../queries/comunidad";
import type { MpMonthlyRow } from "../mercadopago";
/** Keep legacy report data inside the session boundary, independent of client controls. */
export function scopeLegacyEarnings(rows: CountryMonthlyRow[], country: string | null): CountryMonthlyRow[] {
  if (!country) return rows;
  const legacy = country === "CL" ? "chile" : country === "PE" ? "peru" : null;
  return rows.filter(row => row.country === legacy);
}
export async function loadLegacyEarnings(country: string | null, dependencies: {
  sales: (country: string | null) => Promise<CountryMonthlyRow[]>;
  payments: () => Promise<MpMonthlyRow[]>;
}) {
  const [data, mpData] = await Promise.all([
    dependencies.sales(country), country ? Promise.resolve([]) : dependencies.payments(),
  ]);
  return { data: scopeLegacyEarnings(data, country), mpData, mpAvailable: !country };
}
