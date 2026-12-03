"use client";

import { useState } from "react";
import { AlertTriangle, Info } from "lucide-react";
import type { NegocioItemRow, NegocioResumenRow } from "@/lib/unabase/types";
import { compactCurrency, formatCurrency, formatNumber } from "@/lib/unabase/formatting";

interface Props {
  resumen: NegocioResumenRow | null;
  /** true solo para "producción de eventos propios" — únicas áreas con sección Inputs Externos. */
  tieneInputsExternos: boolean;
  /** Ítems del presupuesto: de aquí sale lo presupuestado que todavía no tiene OC. */
  items: NegocioItemRow[];
}

// Bloque "Admin y Finanzas: Unabase", todo en NETO (sin IVA). Desde el
// 3-dic-2026 es UNA fila: venta − gasto = utilidad, con un switch en la venta
// (neta de la NV o facturada) y otro en el gasto (presupuestado, real o
// proyectado). Antes eran dos filas fijas (esperado = NV − presupuesto; real =
// facturado − OC) y ninguna daba la utilidad que de verdad se espera hoy: el
// presupuesto rara vez se cumple y lo facturado está incompleto mientras se
// sigue facturando.
type Tone = "positive" | "negative" | "neutral";

type VentaModo = "neta" | "facturada";
type GastoModo = "presupuestado" | "real" | "proyectado";
type MargenView = "utilidad" | "margen";

interface Opcion<T extends string> {
  value: T;
  label: string;
  title: string;
}

const VENTA_OPCIONES: Opcion<VentaModo>[] = [
  { value: "neta", label: "Neta", title: "Venta neta: total de la Nota de Venta" },
  { value: "facturada", label: "Facturada", title: "Venta facturada a la fecha" },
];

const GASTO_OPCIONES: Opcion<GastoModo>[] = [
  { value: "presupuestado", label: "Presupuesto", title: "Gasto presupuestado" },
  { value: "real", label: "Real", title: "Gasto real: órdenes de compra emitidas" },
  {
    value: "proyectado",
    label: "Proyectado",
    title: "Gasto real + presupuesto de los ítems que aún no tienen OC",
  },
];

const MARGEN_OPCIONES: Opcion<MargenView>[] = [
  { value: "utilidad", label: "$", title: "Utilidad (venta − gasto)" },
  { value: "margen", label: "%", title: "Margen (utilidad ÷ venta)" },
];

interface Kpi {
  label: string;
  value: string;
  /** El mismo monto al peso, bajo el número grande. */
  exact?: string;
  caption?: string;
  deltaTone?: Tone;
  /** Cifra(s) secundaria(s), chicas y apagadas, bajo el valor principal. */
  subLines?: string[];
  /** Maestro Unabase vs. documentado en BQ no reconcilian (dato de calidad, no depende del modo). */
  warning?: string;
  /** Nota neutra (gris): una diferencia ya explicada, que no es para alarmarse. */
  note?: { text: string; title: string };
  /** Texto de la insignia ("Neto" en todas las cards). */
  badge?: string;
  /** Nota sutil en verde — ej. qué otra cifra del dashboard debería calzar con esta. */
  hint?: string;
  /** Fórmula del cálculo, en un chip debajo del valor (ej. cómo se arma el margen). */
  formula?: string;
}

const dotColor: Record<Tone, string> = {
  positive: "#B1D750",
  negative: "#ED75A0",
  neutral: "#999999",
};

function marginTone(value: number): Tone {
  if (value > 0) return "positive";
  if (value < 0) return "negative";
  return "neutral";
}

const NO_RECONCILIA = "No reconcilia con lo documentado";

/**
 * Aviso del gasto real frente a lo documentado. Si todos los ítems descuadrados
 * tienen líneas con el Error # 53 de la API de Unabase (rendiciones FXR cuyos
 * montos por ítem llegan mal repartidos, aunque el total del documento está
 * bien), la diferencia ya está explicada: nota gris en vez de alerta rosada.
 * Reportado a Unabase el 3-dic-2026.
 */
function avisoGastoReal(
  resumen: NegocioResumenRow | null,
  gReal: number | null,
): Pick<Kpi, "warning" | "note"> {
  if (!resumen?.flagGastoNoReconcilia) return {};
  const descuadrados = Number(resumen.gastoItemsDescuadrados ?? 0);
  const sinError53 = Number(resumen.gastoItemsDescuadradosSinError53 ?? 0);
  if (descuadrados === 0 || sinError53 > 0) return { warning: NO_RECONCILIA };
  const docTotal = resumen.gastoNetoDocumentadoTotal;
  const dif = gReal != null && docTotal != null ? Math.abs(gReal - docTotal) : null;
  return {
    note: {
      text: `${dif != null ? `Difiere ${compactCurrency(dif)} de lo documentado` : "Difiere de lo documentado"} por un error de Unabase`,
      title:
        "El total del gasto real es correcto. La diferencia viene de rendiciones de fondos por rendir " +
        "que la API de Unabase entrega con los montos por ítem mal repartidos (Error # 53). " +
        "Ya está reportado a Unabase.",
    },
  };
}

function pct(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

/** Presupuesto de gasto de los ítems sin ninguna OC (agrupado por llave de ítem). */
function presupuestoSinOc(items: NegocioItemRow[]): { monto: number; items: number } {
  const porLlave = new Map<string, { pre: number; real: number }>();
  for (const it of items) {
    const llave = it.llave_item || it.row_id;
    const acc = porLlave.get(llave) ?? { pre: 0, real: 0 };
    acc.pre += Number(it.subtotal_gasto_pre) || 0;
    acc.real += Number(it.gasto_real) || 0;
    porLlave.set(llave, acc);
  }
  let monto = 0;
  let n = 0;
  for (const { pre, real } of porLlave.values()) {
    if (real === 0 && pre > 0) {
      monto += pre;
      n += 1;
    }
  }
  return { monto, items: n };
}

export default function ResumenKpis({ resumen, tieneInputsExternos, items }: Props) {
  const [ventaModo, setVentaModo] = useState<VentaModo>("neta");
  const [gastoModo, setGastoModo] = useState<GastoModo>("real");
  const [margenView, setMargenView] = useState<MargenView>("utilidad");

  // ───────── Venta ─────────
  const vNeta = resumen?.ventaNeta ?? null;
  const vBruta = resumen?.ventaBruta ?? null;
  const vFact = resumen?.ventaFacturada ?? null;
  const docsVenta = resumen?.docsVentaResumen ?? 0;
  const venta = ventaModo === "neta" ? vNeta : vFact;
  const ventaKpi: Kpi =
    ventaModo === "neta"
      ? {
          label: "Venta neta",
          value: vNeta != null ? compactCurrency(vNeta) : "—",
          exact: vNeta != null ? formatCurrency(vNeta) : undefined,
          subLines:
            vNeta != null && vBruta != null
              ? [`Con IVA ${compactCurrency(vBruta)} (IVA ${compactCurrency(vBruta - vNeta)})`]
              : undefined,
          badge: "Neto",
          hint: tieneInputsExternos
            ? "Este número debe calzar con el total de INPUTS EXTERNOS"
            : undefined,
        }
      : {
          label: "Venta facturada",
          value: vFact != null ? compactCurrency(vFact) : "—",
          exact: vFact != null ? formatCurrency(vFact) : undefined,
          subLines: [
            ...(resumen?.ventaNetaDocumentada != null
              ? [`Documentado ${compactCurrency(resumen.ventaNetaDocumentada)} · ${docsVenta} docs`]
              : []),
            ...(vNeta != null && vFact != null && vNeta - vFact > 0
              ? [`Falta facturar ${compactCurrency(vNeta - vFact)} de la venta neta`]
              : []),
          ],
          warning: resumen?.flagVentaNoReconcilia ? NO_RECONCILIA : undefined,
          badge: "Neto",
        };

  // ───────── Gasto ─────────
  const gPresup = resumen?.gastoPresupuestado ?? null;
  const gReal = resumen?.gastoReal ?? null;
  const comprasCerradas = String(resumen?.comprasCerradas ?? "").toLowerCase() === "true";
  // Proyectado: lo comprometido en OC + lo presupuestado que aún no tiene OC.
  // Con las compras cerradas no entra nada más: proyectado = real.
  const sinOc = comprasCerradas ? { monto: 0, items: 0 } : presupuestoSinOc(items);
  const gProy = gReal != null ? gReal + sinOc.monto : null;
  const gasto = gastoModo === "presupuestado" ? gPresup : gastoModo === "real" ? gReal : gProy;

  let gastoKpi: Kpi;
  if (gastoModo === "presupuestado") {
    const gPresupItems = resumen?.presupuestoGastoItems ?? null;
    const lineasPresup = resumen?.lineasPresupuesto ?? null;
    gastoKpi = {
      label: "Gasto presupuestado",
      value: gPresup != null ? compactCurrency(gPresup) : "—",
      exact: gPresup != null ? formatCurrency(gPresup) : undefined,
      subLines:
        gPresupItems != null
          ? [
              `Por ítems ${compactCurrency(gPresupItems)}${
                lineasPresup != null ? ` · ${formatNumber(lineasPresup)} líneas` : ""
              }`,
            ]
          : undefined,
      badge: "Neto",
    };
  } else if (gastoModo === "real") {
    const gNetoDoc = resumen?.gastoNetoDocumentado ?? null;
    gastoKpi = {
      label: "Gasto real (OC)",
      value: gReal != null ? compactCurrency(gReal) : "—",
      exact: gReal != null ? formatCurrency(gReal) : undefined,
      subLines: [
        ...(gNetoDoc != null
          ? [`Documentado ${compactCurrency(gNetoDoc)} · ${resumen?.lineasGasto ?? 0} líneas`]
          : []),
        ...(!comprasCerradas ? ["Compras abiertas: puede subir"] : []),
      ],
      ...avisoGastoReal(resumen, gReal),
      badge: "Neto",
    };
  } else {
    gastoKpi = {
      label: "Gasto proyectado",
      value: gProy != null ? compactCurrency(gProy) : "—",
      exact: gProy != null ? formatCurrency(gProy) : undefined,
      subLines:
        gReal == null
          ? undefined
          : comprasCerradas
            ? ["Compras cerradas: igual al gasto real"]
            : [
                `Real ${compactCurrency(gReal)} + sin OC ${compactCurrency(sinOc.monto)}`,
                `${formatNumber(sinOc.items)} ítem${sinOc.items === 1 ? "" : "s"} del presupuesto aún sin OC`,
              ],
      badge: "Neto",
    };
  }

  // ───────── Utilidad ─────────
  const utilidad = venta != null && gasto != null ? venta - gasto : null;
  const ratio = utilidad != null && venta != null && venta !== 0 ? utilidad / venta : null;
  const tone: Tone | undefined = utilidad != null ? marginTone(utilidad) : undefined;
  const ventaNombre = ventaModo === "neta" ? "Venta neta" : "Venta fact.";
  const gastoNombre =
    gastoModo === "presupuestado" ? "Presupuesto" : gastoModo === "real" ? "Gasto real" : "Gasto proy.";
  const resta =
    venta != null && gasto != null
      ? `${ventaNombre} ${compactCurrency(venta)} − ${gastoNombre} ${compactCurrency(gasto)}`
      : undefined;
  // Referencia del maestro cuando la combinación es la misma que la suya.
  const maestro =
    ventaModo === "neta" && gastoModo === "presupuestado" && resumen?.utilidadPresupuestada != null
      ? `Según maestro ${compactCurrency(resumen.utilidadPresupuestada)}`
      : ventaModo === "facturada" && gastoModo === "real" && resumen?.utilidadFinal != null
        ? `Utilidad final ${compactCurrency(resumen.utilidadFinal)}`
        : undefined;
  const utilidadKpi: Kpi =
    margenView === "utilidad"
      ? {
          label: "Utilidad",
          value: utilidad != null ? compactCurrency(utilidad) : "—",
          exact: utilidad != null ? formatCurrency(utilidad) : undefined,
          caption: ratio != null ? `Margen ${pct(ratio)}` : undefined,
          deltaTone: tone,
          subLines: [resta, maestro].filter((l): l is string => Boolean(l)),
          badge: "Neto",
        }
      : {
          label: "Margen",
          value: ratio != null ? pct(ratio) : "—",
          caption: utilidad != null ? `Utilidad ${formatCurrency(utilidad)}` : undefined,
          deltaTone: tone,
          subLines: resta ? [resta] : undefined,
          badge: "Neto",
          formula: ratio != null ? `Utilidad ÷ ${ventaModo === "neta" ? "Venta neta" : "Venta facturada"}` : undefined,
        };

  return (
    <section data-pdf-section className="flex flex-col gap-6">
      <header className="flex flex-wrap items-baseline gap-3">
        <h2 className="font-display text-xl font-bold tracking-tight text-[#333333]">
          Resultado del negocio
        </h2>
        <span className="font-sans text-xs text-[#666666]">
          Montos totales extraídos de Unabase · netos, sin IVA · elige qué venta y qué gasto
          comparar
        </span>
      </header>

      {/* Una fila que se lee como la resta: venta − gasto = utilidad. */}
      <div data-pdf-grid="kpis-3" className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          k={ventaKpi}
          control={
            <Segmentado
              ariaLabel="Qué venta usar"
              opciones={VENTA_OPCIONES}
              valor={ventaModo}
              onChange={setVentaModo}
            />
          }
        />
        <KpiCard
          k={gastoKpi}
          control={
            <Segmentado
              ariaLabel="Qué gasto usar"
              opciones={GASTO_OPCIONES}
              valor={gastoModo}
              onChange={setGastoModo}
            />
          }
        />
        <KpiCard
          k={utilidadKpi}
          control={
            <Segmentado
              ariaLabel="Utilidad o margen"
              opciones={MARGEN_OPCIONES}
              valor={margenView}
              onChange={setMargenView}
            />
          }
        />
      </div>
    </section>
  );
}

function Segmentado<T extends string>({
  ariaLabel,
  opciones,
  valor,
  onChange,
}: {
  ariaLabel: string;
  opciones: Opcion<T>[];
  valor: T;
  onChange: (v: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-no-print="true"
      className="inline-flex shrink-0 rounded-lg border border-[#E5E5E5] bg-white p-0.5"
    >
      {opciones.map((opt) => (
        <button
          key={opt.value}
          type="button"
          title={opt.title}
          aria-pressed={valor === opt.value}
          onClick={() => onChange(opt.value)}
          className={`rounded-md px-2 py-0.5 font-sans text-[11px] font-medium transition-colors ${
            valor === opt.value ? "bg-[#F0EFFE] text-[#9F99F8]" : "text-[#666666] hover:text-[#333333]"
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function KpiCard({ k, control }: { k: Kpi; control?: React.ReactNode }) {
  return (
    <article
      // min-h fijo: el contenido cambia de alto al mover los switches y el grid
      // estira la fila a la más alta; con un piso común no hay salto.
      className="flex min-h-[220px] flex-col rounded-lg border border-[#E5E5E5] bg-white p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="font-sans text-xs text-[#666666]">{k.label}</p>
          {k.badge && (
            <span className="rounded-full bg-[#F0EFFE] px-1.5 py-0.5 font-sans text-[10px] font-medium uppercase tracking-wide text-[#9F99F8]">
              {k.badge}
            </span>
          )}
        </div>
        {control}
      </div>
      <div className="flex flex-1 flex-col justify-center">
        <p className="font-display text-4xl font-bold leading-none tracking-tight text-[#333333]">
          {k.value}
        </p>
        {k.exact && (
          <p className="mt-1.5 font-sans text-sm tabular-nums text-[#666666]">{k.exact}</p>
        )}
        {k.formula && (
          <span className="mt-2 inline-flex w-fit items-center rounded-md bg-[#FAFAFA] px-2 py-1 font-sans text-[11px] text-[#666666]">
            {k.formula}
          </span>
        )}
        {k.caption && (
          <div className="mt-3 flex items-center gap-2">
            {k.deltaTone && (
              <span
                className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                style={{ backgroundColor: dotColor[k.deltaTone] }}
              />
            )}
            <span className="truncate font-sans text-xs text-[#666666]">{k.caption}</span>
          </div>
        )}
        {k.subLines && k.subLines.length > 0 && (
          <div className="mt-2 flex flex-col gap-0.5">
            {k.subLines.map((line) => (
              <span key={line} className="truncate font-sans text-[11px] text-[#999999]">
                {line}
              </span>
            ))}
          </div>
        )}
        {k.warning && (
          <div className="mt-2 flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#ED75A0]" />
            <span className="font-sans text-[11px] font-medium text-[#ED75A0]">{k.warning}</span>
          </div>
        )}
        {k.note && (
          <div className="mt-2 flex items-center gap-1.5" title={k.note.title}>
            <Info className="h-3.5 w-3.5 shrink-0 text-[#999999]" />
            <span className="font-sans text-[11px] text-[#999999]">{k.note.text}</span>
          </div>
        )}
        {k.hint && <p className="mt-2 font-sans text-[11px] text-[#B1D750]">{k.hint}</p>}
      </div>
    </article>
  );
}
