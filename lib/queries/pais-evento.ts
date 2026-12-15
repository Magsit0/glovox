/**
 * Filtro de país de los selectores Chile / Perú (`?country=chile|peru`).
 *
 * El país de un evento es `Pais` en BigQuery `glovox.categoriaEvento` (CL, PE),
 * el mismo criterio que el alcance por usuario de `lib/scopes.ts`. No sale del
 * prefijo del EventoID: los eventos que vende Fever tienen ID numérico, en
 * Chile (660905 Bajo Cero 2026) y en Perú (777904 Piknic 2 PE 26-27), y hay
 * IDs con otros prefijos (PPR025, GLX001). Hasta 2026-12-15 /ticketing,
 * pricing, comunidad y curvas filtraban por `GLO%` / `GLP%` y Perú perdía
 * todos los eventos desde sep-2026.
 */
import type { Country } from "@/lib/queries/comunidad";

export const PAIS_DE_COUNTRY = { chile: "CL", peru: "PE" } as const;

/** País del evento (CL / PE / …) a partir de `categoriaEvento.Pais` crudo. */
export function normalizarPais(raw: unknown): string {
  return raw == null ? "" : String(raw).trim().toUpperCase();
}

/**
 * Condición SQL (sin `AND`) que deja solo los eventos del país, o `null` con
 * "all". `column` es la columna de EventoID de la fila, calificada si la query
 * tiene joins (`"t.EventoID"`, `"d.evento_id"`): siempre una constante del
 * código. El código de país es un literal fijo, no entrada del usuario.
 */
export function paisEventoCond(country: Country, column: string): string | null {
  if (country !== "chile" && country !== "peru") return null;
  const categoria = `\`${process.env.BIGQUERY_PROJECT_ID}.glovox.categoriaEvento\``;
  return `${column} IN (SELECT EventoID FROM ${categoria} WHERE UPPER(TRIM(Pais)) = '${PAIS_DE_COUNTRY[country]}')`;
}

/** Igual que `paisEventoCond`, con ` AND ` delante para interpolar en un WHERE; `""` con "all". */
export function andPaisEvento(country: Country, column: string): string {
  const cond = paisEventoCond(country, column);
  return cond ? ` AND ${cond}` : "";
}
