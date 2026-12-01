import type { CountryMonthlyRow } from "../queries/comunidad";
import type { MpMonthlyRow } from "../mercadopago";
import { csvCell } from "./csv";

export type DailyFx = { day: string; unitsPerUsd: number };
export type MonthlyFx = { month: string; rate: number; days: number; through: string };
export type EarningsMonth = {
  month: string; chile: number; peru: number; peruClp: number | null;
  memberships: number | null; total: number | null; ticketsCl: number; ticketsPe: number;
  rate: number | null; rateDays: number; rateThrough: string | null;
};
const englishMonths = new Map(["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"].map((month, i) => [month, i + 1]));
// BCRP retains the Spanish September token even with the /ing locale.
englishMonths.set("Set", 9);

/** BCRP /ing dates are dd.Mmm.yy; holidays and unpublished observations are n.d. */
export function parseBcrpDaily(value: unknown): DailyFx[] {
  if (!value || typeof value !== "object" || !("periods" in value) || !Array.isArray(value.periods)) throw new Error("Invalid FX response");
  return value.periods.flatMap((period: { name?: unknown; values?: unknown }) => {
    if (!period || typeof period.name !== "string" || !Array.isArray(period.values)) return [];
    const match = /^(\d{2})\.([A-Za-z]{3})\.(\d{2})$/.exec(period.name);
    const month = match && englishMonths.get(match[2]);
    if (!match || !month) return [];
    const day = `20${match[3]}-${String(month).padStart(2, "0")}-${match[1]}`;
    const date = new Date(`${day}T12:00:00Z`);
    if (typeof period.values[0] !== "string" && typeof period.values[0] !== "number") return [];
    const unitsPerUsd = Number(period.values[0]);
    return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === day && Number.isFinite(unitsPerUsd) && unitsPerUsd > 0 ? [{ day, unitsPerUsd }] : [];
  });
}

/** Equal-weight mean of same-day crosses, not a current rate or ratio of monthly means. */
export function monthlyPenToClp(clp: DailyFx[], pen: DailyFx[], from: string, to: string): MonthlyFx[] {
  const index = (rows: DailyFx[]) => {
    const values = new Map<string, number>(), conflicts = new Set<string>();
    for (const row of rows) {
      if (row.day < from || row.day > to || !Number.isFinite(row.unitsPerUsd) || row.unitsPerUsd <= 0) continue;
      if (values.has(row.day) && values.get(row.day) !== row.unitsPerUsd) conflicts.add(row.day);
      values.set(row.day, row.unitsPerUsd);
    }
    for (const day of conflicts) values.delete(day);
    return values;
  };
  const pesos = index(clp), soles = index(pen);
  const months = new Map<string, { sum: number; days: number; through: string }>();
  for (const [day, value] of soles) {
    const peso = pesos.get(day);
    if (!peso) continue;
    const month = day.slice(0, 7), row = months.get(month) ?? { sum: 0, days: 0, through: day };
    row.sum += peso / value; row.days++; if (day > row.through) row.through = day;
    months.set(month, row);
  }
  return [...months].map(([month, row]) => ({ month, rate: row.sum / row.days, days: row.days, through: row.through })).sort((a, b) => a.month.localeCompare(b.month));
}

export function earningsYear(value: string | string[] | undefined, today: string): number {
  const current = Number(today.slice(0, 4)), text = Array.isArray(value) ? value[0] : value;
  const requested = text && /^\d{4}$/.test(text) ? Number(text) : current;
  return requested >= 2025 && requested <= current ? requested : current;
}

export function earningsMonths(data: CountryMonthlyRow[], payments: MpMonthlyRow[], rates: MonthlyFx[], year: number, today: string, mpAvailable: boolean): EarningsMonth[] {
  const count = year === Number(today.slice(0, 4)) ? Number(today.slice(5, 7)) : 12;
  const fx = new Map(rates.map(row => [row.month, row]));
  const rows = new Map(Array.from({ length: count }, (_, i) => {
    const month = `${year}-${String(i + 1).padStart(2, "0")}`, rate = fx.get(month);
    return [month, { month, chile: 0, peru: 0, peruClp: 0, memberships: mpAvailable ? 0 : null, total: 0, ticketsCl: 0, ticketsPe: 0,
      rate: rate?.rate ?? null, rateDays: rate?.days ?? 0, rateThrough: rate?.through ?? null } satisfies EarningsMonth] as [string, EarningsMonth];
  }));
  for (const sale of data) {
    const row = rows.get(sale.month); if (!row) continue;
    if (sale.country === "chile") { row.chile += sale.revenue; row.ticketsCl += sale.tickets; }
    else { row.peru += sale.revenue; row.ticketsPe += sale.tickets; }
  }
  if (mpAvailable) for (const payment of payments) { const row = rows.get(payment.month); if (row) row.memberships! += payment.amount; }
  return [...rows.values()].map(row => {
    const validRate = row.rate !== null && Number.isFinite(row.rate) && row.rate > 0;
    const peruClp = row.peru === 0 ? 0 : validRate ? row.peru * row.rate! : null;
    return { ...row, peruClp, total: peruClp === null ? null : row.chile + peruClp + (row.memberships ?? 0) };
  });
}

export function earningsTotals(rows: EarningsMonth[]) {
  const sum = (field: "chile" | "peru" | "peruClp" | "memberships" | "total") => rows.some(row => row[field] === null) ? null : rows.reduce((n, row) => n + row[field]!, 0);
  return { chile: sum("chile")!, peru: sum("peru")!, peruClp: sum("peruClp"), memberships: sum("memberships"), total: sum("total") };
}

export function earningsCsv(rows: EarningsMonth[]): string {
  const header = ["Mes", "Chile CLP", "Perú PEN", "Tasa mensual CLP por PEN", "Días con tasa", "Última fecha de tasa", "Perú CLP", "Membresías CLP", "Total referencial CLP", "Tickets Chile", "Tickets Perú"];
  const amount = (n: number | null) => n === null ? "No disponible" : Number(n.toFixed(2));
  return "\uFEFF" + [header, ...rows.map(row => [row.month, amount(row.chile), amount(row.peru), row.rate ?? "No disponible", row.rateDays, row.rateThrough ?? "", amount(row.peruClp), amount(row.memberships), amount(row.total), row.ticketsCl, row.ticketsPe])].map(row => row.map(csvCell).join(",")).join("\r\n");
}
