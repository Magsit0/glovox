import { REBATE_PCT_DEFAULT, rebateFrom } from "@/lib/constants/rebate";
import type { CategoriaBreakdown } from "@/lib/unabase/cierreNegocio";
import type { CierreEventoRow, IngresoDetalleRow, NegocioResumenRow } from "@/lib/unabase/types";

/**
 * Comparación de un evento con su edición anterior (/cierre-negocio).
 *
 * La edición anterior se busca por el NombreGlovox de glovox.categoriaEvento:
 * "FDS 26" → "FDS 25", "Piknic 4 26-27" → "Piknic 4 25-26" (el mismo número
 * en la temporada anterior), "Yein Fonda 2025" → "Yein Fonda 2024". Si el
 * nombre no termina en un año o temporada, no hay comparación.
 */
export function edicionAnteriorDe(nombre: string | null | undefined): string | null {
  const t = (nombre ?? "").trim().replace(/\s+/g, " ");
  const dos = (n: number) => String(n).padStart(2, "0");
  let m = t.match(/^(.*\S) (\d{2})-(\d{2})$/);
  if (m) {
    const a = parseInt(m[2], 10) - 1;
    const b = parseInt(m[3], 10) - 1;
    return a >= 0 && b >= 0 ? `${m[1]} ${dos(a)}-${dos(b)}` : null;
  }
  m = t.match(/^(.*\S) (\d{4})$/);
  if (m) return `${m[1]} ${parseInt(m[2], 10) - 1}`;
  m = t.match(/^(.*\S) (\d{2})$/);
  if (m) {
    const a = parseInt(m[2], 10) - 1;
    return a >= 0 ? `${m[1]} ${dos(a)}` : null;
  }
  return null;
}

/**
 * Inputs externos se cargan en ONEPAGER desde la temporada 25-26 (primer
 * evento: GRID 25-26, 30-ago-2025). Antes quedaron solo en Drive: un evento
 * anterior sin filas muestra "Sin carga" y no $0.
 */
export const ONEPAGER_CARGA_DESDE = "2025-07-01";

export function onepagerSinCargaDe(fechaFinanciera: string | null | undefined): boolean {
  const f = (fechaFinanciera ?? "").slice(0, 10);
  return f !== "" && f < ONEPAGER_CARGA_DESDE;
}

// Producción de eventos propios = Chile (19%). Tickets, cargo y FF&BB vienen
// brutos; el resto del ONEPAGER trae su neto guardado.
const IVA_PCT = 0.19;
const netoDe = (bruto: number) => bruto / (1 + IVA_PCT);

export type FuenteKey = "tickets" | "rebate" | "ffbb" | "marcas" | "mesasVip" | "medios" | "producto";

/** `nombre`: cómo se nombra la fuente dentro de una frase. */
export const FUENTES: { key: FuenteKey; label: string; nombre: string }[] = [
  { key: "tickets", label: "Venta tickets", nombre: "tickets" },
  { key: "rebate", label: "Rebate", nombre: "rebate" },
  { key: "ffbb", label: "Venta FF&BB", nombre: "FF&BB" },
  { key: "marcas", label: "Ingresos marcas", nombre: "marcas" },
  { key: "mesasVip", label: "Mesas VIP", nombre: "mesas VIP" },
  { key: "medios", label: "Medios", nombre: "medios" },
  { key: "producto", label: "Producto", nombre: "producto" },
];

/** Resumen comparable de una edición. Montos netos; null = sin dato. */
export interface EdicionResumen {
  negocioId: string;
  /** NombreGlovox ("FDS 25"). */
  nombre: string;
  asistentes: number | null;
  /** Ingresos del evento por fuente; "sin carga" = ONEPAGER sin filas antes de 25-26. */
  fuentes: Record<FuenteKey, { neto: number | null; sinCarga: boolean }>;
  ventaNeta: number | null;
  gastoReal: number | null;
  /** Gasto documentado por categoría oficial (catálogo). */
  gastoPorCategoria: Record<string, number>;
  cierreFinal: boolean;
}

export function resumenEdicion(args: {
  negocioId: string;
  evento: CierreEventoRow;
  resumen: NegocioResumenRow | null;
  rebatePorcentaje: number | null;
  marcaNeto: number | null;
  mesasVipNeto: number | null;
  mediosNeto: number | null;
  productoNeto: number | null;
  detalles: Record<"marcas" | "mesasVip" | "medios" | "producto", IngresoDetalleRow[]>;
  porCategoriaOficial: CategoriaBreakdown[];
}): EdicionResumen {
  const { evento, resumen } = args;
  const sinCarga = onepagerSinCargaDe(resumen?.fechaFinanciera);
  const onepager = (neto: number | null, detalle: IngresoDetalleRow[]) =>
    sinCarga && detalle.length === 0 ? { neto: null, sinCarga: true } : { neto, sinCarga: false };
  const cargo = evento.totalCargoServicio;
  const pct = args.rebatePorcentaje ?? REBATE_PCT_DEFAULT;
  const gastoPorCategoria: Record<string, number> = {};
  args.porCategoriaOficial.forEach((c) => {
    gastoPorCategoria[c.categoria] = (gastoPorCategoria[c.categoria] ?? 0) + c.gastoReal;
  });
  return {
    negocioId: args.negocioId,
    nombre: evento.nombreGlovox,
    asistentes: evento.totalAsistentes != null && evento.totalAsistentes > 0 ? evento.totalAsistentes : null,
    fuentes: {
      tickets: { neto: evento.totalVentaTickets != null ? netoDe(evento.totalVentaTickets) : null, sinCarga: false },
      rebate: { neto: cargo != null ? netoDe(rebateFrom(cargo, pct)) : null, sinCarga: false },
      ffbb: { neto: evento.totalVentaFfbb != null ? netoDe(evento.totalVentaFfbb) : null, sinCarga: false },
      marcas: onepager(args.marcaNeto, args.detalles.marcas),
      mesasVip: onepager(args.mesasVipNeto, args.detalles.mesasVip),
      medios: onepager(args.mediosNeto, args.detalles.medios),
      producto: onepager(args.productoNeto, args.detalles.producto),
    },
    ventaNeta: resumen?.ventaNeta ?? null,
    gastoReal: resumen?.gastoReal ?? null,
    gastoPorCategoria,
    cierreFinal: (resumen?.estadoNv ?? "") === "CERRADO",
  };
}
