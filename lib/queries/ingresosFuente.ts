import { db } from "@/db";
import { rebateConfig } from "@/db/schema";
import { REBATE_PCT_DEFAULT, normalizeRebatePct, rebateFrom } from "@/lib/constants/rebate";
import { brutoToNeto } from "@/lib/constants/tax";
import { getCierreEventos } from "@/lib/queries/cierreEventos";
import { getMarcaIngresosAggMap } from "@/lib/queries/marca";
import { getMediosAggMap } from "@/lib/queries/medios";
import { getMesasVipAggMap } from "@/lib/queries/mesasVip";
import { getOnepagerListadoKpis } from "@/lib/queries/onepager";
import { getProductoMatrix } from "@/lib/queries/producto";

/**
 * Recaudación de un evento por fuente, en NETO, agrupada como la pide la tabla
 * "Resumen por negocio" de /cierre-mensual. Mismas fuentes y aritmética que el
 * onepager:
 * - tickets: venta de glovox.tickets ÷ 1,19 + rebate (% de rebate_config,
 *   default 55%, × cargo por servicio de cierreEventos, ÷ 1,19)
 * - barras: venta FF&BB de onfire.soldItems ÷ 1,19
 * - marcas: imputaciones de marca (fee) + medios + producto (Neon, netas;
 *   producto afecto ÷ 1,19, exento tal cual; medios/producto solo clientes con
 *   plan marcado)
 * - mesasVip: imputaciones de mesas VIP (Neon, netas)
 */
export interface IngresosFuenteEvento {
  eventoId: string;
  tickets: number;
  barras: number;
  marcas: number;
  mesasVip: number;
}

/** % de rebate por evento. Fail-soft: si Neon falla, todos al default. */
async function getRebatePctPorEvento(): Promise<Map<string, number>> {
  try {
    const rows = await db
      .select({ eventoId: rebateConfig.eventoId, porcentaje: rebateConfig.porcentaje })
      .from(rebateConfig);
    const map = new Map<string, number>();
    for (const r of rows) {
      const pct = normalizeRebatePct(r.porcentaje);
      if (pct != null) map.set(r.eventoId, pct);
    }
    return map;
  } catch (err) {
    console.error("[ingresosFuente] fallo leyendo rebate_config, usando default", err);
    return new Map();
  }
}

const CACHE_TTL_MS = 5 * 60 * 1000;
let cache: { data: IngresosFuenteEvento[]; timestamp: number } | null = null;

export async function getIngresosPorFuente(): Promise<{
  rows: IngresosFuenteEvento[];
  cached: boolean;
}> {
  if (cache && Date.now() - cache.timestamp < CACHE_TTL_MS) {
    return { rows: cache.data, cached: true };
  }

  const [listado, cierres, rebatePct, marcas, mesasVip, medios, productoMatrix] =
    await Promise.all([
      getOnepagerListadoKpis(),
      getCierreEventos(),
      getRebatePctPorEvento(),
      getMarcaIngresosAggMap(),
      getMesasVipAggMap(),
      getMediosAggMap(),
      getProductoMatrix(),
    ]);

  const cargo = new Map<string, number>();
  for (const c of cierres) {
    if (c.totalCargoServicio != null) cargo.set(c.eventoId, c.totalCargoServicio);
  }
  const producto = new Map<string, number>();
  for (const c of productoMatrix) {
    const neto = c.exento ? Math.round(c.precio) : brutoToNeto(c.precio);
    producto.set(c.eventoId, (producto.get(c.eventoId) ?? 0) + neto);
  }

  const rows = listado.map((r): IngresosFuenteEvento => {
    const id = r.eventoId;
    const cargoServicio = cargo.get(id);
    const rebate =
      cargoServicio != null
        ? brutoToNeto(rebateFrom(cargoServicio, rebatePct.get(id) ?? REBATE_PCT_DEFAULT))
        : 0;
    return {
      eventoId: id,
      tickets: brutoToNeto(r.ventaTickets) + rebate,
      barras: brutoToNeto(r.ventaFfBb),
      marcas: (marcas.get(id) ?? 0) + (medios.get(id) ?? 0) + (producto.get(id) ?? 0),
      mesasVip: mesasVip.get(id) ?? 0,
    };
  });

  cache = { data: rows, timestamp: Date.now() };
  return { rows, cached: false };
}
