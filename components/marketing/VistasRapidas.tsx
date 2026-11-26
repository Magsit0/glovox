"use client";

import { useMemo, type CSSProperties } from "react";
import type { CurvaEventOption } from "@/lib/queries/curvas";
import type { Country } from "@/lib/queries/comunidad";
import {
  opcionActiva,
  resolverVistas,
  tonosMarca,
  type OpcionVista,
  type VistaMarca,
} from "@/lib/marketing/vistasRapidas";

/**
 * Vistas rápidas de `/marketing/curvas` (lib/marketing/vistasRapidas.ts): un
 * grupo por marca, sobre la fila de filtros. Cada botón escribe SOLO Categoría
 * de evento; está encendido cuando Categoría coincide exactamente con él, y
 * presionarlo encendido deja Categoría en "Todas".
 *
 * Estilo: tokens de docs/STYLE_DASHBOARD.md (superficie, hairline, tinta) y el
 * acento de cada marca solo como acento. Cada grupo declara sus tonos como
 * variables CSS (`--marca`, `--marca-tinte`, `--marca-tenue`, `--marca-tinta`, `--marca-tinta-clara`)
 * y los estados (hover, encendido) son clases que las leen. El encendido no
 * cambia el peso ni agrega íconos: así ningún botón cambia de ancho al hacer
 * clic y la fila no salta.
 */
export default function VistasRapidas({
  events,
  country,
  seleccion,
  onSelect,
}: {
  events: CurvaEventOption[];
  country: Country;
  /** Selección vigente de Categoría de evento (vacía = "Todas"). */
  seleccion: ReadonlySet<string>;
  /** Escribe Categoría de evento (lista vacía = "Todas"). */
  onSelect: (categorias: string[]) => void;
}) {
  const vistas = useMemo(() => resolverVistas(events, country), [events, country]);
  if (vistas.length === 0) return null;

  const elegir = (o: OpcionVista) =>
    onSelect(opcionActiva(o, seleccion) ? [] : o.categorias);

  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-sans text-xs text-[var(--ink-muted)]">Vistas rápidas</span>
      <div role="group" aria-label="Vistas rápidas" className="flex flex-wrap items-center gap-2">
        {vistas.map((v) => (
          <Marca key={v.marca.key} vista={v} seleccion={seleccion} onElegir={elegir} />
        ))}
      </div>
    </div>
  );
}

function Marca({
  vista,
  seleccion,
  onElegir,
}: {
  vista: VistaMarca;
  seleccion: ReadonlySet<string>;
  onElegir: (o: OpcionVista) => void;
}) {
  const vars = useMemo(() => {
    const t = tonosMarca(vista.marca);
    return {
      "--marca": t.acento,
      "--marca-punto": t.punto,
      "--marca-tinte": t.tinte,
      "--marca-tenue": t.tenue,
      "--marca-tinta": t.tinta,
      "--marca-tinta-clara": t.tintaClara,
    } as CSSProperties;
  }, [vista.marca]);
  const activa = vista.opciones.find((o) => opcionActiva(o, seleccion));
  const punto = (
    <span
      aria-hidden
      className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border-[1.5px] border-[var(--marca)] bg-[var(--marca-punto)]"
    />
  );

  // Marca de categoría fija: el botón es el grupo entero.
  if (vista.marca.tipo === "fija") {
    const o = vista.opciones[0];
    return (
      <button
        type="button"
        onClick={() => onElegir(o)}
        aria-pressed={Boolean(activa)}
        title={o.titulo}
        style={vars}
        className={`inline-flex h-9 items-center gap-2 rounded-lg border px-3 font-sans text-sm transition-colors ${
          activa
            ? "border-[var(--marca)] bg-[var(--marca-tinte)] text-[var(--marca-tinta)]"
            : "border-[var(--divider)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--marca)] hover:bg-[var(--marca-tenue)]"
        }`}
      >
        {punto}
        {o.label}
      </button>
    );
  }

  // Marca por temporada: nombre + un segmento por opción (actual, anterior, ambas).
  return (
    <div
      style={vars}
      className={`inline-flex h-9 items-stretch overflow-hidden rounded-lg border bg-[var(--surface)] transition-colors ${
        activa ? "border-[var(--marca)]" : "border-[var(--divider)] hover:border-[var(--ink-subtle)]"
      }`}
    >
      <span
        className={`flex items-center gap-2 pl-3 pr-2.5 font-sans text-sm font-medium ${
          activa ? "text-[var(--marca-tinta-clara)]" : "text-[var(--ink)]"
        }`}
      >
        {punto}
        {vista.marca.nombre}
      </span>
      {vista.opciones.map((o) => {
        const on = activa?.key === o.key;
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => onElegir(o)}
            aria-pressed={on}
            aria-label={o.titulo}
            title={o.titulo}
            className={`border-l border-[var(--divider)] px-3 font-sans text-sm tabular-nums transition-colors ${
              on
                ? "bg-[var(--marca-tinte)] text-[var(--marca-tinta)]"
                : "text-[var(--ink-muted)] hover:bg-[var(--marca-tenue)] hover:text-[var(--marca-tinta-clara)]"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
