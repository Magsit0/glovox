"use client";

import { useState } from "react";
import { INK } from "@/lib/chart-colors";

type Props = {
  /** Total ingresos NETOS del evento: el mismo total del bloque "Inputs
   *  externos" (lib/unabase/inputsExternos.ts), en modo Total. */
  ingresosNeto: number;
  costos: { neto: number; bruto: number; lineas: number; negocios: number };
  facturado: { neto: number; bruto: number; docs: number };
};

// Card "Resultado del evento": misma presentación que la 4ª card del Resumen de
// /cierre-negocio (ResumenKpis) — toggle $/%, punto de color por signo, la
// resta visible debajo — pero con las cifras del evento: total ingresos netos
// (inputs externos) − costos netos Unabase.
type ResultadoView = "utilidad" | "margen";

const RESULTADO_VIEW_OPTIONS: { value: ResultadoView; label: string; title: string }[] = [
  { value: "utilidad", label: "$", title: "Resultado (ingresos − costos)" },
  { value: "margen", label: "%", title: "Margen (resultado ÷ ingresos)" },
];

const TONE_DOT = {
  positive: "#B1D750",
  negative: "#ED75A0",
  neutral: "#999999",
} as const;

function toneOf(v: number): keyof typeof TONE_DOT {
  if (v > 0) return "positive";
  if (v < 0) return "negative";
  return "neutral";
}

function pct(ratio: number): string {
  return `${(ratio * 100).toFixed(1)}%`;
}

function compact(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1_000_000_000) return (v / 1_000_000_000).toFixed(2).replace(/\.?0+$/, "") + "B";
  if (abs >= 1_000_000) return (v / 1_000_000).toFixed(2).replace(/\.?0+$/, "") + "M";
  if (abs >= 10_000) return (v / 1_000).toFixed(1).replace(/\.?0+$/, "") + "K";
  return Math.round(v).toLocaleString("es-CL");
}
const fmtCompact = (v: number) => "$" + compact(v);
const fmtClp = (v: number) => "$" + Math.round(v).toLocaleString("es-CL");

type Metric = {
  key: string;
  label: string;
  color: string;
  /** Monto NETO — número principal. null = sin dato. */
  neto: number | null;
  /** Monto con IVA. Si coincide con el neto, la fuente es exenta. */
  bruto: number | null;
  source: string;
};

/**
 * Card de monto en la superficie blanca del one-pager: neto como número
 * principal, IVA y total con IVA debajo, fuente al pie.
 */
function MetricCard({ m }: { m: Metric }) {
  const hasValue = m.neto != null;
  const hasIva =
    hasValue && m.bruto != null && Math.round(m.bruto) !== Math.round(m.neto!);
  return (
    <article className="flex h-full min-h-[148px] flex-col rounded-lg border border-[#E5E5E5] bg-white p-5">
      <p className="flex items-center gap-2 font-sans text-xs text-[#666666]">
        <span
          aria-hidden
          className="inline-block h-2 w-2 shrink-0 rounded-full"
          style={{ background: m.color }}
        />
        <span className="truncate">{m.label}</span>
      </p>
      <p
        className="mt-2 font-display text-3xl font-bold leading-none tracking-tight text-[#333333] truncate"
        title={hasValue ? `${fmtClp(m.neto!)} neto` : undefined}
      >
        {hasValue ? fmtCompact(m.neto!) : "—"}
      </p>
      <p className="mt-2 font-sans text-xs text-[#666666] truncate">
        {hasIva ? (
          <>
            <span className="text-[#999999]">IVA</span> {fmtCompact(m.bruto! - m.neto!)}
            <span className="text-[#999999]"> · Total</span> {fmtCompact(m.bruto!)}
          </>
        ) : (
          <span className="text-[#999999]">{hasValue ? "Sin IVA" : "Sin dato"}</span>
        )}
      </p>
      {/* mt-auto: la fuente siempre al pie. */}
      <p className="mt-auto pt-3 font-sans text-xs text-[#999999] truncate">{m.source}</p>
    </article>
  );
}

function ResultadoCard({
  ingresosNeto,
  costosNeto,
  sinCostos,
}: {
  ingresosNeto: number;
  costosNeto: number;
  /** true cuando el evento no tiene negocio vigente en Unabase → sin resultado. */
  sinCostos: boolean;
}) {
  const [view, setView] = useState<ResultadoView>("utilidad");
  const resultado = ingresosNeto - costosNeto;
  const margenRatio = ingresosNeto !== 0 ? resultado / ingresosNeto : null;
  const tone = toneOf(resultado);
  const restaLine = `Ingresos ${fmtCompact(ingresosNeto)} − Costos ${fmtCompact(costosNeto)}`;

  return (
    <article className="flex h-full min-h-[148px] flex-col rounded-lg border border-[#E5E5E5] bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="font-sans text-xs text-[#666666]">Resultado del evento</p>
        {!sinCostos && (
          <div
            role="group"
            aria-label="Resultado o margen"
            className="inline-flex shrink-0 rounded-lg border border-[#E5E5E5] bg-white p-0.5"
          >
            {RESULTADO_VIEW_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                title={opt.title}
                aria-pressed={view === opt.value}
                onClick={() => setView(opt.value)}
                className={`rounded-md px-2 py-0.5 font-sans text-[11px] font-medium transition-colors cursor-pointer ${
                  view === opt.value
                    ? "bg-[#F0EFFE] text-[#9F99F8]"
                    : "text-[#666666] hover:text-[#333333]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {sinCostos ? (
        <>
          <p className="mt-2 font-display text-3xl font-bold leading-none tracking-tight text-[#333333]">
            —
          </p>
          <p className="mt-auto pt-3 font-sans text-xs text-[#999999] truncate">
            sin negocio vigente en Unabase
          </p>
        </>
      ) : (
        <>
          <p
            className="mt-2 font-display text-3xl font-bold leading-none tracking-tight text-[#333333] truncate"
            title={view === "utilidad" ? `${fmtClp(resultado)} neto` : undefined}
          >
            {view === "utilidad"
              ? fmtCompact(resultado)
              : margenRatio != null
                ? pct(margenRatio)
                : "—"}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <span
              aria-hidden
              className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
              style={{ backgroundColor: TONE_DOT[tone] }}
            />
            <span className="truncate font-sans text-xs text-[#666666]">
              {view === "utilidad"
                ? margenRatio != null
                  ? `Margen ${pct(margenRatio)}`
                  : "Sin ingresos para calcular margen"
                : `Resultado ${fmtCompact(resultado)}`}
            </span>
          </div>
          {view === "margen" && (
            <span className="mt-2 inline-flex w-fit items-center rounded-md bg-[#FAFAFA] px-2 py-1 font-sans text-[11px] text-[#666666]">
              Resultado ÷ Total ingresos
            </span>
          )}
          <p className="mt-auto pt-3 font-sans text-xs text-[#999999] truncate" title={restaLine}>
            {restaLine} · netos
          </p>
        </>
      )}
    </article>
  );
}

/**
 * Bloque Unabase del one-pager por evento: costos, facturado y resultado del
 * evento (total ingresos netos de "Inputs externos" − costos netos), todo neto.
 * Los ingresos se muestran arriba con el mismo componente de /cierre-negocio
 * (EventoResumen).
 */
export default function IngresosResumen({ ingresosNeto, costos, facturado }: Props) {
  const unabase: Metric[] = [
    {
      key: "COSTOS",
      label: "Costos",
      color: INK.subtle,
      neto: costos.negocios > 0 ? costos.neto : null,
      bruto: costos.negocios > 0 ? costos.bruto : null,
      source:
        costos.negocios > 0
          ? `desde Unabase · ${costos.lineas.toLocaleString("es-CL")} líneas · ${costos.negocios} negocio${costos.negocios === 1 ? "" : "s"}`
          : "sin negocio vigente en Unabase",
    },
    {
      key: "FACTURADO",
      label: "Facturado",
      color: INK.subtle,
      neto: facturado.docs > 0 ? facturado.neto : null,
      bruto: facturado.docs > 0 ? facturado.bruto : null,
      source:
        facturado.docs > 0
          ? `desde Unabase · ${facturado.docs.toLocaleString("es-CL")} documento${facturado.docs === 1 ? "" : "s"} de venta`
          : "sin facturas en Unabase",
    },
  ];

  return (
    <section className="flex flex-col gap-3">
      <p className="font-sans text-xs text-[#666666]">
        Unabase — costos, facturación y resultado del evento
      </p>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {unabase.map((m) => (
          <MetricCard key={m.key} m={m} />
        ))}
        <ResultadoCard
          ingresosNeto={ingresosNeto}
          costosNeto={costos.neto}
          sinCostos={costos.negocios === 0}
        />
      </div>
    </section>
  );
}
