"use client";

import { useMemo, useState } from "react";
import { compactCurrency, formatCurrency, formatNumber } from "@/lib/unabase/formatting";
import type { TicketingProductoRow } from "@/lib/queries/ticketing";
import SnakeBar, { SNAKE_HEIGHT } from "@/components/ticketing/SnakeBar";

interface Props {
  title: string;
  subtitle: string;
  rows: TicketingProductoRow[];
  /** Encabezado de la primera columna (p. ej. "Tipo de ticket"). */
  columnLabel: string;
}

type Metric = "venta" | "cantidad" | "promedio";

// Desde sm: # · nombre · serpiente · valor · %. En pantallas angostas: # · nombre ·
// valor, la serpiente en una segunda línea bajo el nombre y sin la columna %.
const COLS =
  "grid-cols-[1.25rem_minmax(0,1fr)_auto] gap-x-3 gap-y-2 sm:grid-cols-[2rem_minmax(0,1fr)_minmax(0,1.8fr)_6rem_4.5rem] sm:gap-4";
const PCT_COL = "hidden text-right sm:block";
const SNAKE_CELL = "col-start-2 col-end-4 row-start-2 sm:col-auto sm:row-auto";
const VALUE_CELL = "col-start-3 row-start-1 sm:col-auto sm:row-auto";

const METRICS: { id: Metric; label: string }[] = [
  { id: "venta", label: "Venta" },
  { id: "cantidad", label: "Cantidad" },
  { id: "promedio", label: "Promedio" },
];

function metricValue(r: TicketingProductoRow, m: Metric): number {
  if (m === "venta") return r.venta;
  if (m === "cantidad") return r.qtty;
  return r.qtty > 0 ? r.venta / r.qtty : 0;
}

/** Valor de cada fila: completo hasta 999.999, abreviado desde el millón ($60.1M). */
function fmtShort(v: number, m: Metric): string {
  if (m === "cantidad") return formatNumber(v);
  return Math.abs(v) >= 1_000_000 ? compactCurrency(v) : formatCurrency(v);
}

/** Etiqueta completa (fila de total). */
function fmtFull(v: number, m: Metric): string {
  return m === "cantidad" ? formatNumber(v) : formatCurrency(v);
}

export default function ProductoSection({
  title,
  subtitle,
  rows,
  columnLabel,
}: Props) {
  const [metric, setMetric] = useState<Metric>("venta");

  const view = useMemo(() => {
    const totalVenta = rows.reduce((a, r) => a + r.venta, 0);
    const totalQtty = rows.reduce((a, r) => a + r.qtty, 0);

    // Ranking por la métrica activa.
    const sorted = [...rows].sort(
      (a, b) => metricValue(b, metric) - metricValue(a, metric),
    );
    const ranked = sorted.slice(0, 15);
    const maxMetric = ranked.reduce(
      (m, r) => Math.max(m, metricValue(r, metric)),
      0,
    );

    // % secundario según la métrica (las aditivas usan share del total).
    const pctHeader =
      metric === "venta"
        ? "% Venta"
        : metric === "cantidad"
          ? "% Tickets"
          : "vs máx";
    const pctOf = (r: TicketingProductoRow): number => {
      if (metric === "venta") return totalVenta > 0 ? (r.venta / totalVenta) * 100 : 0;
      if (metric === "cantidad") return totalQtty > 0 ? (r.qtty / totalQtty) * 100 : 0;
      return maxMetric > 0 ? (metricValue(r, metric) / maxMetric) * 100 : 0;
    };

    // Total: aditivo para venta/cantidad; promedio ponderado para promedio.
    const totalMain =
      metric === "venta"
        ? totalVenta
        : metric === "cantidad"
          ? totalQtty
          : totalQtty > 0
            ? totalVenta / totalQtty
            : 0;
    const totalPct = metric === "promedio" ? "—" : "100%";

    return {
      ranked,
      maxMetric,
      pctHeader,
      pctOf,
      totalMain,
      totalPct,
    };
  }, [rows, metric]);

  const subtitleByMetric =
    metric === "venta"
      ? subtitle
      : metric === "cantidad"
        ? "Cantidad de tickets por producto, ordenado de mayor a menor."
        : "Precio neto promedio por ticket (venta / cantidad), ordenado de mayor a menor.";

  return (
    <article className="flex flex-col gap-6 rounded-lg border border-[var(--divider)] bg-[var(--surface)] p-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">
            {title}
          </h2>
          <p className="mt-1 font-sans text-sm text-[var(--ink-muted)]">{subtitleByMetric}</p>
        </div>

        <div className="flex shrink-0 gap-1 rounded-lg border border-[var(--divider)] bg-[var(--surface)] p-1">
          {METRICS.map((m) => {
            const isActive = metric === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMetric(m.id)}
                className={`rounded-md px-3 py-1.5 font-sans text-sm font-medium transition-colors ${
                  isActive
                    ? "bg-[var(--purple-tint)] text-[#9F99F8]"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>
      </header>

      {rows.length === 0 ? (
        <p className="py-8 text-center font-sans text-sm text-[var(--ink-subtle)]">
          Sin tickets para los filtros seleccionados.
        </p>
      ) : (
        <div className="flex flex-col">
          {/* Encabezado del ranking */}
          <div
            className={`grid ${COLS} items-center border-b border-[var(--divider)] px-2 pb-2 font-sans text-xs font-medium uppercase tracking-wide text-[var(--ink-muted)]`}
          >
            <span>#</span>
            <span>{columnLabel}</span>
            <span className="hidden sm:block" />
            <span className="text-right">{METRICS.find((m) => m.id === metric)?.label}</span>
            <span className={PCT_COL}>{view.pctHeader}</span>
          </div>

          {/* Filas: la serpiente recorre su riel en proporción al máximo del ranking.
              key={metric}: al cambiar de métrica el ranking se reordena y las filas
              movidas perderían la transición; se redibuja entero, escalonado. */}
          <ul key={metric} className="flex flex-col py-2">
            {view.ranked.map((r, i) => {
              const v = metricValue(r, metric);
              return (
                <li
                  key={r.label}
                  className={`group grid ${COLS} items-center rounded-lg px-2 py-2 transition-colors duration-150 hover:bg-[var(--surface-alt)]`}
                  title={`${r.label} · ${formatNumber(r.qtty)} tickets · ${formatCurrency(r.venta)}`}
                >
                  <span className="font-sans text-xs tabular-nums text-[var(--ink-subtle)]">
                    {i + 1}
                  </span>
                  <span className="truncate font-sans text-sm text-[var(--ink)]">{r.label}</span>
                  <div className={SNAKE_CELL} style={{ height: SNAKE_HEIGHT }}>
                    <SnakeBar
                      fraction={view.maxMetric > 0 ? v / view.maxMetric : 0}
                      delay={i * 35}
                    />
                  </div>
                  <span
                    className={`${VALUE_CELL} text-right font-sans text-sm font-medium tabular-nums text-[var(--ink)]`}
                  >
                    {fmtShort(v, metric)}
                  </span>
                  <span className={`${PCT_COL} font-sans text-sm tabular-nums text-[var(--ink-muted)]`}>
                    {view.pctOf(r).toFixed(1)}%
                  </span>
                </li>
              );
            })}
          </ul>

          {rows.length > view.ranked.length && (
            <p className="px-2 pb-2 font-sans text-xs text-[var(--ink-subtle)]">
              Mostrando top {view.ranked.length} de {formatNumber(rows.length)}.
            </p>
          )}

          {/* Total */}
          <div
            className={`grid ${COLS} items-center border-t border-[var(--divider)] px-2 pt-3 font-sans text-sm font-medium text-[var(--ink)]`}
          >
            <span />
            <span className="sm:col-span-2">
              {metric === "promedio" ? "Promedio global" : `Total (${formatNumber(rows.length)})`}
            </span>
            <span className="text-right tabular-nums">{fmtFull(view.totalMain, metric)}</span>
            <span className={`${PCT_COL} tabular-nums text-[var(--ink-muted)]`}>{view.totalPct}</span>
          </div>
        </div>
      )}
    </article>
  );
}
