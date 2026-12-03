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
 *
 * /cierre-negocio lo calcula con las ventas del negocio (canjeDelEvento) y
 * /onepager con las facturas de todos los negocios del evento
 * (getOnepagerFacturasByEvento → canjeDeDocumentos).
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

/** Documento de venta en la forma mínima que necesita el canje. */
export interface CanjeDocFuente {
  folio: string;
  cliente: string;
  items: string[];
  /** Neto del documento (afecto + exento). */
  neto: number;
  /** Total con IVA. */
  bruto: number;
}

const esCanje = (d: CanjeDocFuente) =>
  d.items.some((item) => /\bcanje\b/i.test(String(item)));

/** Facturas de canje entre los documentos dados, si el evento está habilitado. */
export function canjeDeDocumentos(
  eventoId: string | null,
  documentos: CanjeDocFuente[],
): Canje | null {
  if (!eventoId || !EVENTOS_CON_CANJE.has(eventoId)) return null;
  const docs = documentos.filter(esCanje);
  if (docs.length === 0) return null;
  return {
    neto: docs.reduce((s, d) => s + d.neto, 0),
    bruto: docs.reduce((s, d) => s + d.bruto, 0),
    docs: docs.map((d) => ({ folio: d.folio, cliente: d.cliente, neto: d.neto })),
  };
}

/** Facturas de canje vivas del negocio (/cierre-negocio), si el evento está habilitado. */
export function canjeDelEvento(
  eventoId: string | null,
  ventas: VentaNegocioRow[],
): Canje | null {
  return canjeDeDocumentos(
    eventoId,
    ventas.map((v) => ({
      folio: String(v.folio),
      cliente: String(v.cliente ?? "").trim(),
      items: (v.items_descripciones ?? []).map((d) => String(d)),
      neto: Number(v.monto_neto_atribuible ?? 0) + Number(v.monto_exento_atribuible ?? 0),
      bruto: Number(v.monto_total_atribuible ?? 0),
    })),
  );
}
