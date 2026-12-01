import type { ClubFilters, SearchParams } from "./types";

export const ZONE = "America/Santiago";
const localDayFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
export function localDay(value: string | Date): string {
  return localDayFormatter.format(new Date(value));
}
export function shiftDay(day: string, count: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + count);
  return d.toISOString().slice(0, 10);
}
export function dayDistance(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
}
/** Resolve midnight in Santiago, including seasonal UTC offsets. */
export function dayStart(day: string): Date {
  const target = Date.parse(`${day}T00:00:00Z`);
  let utc = target;
  const formatter = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  for (let i = 0; i < 4; i++) {
    const p = Object.fromEntries(formatter.formatToParts(new Date(utc)).map(x => [x.type, x.value]));
    const displayed = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
    const next = utc + target - displayed;
    if (next === utc) break;
    utc = next;
  }
  // On the spring transition midnight does not exist; the day starts at 01:00.
  while (localDay(new Date(utc)) < day) utc += 3600000;
  return new Date(utc);
}
const one = (v: string | string[] | undefined) => Array.isArray(v) ? v[0] ?? "" : v ?? "";
const many = (v: string | string[] | undefined) => [...new Set((Array.isArray(v) ? v : [v ?? ""]).flatMap(value => value.split(",")).filter(Boolean))].slice(0, 200);
const validDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
export function parseFilters(params: SearchParams, lockedCountry: string | null, now = new Date()): ClubFilters {
  const today = localDay(now);
  const selected = one(params.period);
  let preset = ["month", "previous", "90d", "year", "custom"].includes(selected) ? selected : "year";
  let from = `${today.slice(0, 7)}-01`, to = today;
  if (preset === "previous") { to = shiftDay(from, -1); from = `${to.slice(0, 7)}-01`; }
  else if (preset === "90d") from = shiftDay(today, -89);
  else if (preset === "year") from = `${today.slice(0, 4)}-01-01`;
  else if (preset === "custom" && validDate(one(params.from)) && validDate(one(params.to))) {
    from = one(params.from); to = one(params.to) > today ? today : one(params.to);
    if (from > to || dayDistance(from, to) > 3653) { from = `${today.slice(0, 4)}-01-01`; to = today; preset = "year"; }
  } else if (preset !== "month") { from = `${today.slice(0, 4)}-01-01`; preset = "year"; }
  const countryAliases = new Map([["chile", "CL"], ["peru", "PE"], ["all", ""]]);
  const legacyCountry = (value: string) => countryAliases.get(value) ?? value;
  const countries = lockedCountry ? [lockedCountry] : [...new Set(many(params.country).map(legacyCountry).filter(Boolean))];
  const memberCountries = many(params.memberCountry);
  const currency = ["CLP", "PEN", "BRL", "ARS"].includes(one(params.currency)) ? one(params.currency) : "";
  const sort = one(params.sort) === "amount" && currency ? "amount" : one(params.sort) === "lastSale" ? "lastSale" : "tickets";
  const page = Math.max(1, Math.min(10000, Number.parseInt(one(params.page), 10) || 1));
  return { from, to, preset, countries, memberCountries, events: many(params.event), currency, search: one(params.q).trim().slice(0, 150), sort, page,
    eventSort: one(params.eventSort) === "share" ? "share" : one(params.eventSort) === "sellers" ? "sellers" : one(params.eventSort) === "redemptions" ? "redemptions" : "tickets",
    segment: one(params.segment) === "new" ? "new" : one(params.segment) === "dormant" ? "dormant" : "all", lockedCountry };
}
export function previousWindow(filters: ClubFilters, salesThrough: string | null): { from: string; to: string } {
  const end = salesThrough && localDay(salesThrough) < filters.to ? localDay(salesThrough) : filters.to;
  const length = Math.max(1, dayDistance(filters.from, end) + 1);
  if (filters.preset === "month" || filters.preset === "previous") {
    const to = shiftDay(filters.from, -1), from = `${to.slice(0, 7)}-01`;
    const comparableEnd = shiftDay(from, length - 1);
    return { from, to: comparableEnd < to ? comparableEnd : to };
  }
  const to = shiftDay(filters.from, -1);
  return { from: shiftDay(to, -(length - 1)), to };
}
export function filterQuery(filters: ClubFilters, patch: Record<string, string | null> = {}): string {
  const q = new URLSearchParams({ period: filters.preset });
  if (filters.preset === "custom") { q.set("from", filters.from); q.set("to", filters.to); }
  for (const [key, values] of [["country", filters.countries], ["memberCountry", filters.memberCountries], ["event", filters.events]] as const) if (values.length) q.set(key, values.join(","));
  if (filters.eventSort !== "tickets") q.set("eventSort", filters.eventSort);
  if (filters.currency) q.set("currency", filters.currency);
  if (filters.search) q.set("q", filters.search);
  if (filters.sort !== "tickets") q.set("sort", filters.sort);
  if (filters.segment !== "all") q.set("segment", filters.segment);
  for (const [key, value] of Object.entries(patch)) { if (value) q.set(key, value); else q.delete(key); }
  return `?${q}`;
}
