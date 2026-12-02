"use client";

import { Fragment, useMemo, useState } from "react";
import { ChevronRight } from "lucide-react";
import Panel from "@/components/cierre-mensual/financiero/Panel";
import Segmentos from "@/components/cierre-mensual/financiero/Segmentos";
import CierreNegocioLink from "@/components/cierre-mensual/CierreNegocioLink";
import type { FinBusiness } from "@/components/cierre-mensual/financiero/FinancieroTab";
import { periodKeyAnterior, periodKeyFromTs, periodLabel } from "@/lib/unabase/dates";
import { categoriaEventoDe } from "@/lib/unabase/constants";
import { compactCurrency, formatCurrency } from "@/lib/unabase/formatting";
import type { BusinessRow } from "@/lib/unabase/types";

/**
 * "Qué explica la diferencia": compara un año (o temporada) contra el anterior
 * por categoría de evento o por área, y al abrir cada grupo muestra los
 * negocios que lo forman. Sirve para ver de dónde sale la variación del estado
 * de resultados (por ejemplo, un evento que se hizo un año y el otro no).
 * Margen = ingreso − gasto directo (margen de contribución, sin estructura).
 */

type Agrupar = "categoria" | "area";

const AGRUPACIONES: { key: Agrupar; label: string }[] = [
  { key: "categoria", label: "Categoría de evento" },
  { key: "area", label: "Área de negocio" },
];

/** Negocios que se listan al abrir un grupo; el resto se resume. */
const NEGOCIOS_POR_GRUPO = 10;
/** Grupos que se nombran en la frase de resumen. */
const EN_RESUMEN = 3;

interface Grupo {
  nombre: string;
  ingA: number;
  ingB: number;
  margA: number;
  margB: number;
  negocios: { b: BusinessRow; enB: boolean }[];
}

interface Props {
  finRows: FinBusiness[];
  grain: "year" | "season";
  /** "ene–nov" si los períodos vienen cortados a la misma fecha. */
  corte: string | null;
}

const margenDe = (b: BusinessRow) => b.ingreso - b.gasto;

/** Monto completo con el signo antes del $: "−$157.764.516". */
function monto(v: number): string {
  return v < 0 ? `−${formatCurrency(-v)}` : formatCurrency(v);
}

function conSigno(v: number): string {
  if (Math.abs(v) < 1) return "$0";
  return `${v < 0 ? "−" : "+"}${compactCurrency(Math.abs(v))}`;
}

/** % de cambio solo sobre una base positiva: desde una pérdida el % no se lee. */
function pctCambio(antes: number, despues: number): string | null {
  if (antes < 1) return null;
  const p = (despues - antes) / antes;
  return `${p > 0 ? "+" : p < 0 ? "−" : ""}${Math.abs(p * 100).toFixed(0)}%`;
}

export default function DiferenciaPeriodosSection({ finRows, grain, corte }: Props) {
  const [agrupar, setAgrupar] = useState<Agrupar>("categoria");
  const [elegido, setElegido] = useState<string | null>(null);
  const [abiertos, setAbiertos] = useState<ReadonlySet<string>>(() => new Set());
  const [ahora] = useState(() => Date.now());
  const unidad = grain === "season" ? "temporada" : "año";
  const enCurso = periodKeyFromTs(ahora, grain);

  // Períodos que tienen el anterior en los datos: solo esos se pueden comparar.
  const comparables = useMemo(() => {
    const keys = new Set(finRows.map((r) => periodKeyFromTs(r.ts, grain)));
    return [...keys].filter((k) => keys.has(periodKeyAnterior(k, grain))).sort();
  }, [finRows, grain]);

  const actual =
    elegido && comparables.includes(elegido) ? elegido : comparables[comparables.length - 1] ?? null;
  const anterior = actual ? periodKeyAnterior(actual, grain) : null;

  const data = useMemo(() => {
    if (!actual || !anterior) return null;
    const grupos = new Map<string, Grupo>();
    finRows.forEach(({ b, ts }) => {
      const k = periodKeyFromTs(ts, grain);
      if (k !== actual && k !== anterior) return;
      const nombre = agrupar === "area" ? b.area_negocio.trim() || "Sin área" : categoriaEventoDe(b);
      const g = grupos.get(nombre) ?? { nombre, ingA: 0, ingB: 0, margA: 0, margB: 0, negocios: [] };
      const enB = k === actual;
      if (enB) {
        g.ingB += b.ingreso;
        g.margB += margenDe(b);
      } else {
        g.ingA += b.ingreso;
        g.margA += margenDe(b);
      }
      g.negocios.push({ b, enB });
      grupos.set(nombre, g);
    });
    const filas = [...grupos.values()]
      .filter((g) => Math.abs(g.ingA) >= 1 || Math.abs(g.ingB) >= 1 || Math.abs(g.margA) >= 1 || Math.abs(g.margB) >= 1)
      .sort((x, y) => Math.abs(y.ingB - y.ingA) - Math.abs(x.ingB - x.ingA));
    filas.forEach((g) =>
      g.negocios.sort((x, y) => Math.abs(y.b.ingreso) - Math.abs(x.b.ingreso)),
    );
    const total = filas.reduce(
      (t, g) => ({
        ingA: t.ingA + g.ingA,
        ingB: t.ingB + g.ingB,
        margA: t.margA + g.margA,
        margB: t.margB + g.margB,
      }),
      { ingA: 0, ingB: 0, margA: 0, margB: 0 },
    );
    return { filas, total };
  }, [finRows, grain, actual, anterior, agrupar]);

  if (!actual || !anterior || !data) {
    return (
      <Panel
        title="Qué explica la diferencia"
        subtitle={`Se necesitan dos ${unidad === "año" ? "años" : "temporadas"} seguidos en el alcance filtrado para comparar.`}
      >
        {null}
      </Panel>
    );
  }

  const etA = periodLabel(anterior, grain);
  const etB = periodLabel(actual, grain);
  const { filas, total } = data;
  const difTotal = total.ingB - total.ingA;
  const pctTotal = pctCambio(total.ingA, total.ingB);
  const masPesan = filas.slice(0, EN_RESUMEN).filter((g) => Math.abs(g.ingB - g.ingA) >= 1);
  const comparaContraCompleto = actual === enCurso && !corte;

  const toggle = (nombre: string) =>
    setAbiertos((prev) => {
      const next = new Set(prev);
      if (next.has(nombre)) next.delete(nombre);
      else next.add(nombre);
      return next;
    });

  const th = "px-4 py-3 text-right font-sans text-xs font-medium text-[#666666] whitespace-nowrap";

  return (
    <Panel
      title="Qué explica la diferencia"
      subtitle={`Ingresos y margen de contribución de ${etB} contra ${etA}${corte ? `, ambos cortados en ${corte}` : ""}, por ${
        agrupar === "area" ? "área de negocio" : "categoría de evento"
      }. Abre cada fila para ver sus negocios.`}
      right={
        <div className="flex flex-wrap items-center gap-2">
          {comparables.length > 1 && (
            <Segmentos
              opciones={comparables.slice(-4).map((k) => ({ key: k, label: periodLabel(k, grain) }))}
              activo={actual}
              onChange={setElegido}
            />
          )}
          <Segmentos opciones={AGRUPACIONES} activo={agrupar} onChange={setAgrupar} />
        </div>
      }
    >
      {comparaContraCompleto && (
        <div className="flex items-start gap-3 rounded-lg border border-[#E5E5E5] bg-[var(--surface-sunken)] px-4 py-3">
          <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#F6C544]" />
          <p className="font-sans text-sm text-[#333333]">
            <span className="font-medium">
              {unidad === "año" ? "El año" : "La temporada"} {etB} va en curso
            </span>{" "}
            y se compara contra {unidad === "año" ? "un año completo" : "una temporada completa"}. Para
            comparar a la misma fecha, elige «A la misma fecha» en Comparar, arriba.
          </p>
        </div>
      )}

      <p className="font-sans text-sm text-[#333333]">
        Ingresos {etB}: <span className="font-medium tabular-nums">{compactCurrency(total.ingB)}</span>{" "}
        contra <span className="font-medium tabular-nums">{compactCurrency(total.ingA)}</span> en {etA} (
        <span className={`font-medium tabular-nums ${difTotal < 0 ? "text-[#ED75A0]" : ""}`}>
          {conSigno(difTotal)}
          {pctTotal ? `, ${pctTotal}` : ""}
        </span>
        ).
        {masPesan.length > 0 && (
          <>
            {" "}Lo que más pesa:{" "}
            {masPesan.map((g, i) => (
              <Fragment key={g.nombre}>
                {i > 0 && (i === masPesan.length - 1 ? " y " : ", ")}
                {g.nombre} (
                <span className="tabular-nums">{conSigno(g.ingB - g.ingA)}</span>)
              </Fragment>
            ))}
            .
          </>
        )}
      </p>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] border-collapse">
          <thead>
            <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
              <th className="sticky left-0 z-10 bg-[#FAFAFA] px-4 py-3 text-left font-sans text-xs font-medium text-[#666666]">
                {agrupar === "area" ? "Área" : "Categoría"}
              </th>
              <th className={th}>Ingresos {etA}</th>
              <th className={th}>Ingresos {etB}</th>
              <th className={`${th} text-[#333333]`}>Diferencia</th>
              <th className={th}>Margen {etA}</th>
              <th className={th}>Margen {etB}</th>
              <th className={`${th} text-[#333333]`}>Diferencia</th>
            </tr>
          </thead>
          <tbody>
            {filas.map((g) => {
              const abierto = abiertos.has(g.nombre);
              const resto = g.negocios.length - NEGOCIOS_POR_GRUPO;
              return (
                <Fragment key={g.nombre}>
                  <tr className="border-b border-[#E5E5E5] transition-colors hover:bg-[#FAFAFA]">
                    <td className="sticky left-0 z-10 min-w-[240px] bg-white px-4 py-3 text-left font-sans text-sm text-[#333333]">
                      <button
                        type="button"
                        onClick={() => toggle(g.nombre)}
                        aria-expanded={abierto}
                        className="-ml-1 inline-flex items-start gap-1 rounded-md px-1 py-0.5 text-left transition-colors hover:bg-[#F0EFFE]"
                      >
                        <ChevronRight
                          className={`mt-0.5 h-4 w-4 shrink-0 text-[#999999] transition-transform duration-150 ${
                            abierto ? "rotate-90" : ""
                          }`}
                        />
                        <span className="flex flex-col">
                          <span>{g.nombre}</span>
                          <span className="font-sans text-xs text-[#999999]">
                            {g.negocios.length} {g.negocios.length === 1 ? "negocio" : "negocios"}
                          </span>
                        </span>
                      </button>
                    </td>
                    <Monto v={g.ingA} />
                    <Monto v={g.ingB} />
                    <Diferencia antes={g.ingA} despues={g.ingB} />
                    <Monto v={g.margA} signo />
                    <Monto v={g.margB} signo />
                    <Diferencia antes={g.margA} despues={g.margB} />
                  </tr>
                  {abierto &&
                    g.negocios.slice(0, NEGOCIOS_POR_GRUPO).map(({ b, enB }) => (
                      <tr key={`${g.nombre}-${b.key}`} className="border-b border-[#E5E5E5] bg-[var(--surface-sunken)]">
                        <td className="sticky left-0 z-10 bg-[var(--surface-sunken)] py-2 pl-10 pr-4 text-left font-sans text-xs text-[#666666]">
                          <CierreNegocioLink negocioIds={b.negocioIds}>
                            <span className="text-xs">{b.nombre}</span>
                          </CierreNegocioLink>
                        </td>
                        <Detalle v={enB ? null : b.ingreso} />
                        <Detalle v={enB ? b.ingreso : null} />
                        <Detalle v={enB ? b.ingreso : -b.ingreso} signo />
                        <Detalle v={enB ? null : margenDe(b)} />
                        <Detalle v={enB ? margenDe(b) : null} />
                        <Detalle v={enB ? margenDe(b) : -margenDe(b)} signo />
                      </tr>
                    ))}
                  {abierto && resto > 0 && (
                    <tr className="border-b border-[#E5E5E5] bg-[var(--surface-sunken)]">
                      <td
                        colSpan={7}
                        className="py-2 pl-10 pr-4 text-left font-sans text-xs text-[#999999]"
                      >
                        y {resto} {resto === 1 ? "negocio más" : "negocios más"}, de menor monto
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
            <tr className="bg-[#FAFAFA]">
              <td className="sticky left-0 z-10 bg-[#FAFAFA] px-4 py-3 text-left font-sans text-sm font-medium text-[#333333]">
                Total
              </td>
              <Monto v={total.ingA} bold />
              <Monto v={total.ingB} bold />
              <Diferencia antes={total.ingA} despues={total.ingB} bold />
              <Monto v={total.margA} signo bold />
              <Monto v={total.margB} signo bold />
              <Diferencia antes={total.margA} despues={total.margB} bold />
            </tr>
          </tbody>
        </table>
      </div>
      <p className="font-sans text-xs text-[#999999]">
        Margen de contribución = ingresos − gasto directo de eventos, sin estructura. Cada negocio
        aparece en el período de su fecha de realización; un evento que se hizo un {unidad} y el otro
        no queda con su monto completo en la diferencia.
      </p>
    </Panel>
  );
}

function Monto({ v, signo = false, bold = false }: { v: number; signo?: boolean; bold?: boolean }) {
  return (
    <td
      className={`whitespace-nowrap px-4 py-3 text-right font-sans text-sm tabular-nums ${
        signo && v < 0 ? "text-[#ED75A0]" : "text-[#333333]"
      } ${bold ? "font-medium" : ""}`}
    >
      {Math.abs(v) < 1 ? "—" : monto(v)}
    </td>
  );
}

function Diferencia({ antes, despues, bold = false }: { antes: number; despues: number; bold?: boolean }) {
  const d = despues - antes;
  const pct = pctCambio(antes, despues);
  return (
    <td className={`whitespace-nowrap px-4 py-3 text-right font-sans text-sm tabular-nums ${bold ? "font-medium" : ""}`}>
      <span className="inline-flex items-center justify-end gap-1.5 text-[#333333]">
        <span
          className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ background: Math.abs(d) < 1 ? "#999999" : d > 0 ? "#B1D750" : "#ED75A0" }}
        />
        {conSigno(d)}
      </span>
      {pct && <div className="font-sans text-xs text-[#999999]">{pct}</div>}
    </td>
  );
}

function Detalle({ v, signo = false }: { v: number | null; signo?: boolean }) {
  return (
    <td
      className={`whitespace-nowrap px-4 py-2 text-right font-sans text-xs tabular-nums ${
        signo && v !== null && v < 0 ? "text-[#ED75A0]" : "text-[#666666]"
      }`}
    >
      {v === null || Math.abs(v) < 1 ? "—" : signo ? conSigno(v) : monto(v)}
    </td>
  );
}
