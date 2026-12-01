"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ClubReport } from "@/lib/club/types";
import s from "./theme.module.css";

export default function Evolution({ data }: { data: ClubReport["months"] }) {
  const [metric, setMetric] = useState<"tickets" | "sellers">("tickets");
  const daily = data[0]?.month.length === 10;
  const rows = data.map(m => ({ ...m, label: new Intl.DateTimeFormat("es-CL", { month: "short", ...(daily ? { day: "numeric" as const } : { year: "2-digit" as const }), timeZone: "UTC" }).format(new Date(`${m.month}${daily ? "" : "-01"}T12:00:00Z`)) }));
  return <section className={s.panel} aria-label={daily ? "Evolución diaria" : "Evolución mensual"}>
    <div className={s.panelHeader}><div><h2>Evolución del Club</h2><p className={s.subtitle}>{daily ? "Día a día" : "Mes a mes"}, dentro del período seleccionado.</p></div><div className={s.chartSwitch}><button aria-pressed={metric === "tickets"} onClick={() => setMetric("tickets")}>Tickets</button><button aria-pressed={metric === "sellers"} onClick={() => setMetric("sellers")}>Vendedores</button></div></div>
    {!data.length ? <div className={s.empty}>No hay ventas en este período.</div> : <div className={s.chart}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 500, height: 265 }}><BarChart data={rows} margin={{ top: 15, right: 20, left: 0, bottom: 0 }} accessibilityLayer>
        <CartesianGrid vertical={false} stroke="var(--color-border-subtle)" strokeDasharray="3 4" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--color-text-secondary)", fontSize: 11 }} minTickGap={20} />
        <YAxis tickLine={false} axisLine={false} tick={{ fill: "var(--color-text-secondary)", fontSize: 11 }} width={48} allowDecimals={false} />
        <Tooltip cursor={{ fill: "var(--color-surface-tint)" }} content={({ active, payload, label }) => active && payload?.length ? <div className={s.tooltip}><strong>{label}</strong><p>{Number(payload[0].value).toLocaleString("es-CL")} {metric === "tickets" ? "tickets" : "vendedores"}</p></div> : null} />
        <Bar name={metric === "tickets" ? "Tickets" : "Vendedores"} dataKey={metric} fill={metric === "tickets" ? "var(--color-green-600)" : "var(--color-orange-500)"} radius={[5, 5, 0, 0]} maxBarSize={48} isAnimationActive={false} />
      </BarChart></ResponsiveContainer></div>}
  </section>;
}
