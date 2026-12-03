import { rebateFrom } from "@/lib/constants/rebate";

/**
 * Aritmética de "Inputs externos" (el bloque de ingresos de un evento), compartida
 * por /cierre-negocio (EventoResumen) y /onepager, para que los dos dashboards
 * sumen exactamente lo mismo.
 *
 * Tickets, pase, cargo por servicio y FF&BB vienen BRUTOS (IVA incluido) → neto =
 * bruto ÷ (1 + IVA). Las fuentes del ONEPAGER (fee, mesas VIP, medios, producto)
 * y el canje traen su neto y bruto guardados. Producción de eventos propios =
 * Chile (19%).
 */
export const IVA_PCT_INPUTS = 0.19;
export const netoDeBruto = (bruto: number): number => bruto / (1 + IVA_PCT_INPUTS);

/** Montos de entrada (ya escalados si se muestran percápita). null = sin dato. */
export interface InputsExternosMontos {
  ticketsBruto: number | null;
  ffbbBruto: number | null;
  /** Cargo por servicio del propio evento (bruto). */
  cargoEventoBruto: number | null;
  /** Parte del pase de temporada que le toca al evento: venta y cargo (bruto). */
  paseBruto: number | null;
  paseCargoBruto: number | null;
  marcaNeto: number | null;
  marcaBruto: number | null;
  mesasVipNeto: number | null;
  mesasVipBruto: number | null;
  mediosNeto: number | null;
  mediosBruto: number | null;
  productoNeto: number | null;
  productoBruto: number | null;
  canjeNeto: number | null;
  canjeBruto: number | null;
  /** % de rebate en puntos (55 = 55%). */
  rebatePct: number;
}

export interface InputsExternosTotales {
  /** Cargo por servicio del evento + la parte del pase (bruto); base del rebate. */
  cargoBruto: number | null;
  rebateBruto: number | null;
  rebateNeto: number | null;
  /** Tickets = venta + pase + mesas VIP + rebate. */
  ticketsGrupoNeto: number;
  /** Marcas = fee + medios + producto + canje. */
  marcasGrupoNeto: number;
  ffbbGrupoNeto: number;
  totalNeto: number;
  totalBruto: number;
}

export function calcularInputsExternos(m: InputsExternosMontos): InputsExternosTotales {
  // La parte del pase del cargo por servicio entra al rebate del evento.
  const cargoBruto =
    m.cargoEventoBruto == null && m.paseCargoBruto == null
      ? null
      : (m.cargoEventoBruto ?? 0) + (m.paseCargoBruto ?? 0);

  // Rebate: solo el pct% del cargo por servicio es ingreso Glovox. Se aplica
  // sobre bruto y neto por igual (la proporción es lineal respecto del IVA).
  const rebateBruto = cargoBruto != null ? rebateFrom(cargoBruto, m.rebatePct) : null;
  const rebateNeto = rebateBruto != null ? netoDeBruto(rebateBruto) : null;

  // Total ingresos = todas las fuentes (el cargo entra solo como rebate).
  const totalNeto =
    (m.ticketsBruto != null ? netoDeBruto(m.ticketsBruto) : 0) +
    (m.paseBruto != null ? netoDeBruto(m.paseBruto) : 0) +
    (rebateNeto ?? 0) +
    (m.ffbbBruto != null ? netoDeBruto(m.ffbbBruto) : 0) +
    (m.marcaNeto ?? 0) +
    (m.mesasVipNeto ?? 0) +
    (m.mediosNeto ?? 0) +
    (m.productoNeto ?? 0) +
    (m.canjeNeto ?? 0);
  const totalBruto =
    (m.ticketsBruto ?? 0) +
    (m.paseBruto ?? 0) +
    (rebateBruto ?? 0) +
    (m.ffbbBruto ?? 0) +
    (m.marcaBruto ?? 0) +
    (m.mesasVipBruto ?? 0) +
    (m.mediosBruto ?? 0) +
    (m.productoBruto ?? 0) +
    (m.canjeBruto ?? 0);

  // Tres grupos: lo que entra por la ticketera (tickets, pase, mesas VIP, rebate),
  // lo que pagan las marcas (fee, medios, producto, canje) y la venta de barra (FF&BB).
  const ticketsGrupoNeto =
    (m.ticketsBruto != null ? netoDeBruto(m.ticketsBruto) : 0) +
    (m.paseBruto != null ? netoDeBruto(m.paseBruto) : 0) +
    (m.mesasVipNeto ?? 0) +
    (rebateNeto ?? 0);
  const marcasGrupoNeto =
    (m.marcaNeto ?? 0) + (m.mediosNeto ?? 0) + (m.productoNeto ?? 0) + (m.canjeNeto ?? 0);
  const ffbbGrupoNeto = m.ffbbBruto != null ? netoDeBruto(m.ffbbBruto) : 0;

  return {
    cargoBruto,
    rebateBruto,
    rebateNeto,
    ticketsGrupoNeto,
    marcasGrupoNeto,
    ffbbGrupoNeto,
    totalNeto,
    totalBruto,
  };
}
