import type { VentaNegocioRow } from "@/lib/unabase/types";

/**
 * Canje: facturas de venta del negocio cuyo ítem es CANJE (ej. Megamedia, YES:
 * la marca paga con su propio espacio o producto y Glovox le factura el valor).
 * No pasan por ticketera, OnFire ni ONEPAGER, así que sin esto los inputs
 * externos quedan cortos frente a lo facturado en Unabase.
 *
 * Se suma como input externo SOLO en los eventos de esta lista (decisión del
 * usuario, 3-dic-2026: por ahora solo Piknic 1 26-27). Hay facturas de canje en
 * otros eventos (GLO216, GLO198, GLO192) que todavía no se muestran: para
 * habilitar uno, agrégalo aquí.
 */
export const EVENTOS_CON_CANJE = new Set<string>(["GLO206"]);

export interface CanjeDoc {
  folio: string;
  cliente: string;
  neto: number;
}

export interface Canje {
  neto: number;
  bruto: number;
  docs: CanjeDoc[];
}

const esCanje = (v: VentaNegocioRow) =>
  (v.items_descripciones ?? []).some((d) => /\bcanje\b/i.test(String(d)));

/** Facturas de canje vivas del negocio, si el evento está habilitado. */
export function canjeDelEvento(
  eventoId: string | null,
  ventas: VentaNegocioRow[],
): Canje | null {
  if (!eventoId || !EVENTOS_CON_CANJE.has(eventoId)) return null;
  const docs = ventas.filter(esCanje);
  if (docs.length === 0) return null;
  const neto = docs.reduce(
    (s, v) => s + Number(v.monto_neto_atribuible ?? 0) + Number(v.monto_exento_atribuible ?? 0),
    0,
  );
  const bruto = docs.reduce((s, v) => s + Number(v.monto_total_atribuible ?? 0), 0);
  return {
    neto,
    bruto,
    docs: docs.map((v) => ({
      folio: String(v.folio),
      cliente: String(v.cliente ?? "").trim(),
      neto: Number(v.monto_neto_atribuible ?? 0) + Number(v.monto_exento_atribuible ?? 0),
    })),
  };
}
