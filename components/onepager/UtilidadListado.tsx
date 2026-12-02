"use client";

import BrutalChartPanel from "./BrutalChartPanel";

/**
 * Fila genérica del panel: un evento o una categoría agregada.
 * Todos los montos son NETOS (sin IVA).
 */
export type UtilidadItem = {
  key: string;
  label: string;
  sub?: string;
  /** Lo que suman las 7 fuentes del onepager (tickets, rebate, FF&BB, marcas,
   *  mesas VIP, medios, producto). */
  ingresos: number;
  /** Base para la diferencia contra Unabase (categorías: solo eventos con NV).
   *  Por defecto = ingresos. */
  ingresosVsUnabase?: number;
  /** Base para utilidad y margen (categorías: solo eventos con costos).
   *  Por defecto = ingresos. */
  ingresosVsCostos?: number;
  /** Venta neta de la Nota de Venta en Unabase. null = sin negocio vigente. */
  unabase: number | null;
  /** Gasto neto documentado en Unabase. null = sin negocio vigente. */
  costos: number | null;
  onClick?: () => void;
};

// Hasta este % de diferencia contra la NV se considera que calza (redondeos,
// marcas imputadas a mano, rebate con % distinto al facturado).
const TOLERANCIA_CALZA = 0.05;

const DOT = {
  positive: "#B1D750",
  negative: "#ED75A0",
  neutral: "#999999",
} as const;

function fmtClp(v: number) {
  const r = Math.round(v);
  return (r < 0 ? "-$" : "$") + Math.abs(r).toLocaleString("es-CL");
}

function fmtPct(ratio: number) {
  return `${(ratio * 100).toFixed(1)}%`;
}

const TH =
  "bg-[#FAFAFA] font-sans text-xs font-medium uppercase tracking-wide text-[#666666] px-4 py-3";
const TD = "font-sans text-sm px-4 py-3 tabular-nums";

function Dot({ tone }: { tone: keyof typeof DOT }) {
  return (
    <span
      aria-hidden
      className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
      style={{ backgroundColor: DOT[tone] }}
    />
  );
}

function DiferenciaCell({ ingresos, unabase }: { ingresos: number; unabase: number | null }) {
  if (unabase == null) return <span className="text-[#999999]">—</span>;
  const dif = ingresos - unabase;
  const ratio = unabase !== 0 ? dif / unabase : null;
  const calza = ratio != null && Math.abs(ratio) <= TOLERANCIA_CALZA;
  return (
    <span
      className="inline-flex items-center justify-end gap-2"
      title={
        calza
          ? "Calza con la Nota de Venta (±5%)"
          : dif > 0
            ? "Las fuentes del onepager suman más que la Nota de Venta"
            : "Las fuentes del onepager suman menos que la Nota de Venta"
      }
    >
      <Dot tone={calza ? "positive" : "negative"} />
      <span className="text-[#333333]">{fmtClp(dif)}</span>
      {ratio != null && <span className="text-[#999999] text-xs">{fmtPct(ratio)}</span>}
    </span>
  );
}

/**
 * Utilidad y margen por evento (o por categoría) en la vista global, más la
 * comparación de los ingresos del onepager contra la venta neta de Unabase —
 * el mismo cuadre que /cierre-negocio pide en su card "Venta neta".
 *   Utilidad = Ingresos (fuentes onepager) − Costos (Unabase). Margen = Utilidad ÷ Ingresos.
 */
export default function UtilidadListado({
  items,
  firstColLabel,
}: {
  items: UtilidadItem[];
  firstColLabel: string;
}) {
  let totIngresos = 0;
  let totUnabase = 0;
  let totCostos = 0;
  // La utilidad total solo suma eventos con costos: sin negocio en Unabase la
  // utilidad sería el ingreso completo y inflaría el total.
  let totIngresosConCostos = 0;
  let totIngresosConUnabase = 0;
  let conUnabase = 0;
  let conCostos = 0;
  for (const it of items) {
    totIngresos += it.ingresos;
    if (it.unabase != null) {
      totUnabase += it.unabase;
      totIngresosConUnabase += it.ingresosVsUnabase ?? it.ingresos;
      conUnabase += 1;
    }
    if (it.costos != null) {
      totCostos += it.costos;
      totIngresosConCostos += it.ingresosVsCostos ?? it.ingresos;
      conCostos += 1;
    }
  }
  const totUtilidad = totIngresosConCostos - totCostos;
  const totMargen = totIngresosConCostos !== 0 ? totUtilidad / totIngresosConCostos : null;

  return (
    <BrutalChartPanel title="Utilidad por evento">
      <p className="font-sans text-xs text-[#666666] -mt-2 mb-4">
        Montos netos (sin IVA). Ingresos = Tickets + Rebate + FF&BB + Marcas + Mesas VIP +
        Medios + Producto, igual que en la vista de cada evento. Venta Unabase = venta neta
        de la Nota de Venta; la diferencia muestra si los ingresos del onepager calzan con
        lo que Finanzas cargó (punto verde = ±5%). Utilidad = Ingresos − Costos.
      </p>
      {items.length === 0 ? (
        <p className="font-sans text-sm text-[#999999]">Sin eventos para el filtro actual.</p>
      ) : (
        <div className="bg-white border border-[#E5E5E5] rounded-lg max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[960px] border-collapse">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#FAFAFA] border-b border-[#E5E5E5]">
                <th className={`${TH} text-left`}>{firstColLabel}</th>
                <th className={`${TH} text-right`}>Ingresos onepager</th>
                <th className={`${TH} text-right`}>Venta Unabase</th>
                <th className={`${TH} text-right`}>Diferencia</th>
                <th className={`${TH} text-right`}>Costos</th>
                <th className={`${TH} text-right`}>Utilidad</th>
                <th className={`${TH} text-right`}>Margen</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => {
                const baseUtilidad = it.ingresosVsCostos ?? it.ingresos;
                const utilidad = it.costos != null ? baseUtilidad - it.costos : null;
                const margen =
                  utilidad != null && baseUtilidad !== 0 ? utilidad / baseUtilidad : null;
                const tone =
                  utilidad == null
                    ? null
                    : utilidad > 0
                      ? "positive"
                      : utilidad < 0
                        ? "negative"
                        : "neutral";
                return (
                  <tr
                    key={it.key}
                    {...(it.onClick
                      ? {
                          role: "link",
                          tabIndex: 0,
                          onClick: it.onClick,
                          onKeyDown: (e: React.KeyboardEvent) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              it.onClick!();
                            }
                          },
                        }
                      : {})}
                    className={`border-b border-[#E5E5E5] hover:bg-[#FAFAFA] transition-colors duration-150 ${
                      it.onClick ? "cursor-pointer focus:bg-[#FAFAFA] focus:outline-none" : ""
                    }`}
                  >
                    <td className="font-sans text-sm px-4 py-3">
                      <span className="block font-medium text-[#333333]">{it.label}</span>
                      {it.sub && <span className="block text-xs text-[#999999]">{it.sub}</span>}
                    </td>
                    <td className={`${TD} text-right text-[#333333]`}>{fmtClp(it.ingresos)}</td>
                    <td className={`${TD} text-right text-[#333333]`}>
                      {it.unabase != null ? fmtClp(it.unabase) : <span className="text-[#999999]">—</span>}
                    </td>
                    <td className={`${TD} text-right`}>
                      <DiferenciaCell
                        ingresos={it.ingresosVsUnabase ?? it.ingresos}
                        unabase={it.unabase}
                      />
                    </td>
                    <td className={`${TD} text-right text-[#333333]`}>
                      {it.costos != null ? fmtClp(it.costos) : <span className="text-[#999999]">—</span>}
                    </td>
                    <td className={`${TD} text-right font-medium text-[#333333]`}>
                      {utilidad != null ? (
                        <span className="inline-flex items-center justify-end gap-2">
                          {tone && <Dot tone={tone} />}
                          {fmtClp(utilidad)}
                        </span>
                      ) : (
                        <span className="text-[#999999] font-normal">—</span>
                      )}
                    </td>
                    <td className={`${TD} text-right text-[#333333]`}>
                      {margen != null ? fmtPct(margen) : <span className="text-[#999999]">—</span>}
                    </td>
                  </tr>
                );
              })}
              <tr className="bg-[#FAFAFA]">
                <td className="font-sans text-sm font-semibold text-[#333333] px-4 py-3">
                  Total ({items.length})
                </td>
                <td className={`${TD} text-right font-semibold text-[#333333]`}>{fmtClp(totIngresos)}</td>
                <td
                  className={`${TD} text-right font-semibold text-[#333333]`}
                  title={`${conUnabase} con Nota de Venta en Unabase`}
                >
                  {fmtClp(totUnabase)}
                </td>
                <td className={`${TD} text-right font-semibold`}>
                  <DiferenciaCell
                    ingresos={totIngresosConUnabase}
                    unabase={conUnabase > 0 ? totUnabase : null}
                  />
                </td>
                <td className={`${TD} text-right font-semibold text-[#333333]`}>{fmtClp(totCostos)}</td>
                <td
                  className={`${TD} text-right font-semibold text-[#333333]`}
                  title={`Solo los ${conCostos} con costos en Unabase`}
                >
                  {conCostos > 0 ? fmtClp(totUtilidad) : "—"}
                </td>
                <td className={`${TD} text-right font-semibold text-[#333333]`}>
                  {totMargen != null ? fmtPct(totMargen) : "—"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
      <p className="font-sans text-xs text-[#999999] mt-3">
        El total de diferencia compara solo los eventos con Nota de Venta; utilidad y margen
        totales, solo los eventos con costos en Unabase.
      </p>
    </BrutalChartPanel>
  );
}
