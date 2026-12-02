"use client";

import { Fragment, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  ChevronRight,
  Copy,
  Download,
  Inbox,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ChartTooltip } from "@/components/cierre-mensual/charts/ChartTooltip";
import {
  axisTick,
  gridProps,
  legendProps,
  seriesColor,
  SURFACE,
} from "@/lib/chart-colors";
import type {
  FreesCategoryNode,
  FreesCelebData,
  FreesCelebEvolutionRow,
  FreesCelebRow,
  FreesDashboardData,
  FreesEventOption,
  FreesGeneroCategory,
  FreesGeneroData,
  FreesGeneroKpis,
  FreesGroupRow,
  FreesIngresoRow,
  FreesInvitadoRow,
  FreesKpis,
} from "@/lib/queries/frees";
import { FreesEventSelect } from "./FreesEventSelect";
import StandardMultiFilter from "@/components/filters/StandardMultiFilter";
import FilterConflictNotice from "@/components/filters/FilterConflictNotice";
import {
  disponibles,
  enConflicto,
  opcionesVisibles,
  type Faceta,
} from "@/lib/filters/facetas";
import {
  leerSeleccion,
  normalizarSeleccion,
  reemplazarSeleccion,
} from "@/lib/filters/url";
import { downloadCsv } from "@/components/proveedor/csv";

const numberFormatter = new Intl.NumberFormat("es-CL");
const percentFormatter = new Intl.NumberFormat("es-CL", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function formatNumber(v: number): string {
  return numberFormatter.format(v);
}
function formatPercent(v: number): string {
  return percentFormatter.format(v);
}

type Tab = "ticketType" | "categoria" | "genero" | "invitados" | "celebrities";

const GENERO_COLORS: Record<string, string> = {
  Hombre: "#9F99F8",
  Mujer: "#ED75A0",
  "Sin clasificar": "#999999",
};

const TABS: { key: Tab; label: string; description: string }[] = [
  {
    key: "ticketType",
    label: "Tipo de ticket",
    description: "Distribución por ticketType en cortesías entregadas.",
  },
  {
    key: "categoria",
    label: "Categoría · Recipient",
    description: "Categoría declarada en la cortesía con sus recipients.",
  },
  {
    key: "genero",
    label: "Detalle por categoría",
    description:
      "Distribución por género, hora de ingreso y detalle por categoría/recipient.",
  },
  {
    key: "invitados",
    label: "Invitados",
    description: "Lista nominal de invitados y quién los invitó.",
  },
  {
    key: "celebrities",
    label: "Celebrities",
    description:
      "Asistencia del grupo Celebrities: quiénes tuvieron ticket y a qué hora llegaron.",
  },
];

export function FreesDashboard({
  data,
  events,
  selectedEvent,
}: {
  data: FreesDashboardData;
  events: FreesEventOption[];
  selectedEvent: string;
}) {
  const [tab, setTab] = useState<Tab>("ticketType");

  const categoriaRows = useMemo<FreesGroupRow[]>(
    () =>
      data.byCategory.map((c) => ({
        label: c.label,
        total: c.total,
        canjeadas: c.canjeadas,
        tasaCanje: c.tasaCanje,
      })),
    [data.byCategory],
  );

  const activeRows = useMemo<FreesGroupRow[]>(() => {
    switch (tab) {
      case "ticketType":
        return data.byTicketType;
      case "categoria":
        return categoriaRows;
      case "genero":
      case "invitados":
      case "celebrities":
        return [];
    }
  }, [tab, data.byTicketType, categoriaRows]);

  const activeMeta = TABS.find((t) => t.key === tab)!;

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-8 px-4 py-10 sm:px-8">
      <motion.header
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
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
            <p className="font-sans text-xs text-[#666666]">Glovox · Cortesías</p>
            <h1 className="font-display text-3xl font-bold tracking-tight text-[#333333]">
              Free&apos;s
            </h1>
            <p className="max-w-2xl font-sans text-sm text-[#666666]">
              Análisis de cortesías entregadas por evento. Se recomienda escoger
              un evento en el filtro de la derecha.
            </p>
          </div>
          <div className="flex flex-col items-end gap-3">
            <FreesEventSelect events={events} selected={selectedEvent} />
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-2.5 py-1 font-sans text-xs font-medium text-[#333333]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#9F99F8]" />
              {formatNumber(data.kpis.totalCortesias)} cortesías
            </span>
          </div>
        </div>
      </motion.header>

      <KpiSection kpis={data.kpis} />

      <nav className="flex flex-wrap gap-0 border-b border-[#E5E5E5]">
        {TABS.map((t) => {
          const isActive = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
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
      </nav>

      <motion.section
        key={tab}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className="grid grid-cols-1 gap-6 lg:grid-cols-12"
      >
        {tab === "genero" ? (
          <GeneroSection
            data={data.byGenero}
            ingresoRows={data.ingresoRows}
            invitados={data.invitados}
            eventoId={selectedEvent}
          />
        ) : tab === "invitados" ? (
          <InvitadosSection rows={data.invitados} eventoId={selectedEvent} />
        ) : tab === "celebrities" ? (
          <CelebritiesSection
            data={data.celebrities}
            eventoId={selectedEvent}
          />
        ) : (
          <>
            <Panel
              className={tab === "ticketType" ? "lg:col-span-8" : "lg:col-span-12"}
              title={`Cortesías por ${activeMeta.label.toLowerCase()}`}
              subtitle={activeMeta.description}
            >
              <GroupBarChart rows={activeRows} />
            </Panel>
            {tab === "ticketType" && (
              <Panel
                className="lg:col-span-4"
                title="Cortesías por tipo de link"
                subtitle="Distribución por linkType declarado en la cortesía."
              >
                <GroupDonutChart rows={data.byLinkType} />
              </Panel>
            )}
            <Panel
              className="lg:col-span-12"
              title="Detalle"
              subtitle={
                tab === "categoria"
                  ? "Total entregadas, canjeadas vía ticket y tasa de canje. Expande una categoría para ver sus recipients."
                  : "Total entregadas, canjeadas vía ticket y tasa de canje."
              }
            >
              {tab === "categoria" ? (
                <CategoryTable nodes={data.byCategory} />
              ) : (
                <GroupTable rows={activeRows} />
              )}
            </Panel>
          </>
        )}
      </motion.section>
    </div>
  );
}

function KpiSection({ kpis }: { kpis: FreesKpis }) {
  const porAsignar = Math.max(
    0,
    kpis.totalCortesias - kpis.cortesiasConRecipient,
  );
  const tasaOtorgamiento =
    kpis.totalCortesias > 0
      ? kpis.cortesiasConRecipient / kpis.totalCortesias
      : 0;
  const noCanjeadasOtorgadas = Math.max(
    0,
    kpis.cortesiasConRecipient - kpis.totalCanjeadas,
  );
  const canjeadasSinValidar = Math.max(
    0,
    kpis.totalCanjeadas - kpis.totalValidadas,
  );

  return (
    // Embudo simétrico desde lg: arriba las 4 cantidades, abajo cada tasa
    // centrada entre las dos cantidades que compara (grilla de 8 columnas).
    <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-8">
      <KpiCard
        className="lg:col-span-2 lg:col-start-1 lg:row-start-1"
        label="Cortesías emitidas"
        value={formatNumber(kpis.totalCortesias)}
        sub={`${formatNumber(kpis.ticketTypesUnicos)} tipos de ticket distintos`}
      />
      <KpiCard
        className="lg:col-span-2 lg:col-start-2 lg:row-start-2"
        label="Tasa de otorgamiento"
        value={formatPercent(tasaOtorgamiento)}
        sub={`${formatNumber(kpis.cortesiasConRecipient)} de ${formatNumber(kpis.totalCortesias)}`}
        delta={tasaOtorgamiento >= 0.5 ? "positive" : "negative"}
      />
      <KpiCard
        className="lg:col-span-2 lg:col-start-3 lg:row-start-1"
        label="Cortesías asignadas"
        value={formatNumber(kpis.cortesiasConRecipient)}
        sub={`${formatNumber(porAsignar)} por asignar`}
      />
      <KpiCard
        className="lg:col-span-2 lg:col-start-4 lg:row-start-2"
        label="Tasa de canje"
        value={formatPercent(kpis.tasaCanje)}
        sub={`${formatNumber(kpis.totalCanjeadas)} de ${formatNumber(kpis.cortesiasConRecipient)}`}
        delta={kpis.tasaCanje >= 0.5 ? "positive" : "negative"}
      />
      <KpiCard
        className="lg:col-span-2 lg:col-start-5 lg:row-start-1"
        label="Cortesías canjeadas"
        value={formatNumber(kpis.totalCanjeadas)}
        sub={`${formatNumber(noCanjeadasOtorgadas)} aún sin canjear`}
        delta="positive"
      />
      <KpiCard
        className="lg:col-span-2 lg:col-start-6 lg:row-start-2"
        label="Tasa de asistencia"
        value={formatPercent(kpis.tasaAsistencia)}
        sub={`${formatNumber(kpis.totalValidadas)} de ${formatNumber(kpis.totalCanjeadas)}`}
        delta={kpis.tasaAsistencia >= 0.5 ? "positive" : "negative"}
      />
      <KpiCard
        className="lg:col-span-2 lg:col-start-7 lg:row-start-1"
        label="Cortesías validadas"
        value={formatNumber(kpis.totalValidadas)}
        sub={`${formatNumber(canjeadasSinValidar)} no asistieron`}
        delta="positive"
      />
    </section>
  );
}

function KpiCard({
  label,
  value,
  sub,
  delta,
  className = "",
}: {
  label: string;
  value: string;
  sub: string;
  delta?: "positive" | "negative" | "neutral";
  /** Ubicación en la grilla del padre. */
  className?: string;
}) {
  const dotBg =
    delta === "positive"
      ? "bg-[#B1D750]"
      : delta === "negative"
        ? "bg-[#ED75A0]"
        : "bg-[#999999]";
  return (
    <article
      className={`flex flex-col gap-2 rounded-lg border border-[#E5E5E5] bg-white p-6 ${className}`}
    >
      <div className="font-sans text-xs text-[#666666]">{label}</div>
      <div className="mt-2 truncate font-display text-4xl font-bold leading-none tracking-tight text-[#333333]">
        {value}
      </div>
      <div className="mt-3 flex items-center gap-2">
        {delta && <span className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${dotBg}`} />}
        <span className="truncate font-sans text-xs text-[#666666]">{sub}</span>
      </div>
    </article>
  );
}

function Panel({
  title,
  subtitle,
  actions,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <article
      className={`flex flex-col gap-6 rounded-lg border border-[#E5E5E5] bg-white p-6 ${className}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-lg font-bold tracking-tight text-[#333333]">
            {title}
          </h2>
          {subtitle && <p className="font-sans text-sm text-[#666666]">{subtitle}</p>}
        </div>
        {actions}
      </header>
      {children}
    </article>
  );
}

function GroupBarChart({ rows }: { rows: FreesGroupRow[] }) {
  const data = useMemo(() => rows.slice(0, 12), [rows]);

  if (!data.length) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
        <Inbox className="h-6 w-6" />
        Sin datos
      </div>
    );
  }

  const height = Math.max(320, data.length * 38 + 40);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 8, right: 24, left: 8, bottom: 8 }}
        barCategoryGap="30%"
      >
        <CartesianGrid {...gridProps} vertical horizontal={false} />
        <XAxis
          type="number"
          tick={axisTick}
          axisLine={{ stroke: SURFACE.divider }}
          tickLine={false}
          tickFormatter={(v: number) => formatNumber(v)}
        />
        <YAxis
          type="category"
          dataKey="label"
          tick={axisTick}
          axisLine={{ stroke: SURFACE.divider }}
          tickLine={false}
          width={220}
          interval={0}
        />
        <Tooltip
          cursor={{ fill: SURFACE.canvas }}
          content={({ active, label, payload }) => {
            const p = payload?.[0];
            if (!p) return <ChartTooltip active={false} items={[]} />;
            const row = p.payload as FreesGroupRow;
            return (
              <ChartTooltip
                active={active}
                label={String(label)}
                items={[
                  {
                    name: "Total emitidas",
                    color: String(p.payload?.fill ?? p.color),
                    formatted: formatNumber(row.total),
                  },
                  {
                    name: "Canjeadas",
                    color: "#B1D750",
                    formatted: formatNumber(row.canjeadas),
                  },
                  {
                    name: "Tasa de canje",
                    color: "#999999",
                    formatted: formatPercent(row.tasaCanje),
                  },
                ]}
              />
            );
          }}
        />
        <Bar
          dataKey="total"
          radius={[0, 4, 4, 0]}
          isAnimationActive
          animationDuration={400}
          animationEasing="ease-out"
        >
          {data.map((_, i) => (
            <Cell key={i} fill={seriesColor(i)} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

function GroupDonutChart({ rows }: { rows: FreesGroupRow[] }) {
  const data = useMemo(() => {
    if (!rows.length) return [];
    const top = rows.slice(0, 6);
    const rest = rows.slice(6);
    const restTotal = rest.reduce((s, r) => s + r.total, 0);
    const result = top.map((r) => ({ name: r.label, value: r.total }));
    if (restTotal > 0) result.push({ name: "Otros", value: restTotal });
    return result;
  }, [rows]);

  const total = data.reduce((s, d) => s + d.value, 0);

  if (!data.length) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
        <Inbox className="h-6 w-6" />
        Sin datos
      </div>
    );
  }

  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={280}>
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="60%"
            outerRadius="90%"
            paddingAngle={1}
            stroke="none"
            isAnimationActive
            animationDuration={400}
            animationEasing="ease-out"
          >
            {data.map((_, i) => (
              <Cell key={i} fill={seriesColor(i)} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) => (
              <ChartTooltip
                active={active}
                items={(payload ?? []).map((p) => ({
                  name: String(p.name),
                  color: p.payload?.fill,
                  formatted: `${formatNumber(Number(p.value))} cortesías`,
                }))}
              />
            )}
          />
          <Legend {...legendProps} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center -translate-y-6">
        <span className="font-display text-3xl font-bold leading-none tracking-tight text-[#333333]">
          {formatNumber(total)}
        </span>
        <span className="mt-1 font-sans text-xs text-[#666666]">cortesías</span>
      </div>
    </div>
  );
}

function GroupTable({ rows }: { rows: FreesGroupRow[] }) {
  if (!rows.length) {
    return (
      <div className="flex h-32 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
        <Inbox className="h-6 w-6" />
        Sin datos
      </div>
    );
  }

  const grandTotal = rows.reduce((s, r) => s + r.total, 0);
  const grandEmitidas = rows.reduce(
    (s, r) => s + (r.emitidas ?? r.total),
    0,
  );
  const grandCanjeadas = rows.reduce((s, r) => s + r.canjeadas, 0);
  const avgTasaOtorgamiento =
    rows.reduce((s, r) => {
      const emi = r.emitidas ?? r.total;
      return s + (emi ? r.total / emi : 0);
    }, 0) / rows.length;
  const avgTasaCanje =
    rows.reduce((s, r) => s + r.tasaCanje, 0) / rows.length;

  return (
    <div className="overflow-hidden rounded-lg border border-[#E5E5E5]">
      <div className="max-h-[480px] overflow-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
              <Th>Etiqueta</Th>
              <Th align="right">Cortesías emitidas</Th>
              <Th align="right">Total</Th>
              <Th align="right">Tasa de otorgamiento</Th>
              <Th align="right">Canjeadas</Th>
              <Th align="right">Tasa de canje</Th>
              <Th align="right">% Otorgadas</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const share = grandTotal ? row.total / grandTotal : 0;
              const emitidas = row.emitidas ?? row.total;
              const tasaOtorgamiento = emitidas ? row.total / emitidas : 0;
              return (
                <tr
                  key={row.label}
                  className="border-b border-[#E5E5E5] transition-colors duration-150 hover:bg-[#FAFAFA]"
                >
                  <td className="px-4 py-3 font-sans text-sm text-[#333333]">{row.label}</td>
                  <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#333333]">
                    {formatNumber(emitidas)}
                  </td>
                  <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#333333]">
                    {formatNumber(row.total)}
                  </td>
                  <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#666666]">
                    {formatPercent(tasaOtorgamiento)}
                  </td>
                  <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#333333]">
                    {formatNumber(row.canjeadas)}
                  </td>
                  <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#666666]">
                    {formatPercent(row.tasaCanje)}
                  </td>
                  <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#666666]">
                    {formatPercent(share)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[#E5E5E5] bg-[#FAFAFA]">
              <td className="px-4 py-3 font-sans text-sm font-medium text-[#333333]">
                Total
              </td>
              <td className="px-4 py-3 text-right font-sans text-sm font-medium tabular-nums text-[#333333]">
                {formatNumber(grandEmitidas)}
              </td>
              <td className="px-4 py-3 text-right font-sans text-sm font-medium tabular-nums text-[#333333]">
                {formatNumber(grandTotal)}
              </td>
              <td className="px-4 py-3 text-right font-sans text-sm font-medium tabular-nums text-[#666666]">
                {formatPercent(avgTasaOtorgamiento)}
              </td>
              <td className="px-4 py-3 text-right font-sans text-sm font-medium tabular-nums text-[#333333]">
                {formatNumber(grandCanjeadas)}
              </td>
              <td className="px-4 py-3 text-right font-sans text-sm font-medium tabular-nums text-[#666666]">
                {formatPercent(avgTasaCanje)}
              </td>
              <td className="px-4 py-3 text-right font-sans text-sm font-medium tabular-nums text-[#666666]">
                {formatPercent(1)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

function CategoryTable({ nodes }: { nodes: FreesCategoryNode[] }) {
  const [expandedCat, setExpandedCat] = useState<Set<string>>(new Set());

  if (!nodes.length) {
    return (
      <div className="flex h-32 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
        <Inbox className="h-6 w-6" />
        Sin datos
      </div>
    );
  }

  const grandTotal = nodes.reduce((s, n) => s + n.total, 0);

  function toggleCat(label: string) {
    setExpandedCat((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  return (
    <div className="overflow-hidden rounded-lg border border-[#E5E5E5]">
      <div className="max-h-[560px] overflow-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
              <Th>Categoría · Recipient</Th>
              <Th align="right">Total</Th>
              <Th align="right">Canjeadas</Th>
              <Th align="right">Tasa</Th>
              <Th align="right">Participación</Th>
            </tr>
          </thead>
          <tbody>
            {nodes.map((cat) => {
              const catOpen = expandedCat.has(cat.label);
              const catShare = grandTotal ? cat.total / grandTotal : 0;
              const catHasRecipients = cat.recipients.length > 0;
              return (
                <Fragment key={`cat-${cat.label}`}>
                  <tr
                    className={`border-b border-[#E5E5E5] transition-colors duration-150 ${
                      catHasRecipients ? "cursor-pointer hover:bg-[#FAFAFA]" : ""
                    }`}
                    onClick={() => catHasRecipients && toggleCat(cat.label)}
                    aria-expanded={catHasRecipients ? catOpen : undefined}
                  >
                    <td className="px-4 py-3 font-sans text-sm font-medium text-[#333333]">
                      <span className="inline-flex items-center gap-2">
                        {catHasRecipients ? (
                          <ChevronRight
                            className={`h-3.5 w-3.5 text-[#999999] transition-transform duration-150 ${
                              catOpen ? "rotate-90" : ""
                            }`}
                          />
                        ) : (
                          <span className="inline-block h-3.5 w-3.5" />
                        )}
                        <span>{cat.label}</span>
                        {catHasRecipients && (
                          <span className="font-sans text-xs text-[#999999]">
                            · {formatNumber(cat.recipients.length)}{" "}
                            {cat.recipients.length === 1
                              ? "recipient"
                              : "recipients"}
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-sans text-sm font-medium tabular-nums text-[#333333]">
                      {formatNumber(cat.total)}
                    </td>
                    <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#333333]">
                      {formatNumber(cat.canjeadas)}
                    </td>
                    <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#666666]">
                      {formatPercent(cat.tasaCanje)}
                    </td>
                    <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#666666]">
                      {formatPercent(catShare)}
                    </td>
                  </tr>
                  {catOpen &&
                    cat.recipients.map((r) => {
                      const rShare = cat.total ? r.total / cat.total : 0;
                      return (
                        <tr
                          key={`rec-${cat.label}-${r.label}`}
                          className="border-b border-[#E5E5E5] bg-[#FAFAFA]/60 transition-colors duration-150"
                        >
                          <td className="px-4 py-2.5 font-sans text-sm text-[#666666]">
                            <span className="inline-flex items-center gap-2 pl-6">
                              <span className="h-1 w-1 rounded-full bg-[#9F99F8]" />
                              <span>{r.label}</span>
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-right font-sans text-sm tabular-nums text-[#333333]">
                            {formatNumber(r.total)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-sans text-sm tabular-nums text-[#333333]">
                            {formatNumber(r.canjeadas)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-sans text-sm tabular-nums text-[#666666]">
                            {formatPercent(r.tasaCanje)}
                          </td>
                          <td className="px-4 py-2.5 text-right font-sans text-sm tabular-nums text-[#999999]">
                            {formatPercent(rShare)}
                          </td>
                        </tr>
                      );
                    })}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function matchesSelection(selection: Set<string>, value: string): boolean {
  return selection.size === 0 || selection.has(value);
}

function recipientKey(category: string, recipient: string): string {
  return `${category}::${recipient}`;
}

/** Par categoría → recipient del árbol de género: la base del encadenamiento. */
type GeneroPar = { category: string; recipient: string | null };

/**
 * Facetas de la pestaña Género (regla de lib/filters/facetas.ts). Jerarquía de
 * un solo sentido: Categoría acota las opciones de Recipient, pero elegir un
 * recipient no le esconde categorías (`ignora`), igual que antes.
 */
const GENERO_FACETAS: Faceta<GeneroPar>[] = [
  { key: "category", valores: (p) => p.category, ignora: ["recipient"] },
  { key: "recipient", valores: (p) => p.recipient },
];

const GENERO_FACETA_LABELS: Record<string, string> = {
  category: "Categoría",
  recipient: "Recipient",
};

const GENERO_VALORES = ["Hombre", "Mujer", "Sin clasificar"] as const;

/** Param de URL de cada filtro de la pestaña Género. */
const GENERO_PARAMS = {
  category: "categoria",
  recipient: "recipient",
  genero: "genero",
} as const;
type GeneroFiltroKey = keyof typeof GENERO_PARAMS;

/**
 * Refleja un filtro de la pestaña Género en la URL sin ir al servidor. Filtra
 * datos ya cargados: navegar (useQueryFiltros/router.push) solo volvería a
 * correr las consultas de BigQuery de la page en cada clic. Arma sobre
 * window.location.search, que replaceState actualiza al instante, así varios
 * cambios seguidos ("Limpiar filtros" escribe tres) se suman y cada uno toca
 * solo su param. Next sincroniza useSearchParams con replaceState, y
 * FreesEventSelect copia esos params al cambiar de evento.
 */
function escribirFiltroGenero(key: GeneroFiltroKey, sel: readonly string[]) {
  const qs = reemplazarSeleccion(window.location.search, GENERO_PARAMS[key], sel);
  window.history.replaceState(null, "", qs ? `?${qs}` : window.location.pathname);
}

function GeneroSection({
  data,
  ingresoRows,
  invitados,
  eventoId,
}: {
  data: FreesGeneroData;
  ingresoRows: FreesIngresoRow[];
  invitados: FreesInvitadoRow[];
  eventoId: string;
}) {
  const hasEventoFilter = Boolean(eventoId);
  // Los tres filtros parten de la URL (?categoria=…&recipient=…&genero=…) y se
  // escriben ahí. Así cambiar el Evento, que remonta el dashboard (<Suspense
  // key> en app/frees/page.tsx), o salir y volver a la pestaña no los borra
  // (regla 2). Lo que no exista en el evento nuevo queda visible y atenuado, y
  // el aviso de conflicto ofrece limpiarlo.
  const searchParams = useSearchParams();
  const [categoryFilter, setCategoryFilter] = useState<Set<string>>(() =>
    leerSeleccion(searchParams, GENERO_PARAMS.category),
  );
  const [recipientFilter, setRecipientFilter] = useState<Set<string>>(() =>
    leerSeleccion(searchParams, GENERO_PARAMS.recipient),
  );
  const [generoFilter, setGeneroFilter] = useState<Set<string>>(() =>
    leerSeleccion(searchParams, GENERO_PARAMS.genero),
  );

  const categoryOptions = useMemo(
    () =>
      data.byCategory
        .map((c) => c.label)
        .sort((a, b) => a.localeCompare(b, "es")),
    [data.byCategory],
  );

  const pares = useMemo<GeneroPar[]>(
    () =>
      data.byCategory.flatMap<GeneroPar>((c) =>
        c.recipients.length
          ? c.recipients.map((r) => ({ category: c.label, recipient: r.label }))
          : [{ category: c.label, recipient: null }],
      ),
    [data.byCategory],
  );

  const allRecipients = useMemo(() => {
    const set = new Set<string>();
    for (const p of pares) if (p.recipient) set.add(p.recipient);
    return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
  }, [pares]);

  // Selección cruda de cada filtro: el encadenamiento acota las OPCIONES, nunca
  // la selección. Un recipient que no calza con la categoría elegida sigue
  // seleccionado (atenuado en su dropdown) y la combinación muestra el aviso de
  // conflicto en vez de ampliarse en silencio a "Todos".
  const seleccion = useMemo(
    () => ({ category: categoryFilter, recipient: recipientFilter }),
    [categoryFilter, recipientFilter],
  );

  const disp = useMemo(
    () => disponibles(pares, GENERO_FACETAS, seleccion),
    [pares, seleccion],
  );

  const categoryVisible = useMemo(
    () => opcionesVisibles(categoryOptions, disp.category, categoryFilter),
    [categoryOptions, disp, categoryFilter],
  );

  const recipientOptions = useMemo(
    () => opcionesVisibles(allRecipients, disp.recipient, recipientFilter),
    [allRecipients, disp, recipientFilter],
  );

  const conflicts = useMemo(
    () =>
      enConflicto(pares, GENERO_FACETAS, seleccion).map((key) => ({
        key,
        label: GENERO_FACETA_LABELS[key] ?? key,
      })),
    [pares, seleccion],
  );

  // Cada filtro escribe solo su propia selección (estado + su param). Marcar
  // todo su universo se guarda como "Todos" (normalizarSeleccion).
  function aplicarFiltro(key: GeneroFiltroKey, sel: string[]) {
    const next = new Set(sel);
    if (key === "category") setCategoryFilter(next);
    else if (key === "recipient") setRecipientFilter(next);
    else setGeneroFilter(next);
    escribirFiltroGenero(key, sel);
  }
  function handleCategoryChange(next: Set<string>) {
    aplicarFiltro("category", normalizarSeleccion(next, categoryOptions));
  }
  function handleRecipientChange(next: Set<string>) {
    aplicarFiltro("recipient", normalizarSeleccion(next, allRecipients));
  }
  function handleGeneroChange(next: Set<string>) {
    aplicarFiltro("genero", normalizarSeleccion(next, GENERO_VALORES));
  }
  function handleClearConflict(key: string) {
    if (key === "category" || key === "recipient") aplicarFiltro(key, []);
  }

  const hasNonGenderFilter = categoryFilter.size > 0 || recipientFilter.size > 0;

  const filteredCategories = useMemo<FreesGeneroCategory[]>(() => {
    let cats = data.byCategory;
    if (categoryFilter.size > 0) {
      cats = cats.filter((c) => categoryFilter.has(c.label));
    }
    if (recipientFilter.size === 0) return cats;

    return cats
      .map((cat) => {
        const recipients = cat.recipients.filter((r) =>
          recipientFilter.has(r.label),
        );
        if (!recipients.length) return null;
        const totals = recipients.reduce(
          (acc, r) => {
            acc.total += r.total;
            acc.hombres += r.hombres;
            acc.mujeres += r.mujeres;
            acc.sinClasificar += r.sinClasificar;
            return acc;
          },
          { total: 0, hombres: 0, mujeres: 0, sinClasificar: 0 },
        );
        const denom = totals.hombres + totals.mujeres;
        return {
          label: cat.label,
          total: totals.total,
          hombres: totals.hombres,
          mujeres: totals.mujeres,
          sinClasificar: totals.sinClasificar,
          pctMujeres: denom ? totals.mujeres / denom : 0,
          recipients,
        } satisfies FreesGeneroCategory;
      })
      .filter((c): c is FreesGeneroCategory => c !== null);
  }, [data.byCategory, categoryFilter, recipientFilter]);

  const filteredDonutTotals = useMemo(() => {
    let h = 0;
    let m = 0;
    let sc = 0;
    for (const c of filteredCategories) {
      h += c.hombres;
      m += c.mujeres;
      sc += c.sinClasificar;
    }
    return { h, m, sc };
  }, [filteredCategories]);

  // Mismo cálculo que fetchGeneroTree, pero sobre categorías/recipients
  // filtrados: sin filtro coincide con data.kpis.
  const filteredKpis = useMemo<FreesGeneroKpis>(() => {
    const { h, m, sc } = filteredDonutTotals;
    const clasificable = h + m;
    const all = clasificable + sc;
    return {
      totalHombres: h,
      totalMujeres: m,
      totalSinClasificar: sc,
      pctClasificable: all ? clasificable / all : 0,
      pctMujeres: clasificable ? m / clasificable : 0,
    };
  }, [filteredDonutTotals]);

  const filteredInvitados = useMemo<FreesInvitadoRow[]>(
    () =>
      invitados.filter(
        (r) =>
          matchesSelection(categoryFilter, r.category) &&
          matchesSelection(recipientFilter, r.recipient) &&
          matchesSelection(generoFilter, r.genero),
      ),
    [invitados, categoryFilter, recipientFilter, generoFilter],
  );

  const invitadosByRecipient = useMemo(() => {
    const map = new Map<string, FreesInvitadoRow[]>();
    for (const r of filteredInvitados) {
      const key = recipientKey(r.category, r.recipient);
      const list = map.get(key);
      if (list) list.push(r);
      else map.set(key, [r]);
    }
    return map;
  }, [filteredInvitados]);

  function handleDownloadInvitados() {
    downloadCsv(
      `invitados-${eventoId}`,
      [
        "Categoría",
        "Recipient",
        "Nombre",
        "Código",
        "RUT",
        "Género",
        "Hora de ingreso",
        "Link de invitación",
      ],
      filteredInvitados.map((r) => [
        r.category,
        r.recipient,
        r.nombre,
        r.codigo,
        r.rut,
        r.genero,
        r.horaIngreso ?? "No ingresó",
        r.link,
      ]),
    );
  }

  const filteredIngresoRows = useMemo<FreesIngresoRow[]>(() => {
    return ingresoRows.filter((r) => {
      if (!matchesSelection(categoryFilter, r.category)) return false;
      if (!matchesSelection(recipientFilter, r.recipient)) return false;
      if (!matchesSelection(generoFilter, r.genero)) return false;
      return true;
    });
  }, [ingresoRows, categoryFilter, recipientFilter, generoFilter]);

  const horaMediaLabel = useMemo(() => {
    if (filteredIngresoRows.length === 0) return "—";
    if (hasEventoFilter) {
      const m = median(filteredIngresoRows.map((r) => r.tsSeconds));
      return clockLabelFromSeconds(m);
    }
    const minutes = filteredIngresoRows.map((r) =>
      Math.floor((((r.tsSeconds % 86400) + 86400) % 86400) / 60),
    );
    return clockLabelFromMinutes(median(minutes));
  }, [filteredIngresoRows, hasEventoFilter]);

  const bucketSeries = useMemo(
    () =>
      aggregateByBucket(
        filteredIngresoRows,
        hasEventoFilter ? "absolute" : "modulo",
      ),
    [filteredIngresoRows, hasEventoFilter],
  );

  return (
    <>
      <Panel
        className="lg:col-span-12"
        title="Filtros"
        subtitle="Filtra por categoría, recipient y género."
      >
        <div className="flex flex-col gap-3">
          <GeneroFilters
            categories={categoryVisible}
            categoryAvailable={disp.category}
            categoryFilter={categoryFilter}
            onCategoryChange={handleCategoryChange}
            recipients={recipientOptions}
            recipientAvailable={disp.recipient}
            recipientFilter={recipientFilter}
            onRecipientChange={handleRecipientChange}
            generoFilter={generoFilter}
            onGeneroChange={handleGeneroChange}
          />
          <FilterConflictNotice
            conflicts={conflicts}
            onClear={handleClearConflict}
          />
        </div>
        <p className="font-sans text-xs text-[#999999]">
          Categoría y recipient filtran toda la pestaña. El filtro de género
          aplica a la curva horaria, la hora media y la lista de invitados; los
          cards, el donut y la tabla siguen mostrando la distribución completa
          por género.
        </p>
      </Panel>

      <div className="lg:col-span-12">
        <GeneroKpis
          kpis={filteredKpis}
          horaMediaLabel={horaMediaLabel}
          ingresosFiltrados={filteredIngresoRows.length}
        />
      </div>

      <Panel
        className="lg:col-span-4"
        title="Distribución por género"
        subtitle={
          hasNonGenderFilter
            ? "Filtrado: solo categorías y recipients seleccionados."
            : "Hombre · Mujer · Sin clasificar sobre cortesías entregadas."
        }
      >
        <GeneroDonut
          hombres={filteredKpis.totalHombres}
          mujeres={filteredKpis.totalMujeres}
          sinClasificar={filteredKpis.totalSinClasificar}
        />
      </Panel>

      <Panel
        className="lg:col-span-8"
        title="Curva de ingresos por hora"
        subtitle={
          hasEventoFilter
            ? "Ingresos canjeados agregados en bloques de 30 min."
            : "Vista global: la curva mezcla fechas de todos los eventos por hora-del-día."
        }
      >
        <IngresoCurva data={bucketSeries} />
      </Panel>

      <Panel
        className="lg:col-span-12"
        title="Detalle por categoría y recipient"
        subtitle={
          hasEventoFilter
            ? "Click en una categoría para ver sus recipients, y en un recipient para ver sus invitados. Solo cuentan las cortesías canjeadas, que son las que tienen nombre nominado."
            : "Click en una categoría para ver sus recipients. Elige un evento en el filtro superior para ver el nombre y RUT de cada invitado."
        }
        actions={
          <button
            type="button"
            onClick={handleDownloadInvitados}
            disabled={filteredInvitados.length === 0}
            title={
              hasEventoFilter
                ? undefined
                : "Elige un evento para descargar sus invitados"
            }
            className="inline-flex items-center gap-2 rounded-lg px-4 py-2 font-sans font-medium text-sm bg-[#9F99F8] text-white hover:bg-[#8780F0] cursor-pointer transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="h-4 w-4" />
            Descargar invitados
          </button>
        }
      >
        <GeneroTable
          categories={filteredCategories}
          invitadosByRecipient={hasEventoFilter ? invitadosByRecipient : null}
        />
      </Panel>
    </>
  );
}

function GeneroKpis({
  kpis,
  horaMediaLabel,
  ingresosFiltrados,
}: {
  kpis: FreesGeneroKpis;
  horaMediaLabel: string;
  ingresosFiltrados: number;
}) {
  return (
    <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-5">
      <KpiCard
        label="Hombres"
        value={formatNumber(kpis.totalHombres)}
        sub={
          kpis.totalHombres + kpis.totalMujeres > 0
            ? `${formatPercent(1 - kpis.pctMujeres)} sobre clasificables`
            : "Sin clasificables"
        }
      />
      <KpiCard
        label="Mujeres"
        value={formatNumber(kpis.totalMujeres)}
        sub={
          kpis.totalHombres + kpis.totalMujeres > 0
            ? `${formatPercent(kpis.pctMujeres)} sobre clasificables`
            : "Sin clasificables"
        }
        delta="positive"
      />
      <KpiCard
        label="Sin clasificar"
        value={formatNumber(kpis.totalSinClasificar)}
        sub="Nombre no encontrado o cortesía no canjeada"
        delta="neutral"
      />
      <KpiCard
        label="% clasificable"
        value={formatPercent(kpis.pctClasificable)}
        sub="Cortesías con género inferido"
        delta={kpis.pctClasificable >= 0.5 ? "positive" : "negative"}
      />
      <KpiCard
        label="Hora media de ingreso"
        value={horaMediaLabel}
        sub={
          ingresosFiltrados > 0
            ? `Mediana de ${formatNumber(ingresosFiltrados)} canjeados`
            : "Sin canjeados en el filtro"
        }
      />
    </section>
  );
}

function GeneroFilters({
  categories,
  categoryAvailable,
  categoryFilter,
  onCategoryChange,
  recipients,
  recipientAvailable,
  recipientFilter,
  onRecipientChange,
  generoFilter,
  onGeneroChange,
}: {
  categories: string[];
  categoryAvailable: ReadonlySet<string>;
  categoryFilter: Set<string>;
  onCategoryChange: (v: Set<string>) => void;
  recipients: string[];
  recipientAvailable: ReadonlySet<string>;
  recipientFilter: Set<string>;
  onRecipientChange: (v: Set<string>) => void;
  generoFilter: Set<string>;
  onGeneroChange: (v: Set<string>) => void;
}) {
  const hasFilter =
    categoryFilter.size > 0 || recipientFilter.size > 0 || generoFilter.size > 0;
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <StandardMultiFilter
        className="flex-1"
        label="Categoría"
        selected={categoryFilter}
        onChange={onCategoryChange}
        options={categories.map((c) => ({ value: c, label: c }))}
        available={categoryAvailable}
        allLabel="Todas las categorías"
        searchPlaceholder="Buscar categoría..."
      />

      <StandardMultiFilter
        className="flex-1"
        label="Recipient"
        selected={recipientFilter}
        onChange={onRecipientChange}
        options={recipients.map((r) => ({ value: r, label: r }))}
        available={recipientAvailable}
        allLabel="Todos los recipients"
        searchPlaceholder="Buscar recipient..."
      />

      <StandardMultiFilter
        className="flex-1"
        label="Género"
        selected={generoFilter}
        onChange={onGeneroChange}
        options={GENERO_VALORES.map((g) => ({ value: g, label: g }))}
        allLabel="Todos"
        searchPlaceholder="Buscar género..."
      />

      {/* Único control que toca varios filtros a la vez: vuelve al estado por
          defecto de la pestaña (todo en "Todos"). */}
      {hasFilter && (
        <button
          type="button"
          onClick={() => {
            onCategoryChange(new Set());
            onRecipientChange(new Set());
            onGeneroChange(new Set());
          }}
          className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 font-sans text-sm text-[#666666] transition-colors hover:bg-[#FAFAFA] hover:text-[#333333]"
        >
          <X className="h-3.5 w-3.5" />
          Limpiar filtros
        </button>
      )}
    </div>
  );
}

function GeneroDonut({
  hombres,
  mujeres,
  sinClasificar,
}: {
  hombres: number;
  mujeres: number;
  sinClasificar: number;
}) {
  const slices = [
    { name: "Hombre", value: hombres, color: GENERO_COLORS["Hombre"] },
    { name: "Mujer", value: mujeres, color: GENERO_COLORS["Mujer"] },
    {
      name: "Sin clasificar",
      value: sinClasificar,
      color: GENERO_COLORS["Sin clasificar"],
    },
  ].filter((s) => s.value > 0);

  const total = slices.reduce((s, d) => s + d.value, 0);

  if (!total) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
        <Inbox className="h-6 w-6" />
        Sin datos
      </div>
    );
  }

  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={280}>
        <PieChart>
          <Pie
            data={slices}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius="60%"
            outerRadius="90%"
            paddingAngle={1}
            stroke="none"
            isAnimationActive
            animationDuration={400}
            animationEasing="ease-out"
          >
            {slices.map((s) => (
              <Cell key={s.name} fill={s.color} />
            ))}
          </Pie>
          <Tooltip
            content={({ active, payload }) => (
              <ChartTooltip
                active={active}
                items={(payload ?? []).map((p) => ({
                  name: String(p.name),
                  color: p.payload?.fill,
                  formatted: `${formatNumber(Number(p.value))} cortesías`,
                }))}
              />
            )}
          />
          <Legend {...legendProps} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center -translate-y-6">
        <span className="font-display text-3xl font-bold leading-none tracking-tight text-[#333333]">
          {formatNumber(total)}
        </span>
        <span className="mt-1 font-sans text-xs text-[#666666]">cortesías</span>
      </div>
    </div>
  );
}

function GeneroTable({
  categories,
  invitadosByRecipient,
}: {
  categories: FreesGeneroCategory[];
  /** null en la vista global: los recipients no se expanden. */
  invitadosByRecipient: Map<string, FreesInvitadoRow[]> | null;
}) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [expandedRec, setExpandedRec] = useState<Set<string>>(new Set());

  if (!categories.length) {
    return (
      <div className="flex h-32 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
        <Inbox className="h-6 w-6" />
        Sin datos
      </div>
    );
  }

  function toggle(label: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label);
      else next.add(label);
      return next;
    });
  }

  function toggleRec(key: string) {
    setExpandedRec((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  const canExpandRec = invitadosByRecipient !== null;

  return (
    <div className="overflow-hidden rounded-lg border border-[#E5E5E5]">
      <div className="max-h-[560px] overflow-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
              <Th>
                {canExpandRec
                  ? "Categoría · Recipient · Invitado"
                  : "Categoría · Recipient"}
              </Th>
              <Th align="right">Total</Th>
              <Th align="right">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#9F99F8]" />
                  Hombres
                </span>
              </Th>
              <Th align="right">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#ED75A0]" />
                  Mujeres
                </span>
              </Th>
              <Th align="right">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#999999]" />
                  Sin clasificar
                </span>
              </Th>
              <Th align="right">% Mujeres</Th>
            </tr>
          </thead>
          <tbody>
            {categories.map((cat) => {
              const isOpen = expanded.has(cat.label);
              const hasRecipients = cat.recipients.length > 0;
              return (
                <Fragment key={`gcat-${cat.label}`}>
                  <tr
                    className={`border-b border-[#E5E5E5] transition-colors duration-150 ${
                      hasRecipients ? "cursor-pointer hover:bg-[#FAFAFA]" : ""
                    }`}
                    onClick={() => hasRecipients && toggle(cat.label)}
                    aria-expanded={hasRecipients ? isOpen : undefined}
                  >
                    <td className="px-4 py-3 font-sans text-sm font-medium text-[#333333]">
                      <span className="inline-flex items-center gap-2">
                        {hasRecipients ? (
                          <ChevronRight
                            className={`h-3.5 w-3.5 text-[#999999] transition-transform duration-150 ${
                              isOpen ? "rotate-90" : ""
                            }`}
                          />
                        ) : (
                          <span className="inline-block h-3.5 w-3.5" />
                        )}
                        <span>{cat.label}</span>
                        {hasRecipients && (
                          <span className="font-sans text-xs text-[#999999]">
                            · {formatNumber(cat.recipients.length)}{" "}
                            {cat.recipients.length === 1
                              ? "recipient"
                              : "recipients"}
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-sans text-sm font-medium tabular-nums text-[#333333]">
                      {formatNumber(cat.total)}
                    </td>
                    <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#333333]">
                      {formatNumber(cat.hombres)}
                    </td>
                    <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#333333]">
                      {formatNumber(cat.mujeres)}
                    </td>
                    <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#666666]">
                      {formatNumber(cat.sinClasificar)}
                    </td>
                    <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#666666]">
                      {cat.hombres + cat.mujeres > 0
                        ? formatPercent(cat.pctMujeres)
                        : "—"}
                    </td>
                  </tr>
                  {isOpen &&
                    cat.recipients.map((rec) => {
                      const key = recipientKey(cat.label, rec.label);
                      const recOpen = canExpandRec && expandedRec.has(key);
                      return (
                        <Fragment key={`grec-${key}`}>
                          <tr
                            className={`border-b border-[#E5E5E5] bg-[#FAFAFA]/60 transition-colors duration-150 ${
                              canExpandRec ? "cursor-pointer hover:bg-[#FAFAFA]" : ""
                            }`}
                            onClick={() => canExpandRec && toggleRec(key)}
                            aria-expanded={canExpandRec ? recOpen : undefined}
                          >
                            <td className="px-4 py-2.5 font-sans text-sm text-[#666666]">
                              <span className="inline-flex items-center gap-2 pl-6">
                                {canExpandRec ? (
                                  <ChevronRight
                                    className={`h-3 w-3 text-[#999999] transition-transform duration-150 ${
                                      recOpen ? "rotate-90" : ""
                                    }`}
                                  />
                                ) : (
                                  <span className="h-1 w-1 rounded-full bg-[#9F99F8]" />
                                )}
                                <span>{rec.label}</span>
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-sans text-sm tabular-nums text-[#333333]">
                              {formatNumber(rec.total)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-sans text-sm tabular-nums text-[#333333]">
                              {formatNumber(rec.hombres)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-sans text-sm tabular-nums text-[#333333]">
                              {formatNumber(rec.mujeres)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-sans text-sm tabular-nums text-[#666666]">
                              {formatNumber(rec.sinClasificar)}
                            </td>
                            <td className="px-4 py-2.5 text-right font-sans text-sm tabular-nums text-[#666666]">
                              {rec.hombres + rec.mujeres > 0
                                ? formatPercent(rec.pctMujeres)
                                : "—"}
                            </td>
                          </tr>
                          {recOpen && (
                            <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA]/60">
                              <td colSpan={6} className="px-4 pb-4 pt-1">
                                <InvitadosList
                                  rows={invitadosByRecipient?.get(key) ?? []}
                                />
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function InvitadosList({ rows }: { rows: FreesInvitadoRow[] }) {
  if (!rows.length) {
    return (
      <p className="ml-12 py-2 font-sans text-xs text-[#999999]">
        Sin invitados con el filtro de género actual.
      </p>
    );
  }

  return (
    <div className="ml-12 overflow-hidden rounded-lg border border-[#E5E5E5] bg-white">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
            <th className="px-4 py-2 text-left font-sans text-xs font-medium text-[#666666]">
              Nombre
            </th>
            <th className="px-4 py-2 text-left font-sans text-xs font-medium text-[#666666]">
              Código
            </th>
            <th className="px-4 py-2 text-left font-sans text-xs font-medium text-[#666666]">
              RUT
            </th>
            <th className="px-4 py-2 text-left font-sans text-xs font-medium text-[#666666]">
              Género
            </th>
            <th className="px-4 py-2 text-right font-sans text-xs font-medium text-[#666666]">
              Hora de ingreso
            </th>
            <th className="px-4 py-2 text-right font-sans text-xs font-medium text-[#666666]">
              Link
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr
              key={`inv-${r.codigo}`}
              className="border-b border-[#E5E5E5] transition-colors duration-150 last:border-b-0 hover:bg-[#FAFAFA]"
            >
              <td className="px-4 py-2 font-sans text-sm text-[#333333]">
                {r.nombre || "—"}
              </td>
              <td className="px-4 py-2 font-sans text-sm tabular-nums text-[#666666]">
                {r.codigo || "—"}
              </td>
              <td className="px-4 py-2 font-sans text-sm tabular-nums text-[#666666]">
                {r.rut || "—"}
              </td>
              <td className="px-4 py-2 font-sans text-sm text-[#666666]">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className="h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ backgroundColor: GENERO_COLORS[r.genero] }}
                  />
                  {r.genero}
                </span>
              </td>
              <td
                className={`px-4 py-2 text-right font-sans text-sm tabular-nums ${
                  r.horaIngreso ? "text-[#333333]" : "text-[#999999]"
                }`}
              >
                {r.horaIngreso ?? "No ingresó"}
              </td>
              <td className="px-4 py-1.5 text-right">
                <CopyLinkButton link={r.link} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const CELEB_ESTADO_META: Record<
  FreesCelebRow["estado"],
  { label: string; dot: string; text: string }
> = {
  asistio: { label: "Asistió", dot: "bg-[#B1D750]", text: "text-[#333333]" },
  con_ticket: {
    label: "No asistió",
    dot: "bg-[#ED75A0]",
    text: "text-[#666666]",
  },
  sin_ticket: {
    label: "Sin ticket",
    dot: "bg-[#999999]",
    text: "text-[#999999]",
  },
};

type InvitadoSortKey = "nombre" | "recipient";

function InvitadosSection({
  rows,
  eventoId,
}: {
  rows: FreesInvitadoRow[];
  eventoId: string;
}) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<{ key: InvitadoSortKey; asc: boolean }>({
    key: "nombre",
    asc: true,
  });

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? rows.filter(
          (r) =>
            r.nombre.toLowerCase().includes(q) ||
            r.recipient.toLowerCase().includes(q) ||
            r.codigo.toLowerCase().includes(q) ||
            r.rut.toLowerCase().includes(q),
        )
      : rows;
    const dir = sort.asc ? 1 : -1;
    const other: InvitadoSortKey = sort.key === "nombre" ? "recipient" : "nombre";
    return [...list].sort(
      (a, b) =>
        dir * a[sort.key].localeCompare(b[sort.key], "es") ||
        a[other].localeCompare(b[other], "es"),
    );
  }, [rows, search, sort]);

  if (!eventoId) {
    return (
      <Panel
        className="lg:col-span-12"
        title="Invitados"
        subtitle="Lista nominal de invitados y quién los invitó."
      >
        <div className="flex h-32 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
          <Inbox className="h-6 w-6" />
          Elige un evento en el filtro superior para ver sus invitados.
        </div>
      </Panel>
    );
  }

  const ingresaron = rows.filter((r) => r.horaIngreso).length;

  function toggleSort(key: InvitadoSortKey) {
    setSort((prev) =>
      prev.key === key ? { key, asc: !prev.asc } : { key, asc: true },
    );
  }

  function handleDownload() {
    downloadCsv(
      `invitados-${eventoId}`,
      [
        "Invitado",
        "Invitado por",
        "Código",
        "Categoría",
        "RUT",
        "Género",
        "Hora de ingreso",
        "Link de invitación",
      ],
      filteredRows.map((r) => [
        r.nombre,
        r.recipient,
        r.codigo,
        r.category,
        r.rut,
        r.genero,
        r.horaIngreso ?? "No ingresó",
        r.link,
      ]),
    );
  }

  return (
    <Panel
      className="lg:col-span-12"
      title="Invitados"
      subtitle={`${formatNumber(rows.length)} invitados · ${formatNumber(ingresaron)} ingresaron. Una fila por cortesía canjeada; "Invitado por" es el recipient de la cortesía.`}
    >
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar por invitado, quien invitó, código o RUT..."
          className="w-full max-w-sm rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 font-sans text-sm text-[#333333] placeholder:text-[#999999] focus:border-[#9F99F8] focus:outline-none"
        />
        {search.trim() && (
          <span className="font-sans text-xs text-[#999999]">
            {formatNumber(filteredRows.length)} de {formatNumber(rows.length)}
          </span>
        )}
        <button
          type="button"
          onClick={handleDownload}
          disabled={filteredRows.length === 0}
          className="ml-auto inline-flex items-center gap-2 rounded-lg px-4 py-2 font-sans font-medium text-sm bg-[#9F99F8] text-white hover:bg-[#8780F0] cursor-pointer transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Download className="h-4 w-4" />
          Descargar CSV
        </button>
      </div>

      {filteredRows.length === 0 ? (
        <div className="flex h-32 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
          <Inbox className="h-6 w-6" />
          Sin datos
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-[#E5E5E5]">
          <div className="max-h-[560px] overflow-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
                  <SortTh
                    label="Invitado"
                    active={sort.key === "nombre"}
                    asc={sort.asc}
                    onClick={() => toggleSort("nombre")}
                  />
                  <SortTh
                    label="Invitado por"
                    active={sort.key === "recipient"}
                    asc={sort.asc}
                    onClick={() => toggleSort("recipient")}
                  />
                  <Th>Código</Th>
                  <Th>Categoría</Th>
                  <Th>RUT</Th>
                  <Th>Género</Th>
                  <Th align="right">Hora de ingreso</Th>
                  <Th align="right">Link</Th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((r) => (
                  <tr
                    key={`invt-${r.codigo}`}
                    className="border-b border-[#E5E5E5] transition-colors duration-150 hover:bg-[#FAFAFA]"
                  >
                    <td className="px-4 py-3 font-sans text-sm font-medium text-[#333333]">
                      {r.nombre || "—"}
                    </td>
                    <td className="px-4 py-3 font-sans text-sm text-[#333333]">
                      {r.recipient}
                    </td>
                    <td className="px-4 py-3 font-sans text-sm tabular-nums text-[#666666]">
                      {r.codigo || "—"}
                    </td>
                    <td className="px-4 py-3 font-sans text-sm text-[#666666]">
                      {r.category}
                    </td>
                    <td className="px-4 py-3 font-sans text-sm tabular-nums text-[#666666]">
                      {r.rut || "—"}
                    </td>
                    <td className="px-4 py-3 font-sans text-sm text-[#666666]">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: GENERO_COLORS[r.genero] }}
                        />
                        {r.genero}
                      </span>
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-sans text-sm tabular-nums ${
                        r.horaIngreso ? "text-[#333333]" : "text-[#999999]"
                      }`}
                    >
                      {r.horaIngreso ?? "No ingresó"}
                    </td>
                    <td className="px-4 py-2 text-right">
                      <CopyLinkButton link={r.link} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Panel>
  );
}

function CopyLinkButton({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Sin permiso de portapapeles: el link queda visible en el title.
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={!link}
      title={link || "Sin link de invitación"}
      aria-label={copied ? "Link copiado" : "Copiar link de invitación"}
      className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 font-sans text-xs font-medium text-[#333333] transition-colors duration-150 hover:bg-[#F5F5F5] disabled:cursor-not-allowed disabled:opacity-50"
    >
      {copied ? (
        <Check className="h-3.5 w-3.5 text-[#B1D750]" />
      ) : (
        <Copy className="h-3.5 w-3.5 text-[#666666]" />
      )}
      {copied ? "Copiado" : "Copiar link"}
    </button>
  );
}

function SortTh({
  label,
  active,
  asc,
  onClick,
}: {
  label: string;
  active: boolean;
  asc: boolean;
  onClick: () => void;
}) {
  const Icon = !active ? ArrowUpDown : asc ? ArrowUp : ArrowDown;
  return (
    <th
      className="sticky top-0 z-10 bg-[#FAFAFA] px-4 py-3 text-left font-sans text-xs font-medium text-[#666666]"
      aria-sort={active ? (asc ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={onClick}
        className={`inline-flex cursor-pointer items-center gap-1 transition-colors hover:text-[#333333] ${
          active ? "text-[#333333]" : ""
        }`}
      >
        {label}
        <Icon
          className={`h-3 w-3 ${active ? "text-[#333333]" : "text-[#999999]"}`}
        />
      </button>
    </th>
  );
}

function CelebritiesSection({
  data,
  eventoId,
}: {
  data: FreesCelebData;
  eventoId: string;
}) {
  const hasEventoFilter = Boolean(eventoId);
  const [search, setSearch] = useState("");
  const [evolucionVista, setEvolucionVista] = useState<"grafico" | "tabla">(
    "grafico",
  );

  const conTicket = useMemo(
    () => data.rows.filter((r) => r.estado !== "sin_ticket"),
    [data.rows],
  );
  const asistencias = useMemo(
    () => data.rows.filter((r) => r.estado === "asistio"),
    [data.rows],
  );
  const celebritiesUnicas = useMemo(
    () => new Set(conTicket.map((r) => r.rut)).size,
    [conTicket],
  );

  const horaMediana = useMemo(() => {
    const ts = asistencias
      .map((r) => r.tsSeconds)
      .filter((v): v is number => v != null);
    if (!ts.length) return "—";
    if (hasEventoFilter) return clockLabelFromSeconds(median(ts));
    const minutes = ts.map((v) =>
      Math.floor((((v % 86400) + 86400) % 86400) / 60),
    );
    return clockLabelFromMinutes(median(minutes));
  }, [asistencias, hasEventoFilter]);

  const bucketSeries = useMemo(() => {
    const rows: FreesIngresoRow[] = asistencias
      .filter((r) => r.tsSeconds != null)
      .map((r) => ({
        category: "",
        recipient: "",
        genero: "Sin clasificar" as const,
        tsSeconds: r.tsSeconds as number,
      }));
    return aggregateByBucket(rows, hasEventoFilter ? "absolute" : "modulo");
  }, [asistencias, hasEventoFilter]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return data.rows;
    return data.rows.filter(
      (r) =>
        r.mail.toLowerCase().includes(q) ||
        r.rut.toLowerCase().includes(q) ||
        r.evento.toLowerCase().includes(q),
    );
  }, [data.rows, search]);

  const tasaAsistencia = conTicket.length
    ? asistencias.length / conTicket.length
    : 0;

  function handleDownload() {
    downloadCsv(
      `celebrities-${eventoId || "todos-los-eventos"}`,
      [
        "Mail",
        "RUT",
        ...(hasEventoFilter ? [] : ["Evento"]),
        "Tipo de ticket",
        "Estado",
        "Hora de llegada",
      ],
      filteredRows.map((r) => [
        r.mail,
        r.rut,
        ...(hasEventoFilter ? [] : [r.evento]),
        r.tipoTicket,
        CELEB_ESTADO_META[r.estado].label,
        r.horaLlegada,
      ]),
    );
  }

  return (
    <>
      <div className="lg:col-span-12">
        <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-5">
          <KpiCard
            label="Celebrities en lista"
            value={formatNumber(data.enLista)}
            sub="Lista curada (glovox_inputs.input_celebrities)"
          />
          <KpiCard
            label={hasEventoFilter ? "Con ticket en el evento" : "Con ticket en ≥1 evento"}
            value={formatNumber(
              hasEventoFilter ? conTicket.length : celebritiesUnicas,
            )}
            sub={
              hasEventoFilter
                ? `${formatNumber(data.enLista - conTicket.length)} sin ticket`
                : `${formatNumber(conTicket.length)} tickets otorgados en total`
            }
          />
          <KpiCard
            label={hasEventoFilter ? "Asistieron" : "Asistencias totales"}
            value={formatNumber(asistencias.length)}
            sub={
              hasEventoFilter
                ? `${formatNumber(conTicket.length - asistencias.length)} con ticket no asistieron`
                : "Sumadas sobre todos los eventos"
            }
            delta="positive"
          />
          <KpiCard
            label="Tasa de asistencia"
            value={formatPercent(tasaAsistencia)}
            sub={`${formatNumber(asistencias.length)} de ${formatNumber(conTicket.length)} con ticket`}
            delta={tasaAsistencia >= 0.5 ? "positive" : "negative"}
          />
          <KpiCard
            label="Hora mediana de llegada"
            value={horaMediana}
            sub={
              asistencias.length > 0
                ? `Mediana de ${formatNumber(asistencias.length)} llegadas`
                : "Sin llegadas registradas"
            }
          />
        </section>
      </div>

      {!hasEventoFilter && (
        <Panel
          className="lg:col-span-12"
          title="Evolución de asistencia"
          subtitle="Celebrities con ticket y asistentes por evento, en orden cronológico."
          actions={
            <ViewSwitch
              active={evolucionVista}
              onChange={setEvolucionVista}
              options={[
                { key: "grafico", label: "Gráfico" },
                { key: "tabla", label: "Tabla" },
              ]}
            />
          }
        >
          {evolucionVista === "grafico" ? (
            <CelebEvolutionChart rows={data.evolucion} />
          ) : (
            <CelebEvolutionTable rows={data.evolucion} />
          )}
        </Panel>
      )}

      <Panel
        className="lg:col-span-12"
        title="Curva de llegadas"
        subtitle={
          hasEventoFilter
            ? "Llegadas de celebrities agregadas en bloques de 30 min."
            : "Vista global: mezcla fechas de todos los eventos por hora-del-día."
        }
      >
        <IngresoCurva data={bucketSeries} />
      </Panel>

      <Panel
        className="lg:col-span-12"
        title="Detalle por celebrity"
        subtitle={
          hasEventoFilter
            ? "Toda la lista contra el evento seleccionado: ticket nominado, asistencia y hora de llegada."
            : "Una fila por celebrity y evento con ticket. Elige un evento en el filtro superior para ver también quiénes quedaron sin ticket."
        }
      >
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por mail, RUT o evento..."
            className="w-full max-w-sm rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 font-sans text-sm text-[#333333] placeholder:text-[#999999] focus:border-[#9F99F8] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleDownload}
            disabled={filteredRows.length === 0}
            className="ml-auto inline-flex items-center gap-2 rounded-lg px-4 py-2 font-sans font-medium text-sm bg-[#9F99F8] text-white hover:bg-[#8780F0] cursor-pointer transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Download className="h-4 w-4" />
            Descargar CSV
          </button>
        </div>
        <CelebritiesTable rows={filteredRows} showEvento={!hasEventoFilter} />
      </Panel>
    </>
  );
}

function CelebritiesTable({
  rows,
  showEvento,
}: {
  rows: FreesCelebRow[];
  showEvento: boolean;
}) {
  if (!rows.length) {
    return (
      <div className="flex h-32 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
        <Inbox className="h-6 w-6" />
        Sin datos
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-[#E5E5E5]">
      <div className="max-h-[560px] overflow-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
              <Th>Mail</Th>
              <Th>RUT</Th>
              {showEvento && <Th>Evento</Th>}
              <Th>Tipo de ticket</Th>
              <Th>Estado</Th>
              <Th align="right">Hora de llegada</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => {
              const meta = CELEB_ESTADO_META[row.estado];
              return (
                <tr
                  key={`celeb-${row.rut}-${row.evento}-${i}`}
                  className="border-b border-[#E5E5E5] transition-colors duration-150 hover:bg-[#FAFAFA]"
                >
                  <td className="px-4 py-3 font-sans text-sm text-[#333333]">
                    {row.mail}
                  </td>
                  <td className="px-4 py-3 font-sans text-sm tabular-nums text-[#666666]">
                    {row.rut}
                  </td>
                  {showEvento && (
                    <td className="px-4 py-3 font-sans text-sm text-[#666666]">
                      {row.evento}
                    </td>
                  )}
                  <td className="px-4 py-3 font-sans text-sm text-[#666666]">
                    {row.tipoTicket || "—"}
                  </td>
                  <td className={`px-4 py-3 font-sans text-sm ${meta.text}`}>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dot}`}
                      />
                      {meta.label}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#333333]">
                    {row.horaLlegada ?? "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ViewSwitch<K extends string>({
  active,
  onChange,
  options,
}: {
  active: K;
  onChange: (key: K) => void;
  options: { key: K; label: string }[];
}) {
  return (
    <div
      role="group"
      aria-label="Modo de vista"
      className="inline-flex gap-1 rounded-lg border border-[#E5E5E5] bg-white p-1"
    >
      {options.map((o) => {
        const isActive = o.key === active;
        return (
          <button
            key={o.key}
            type="button"
            onClick={() => onChange(o.key)}
            aria-pressed={isActive}
            className={`cursor-pointer rounded-md px-3 py-1 font-sans text-xs font-medium transition-colors ${
              isActive
                ? "bg-[#F0EFFE] text-[#9F99F8]"
                : "text-[#666666] hover:text-[#333333]"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

const fechaCortaFormatter = new Intl.DateTimeFormat("es-CL", {
  month: "short",
  year: "2-digit",
});
const fechaLargaFormatter = new Intl.DateTimeFormat("es-CL", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

function parseIsoDate(iso: string): Date | null {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatFechaCorta(iso: string): string {
  const d = parseIsoDate(iso);
  return d ? fechaCortaFormatter.format(d) : iso;
}

function formatFechaLarga(iso: string | null): string {
  if (!iso) return "—";
  const d = parseIsoDate(iso);
  return d ? fechaLargaFormatter.format(d) : iso;
}

function CelebEvolutionChart({ rows }: { rows: FreesCelebEvolutionRow[] }) {
  // Sin fecha no hay dónde ubicar el punto: solo pasa en eventos sin fecha en
  // categoriaEvento y sin ninguna llegada (asistieron 0); quedan en la tabla.
  const data = useMemo(() => rows.filter((r) => r.fecha != null), [rows]);

  if (!data.length) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
        <Inbox className="h-6 w-6" />
        Sin datos
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={320}>
      <LineChart data={data} margin={{ top: 8, right: 24, left: 8, bottom: 8 }}>
        <CartesianGrid {...gridProps} vertical={false} />
        <XAxis
          dataKey="fecha"
          tick={axisTick}
          axisLine={{ stroke: SURFACE.divider }}
          tickLine={false}
          minTickGap={32}
          tickFormatter={(v: string) => formatFechaCorta(v)}
        />
        <YAxis
          tick={axisTick}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
        />
        <Tooltip
          cursor={{ stroke: SURFACE.divider }}
          content={({ active, payload }) => {
            const p = payload?.[0];
            if (!p) return <ChartTooltip active={false} items={[]} />;
            const row = p.payload as FreesCelebEvolutionRow;
            return (
              <ChartTooltip
                active={active}
                label={`${row.evento} · ${formatFechaLarga(row.fecha)}`}
                items={[
                  {
                    name: "Con ticket",
                    color: "#9F99F8",
                    formatted: formatNumber(row.conTicket),
                  },
                  {
                    name: "Asistieron",
                    color: "#B1D750",
                    formatted: formatNumber(row.asistieron),
                  },
                  {
                    name: "Tasa de asistencia",
                    color: "#999999",
                    formatted: formatPercent(
                      row.conTicket ? row.asistieron / row.conTicket : 0,
                    ),
                  },
                ]}
              />
            );
          }}
        />
        <Legend {...legendProps} />
        <Line
          type="monotone"
          name="Con ticket"
          dataKey="conTicket"
          stroke="#9F99F8"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
          isAnimationActive
          animationDuration={400}
          animationEasing="ease-out"
        />
        <Line
          type="monotone"
          name="Asistieron"
          dataKey="asistieron"
          stroke="#B1D750"
          strokeWidth={2}
          dot={false}
          activeDot={{ r: 4 }}
          isAnimationActive
          animationDuration={400}
          animationEasing="ease-out"
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

function CelebEvolutionTable({ rows }: { rows: FreesCelebEvolutionRow[] }) {
  // La query llega en orden cronológico ascendente; la tabla se lee mejor con
  // lo más reciente arriba (sin fecha al final).
  const sorted = useMemo(
    () =>
      [...rows].sort((a, b) => {
        if (a.fecha == null) return b.fecha == null ? 0 : 1;
        if (b.fecha == null) return -1;
        return b.fecha.localeCompare(a.fecha);
      }),
    [rows],
  );

  if (!sorted.length) {
    return (
      <div className="flex h-32 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
        <Inbox className="h-6 w-6" />
        Sin datos
      </div>
    );
  }

  const totalConTicket = sorted.reduce((s, r) => s + r.conTicket, 0);
  const totalAsistieron = sorted.reduce((s, r) => s + r.asistieron, 0);

  return (
    <div className="overflow-hidden rounded-lg border border-[#E5E5E5]">
      <div className="max-h-[480px] overflow-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
              <Th>Evento</Th>
              <Th>Fecha</Th>
              <Th align="right">Con ticket</Th>
              <Th align="right">Asistieron</Th>
              <Th align="right">Tasa de asistencia</Th>
            </tr>
          </thead>
          <tbody>
            {sorted.map((row) => (
              <tr
                key={row.eventoId}
                className="border-b border-[#E5E5E5] transition-colors duration-150 hover:bg-[#FAFAFA]"
              >
                <td className="px-4 py-3 font-sans text-sm text-[#333333]">
                  {row.evento}
                </td>
                <td className="px-4 py-3 font-sans text-sm text-[#666666]">
                  {formatFechaLarga(row.fecha)}
                </td>
                <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#333333]">
                  {formatNumber(row.conTicket)}
                </td>
                <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#333333]">
                  {formatNumber(row.asistieron)}
                </td>
                <td className="px-4 py-3 text-right font-sans text-sm tabular-nums text-[#666666]">
                  {formatPercent(
                    row.conTicket ? row.asistieron / row.conTicket : 0,
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-[#FAFAFA]">
              <td className="px-4 py-3 font-sans text-sm font-medium text-[#333333]">
                Total
              </td>
              <td className="px-4 py-3 font-sans text-sm text-[#666666]">
                {formatNumber(sorted.length)} eventos
              </td>
              <td className="px-4 py-3 text-right font-sans text-sm font-medium tabular-nums text-[#333333]">
                {formatNumber(totalConTicket)}
              </td>
              <td className="px-4 py-3 text-right font-sans text-sm font-medium tabular-nums text-[#333333]">
                {formatNumber(totalAsistieron)}
              </td>
              <td className="px-4 py-3 text-right font-sans text-sm font-medium tabular-nums text-[#666666]">
                {formatPercent(
                  totalConTicket ? totalAsistieron / totalConTicket : 0,
                )}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

function IngresoCurva({
  data,
}: {
  data: BucketRow[];
}) {
  const total = data.reduce((s, d) => s + d.count, 0);
  if (!total) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
        <Inbox className="h-6 w-6" />
        Sin ingresos canjeados
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={320}>
      <AreaChart
        data={data}
        margin={{ top: 8, right: 24, left: 8, bottom: 8 }}
      >
        <defs>
          <linearGradient id="ingresoFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9F99F8" stopOpacity={0.3} />
            <stop offset="100%" stopColor="#9F99F8" stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid {...gridProps} vertical={false} />
        <XAxis
          dataKey="label"
          tick={axisTick}
          axisLine={{ stroke: SURFACE.divider }}
          tickLine={false}
          interval={3}
        />
        <YAxis
          tick={axisTick}
          axisLine={false}
          tickLine={false}
          allowDecimals={false}
        />
        <Tooltip
          cursor={{ stroke: SURFACE.divider }}
          content={({ active, payload }) => {
            const p = payload?.[0];
            if (!p) return <ChartTooltip active={false} items={[]} />;
            const row = p.payload as BucketRow;
            return (
              <ChartTooltip
                active={active}
                label={`${row.label} – ${row.endLabel}`}
                items={[
                  {
                    name: "Ingresos",
                    color: "#9F99F8",
                    formatted: formatNumber(row.count),
                  },
                ]}
              />
            );
          }}
        />
        <Area
          type="monotone"
          dataKey="count"
          stroke="#9F99F8"
          strokeWidth={2}
          fill="url(#ingresoFill)"
          isAnimationActive
          animationDuration={400}
          animationEasing="ease-out"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

function median(values: number[]): number {
  const n = values.length;
  if (!n) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(n / 2);
  return n % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function clockLabelFromMinutes(min: number): string {
  if (!Number.isFinite(min)) return "—";
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function clockLabelFromSeconds(seconds: number): string {
  if (!Number.isFinite(seconds)) return "—";
  return clockLabelFromMinutes(Math.floor(seconds / 60));
}

type BucketRow = {
  bucket: number;
  label: string;
  endLabel: string;
  count: number;
};

function aggregateByBucket(
  rows: FreesIngresoRow[],
  mode: "absolute" | "modulo",
): BucketRow[] {
  if (mode === "modulo") {
    // Eje rotado: arranca a las 06:00 para que la noche (cruces de medianoche)
    // fluya naturalmente al final del gráfico (23:30 → 00:00 → ...).
    const ANCHOR_MIN = 360;
    const counts = new Array(48).fill(0) as number[];
    for (const r of rows) {
      const minOfDay = Math.floor(
        (((r.tsSeconds % 86400) + 86400) % 86400) / 60,
      );
      const rotated = (minOfDay - ANCHOR_MIN + 1440) % 1440;
      const b = Math.min(47, Math.floor(rotated / 30));
      counts[b] += 1;
    }
    return counts.map((count, b) => {
      const realStartMin = (ANCHOR_MIN + b * 30) % 1440;
      return {
        bucket: b,
        label: clockLabelFromMinutes(realStartMin),
        endLabel: clockLabelFromMinutes(realStartMin + 30),
        count,
      };
    });
  }

  // Absolute mode: chronological, trim leading/trailing empties.
  if (rows.length === 0) return [];
  const BUCKET_SECONDS = 30 * 60;
  const bucketCounts = new Map<number, number>();
  for (const r of rows) {
    if (!Number.isFinite(r.tsSeconds) || r.tsSeconds <= 0) continue;
    const b = Math.floor(r.tsSeconds / BUCKET_SECONDS);
    bucketCounts.set(b, (bucketCounts.get(b) ?? 0) + 1);
  }
  if (bucketCounts.size === 0) return [];
  const keys = [...bucketCounts.keys()].sort((a, b) => a - b);
  const min = keys[0];
  const max = keys[keys.length - 1];

  // Safety: if range explodes (corrupt data), fall back to modulo.
  const MAX_BUCKETS = 200;
  if (max - min > MAX_BUCKETS) {
    return aggregateByBucket(rows, "modulo");
  }

  const out: BucketRow[] = [];
  for (let b = min; b <= max; b++) {
    out.push({
      bucket: b,
      label: clockLabelFromSeconds(b * BUCKET_SECONDS),
      endLabel: clockLabelFromSeconds((b + 1) * BUCKET_SECONDS),
      count: bucketCounts.get(b) ?? 0,
    });
  }
  return out;
}

function Th({
  children,
  align = "left",
}: {
  children: React.ReactNode;
  align?: "left" | "right";
}) {
  return (
    <th
      className={`sticky top-0 z-10 bg-[#FAFAFA] px-4 py-3 font-sans text-xs font-medium text-[#666666] ${
        align === "right" ? "text-right" : "text-left"
      }`}
    >
      {children}
    </th>
  );
}
