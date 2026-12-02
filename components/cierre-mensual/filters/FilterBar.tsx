"use client";

import { useEffect, useMemo, useState } from "react";
import { Calendar, X } from "lucide-react";
import StandardMultiFilter, {
  type StandardFilterOption,
} from "@/components/filters/StandardMultiFilter";
import FilterConflictNotice from "@/components/filters/FilterConflictNotice";
import MontosNetos from "@/components/MontosNetos";
import VistasRapidas from "@/components/marketing/VistasRapidas";
import AreasRapidas from "@/components/cierre-mensual/filters/AreasRapidas";
import type { EventoCategoria } from "@/lib/marketing/vistasRapidas";
import {
  disponibles,
  enConflicto,
  filtrar,
  opcionesVisibles,
  type Faceta,
} from "@/lib/filters/facetas";
import { normalizarSeleccion } from "@/lib/filters/url";
import { FILTER_DEFINITIONS } from "@/lib/unabase/constants";
import { safeText } from "@/lib/unabase/formatting";
import { parseDateFlexible, pasaFiltroFecha } from "@/lib/unabase/dates";
import { useDateFilter } from "@/components/cierre-mensual/context/DashboardContext";
import type { BusinessRow } from "@/lib/unabase/types";

interface Props {
  rows: BusinessRow[];
  onFilter: (filtered: BusinessRow[]) => void;
}

/**
 * Selección de cada filtro por `name` de FILTER_DEFINITIONS. Una key ausente o
 * un Set vacío = "Todos" (regla de lib/filters/facetas.ts).
 */
type Selections = Record<string, Set<string>>;

/**
 * Jerarquía de un solo sentido: Categoría Evento 2 → Categoría Evento → Evento.
 * Elegir un hijo no le esconde opciones al padre; el resto de los filtros se
 * acotan entre sí en las dos direcciones.
 */
const IGNORA: Record<string, readonly string[]> = {
  categoria: ["categoriaEvento1", "evento"],
  categoriaEvento1: ["evento"],
};

const FACETAS: Faceta<BusinessRow>[] = FILTER_DEFINITIONS.map((def) => ({
  key: def.name,
  valores: (row) => safeText(def.getValue(row)),
  ignora: IGNORA[def.name],
}));

const LABELS: Record<string, string> = Object.fromEntries(
  FILTER_DEFINITIONS.map((def) => [def.name, def.label]),
);

/** Selección vacía compartida (= "Todos"); nadie la muta. */
const EMPTY: Set<string> = new Set();

function normalizeToYMD(dateStr: string): string | null {
  if (!dateStr || dateStr === "Sin dato") return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) {
    const [d, m, y] = dateStr.split("-");
    return `${y}-${m}-${d}`;
  }
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

type BaseOption = { value: string; label: string; date: string };

function buildBaseOptions(rows: BusinessRow[]): Record<string, BaseOption[]> {
  const result: Record<string, BaseOption[]> = {};
  FILTER_DEFINITIONS.forEach((def) => {
    const byValue = new Map<string, BaseOption>();
    rows.forEach((row) => {
      const value = safeText(def.getValue(row));
      const label = safeText(def.getLabel(row));
      if (!byValue.has(value)) byValue.set(value, { value, label, date: row.fecha });
    });
    const opts = Array.from(byValue.values()).sort((a, b) => {
      if (def.name === "evento") {
        const diff = parseDateFlexible(a.date) - parseDateFlexible(b.date);
        if (diff !== 0) return diff;
      }
      return a.label.localeCompare(b.label, "es");
    });
    result[def.name] = opts;
  });
  return result;
}

export default function FilterBar({ rows, onFilter }: Props) {
  const baseOptions = useMemo(() => buildBaseOptions(rows), [rows]);
  const [selections, setSelections] = useState<Selections>({});
  const { dateStart, dateEnd, setDateStart, setDateEnd, selectedYears, setSelectedYears } =
    useDateFilter();

  // Años presentes en los datos (por fecha del negocio: evento → realización →
  // asignación), descendente.
  const years = useMemo(() => {
    const set = new Set<number>();
    rows.forEach((row) => {
      const ymd = normalizeToYMD(row.fecha);
      if (ymd) {
        const y = parseInt(ymd.slice(0, 4), 10);
        if (y >= 2000 && y <= 2100) set.add(y);
      }
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [rows]);

  // Selección múltiple: cada chip entra o sale del conjunto sin tocar el rango
  // de fechas (se combinan). Marcar todos los años equivale a "Todos".
  const toggleYear = (y: number) => {
    setSelectedYears((prev) => {
      const next = new Set(prev);
      if (next.has(y)) next.delete(y);
      else next.add(y);
      return next.size === years.length ? new Set() : next;
    });
  };

  // Eventos para los filtros rápidos de marca (lib/marketing/vistasRapidas.ts):
  // "temporada actual" = la categoría de la familia con el evento más reciente.
  const eventosCategoria = useMemo<EventoCategoria[]>(
    () =>
      rows
        .filter((r) => r.cat1 && r.cat1 !== "Sin dato")
        .map((r) => ({
          categoriaEvento: r.cat1,
          categoriaEvento2: r.cat2,
          fechaEvento: normalizeToYMD(r.fecha) ?? "",
        })),
    [rows],
  );
  const areasConDatos = useMemo(() => new Set(rows.map((r) => r.area_negocio)), [rows]);

  // Valores compatibles de cada filtro con lo elegido en los otros (respeta la
  // jerarquía de IGNORA). Las fechas no acotan las opciones, como antes.
  const available = useMemo(() => disponibles(rows, FACETAS, selections), [rows, selections]);

  // Opciones de cada dropdown: las compatibles + las ya seleccionadas (aunque
  // hayan quedado incompatibles: se ven atenuadas para poder desmarcarlas), en
  // el orden de buildBaseOptions (evento por fecha) y con su label.
  const options = useMemo(() => {
    const result: Record<string, StandardFilterOption[]> = {};
    FILTER_DEFINITIONS.forEach((def) => {
      const base = baseOptions[def.name] ?? [];
      const labels = new Map(base.map((o) => [o.value, o.label]));
      result[def.name] = opcionesVisibles(
        base.map((o) => o.value),
        available[def.name] ?? new Set<string>(),
        selections[def.name],
      ).map((value) => ({ value, label: labels.get(value) ?? value }));
    });
    return result;
  }, [baseOptions, available, selections]);

  const filteredRows = useMemo(() => {
    const byFacets = filtrar(rows, FACETAS, selections);
    if (!dateStart && !dateEnd && selectedYears.size === 0) return byFacets;
    const filtro = { dateStart, dateEnd, years: selectedYears };
    return byFacets.filter((row) => pasaFiltroFecha(normalizeToYMD(row.fecha), filtro));
  }, [rows, selections, dateStart, dateEnd, selectedYears]);

  useEffect(() => {
    onFilter(filteredRows);
  }, [filteredRows, onFilter]);

  // Filtros que chocan entre sí cuando la combinación no deja ningún negocio.
  const conflicts = useMemo(
    () =>
      enConflicto(rows, FACETAS, selections).map((key) => ({
        key,
        label: LABELS[key] ?? key,
      })),
    [rows, selections],
  );

  // Cada filtro escribe solo su propia selección: nunca toca a los demás.
  // Marcar todos sus valores se guarda como "Todos" (normalizarSeleccion).
  const handleChange = (name: string, next: Set<string>) => {
    const lista = normalizarSeleccion(
      next,
      (baseOptions[name] ?? []).map((o) => o.value),
    );
    setSelections((prev) => {
      const out: Selections = { ...prev };
      if (lista.length === 0) delete out[name];
      else out[name] = new Set(lista);
      return out;
    });
  };

  const handleReset = () => {
    setSelections({});
    setDateStart("");
    setDateEnd("");
    setSelectedYears(new Set());
  };

  if (!rows.length) return null;

  const hasDateFilter = Boolean(dateStart || dateEnd);
  const canReset =
    hasDateFilter || selectedYears.size > 0 || Object.values(selections).some((sel) => sel.size > 0);
  return (
    <div className="flex flex-col gap-5">
      {/* Filtros rápidos: atajos de un clic. Cada uno escribe SOLO su filtro
          (Categoría Evento o Área de negocio); presionarlo encendido lo deja en
          "Todos". Eventos y Áreas saltan de línea como bloques enteros. */}
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
        <VistasRapidas
          titulo="Eventos"
          combinar
          events={eventosCategoria}
          country="chile"
          seleccion={selections.categoriaEvento1 ?? EMPTY}
          onSelect={(cats) => handleChange("categoriaEvento1", new Set(cats))}
        />
        <AreasRapidas
          disponibles={areasConDatos}
          seleccion={selections.area ?? EMPTY}
          onSelect={(areas) => handleChange("area", new Set(areas))}
        />
      </div>

      {/* Filtros: columnas iguales para que los desplegables queden alineados. */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {FILTER_DEFINITIONS.map((def) => (
          <StandardMultiFilter
            key={def.name}
            label={def.label}
            options={options[def.name] ?? []}
            available={available[def.name]}
            selected={selections[def.name] ?? EMPTY}
            onChange={(next) => handleChange(def.name, next)}
            className="min-w-0"
          />
        ))}
      </div>

      {/* Periodo a la izquierda; Montos y Limpiar al final de la fila. */}
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
        {years.length > 0 && (
          <div className="flex min-w-0 max-w-full shrink-0 flex-col gap-1.5">
            <span className="inline-flex items-center gap-1.5 font-sans text-xs text-[#666666]">
              Año
              {selectedYears.size > 0 && (
                <span className="h-1.5 w-1.5 rounded-full bg-[#9F99F8]" aria-hidden />
              )}
            </span>
            <div
              role="group"
              aria-label="Año"
              className="inline-flex max-w-full overflow-x-auto rounded-lg border border-[#E5E5E5] bg-white p-0.5 [scrollbar-width:none]"
            >
              {years.map((y) => {
                const active = selectedYears.has(y);
                return (
                  <button
                    key={y}
                    type="button"
                    onClick={() => toggleYear(y)}
                    aria-pressed={active}
                    className={`shrink-0 rounded-md px-3 py-1.5 font-sans text-xs font-medium tabular-nums transition-colors ${
                      active ? "bg-[#F0EFFE] text-[#9F99F8]" : "text-[#666666] hover:text-[#333333]"
                    }`}
                  >
                    {y}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <span
            className="font-sans text-xs text-[#666666]"
            title="Fecha del evento; si el negocio no tiene evento, la de realización en Unabase; si tampoco, la de creación del negocio."
          >
            Fecha del evento
          </span>
          <div className="flex items-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1 transition-colors hover:border-[#333333] focus-within:border-[#9F99F8] focus-within:ring-1 focus-within:ring-[#9F99F8]">
            <Calendar className="h-4 w-4 shrink-0 text-[#666666]" />
            <input
              type="date"
              value={dateStart}
              onChange={(e) => setDateStart(e.target.value)}
              className="border-0 bg-transparent font-sans text-xs text-[#333333] focus:outline-none"
            />
            <span className="font-sans text-xs text-[#999999]">→</span>
            <input
              type="date"
              value={dateEnd}
              onChange={(e) => setDateEnd(e.target.value)}
              className="border-0 bg-transparent font-sans text-xs text-[#333333] focus:outline-none"
            />
            {hasDateFilter && (
              <button
                type="button"
                onClick={() => {
                  setDateStart("");
                  setDateEnd("");
                }}
                className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[#999999] transition-colors hover:bg-[#FAFAFA] hover:text-[#333333]"
                aria-label="Limpiar fechas"
                title="Limpiar fechas"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>
        </div>

        <div className="ml-auto flex items-end gap-3">
          {/* Todo el dashboard va en neto (sin IVA): rótulo fijo, sin switch. */}
          <MontosNetos />

          {/* Vuelve a "Todos" en todo. Solo se ve si hay algún filtro activo. */}
          {canReset && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-sans text-sm text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--ink)]"
            >
              <X className="h-3.5 w-3.5" />
              Limpiar filtros
            </button>
          )}
        </div>
      </div>
      <FilterConflictNotice
        conflicts={conflicts}
        onClear={(key) => handleChange(key, new Set())}
      />
    </div>
  );
}
