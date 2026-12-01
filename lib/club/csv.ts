import type { ClubReport, SearchParams } from "./types";
export function csvParams(search: URLSearchParams): SearchParams {
  const params: SearchParams = {};
  for (const key of new Set(search.keys())) params[key] = search.getAll(key);
  return params;
}
export function csvCell(value: string | number): string {
  // Preserve leading whitespace but neutralize a formula after it as well.
  const str = typeof value === "string" && (/^[\t\r\n]/.test(value) || /^\s*[=+@-]/.test(value)) ? `'${value}` : String(value);
  return `"${str.replaceAll('"', '""')}"`;
}
export function sellerCsv(report: ClubReport): string {
  const rows: (string | number)[][] = [["Posición por tickets", "Socio", "Instagram", "País del socio", "Códigos", "Tickets", "Ventas CLP", "Ventas PEN", "Ventas BRL", "Ventas ARS", "Última venta", "Desde", "Hasta", "Estado de cuenta", "Monto sin moneda identificada (no comparable)"]];
  for (const row of report.sellers) rows.push([row.rank || "", row.name, row.instagram ?? "", row.country ?? "", row.codes.join(" / "), row.tickets, row.money.CLP ?? "", row.money.PEN ?? "", row.money.BRL ?? "", row.money.ARS ?? "", row.lastSale, report.filters.from, report.filters.to, row.deleted ? "Dada de baja" : "Vigente", row.money.UNKNOWN ?? ""]);
  return "\uFEFF" + rows.map(row => row.map(csvCell).join(",")).join("\r\n");
}
