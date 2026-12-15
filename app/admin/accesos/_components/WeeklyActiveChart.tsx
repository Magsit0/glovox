"use client";

import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { BRAND, INK, SURFACE, axisTick, gridProps } from "@/lib/chart-colors";
import { MESES, fmtFecha, fmtN } from "@/lib/dashboard-traffic/format";
import type { TrafficWeek } from "@/lib/dashboard-traffic/types";

type Datum = TrafficWeek & { mes: string };

function WeekTooltip({ active, payload }: { active?: boolean; payload?: { payload: Datum }[] }) {
  if (!active || !payload?.length) return null;
  const w = payload[0].payload;
  return (
    <div className="rounded-lg border border-[var(--divider)] bg-[var(--surface)] px-3 py-2 font-sans text-sm text-[var(--ink)] shadow-md">
      <p className="mb-1 text-xs text-[var(--ink-muted)]">
        Semana del {fmtFecha(w.week, false)}
        {w.current ? " (en curso)" : ""}
      </p>
      <p className="flex items-baseline gap-2">
        <span className="font-semibold">{fmtN(w.users)}</span>
        <span className="text-[var(--ink-muted)]">{w.users === 1 ? "usuario activo" : "usuarios activos"}</span>
      </p>
      <p className="flex items-baseline gap-2">
        <span className="font-semibold">{fmtN(w.sessions)}</span>
        <span className="text-[var(--ink-muted)]">{w.sessions === 1 ? "sesión" : "sesiones"}</span>
      </p>
    </div>
  );
}

/** Un mes se rotula en su primera semana, si no queda pegado al rótulo anterior. */
function rotularMeses(weeks: TrafficWeek[]): Datum[] {
  const out: Datum[] = [];
  let ultimo = -10;
  weeks.forEach((w, i) => {
    const mes = Number(w.week.slice(5, 7));
    const nuevoMes = i === 0 || mes !== Number(weeks[i - 1].week.slice(5, 7));
    const rotula = nuevoMes && i - ultimo >= 3;
    if (rotula) ultimo = i;
    out.push({ ...w, mes: rotula ? MESES[mes - 1] : "" });
  });
  return out;
}

/**
 * Usuarios activos por semana desde que existe el registro. Una sola serie: las
 * semanas del período elegido en morado, el resto en gris (énfasis, no leyenda).
 * Solo se rotula la última barra.
 */
export default function WeeklyActiveChart({ weeks }: { weeks: TrafficWeek[] }) {
  if (weeks.length === 0) {
    return (
      <div className="flex h-56 items-center justify-center font-sans text-sm text-[var(--ink-subtle)]">
        Sin sesiones registradas para estos filtros.
      </div>
    );
  }
  const data = rotularMeses(weeks);
  const last = data.length - 1;

  return (
    <div className="h-56">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 8, left: -20, bottom: 0 }} barCategoryGap="30%">
          <CartesianGrid {...gridProps} />
          <XAxis
            dataKey="week"
            interval={0}
            tickFormatter={(_: string, i: number) => data[i]?.mes ?? ""}
            tickLine={false}
            axisLine={{ stroke: SURFACE.divider }}
            tick={axisTick}
          />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={axisTick} />
          <Tooltip content={<WeekTooltip />} cursor={{ fill: SURFACE.canvas }} />
          <Bar dataKey="users" radius={[4, 4, 0, 0]} maxBarSize={16} isAnimationActive animationDuration={400} animationEasing="ease-out">
            {data.map((d) => (
              <Cell key={d.week} fill={d.inPeriod ? BRAND.purple : SURFACE.divider} />
            ))}
            <LabelList
              dataKey="users"
              position="top"
              content={(props) => {
                const { x, y, width, value, index } = props as {
                  x?: number | string;
                  y?: number | string;
                  width?: number | string;
                  value?: number | string;
                  index?: number;
                };
                if (index !== last) return null;
                return (
                  <text
                    x={Number(x) + Number(width) / 2}
                    y={Number(y) - 6}
                    textAnchor="middle"
                    fill={INK.primary}
                    fontSize={12}
                    fontWeight={600}
                    fontFamily="var(--font-sans, inherit)"
                  >
                    {value}
                  </text>
                );
              }}
            />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
