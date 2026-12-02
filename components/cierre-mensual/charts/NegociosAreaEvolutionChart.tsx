"use client";

import { useMemo } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  ReferenceDot,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Inbox } from "lucide-react";
import { BrutalTooltip } from "@/components/cierre-mensual/charts/ChartTooltip";
import { axisTick, gridProps, INK, legendProps, seriesColor, SURFACE } from "@/lib/chart-colors";
import { compactCurrency, formatCurrency } from "@/lib/unabase/formatting";
import { fechaDeNegocioRow } from "@/lib/unabase/dates";
import type { NegocioRow } from "@/lib/unabase/types";

/** Clave de la serie total: no puede chocar con el nombre de un área. */
const TOTAL_KEY = "__total";

const MONTH_NAMES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

function parseDateToYM(dateStr: string): string | null {
  if (!dateStr || dateStr === "00-00-00") return null;
  if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) {
    const [, m, y] = dateStr.split("-");
    return `${y}-${m}`;
  }
  if (/^\d{4}-\d{2}/.test(dateStr)) return dateStr.slice(0, 7);
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export type EvolucionVista = "columnas" | "area";
/** "season" = temporada de julio a junio (por fecha de asignación, como el resto). */
export type EvolucionAgrupacion = "month" | "year" | "season";

interface Props {
  rows: NegocioRow[];
  groupBy?: EvolucionAgrupacion;
  vista?: EvolucionVista;
}

/** "2025-10" → temporada "2025-26" (julio a junio). */
function seasonFromYM(ym: string): string {
  const [y, m] = ym.split("-").map((n) => parseInt(n, 10));
  const inicio = m >= 7 ? y : y - 1;
  return `${inicio}-${String((inicio + 1) % 100).padStart(2, "0")}`;
}

/** Sobre este número de períodos los montos encima de las columnas se pisan. */
const MAX_ETIQUETAS_TOTAL = 16;

function parseDateToYear(dateStr: string): string | null {
  if (!dateStr || dateStr === "00-00-00") return null;
  if (/^\d{2}-\d{2}-\d{4}$/.test(dateStr)) return dateStr.split("-")[2];
  if (/^\d{4}-\d{2}/.test(dateStr)) return dateStr.slice(0, 4);
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return String(d.getFullYear());
}

export default function NegociosAreaEvolutionChart({
  rows,
  groupBy = "month",
  vista = "columnas",
}: Props) {
  const { data, areas } = useMemo(() => {
    const areaGroup: Record<string, Record<string, number>> = {};
    const groupSet = new Set<string>();

    rows.forEach((row) => {
      const fecha = fechaDeNegocioRow(row);
      const ym = groupBy === "year" ? null : parseDateToYM(fecha);
      const key = groupBy === "year"
        ? parseDateToYear(fecha)
        : groupBy === "season"
          ? ym && seasonFromYM(ym)
          : ym;
      if (!key) return;
      const area = row.area_negocio || "Sin área";
      if (!areaGroup[area]) areaGroup[area] = {};
      areaGroup[area][key] = (areaGroup[area][key] || 0) + (parseFloat(row.total_neto) || 0);
      groupSet.add(key);
    });

    const groups = Array.from(groupSet).sort();
    const areasList = Object.keys(areaGroup).sort((a, b) => {
      const sa = Object.values(areaGroup[a]).reduce((s, v) => s + v, 0);
      const sb = Object.values(areaGroup[b]).reduce((s, v) => s + v, 0);
      return sb - sa;
    });

    const chartRows = groups.map((g) => {
      let label: string;
      if (groupBy === "year") {
        label = g;
      } else if (groupBy === "season") {
        label = `Temp. ${g.slice(2)}`;
      } else {
        const [y, mo] = g.split("-");
        label = `${MONTH_NAMES[parseInt(mo, 10) - 1]} ${y.slice(2)}`;
      }
      const entry: Record<string, string | number> = { label };
      let total = 0;
      areasList.forEach((area) => {
        const v = areaGroup[area]?.[g] ?? 0;
        entry[area] = v;
        total += v;
      });
      entry[TOTAL_KEY] = total;
      return entry;
    });

    return { data: chartRows, areas: areasList };
  }, [rows, groupBy]);

  if (!data.length || !areas.length) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
        <Inbox className="h-6 w-6" />
        Sin datos para mostrar
      </div>
    );
  }

  // Un solo período (ej. un año elegido + "Por año"): una línea de un punto no
  // muestra nada, así que se ranquean las áreas en barras. `areas` ya viene de
  // mayor a menor y cada área conserva su color de la vista en líneas.
  if (data.length === 1) {
    const periodo = data[0];
    const bars = areas.map((area, i) => ({
      area,
      valor: Number(periodo[area]) || 0,
      color: seriesColor(i),
    }));
    return (
      <div className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-sans text-xs text-[#999999]">{periodo.label}</span>
          <span className="font-sans text-xs text-[#666666]">
            Total{" "}
            <span className="font-display text-sm font-bold tabular-nums text-[#333333]">
              {formatCurrency(Number(periodo[TOTAL_KEY]) || 0)}
            </span>
          </span>
        </div>
        <ResponsiveContainer width="100%" height={Math.max(160, bars.length * 40)}>
          <BarChart
            data={bars}
            layout="vertical"
            margin={{ top: 0, right: 72, left: 8, bottom: 0 }}
            barCategoryGap="30%"
          >
            <CartesianGrid {...gridProps} horizontal={false} vertical />
            <XAxis
              type="number"
              tick={axisTick}
              axisLine={{ stroke: SURFACE.divider }}
              tickLine={false}
              tickFormatter={(v: number) => compactCurrency(v)}
            />
            <YAxis
              type="category"
              dataKey="area"
              width={230}
              // Texto en una línea: el tick por defecto parte los nombres largos.
              tick={({ x, y, payload }) => (
                <text x={x} y={y} dy={4} textAnchor="end" {...axisTick}>
                  {payload.value}
                </text>
              )}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: SURFACE.canvas }}
              content={({ active, payload }) => (
                <BrutalTooltip
                  active={active}
                  label={periodo.label}
                  items={(payload ?? []).map((p) => ({
                    name: String(p.payload.area),
                    color: String(p.payload.color),
                    formatted: formatCurrency(Number(p.value)),
                  }))}
                />
              )}
            />
            <Bar
              dataKey="valor"
              name="Ingreso"
              radius={[0, 4, 4, 0]}
              isAnimationActive
              animationDuration={400}
              animationEasing="ease-out"
            >
              {bars.map((b) => (
                <Cell key={b.area} fill={b.color} />
              ))}
              <LabelList
                dataKey="valor"
                position="right"
                formatter={(v: unknown) => compactCurrency(Number(v))}
                style={{
                  fill: INK.primary,
                  fontSize: 12,
                  fontWeight: 600,
                  fontFamily: "var(--font-sans, inherit)",
                }}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  const ejes = (
    <>
      <CartesianGrid {...gridProps} />
      <XAxis
        dataKey="label"
        tick={axisTick}
        axisLine={{ stroke: SURFACE.divider }}
        tickLine={false}
      />
      <YAxis
        tick={axisTick}
        axisLine={false}
        tickLine={false}
        tickFormatter={(v: number) => compactCurrency(v)}
      />
      <Legend {...legendProps} />
    </>
  );

  // Total primero; después las áreas con monto, de mayor a menor.
  const tooltip = (cursor: object) => (
    <Tooltip
      cursor={cursor}
      content={({ active, label, payload }) => {
        const items = payload ?? [];
        const total = Number(items[0]?.payload?.[TOTAL_KEY]) || 0;
        return (
          <BrutalTooltip
            active={active}
            label={label}
            items={[
              { name: "Total", color: INK.primary, formatted: formatCurrency(total) },
              ...items
                .filter((p) => Number(p.value) > 0)
                .sort((a, b) => Number(b.value) - Number(a.value))
                .map((p) => ({
                  name: String(p.name),
                  color: String(p.color),
                  formatted: formatCurrency(Number(p.value)),
                })),
            ]}
          />
        );
      }}
    />
  );

  // Las áreas se apilan de mayor (abajo) a menor (arriba): el borde superior
  // de la pila es el total del período.
  if (vista === "area") {
    return (
      <ResponsiveContainer width="100%" height={320}>
        <AreaChart data={data} margin={{ top: 8, right: 16, left: 8, bottom: 8 }}>
          {ejes}
          {tooltip({ stroke: SURFACE.divider })}
          {areas.map((area, i) => (
            <Area
              key={area}
              type="monotone"
              dataKey={area}
              name={area}
              stackId="total"
              stroke={seriesColor(i)}
              strokeWidth={2}
              fill={seriesColor(i)}
              fillOpacity={0.15}
              activeDot={{ r: 4 }}
              isAnimationActive
              animationDuration={400}
              animationEasing="ease-out"
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    );
  }

  const conEtiquetas = data.length <= MAX_ETIQUETAS_TOTAL;
  return (
    <ResponsiveContainer width="100%" height={320}>
      <BarChart
        data={data}
        margin={{ top: conEtiquetas ? 24 : 8, right: 16, left: 8, bottom: 8 }}
        barCategoryGap="30%"
      >
        {ejes}
        {tooltip({ fill: SURFACE.canvas })}
        {areas.map((area, i) => (
          <Bar
            key={area}
            dataKey={area}
            name={area}
            stackId="total"
            fill={seriesColor(i)}
            radius={i === areas.length - 1 ? [4, 4, 0, 0] : 0}
            isAnimationActive
            animationDuration={400}
            animationEasing="ease-out"
          />
        ))}
        {/* El total va como marca propia sobre cada columna: un LabelList en la
            última área no se dibuja en los períodos donde esa área vale 0. */}
        {conEtiquetas &&
          data.map((d) => (
            <ReferenceDot
              key={String(d.label)}
              x={d.label}
              y={Number(d[TOTAL_KEY]) || 0}
              r={0}
              label={{
                value: compactCurrency(Number(d[TOTAL_KEY]) || 0),
                position: "top",
                offset: 8,
                fill: INK.primary,
                fontSize: 12,
                fontWeight: 600,
                fontFamily: "var(--font-sans, inherit)",
              }}
            />
          ))}
      </BarChart>
    </ResponsiveContainer>
  );
}
