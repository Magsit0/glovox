import type { NegocioOption, NegocioResumenRow } from "@/lib/unabase/types";
import { compactCurrency } from "@/lib/unabase/formatting";

interface Props {
  negocio: NegocioOption | null;
  externalId: string;
  /** Maestro del negocio: alimenta la etiqueta Preliminar / Final. */
  resumen?: NegocioResumenRow | null;
}

function asStr(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function pillFor(estadocierre: string): { dot: string; label: string } {
  const v = estadocierre.toLowerCase();
  if (v === "true") return { dot: "#B1D750", label: "Cerrado para compras" };
  if (v === "false") return { dot: "#F6C544", label: "Abierto para compras" };
  if (v.includes("cerrado")) return { dot: "#B1D750", label: estadocierre };
  if (v.includes("abierto") || v.includes("ejecu")) return { dot: "#F6C544", label: estadocierre };
  if (v.includes("anul") || v.includes("cancel")) return { dot: "#ED75A0", label: estadocierre };
  if (estadocierre) return { dot: "#999999", label: estadocierre };
  return { dot: "#999999", label: "Sin estado de cierre" };
}

/** Diferencias menores a $1.000 son redondeo, no algo pendiente. */
const TOLERANCIA = 1000;

interface Paso {
  label: string;
  listo: boolean;
}

/**
 * Qué tan firmes son las cifras del informe: "Cierre final" solo si la nota de
 * venta está CERRADA en Unabase; si no, "Cierre preliminar" y cada paso del
 * proceso (los mismos 4 de "Estado de cierre" en /cierre-mensual) dice si está
 * listo o cuánto falta.
 */
function estadoCierre(resumen: NegocioResumenRow) {
  const venta = resumen.ventaNeta ?? 0;
  const facturado = resumen.ventaFacturada ?? 0;
  const porFacturar = venta - facturado;
  const porJustificar = Math.max(0, resumen.gastoPorJustificar ?? 0);
  const comprasCerradas = asStr(resumen.comprasCerradas).toLowerCase() === "true";
  const cerrado = asStr(resumen.estadoNv).toUpperCase() === "CERRADO";

  const pasos: Paso[] = [
    porFacturar >= TOLERANCIA
      ? { label: `Faltan ${compactCurrency(porFacturar)} por facturar`, listo: false }
      : { label: "Facturado", listo: true },
    comprasCerradas
      ? { label: "Compras cerradas", listo: true }
      : { label: "Compras abiertas", listo: false },
    porJustificar >= TOLERANCIA
      ? { label: `Faltan ${compactCurrency(porJustificar)} de gasto por justificar`, listo: false }
      : { label: "Gasto justificado", listo: true },
    cerrado
      ? { label: "Cerrado en Unabase", listo: true }
      : { label: "Sin cerrar en Unabase", listo: false },
  ];
  return { cerrado, pasos };
}

const PILL =
  "inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-2.5 py-1 font-sans text-xs font-medium text-[#333333]";

export default function NegocioHeader({ negocio, externalId, resumen }: Props) {
  const referencia = asStr(negocio?.referencia) || `Negocio ${externalId}`;
  const area = asStr(negocio?.area_negocio);
  const estado = asStr(negocio?.estado);
  const estadocierre = asStr(negocio?.estadocierre);
  const pill = pillFor(estadocierre);
  const cierre = resumen ? estadoCierre(resumen) : null;

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-[#E5E5E5] bg-white p-6">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span className="font-sans text-xs uppercase tracking-wide text-[#999999]">
          Negocio · {externalId}
        </span>
        {area && (
          <span className="font-sans text-xs text-[#666666]">{area}</span>
        )}
      </div>
      <h2 className="font-display text-xl font-bold leading-tight tracking-tight text-[#333333]">
        {referencia}
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        {estado && (
          <span className={PILL}>
            <span className="h-1.5 w-1.5 rounded-full bg-[#9F99F8]" />
            {estado}
          </span>
        )}
        {cierre ? (
          <span className={PILL}>
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: cierre.cerrado ? "#B1D750" : "#F6C544" }}
            />
            {cierre.cerrado ? "Cierre final" : "Cierre preliminar"}
          </span>
        ) : (
          <span className={PILL}>
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: pill.dot }}
            />
            {pill.label}
          </span>
        )}
      </div>
      {cierre && !cierre.cerrado && (
        <ul className="flex flex-wrap items-center gap-x-4 gap-y-1" aria-label="Pasos del cierre">
          {cierre.pasos.map((p) => (
            <li key={p.label} className="flex items-center gap-1.5 font-sans text-xs text-[#666666]">
              <span
                className="h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: p.listo ? "#B1D750" : "#F6C544" }}
              />
              {p.label}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
