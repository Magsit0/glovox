"use client";

import { Fragment, useId, useState } from "react";
import Link from "next/link";
import { ChevronDown, ExternalLink } from "lucide-react";
import { compactCurrency, formatCurrency, formatNumber } from "@/lib/unabase/formatting";
import { FUENTES, type EdicionResumen } from "@/lib/unabase/edicionAnterior";

/**
 * Comparación del evento con su edición anterior (FDS 26 contra FDS 25,
 * Piknic 4 26-27 contra Piknic 4 25-26): ingresos del evento por fuente,
 * venta y gasto de Unabase, y gasto por categoría, en total o por asistente.
 * Parte plegada: es consulta ocasional y la tabla ocupa media pantalla.
 */

type Modo = "total" | "asistente";

/** Categorías de gasto que se listan; el resto va a "Otras categorías". */
const CATEGORIAS_VISIBLES = 8;

interface Props {
  actual: EdicionResumen;
  anterior: EdicionResumen;
}

interface Fila {
  label: string;
  a: number | null;
  b: number | null;
  /** Sin dato cargado (se muestra "Sin carga", no $0). */
  sinCargaA?: boolean;
  sinCargaB?: boolean;
  bold?: boolean;
  /** Gasto: subir es malo (punto rosado). */
  invertir?: boolean;
  /** Valor de conteo (asistentes): no se divide ni lleva $. */
  conteo?: boolean;
}

export default function EdicionAnteriorComparacion({ actual, anterior }: Props) {
  const [abierta, setAbierta] = useState(false);
  const [modo, setModo] = useState<Modo>("total");
  const contenidoId = useId();
  const porAsistente = modo === "asistente";
  const ambosConAsistentes = actual.asistentes != null && anterior.asistentes != null;

  const escalar = (v: number | null, e: EdicionResumen): number | null => {
    if (v == null) return null;
    if (!porAsistente) return v;
    return e.asistentes ? v / e.asistentes : null;
  };
  const fmt = (v: number) => {
    const abs = porAsistente ? formatCurrency(Math.abs(v)) : compactCurrency(Math.abs(v));
    return v < 0 ? `−${abs}` : abs;
  };

  const totalFuentes = (e: EdicionResumen) =>
    FUENTES.reduce((s, f) => s + (e.fuentes[f.key].neto ?? 0), 0);
  const algunaSinCarga = (e: EdicionResumen) => FUENTES.some((f) => e.fuentes[f.key].sinCarga);
  const fuentesSinCarga = [...new Set(
    [anterior, actual].flatMap((e) =>
      FUENTES.filter((f) => e.fuentes[f.key].sinCarga).map((f) => f.nombre),
    ),
  )];
  const utilidad = (e: EdicionResumen) =>
    e.ventaNeta != null && e.gastoReal != null ? e.ventaNeta - e.gastoReal : null;

  // Categorías de gasto: las de mayor gasto entre ambas ediciones.
  const cats = [...new Set([...Object.keys(anterior.gastoPorCategoria), ...Object.keys(actual.gastoPorCategoria)])]
    .map((c) => ({
      c,
      peso: Math.max(Math.abs(anterior.gastoPorCategoria[c] ?? 0), Math.abs(actual.gastoPorCategoria[c] ?? 0)),
    }))
    .filter((x) => x.peso >= 1)
    .sort((x, y) => y.peso - x.peso);
  const visibles = cats.slice(0, CATEGORIAS_VISIBLES).map((x) => x.c);
  const otras = cats.slice(CATEGORIAS_VISIBLES).map((x) => x.c);
  const sumaCats = (e: EdicionResumen, lista: string[]) =>
    lista.reduce((s, c) => s + (e.gastoPorCategoria[c] ?? 0), 0);

  const grupos: { titulo: string; filas: Fila[] }[] = [
    {
      titulo: "Público",
      filas: [{ label: "Asistentes", a: anterior.asistentes, b: actual.asistentes, conteo: true }],
    },
    {
      titulo: "Ingresos del evento (inputs externos, netos)",
      filas: [
        ...FUENTES.map((f) => ({
          label: f.label,
          a: escalar(anterior.fuentes[f.key].neto, anterior),
          b: escalar(actual.fuentes[f.key].neto, actual),
          sinCargaA: anterior.fuentes[f.key].sinCarga,
          sinCargaB: actual.fuentes[f.key].sinCarga,
        })),
        {
          label: algunaSinCarga(anterior) || algunaSinCarga(actual) ? "Total cargado" : "Total ingresos del evento",
          a: escalar(totalFuentes(anterior), anterior),
          b: escalar(totalFuentes(actual), actual),
          bold: true,
        },
      ],
    },
    {
      titulo: "Unabase (netos)",
      filas: [
        { label: "Venta neta", a: escalar(anterior.ventaNeta, anterior), b: escalar(actual.ventaNeta, actual) },
        {
          label: "Gasto real",
          a: escalar(anterior.gastoReal, anterior),
          b: escalar(actual.gastoReal, actual),
          invertir: true,
        },
        {
          label: "Utilidad (venta neta − gasto real)",
          a: escalar(utilidad(anterior), anterior),
          b: escalar(utilidad(actual), actual),
          bold: true,
        },
      ],
    },
    ...(cats.length
      ? [
          {
            titulo: "Gasto documentado por categoría",
            filas: [
              ...visibles.map((c) => ({
                label: c,
                a: escalar(anterior.gastoPorCategoria[c] ?? 0, anterior),
                b: escalar(actual.gastoPorCategoria[c] ?? 0, actual),
                invertir: true,
              })),
              ...(otras.length
                ? [
                    {
                      label: `Otras categorías (${otras.length})`,
                      a: escalar(sumaCats(anterior, otras), anterior),
                      b: escalar(sumaCats(actual, otras), actual),
                      invertir: true,
                    },
                  ]
                : []),
            ],
          },
        ]
      : []),
  ];

  const th = "whitespace-nowrap px-4 py-3 text-right font-sans text-xs font-medium text-[#666666]";

  return (
    // Plegada no sale en el PDF: solo quedaría la barra con el botón.
    <section data-pdf-section data-no-print={abierta ? undefined : "true"} className="flex flex-col gap-4">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E5E5E5] bg-white px-4 py-3">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-display text-lg font-bold tracking-tight text-[#333333]">
            Comparación con la edición anterior
          </h2>
          <p className="font-sans text-sm text-[#666666]">
            {actual.nombre} contra {anterior.nombre} · netos, sin IVA
            {abierta && porAsistente ? " · por asistente de cada edición" : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-4" data-no-print="true">
          <Link
            href={`/cierre-negocio?id=${encodeURIComponent(anterior.negocioId)}`}
            target="_blank"
            rel="noopener noreferrer"
            title={`Abrir el cierre de ${anterior.nombre} en una pestaña nueva`}
            className="inline-flex items-center gap-1.5 font-sans text-sm font-medium text-[#9F99F8] transition-colors hover:text-[#8780F0]"
          >
            Revisar cierre de la edición anterior
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <button
            type="button"
            onClick={() => setAbierta((v) => !v)}
            aria-expanded={abierta}
            aria-controls={contenidoId}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 font-sans text-sm font-medium text-[#333333] transition-colors hover:border-[#333333]"
          >
            {abierta ? "Ocultar comparación" : "Ver comparación"}
            <ChevronDown
              className={`h-4 w-4 text-[#999999] transition-transform ${abierta ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </header>

      {abierta && (
        <div id={contenidoId} className="flex flex-col gap-4">
          {ambosConAsistentes && (
            <div className="flex justify-end" data-no-print="true">
              <label className="flex flex-col gap-1">
                <span className="font-sans text-xs text-[#666666]">Valores</span>
                <div
                  role="group"
                  aria-label="Total o por asistente"
                  className="inline-flex rounded-lg border border-[#E5E5E5] bg-white p-0.5"
                >
                  {(
                    [
                      ["total", "Total"],
                      ["asistente", "Por asistente"],
                    ] as const
                  ).map(([v, label]) => (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={modo === v}
                      onClick={() => setModo(v)}
                      className={`rounded-md px-3 py-1.5 font-sans text-xs font-medium transition-colors ${
                        modo === v ? "bg-[#F0EFFE] text-[#9F99F8]" : "text-[#666666] hover:text-[#333333]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </label>
            </div>
          )}

          {!actual.cierreFinal && (
            <div className="flex items-start gap-3 rounded-lg border border-[#E5E5E5] bg-white px-4 py-3">
              <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#F6C544]" />
              <p className="font-sans text-sm text-[#333333]">
                <span className="font-medium">{actual.nombre} está en cierre preliminar:</span> su venta
                y su gasto en Unabase pueden cambiar hasta que el negocio se cierre.
              </p>
            </div>
          )}

          <div className="overflow-x-auto rounded-lg border border-[#E5E5E5] bg-white">
            <table className="w-full min-w-[640px] border-collapse">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
                  <th className="px-4 py-3 text-left font-sans text-xs font-medium text-[#666666]">Línea</th>
                  <th className={th}>{anterior.nombre}</th>
                  <th className={th}>{actual.nombre}</th>
                  <th className={`${th} text-[#333333]`}>Diferencia</th>
                  <th className={th}>Var.</th>
                </tr>
              </thead>
              <tbody>
                {grupos.map((g) => (
                  <Fragment key={g.titulo}>
                    <tr className="border-b border-[#E5E5E5] bg-[var(--surface-sunken)]">
                      <td colSpan={5} className="px-4 py-2 font-sans text-xs font-medium text-[#666666]">
                        {g.titulo}
                      </td>
                    </tr>
                    {g.filas.map((f) => (
                      <FilaComparada key={`${g.titulo}-${f.label}`} f={f} fmt={fmt} />
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
          <p className="font-sans text-xs text-[#999999]">
            Ingresos del evento: tickets, rebate y FF&amp;BB de la ticketera y OnFire; marcas, mesas VIP,
            medios y producto del ONEPAGER. Venta y gasto: Unabase.
            {fuentesSinCarga.length > 0 &&
              ` «Sin carga»: ${listaY(fuentesSinCarga)} no están en ONEPAGER para eventos anteriores a la temporada 25-26, así que el total solo suma lo cargado.`}
          </p>
        </div>
      )}
    </section>
  );
}

/** "a", "a y b", "a, b y c". */
function listaY(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
}

function FilaComparada({ f, fmt }: { f: Fila; fmt: (v: number) => string }) {
  const valor = (v: number | null, sinCarga?: boolean) => {
    if (sinCarga) return <span className="text-[#999999]">Sin carga</span>;
    if (v == null) return "—";
    return f.conteo ? formatNumber(v) : fmt(v);
  };
  const comparable = f.a != null && f.b != null && !f.sinCargaA && !f.sinCargaB;
  const d = comparable ? f.b! - f.a! : null;
  // % solo sobre una base positiva: desde una pérdida el porcentaje no se lee.
  const pct = comparable && f.a! >= 1 ? (f.b! - f.a!) / f.a! : null;
  const sube = d != null && d > 0;
  const color =
    d == null || Math.abs(d) < 1 ? "#999999" : sube !== Boolean(f.invertir) ? "#B1D750" : "#ED75A0";
  const cls = `px-4 py-3 text-right font-sans text-sm tabular-nums ${f.bold ? "font-medium" : ""}`;
  const tono = (v: number | null) => (v != null && v < 0 ? "text-[#ED75A0]" : "text-[#333333]");
  return (
    <tr className="border-b border-[#E5E5E5] transition-colors hover:bg-[#FAFAFA]">
      <td className={`px-4 py-3 text-left font-sans text-sm text-[#333333] ${f.bold ? "font-medium" : ""}`}>
        {f.label}
      </td>
      <td className={`${cls} ${tono(f.a)}`}>{valor(f.a, f.sinCargaA)}</td>
      <td className={`${cls} ${tono(f.b)}`}>{valor(f.b, f.sinCargaB)}</td>
      <td className={`${cls} text-[#333333]`}>
        {d == null ? (
          "—"
        ) : (
          <span className="inline-flex items-center justify-end gap-1.5">
            <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} />
            {Math.abs(d) < 1 ? "0" : `${d > 0 ? "+" : "−"}${f.conteo ? formatNumber(Math.abs(d)) : fmt(Math.abs(d))}`}
          </span>
        )}
      </td>
      <td className="px-4 py-3 text-right font-sans text-xs tabular-nums text-[#666666]">
        {pct == null ? "—" : `${pct > 0 ? "+" : pct < 0 ? "−" : ""}${Math.abs(pct * 100).toFixed(1).replace(".", ",")}%`}
      </td>
    </tr>
  );
}
