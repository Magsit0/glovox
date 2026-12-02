"use client";

import { useMemo } from "react";
import { useFilters } from "@/components/cierre-mensual/context/DashboardContext";
import { compactCurrency, formatNumber } from "@/lib/unabase/formatting";

interface Medidor {
  paso: number;
  label: string;
  pct: number;
  /** Lo hecho sobre el total: "$163,5M facturado de $467,5M". */
  hecho: string;
  /** Lo que falta, o null si está completo. */
  falta: string | null;
}

/**
 * Porcentaje de avance redondeado hacia abajo: nunca dice 100% mientras falte
 * algo, ni 0% si ya hay avance.
 */
function pctTexto(pct: number): string {
  if (pct >= 1) return "100%";
  if (pct > 0 && pct < 0.01) return "<1%";
  return `${Math.floor(pct * 100)}%`;
}

/**
 * "Estado de cierre": cuánto falta para cerrar los negocios visibles, en el
 * orden del proceso (facturado → compras cerradas → gasto justificado →
 * cerrado en Unabase). Reemplaza la dona por estado NV, que con un solo estado
 * ("EN PROCESO") no decía nada. Todo viene del maestro de negocios
 * (marts.finanzas_negocios) y en NETO, como todo el dashboard. No se
 * usa la fecha de realización: en 2026 falta en 76 de 126 negocios.
 *
 * Formato único en los 4 medidores para que se lean igual: número grande =
 * % de avance; debajo, lo hecho sobre el total y lo que falta.
 */
export default function EstadoCierrePanel() {
  const { filteredRows } = useFilters();
  const medidores = useMemo<Medidor[]>(() => {
    const total = filteredRows.length;
    if (!total) return [];

    let venta = 0;
    let facturado = 0;
    let comprasCerradas = 0;
    let cerrados = 0;
    let gastoReal = 0;
    let porJustificar = 0;
    for (const r of filteredRows) {
      venta += r.ventaNetaMaestro;
      facturado += r.facturadoMaestro;
      if (r.comprasCerradas) comprasCerradas += 1;
      if (r.estado.trim().toUpperCase() === "CERRADO") cerrados += 1;
      gastoReal += r.gastoRealMaestro;
      porJustificar += Math.max(0, r.gastoPorJustificar);
    }
    facturado = Math.min(facturado, venta);
    porJustificar = Math.min(porJustificar, gastoReal);
    const negocios = (n: number) => `${formatNumber(n)} ${n === 1 ? "negocio" : "negocios"}`;

    return [
      {
        paso: 1,
        label: "Facturado",
        pct: venta > 0 ? facturado / venta : 0,
        hecho: `${compactCurrency(facturado)} facturado de ${compactCurrency(venta)} vendido`,
        falta: venta - facturado > 0 ? `Faltan ${compactCurrency(venta - facturado)} por facturar` : null,
      },
      {
        paso: 2,
        label: "Compras cerradas",
        pct: comprasCerradas / total,
        hecho: `${formatNumber(comprasCerradas)} de ${negocios(total)} con compras cerradas`,
        falta: total - comprasCerradas > 0 ? `Faltan ${negocios(total - comprasCerradas)}` : null,
      },
      {
        paso: 3,
        label: "Gasto justificado",
        pct: gastoReal > 0 ? 1 - porJustificar / gastoReal : 0,
        hecho: `${compactCurrency(gastoReal - porJustificar)} justificado de ${compactCurrency(gastoReal)} gastado`,
        falta: porJustificar > 0 ? `Faltan ${compactCurrency(porJustificar)} por justificar` : null,
      },
      {
        paso: 4,
        label: "Cerrados en Unabase",
        pct: cerrados / total,
        hecho: `${formatNumber(cerrados)} de ${negocios(total)} cerrados`,
        falta: total - cerrados > 0 ? `Faltan ${negocios(total - cerrados)}` : null,
      },
    ];
  }, [filteredRows]);

  if (!medidores.length) return null;

  return (
    <section className="flex flex-col gap-5 rounded-lg border border-[#E5E5E5] bg-white p-6">
      <header className="flex flex-col gap-1">
        <h2 className="font-display text-lg font-extrabold tracking-tight text-[#333333]">
          Estado de cierre
        </h2>
        <p className="font-sans text-sm text-[#666666]">
          Avance del cierre de los negocios visibles, paso a paso. Montos netos (sin IVA).
        </p>
      </header>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {medidores.map((m) => (
          <div key={m.paso} className="flex flex-col gap-2">
            <span className="font-sans text-xs text-[#666666]">
              <span className="tabular-nums text-[#999999]">{m.paso} · </span>
              {m.label}
            </span>
            <span className="font-display text-3xl font-extrabold leading-none tracking-tight text-[#333333] tabular-nums">
              {pctTexto(m.pct)}
            </span>
            <div
              className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--grid)]"
              role="progressbar"
              aria-label={m.label}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.floor(m.pct * 100)}
            >
              <div
                className="h-full rounded-full bg-[#9F99F8]"
                style={{ width: `${Math.min(100, Math.max(0, m.pct * 100))}%` }}
              />
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-sans text-xs text-[#666666]">{m.hecho}</span>
              <span className="font-sans text-xs text-[#999999]">{m.falta ?? "Completo"}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
