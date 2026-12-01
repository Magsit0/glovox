import type { ClubEvent } from "./types";
type CatalogRow = { externalId: string; countries: string[] | null };
/** Match the existing authorization authority. Missing or ambiguous country fails closed. */
export function catalogCountries(catalog: CatalogRow[]): Record<string, string | null> {
  const byId = new Map<string, Set<string>>();
  for (const row of catalog) {
    const countries = byId.get(row.externalId) ?? new Set<string>();
    for (const value of row.countries ?? []) if (value.trim()) countries.add(value.trim().toUpperCase());
    byId.set(row.externalId, countries);
  }
  return Object.fromEntries([...byId].map(([id, countries]) => [id, countries.size === 1 ? [...countries][0] : null]));
}
export function applyEventCountries(events: ClubEvent[], catalog: CatalogRow[]): ClubEvent[] {
  const countries = new Map(Object.entries(catalogCountries(catalog)));
  return events.map(event => ({ ...event, country: countries.get(event.externalId) ?? null }));
}
