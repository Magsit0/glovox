"use client";

import { useCallback, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion } from "motion/react";
import { DashboardProvider, useDashboard, useDataset, useDateFilter } from "@/components/cierre-mensual/context/DashboardContext";
import FilterBar from "@/components/cierre-mensual/filters/FilterBar";
import StandardMultiFilter from "@/components/filters/StandardMultiFilter";
import { opcionesVisibles } from "@/lib/filters/facetas";
import SummaryCards from "@/components/cierre-mensual/panels/SummaryCards";
import AlertsPanel from "@/components/cierre-mensual/panels/AlertsPanel";
import InsightsPanel from "@/components/cierre-mensual/panels/InsightsPanel";
import EstadoCierrePanel from "@/components/cierre-mensual/panels/EstadoCierrePanel";
import SummaryBusinessTable from "@/components/cierre-mensual/panels/SummaryBusinessTable";
import ExpenseTable from "@/components/cierre-mensual/panels/ExpenseTable";
import ExpenseSubcategoryTable from "@/components/cierre-mensual/panels/ExpenseSubcategoryTable";
import NegociosAreaResultChart from "@/components/cierre-mensual/charts/NegociosAreaResultChart";
import NegociosAreaEvolutionChart, {
  type EvolucionAgrupacion,
  type EvolucionVista,
} from "@/components/cierre-mensual/charts/NegociosAreaEvolutionChart";
import NegociosAreaGoalChart from "@/components/cierre-mensual/charts/NegociosAreaGoalChart";
import MonthlyEvolutionChart from "@/components/cierre-mensual/charts/MonthlyEvolutionChart";
import BusinessResultChart, {
  RESULTADO_AGRUPACIONES,
  type ResultadoAgrupacion,
} from "@/components/cierre-mensual/charts/BusinessResultChart";
import CategoryExpenseChart from "@/components/cierre-mensual/charts/CategoryExpenseChart";
import CategoryEvolutionChart from "@/components/cierre-mensual/charts/CategoryEvolutionChart";
import ExpenseMatrix from "@/components/cierre-mensual/charts/ExpenseMatrix";
import ExpenseSubcategoryMatrix from "@/components/cierre-mensual/charts/ExpenseSubcategoryMatrix";
import DashboardSkeleton from "@/components/cierre-mensual/skeleton/DashboardSkeleton";
import MonthlyResultsPanel from "@/components/cierre-mensual/panels/MonthlyResultsPanel";
import FinancieroTab from "@/components/cierre-mensual/financiero/FinancieroTab";
import type { BusinessRow, NegocioRow } from "@/lib/unabase/types";
import { formatNumber } from "@/lib/unabase/formatting";
import { pasaFiltroFecha, type FiltroFecha, fechaDeNegocioRow } from "@/lib/unabase/dates";

type Tab = "negocios" | "resumen" | "gasto" | "financiero";

const TABS: { key: Tab; label: string }[] = [
  { key: "negocios", label: "Resumen por área" },
  { key: "resumen", label: "Resumen ejecutivo" },
  { key: "gasto", label: "Detalle de gasto" },
  { key: "financiero", label: "Análisis financiero" },
];

export function CierreMensualDashboard() {
  return (
    <DashboardProvider>
      <DashboardBody />
    </DashboardProvider>
  );
}

function DashboardBody() {
  const {
    businessRows,
    filteredRows,
    filteredExpenseRows,
    loading,
    error,
    setFilteredRows,
    expenseViewMode,
    setExpenseViewMode,
    selectedExpenseCategory,
    setSelectedExpenseCategory,
    catalogoMode,
    setCatalogoMode,
  } = useDashboard();

  const [activeTab, setActiveTab] = useState<Tab>("negocios");
  const [resultadoAgrupacion, setResultadoAgrupacion] = useState<ResultadoAgrupacion>("negocio");

  const handleFilter = useCallback(
    (filtered: BusinessRow[]) => setFilteredRows(filtered),
    [setFilteredRows],
  );

  const expenseCategoryOptions = useMemo(() => {
    const set = new Set<string>();
    filteredExpenseRows.forEach((r) => {
      if (r.categoriaGasto) set.add(r.categoriaGasto);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
  }, [filteredExpenseRows]);

  if (error) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-4 px-6 py-24">
        <h1 className="font-display text-4xl font-extrabold tracking-tight text-[#333333]">
          Algo salió mal
        </h1>
        <div className="flex w-full items-start gap-3 rounded-lg border border-[#ED75A0] bg-white p-6 shadow-sm">
          <span className="mt-1.5 inline-block h-2 w-2 rounded-full bg-[#ED75A0]" />
          <p className="flex-1 font-sans text-sm text-[#333333]">{error}</p>
        </div>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-[#9F99F8] px-4 py-2 font-sans text-sm font-medium text-white transition-colors hover:bg-[#8780F0]"
        >
          Reintentar
        </button>
      </div>
    );
  }

  const badgeLabel = loading ? "…" : `${formatNumber(filteredRows.length)} negocios`;

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-8 px-4 py-10 sm:px-8">
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-2">
            <Link
              href="/"
              aria-label="Volver al menú principal"
              className="inline-flex w-fit items-center justify-center rounded-full border border-[#E5E5E5] bg-white p-1.5 transition-colors hover:bg-[#FAFAFA]"
            >
              <Image
                src="/glovox_logo_gvx_black.svg"
                alt="Glovox"
                width={18}
                height={18}
              />
            </Link>
            <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight text-[#333333]">
              Cierre mensual
            </h1>
          </div>
        </div>
      </motion.header>

      <MonthlyResultsPanel />

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-sans text-xs text-[#666666]">Filtros</p>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-2.5 py-1 font-sans text-xs font-medium text-[#333333]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#9F99F8]" />
            {badgeLabel}
          </span>
        </div>
        {/* FilterBar queda montado mientras recarga (p. ej. al cambiar
            el catálogo): sus selecciones viven en su estado local y se
            perderían al desmontarse. useDashboardData conserva las filas
            anteriores hasta que llegan las nuevas, así que el skeleton solo
            hace falta en la primera carga. */}
        {businessRows.length > 0 && (
          <FilterBar rows={businessRows} onFilter={handleFilter} />
        )}
        {loading && businessRows.length === 0 && (
          <div className="flex flex-wrap gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-10 w-40 animate-pulse rounded-lg bg-[#F0F0F0]"
              />
            ))}
          </div>
        )}
      </section>

      <nav className="flex flex-wrap items-center gap-0 border-b border-[#E5E5E5]">
        {TABS.map((t) => {
          const isActive = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`-mb-px px-4 py-3 font-sans text-sm transition-colors ${
                isActive
                  ? "border-b-2 border-[#9F99F8] font-medium text-[#333333]"
                  : "border-b-2 border-transparent text-[#666666] hover:text-[#333333]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
        {/* Agrupación de las categorías de gasto (afecta resumen y detalle de
            gasto; mismo esquema que /cierre-negocio, default catálogo oficial). */}
        {activeTab !== "negocios" && (
          <div className="mb-2 ml-auto inline-flex shrink-0 gap-1 rounded-lg border border-[#E5E5E5] bg-white p-0.5">
            {(
              [
                { key: "oficial", label: "Catálogo oficial" },
                { key: "original", label: "Original del negocio" },
              ] as const
            ).map((m) => {
              const active = catalogoMode === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setCatalogoMode(m.key)}
                  aria-pressed={active}
                  className={`rounded-md px-3 py-1 font-sans text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#F0EFFE] text-[#9F99F8]"
                      : "text-[#666666] hover:text-[#333333]"
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>
        )}
      </nav>

      {loading && <DashboardSkeleton />}

      {activeTab === "negocios" && <NegociosTab />}

      {!loading && activeTab === "resumen" && (
        <motion.section
          key="resumen"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="flex flex-col gap-6"
        >
          <AlertsPanel />
          <SummaryCards />
          <EstadoCierrePanel />
          <InsightsPanel />
          <Panel title="Evolución mensual — ingreso y gasto">
            <MonthlyEvolutionChart />
          </Panel>
          <SummaryBusinessTable />
          <Panel
            title={
              RESULTADO_AGRUPACIONES.find((a) => a.key === resultadoAgrupacion)?.titulo ??
              "Resultado por negocio"
            }
            right={
              <div className="inline-flex rounded-lg border border-[#E5E5E5] bg-white p-0.5">
                {RESULTADO_AGRUPACIONES.map((a) => (
                  <button
                    key={a.key}
                    type="button"
                    onClick={() => setResultadoAgrupacion(a.key)}
                    aria-pressed={resultadoAgrupacion === a.key}
                    className={`rounded-md px-3 py-1 font-sans text-xs font-medium transition-colors ${
                      resultadoAgrupacion === a.key
                        ? "bg-[#F0EFFE] text-[#9F99F8]"
                        : "text-[#666666] hover:text-[#333333]"
                    }`}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            }
          >
            <BusinessResultChart agrupacion={resultadoAgrupacion} />
          </Panel>
          <Panel title="Gasto por categoría">
            <CategoryExpenseChart />
          </Panel>
        </motion.section>
      )}

      {!loading && activeTab === "gasto" && (
        <motion.section
          key="gasto"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="flex flex-col gap-6"
        >
          <Panel title="Evolución de gasto por categoría">
            <CategoryEvolutionChart />
          </Panel>
          <Panel
            title="Matriz de gasto por categoría × evento"
            right={
              <div className="inline-flex rounded-lg border border-[#E5E5E5] bg-white p-0.5">
                {(["total", "percapita"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setExpenseViewMode(m)}
                    className={`rounded-md px-3 py-1 font-sans text-xs font-medium transition-colors ${
                      expenseViewMode === m
                        ? "bg-[#F0EFFE] text-[#9F99F8]"
                        : "text-[#666666] hover:text-[#333333]"
                    }`}
                  >
                    {m === "total" ? "Total" : "Per cápita"}
                  </button>
                ))}
              </div>
            }
          >
            <ExpenseMatrix />
          </Panel>
          <ExpenseTable />
          <Panel
            title="Desglose por subcategoría"
            right={
              <label className="flex items-center gap-2 font-sans text-xs text-[#666666]">
                <span>Categoría abierta</span>
                <select
                  value={selectedExpenseCategory ?? ""}
                  onChange={(e) => setSelectedExpenseCategory(e.target.value || null)}
                  className="rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 font-sans text-xs text-[#333333] transition-colors hover:border-[#333333] focus:border-[#9F99F8] focus:outline-none focus:ring-1 focus:ring-[#9F99F8]"
                >
                  <option value="">Elige una categoría</option>
                  {expenseCategoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </label>
            }
          >
            <ExpenseSubcategoryMatrix />
          </Panel>
          <ExpenseSubcategoryTable />
        </motion.section>
      )}

      {!loading && activeTab === "financiero" && <FinancieroTab />}
    </div>
  );
}

function normalizeToYMD(dateStr: string): string | null {
  if (!dateStr || dateStr === "00-00-00" || dateStr === "Sin dato") return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr;
  if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) {
    const [d, m, y] = dateStr.split("-");
    return `${y}-${m}-${d}`;
  }
  const d = new Date(dateStr);
  if (!isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  return null;
}

function applyDateFilter(rows: NegocioRow[], filtro: FiltroFecha): NegocioRow[] {
  if (!filtro.dateStart && !filtro.dateEnd && filtro.years.size === 0) return rows;
  return rows.filter((row) => pasaFiltroFecha(normalizeToYMD(fechaDeNegocioRow(row)), filtro));
}

/**
 * Metas anuales de venta neta por área (por fecha del evento). Cada año puede
 * tener las suyas en `porAnio`; un año sin fila usa `base` (las metas que
 * regían antes del cambio). 2026 rebajadas el 2-dic-2026.
 */
const METAS_AREA: {
  area: string;
  titulo: string;
  base: number;
  porAnio: Record<number, number>;
}[] = [
  {
    area: "PRODUCCION DE EVENTOS PROPIOS",
    titulo: "Producción de eventos propios",
    base: 6_500_000_000,
    porAnio: { 2026: 6_000_000_000 },
  },
  { area: "CORPORATIVOS", titulo: "Corporativos", base: 1_000_000_000, porAnio: { 2026: 650_000_000 } },
  { area: "BTL", titulo: "BTL", base: 1_100_000_000, porAnio: { 2026: 1_100_000_000 } },
  {
    area: "Eventos de Marcas",
    titulo: "Eventos de marca",
    base: 1_000_000_000,
    porAnio: { 2026: 750_000_000 },
  },
];

const metaDe = (m: (typeof METAS_AREA)[number], year: number) => m.porAnio[year] ?? m.base;

/** 6_000_000_000 → "$6.000M". */
const metaEnMillones = (v: number) => `$${Math.round(v / 1_000_000).toLocaleString("es-CL")}M`;

function NegociosTab() {
  const { negociosRows: rows, negociosLoading: loading, negociosError: error } = useDataset();
  const { dateStart, dateEnd, selectedYears } = useDateFilter();
  const [selectedAreas, setSelectedAreas] = useState<Set<string>>(new Set());
  const [evolutionGroupBy, setEvolutionGroupBy] = useState<EvolucionAgrupacion>("month");
  const [evolutionVista, setEvolutionVista] = useState<EvolucionVista>("columnas");
  const [metaYearPick, setMetaYearPick] = useState<number | null>(null);

  // Las metas son anuales: siguen a los chips de Año (sin chips, el año en
  // curso). Con varios años elegidos se alterna entre ellos; abre en el más
  // reciente.
  const metaYears = useMemo(
    () =>
      selectedYears.size > 0
        ? Array.from(selectedYears).sort((a, b) => b - a)
        : [new Date().getFullYear()],
    [selectedYears],
  );
  const metaYear =
    metaYearPick !== null && metaYears.includes(metaYearPick) ? metaYearPick : metaYears[0];

  const filteredRows = useMemo(
    () => applyDateFilter(rows, { dateStart, dateEnd, years: selectedYears }),
    [rows, dateStart, dateEnd, selectedYears],
  );

  // Áreas con negocios en el rango de fechas. Vacío = todas las áreas.
  const availableAreas = useMemo(() => {
    const set = new Set<string>();
    filteredRows.forEach((r) => { if (r.area_negocio) set.add(r.area_negocio); });
    return set;
  }, [filteredRows]);

  // Las áreas del rango + las ya elegidas que el rango dejó sin datos (se ven
  // atenuadas para poder desmarcarlas).
  const areaOptions = useMemo(
    () =>
      opcionesVisibles(
        Array.from(availableAreas).sort((a, b) => a.localeCompare(b, "es")),
        availableAreas,
        selectedAreas,
      ).map((v) => ({ value: v, label: v })),
    [availableAreas, selectedAreas],
  );

  const chartRows = useMemo(
    () => selectedAreas.size === 0
      ? filteredRows
      : filteredRows.filter((r) => selectedAreas.has(r.area_negocio)),
    [filteredRows, selectedAreas],
  );

  if (error) {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-[#ED75A0] bg-white p-6 shadow-sm">
        <span className="mt-1.5 inline-block h-2 w-2 rounded-full bg-[#ED75A0]" />
        <p className="flex-1 font-sans text-sm text-[#333333]">{error}</p>
      </div>
    );
  }

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <motion.section
      key="negocios"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-wrap gap-3">
        <StandardMultiFilter
          label="Área de negocio"
          options={areaOptions}
          available={availableAreas}
          selected={selectedAreas}
          onChange={setSelectedAreas}
        />
      </div>
      <Panel title="Resultado por área de negocio">
        <NegociosAreaResultChart rows={chartRows} />
      </Panel>
      <Panel
        title="Evolución de ingresos por área"
        right={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#E5E5E5] bg-white p-0.5">
              {(["columnas", "area"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setEvolutionVista(v)}
                  className={`rounded-md px-3 py-1 font-sans text-xs font-medium transition-colors ${
                    evolutionVista === v
                      ? "bg-[#F0EFFE] text-[#9F99F8]"
                      : "text-[#666666] hover:text-[#333333]"
                  }`}
                >
                  {v === "columnas" ? "Columnas" : "Área"}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-lg border border-[#E5E5E5] bg-white p-0.5">
              {(["month", "year", "season"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setEvolutionGroupBy(m)}
                  className={`rounded-md px-3 py-1 font-sans text-xs font-medium transition-colors ${
                    evolutionGroupBy === m
                      ? "bg-[#F0EFFE] text-[#9F99F8]"
                      : "text-[#666666] hover:text-[#333333]"
                  }`}
                >
                  {m === "month" ? "Por mes" : m === "year" ? "Por año" : "Por temporada"}
                </button>
              ))}
            </div>
          </div>
        }
      >
        <NegociosAreaEvolutionChart
          rows={chartRows}
          groupBy={evolutionGroupBy}
          vista={evolutionVista}
        />
      </Panel>
      <div className="flex flex-col gap-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-xl font-extrabold tracking-tight text-[#333333]">
            Metas {metaYear}
          </h2>
          {metaYears.length > 1 && (
            <div className="inline-flex rounded-lg border border-[#E5E5E5] bg-white p-0.5">
              {metaYears.map((y) => (
                <button
                  key={y}
                  type="button"
                  onClick={() => setMetaYearPick(y)}
                  aria-pressed={metaYear === y}
                  className={`rounded-md px-3 py-1 font-sans text-xs font-medium tabular-nums transition-colors ${
                    metaYear === y
                      ? "bg-[#F0EFFE] text-[#9F99F8]"
                      : "text-[#666666] hover:text-[#333333]"
                  }`}
                >
                  {y}
                </button>
              ))}
            </div>
          )}
        </header>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {METAS_AREA.map((m) => {
            const meta = metaDe(m, metaYear);
            return (
              <Panel key={m.area} title={`${m.titulo} — meta ${metaEnMillones(meta)}`}>
                <NegociosAreaGoalChart
                  rows={filteredRows}
                  area={m.area}
                  meta={meta}
                  year={metaYear}
                />
              </Panel>
            );
          })}
        </div>
      </div>
    </motion.section>
  );
}

function Panel({
  title,
  children,
  right,
}: {
  title: string;
  children: React.ReactNode;
  right?: React.ReactNode;
}) {
  return (
    <article className="flex flex-col gap-6 rounded-lg border border-[#E5E5E5] bg-white p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold tracking-tight text-[#333333]">
          {title}
        </h2>
        {right}
      </header>
      {children}
    </article>
  );
}
