"use client";

import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Download, ArrowRightLeft } from "lucide-react";
import { earningsCsv, earningsTotals, type EarningsMonth } from "@/lib/club/earnings";
import s from "@/components/club/theme.module.css";

const number = (value: number, decimals = 0) => value.toLocaleString("es-CL", { maximumFractionDigits: decimals, minimumFractionDigits: decimals });
const money = (value: number | null, currency = "CLP") => value === null ? "No disponible" : `${currency === "PEN" ? "S/" : "$"} ${number(value, currency === "PEN" ? 2 : 0)}`;
const compact = (value: number | null) => value === null ? "—" : `$ ${new Intl.NumberFormat("es-CL", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`;
const monthName = (month: string, short = false) => new Intl.DateTimeFormat("es-CL", { month: short ? "short" : "long", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));
const series = [
  { key: "chile", name: "Chile", color: "var(--color-green-600)" },
  { key: "peruClp", name: "Perú · equivalente CLP", color: "var(--color-orange-500)" },
  { key: "memberships", name: "Membresías", color: "var(--color-neutral-500)" },
];

function downloadCsv(rows: EarningsMonth[], year: number) {
  const url = URL.createObjectURL(new Blob([earningsCsv(rows)], { type: "text/csv;charset=utf-8;" }));
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = `venta-club-${year}.csv`; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function EarningsChart({ rows, year, currentYear, currentMonth, mpAvailable }: {
  rows: EarningsMonth[]; year: number; currentYear: number; currentMonth: string; mpAvailable: boolean;
}) {
  const totals = earningsTotals(rows), missing = rows.filter(row => row.peruClp === null);
  const activeSeries = mpAvailable ? series : series.slice(0, 2);
  const hasActivity = rows.some(row => row.ticketsCl || row.ticketsPe || row.memberships);
  const chartRows = rows.map(row => ({ ...row, label: monthName(row.month, true) }));
  const rateThrough = rows.map(row => row.rateThrough ?? "").sort().at(-1);
  const cards = [
    { label: mpAvailable ? "Total referencial · CLP" : "Total tickets · CLP", value: totals.total, note: missing.length ? "Hay meses pendientes de conversión" : "Conversión histórica mes a mes" },
    { label: "Chile · CLP", value: totals.chile, note: `${number(rows.reduce((sum, row) => sum + row.ticketsCl, 0))} tickets` },
    { label: "Perú · equivalente CLP", value: totals.peruClp, note: `${money(totals.peru, "PEN")} originales` },
    { label: "Membresías · CLP", value: totals.memberships, note: mpAvailable ? "Cobros aprobados en Mercado Pago" : "Sin desglose por país" },
  ];
  return <>
    <div className={s.earningsToolbar}>
      <form className={s.earningsYear} action="/club/earnings" method="get">
        <label className={s.field}>Año<select name="year" className={s.control} defaultValue={year}>
          {Array.from({ length: currentYear - 2024 }, (_, i) => currentYear - i).map(value => <option key={value} value={value}>{value}{value === currentYear ? " · en curso" : ""}</option>)}
        </select></label><button className={s.button}>Ver año</button>
      </form>
      <button className={s.secondary} onClick={() => downloadCsv(rows, year)}><Download size={14} />Descargar CSV</button>
    </div>
    <div className={s.kpis}>{cards.map((card, i) => <article className={`${s.kpi} ${i === 0 ? s.earningsTotal : ""}`} key={card.label}>
      <p className={s.kpiTop}>{card.label}</p><p className={s.figure} title={money(card.value)}>{compact(card.value)}</p><p className={s.kpiNote}>{card.note}</p>
    </article>)}</div>
    {missing.length > 0 && <p className={s.callout} role="status"><ArrowRightLeft size={16} aria-hidden="true" />
      Falta la tasa histórica de {missing.map(row => monthName(row.month)).join(", ")}. Los montos originales en PEN siguen disponibles; el total en CLP queda pendiente.
    </p>}
    <section className={s.panel} aria-label="Evolución de Venta Club">
      <div className={s.panelHeader}><div><h2>Ventas por mes</h2><p className={s.subtitle}>{year} · Montos expresados en CLP{year === currentYear ? " · mes en curso parcial" : ""}</p></div></div>
      <div className={s.earningsLegend}>{activeSeries.map(item => <span key={item.key}><i style={{ background: item.color }} aria-hidden="true" />{item.name}</span>)}</div>
      {!hasActivity ? <p className={s.empty}>No hay ventas registradas en este año.</p> : <div className={`${s.chart} ${s.earningsChart}`}>
        <ResponsiveContainer width="100%" height="100%" minWidth={0} initialDimension={{ width: 700, height: 300 }}>
          <BarChart data={chartRows} margin={{ top: 12, right: 22, left: 0, bottom: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="var(--color-border-subtle)" strokeDasharray="3 4" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: "var(--color-text-secondary)", fontSize: 11 }} minTickGap={12} />
            <YAxis tickFormatter={compact} tickLine={false} axisLine={false} tick={{ fill: "var(--color-text-secondary)", fontSize: 11 }} width={66} />
            <Tooltip cursor={{ fill: "var(--color-surface-tint)" }} content={({ active, payload, label }) => active && payload?.length ? <div className={s.tooltip}>
              <strong>{label} · {year}</strong>{payload.map(item => <p key={String(item.dataKey)}>{item.name}: {money(item.value == null ? null : Number(item.value))}</p>)}
            </div> : null} />
            {activeSeries.map(item => <Bar key={item.key} name={item.name} dataKey={item.key} stackId="sales" fill={item.color} maxBarSize={48} isAnimationActive={false} />)}
          </BarChart>
        </ResponsiveContainer>
      </div>}
    </section>
    <section className={s.panel} aria-labelledby="earnings-detail">
      <div className={s.panelHeader}><div><h2 id="earnings-detail">Detalle mensual</h2><p className={s.subtitle}>Monto original, tasa aplicada y equivalente en pesos chilenos.</p>{rateThrough && <p className={s.small}>Última referencia: {rateThrough.split("-").reverse().join("/")}</p>}</div><span className={s.status}><ArrowRightLeft size={12} />Promedio mensual</span></div>
      <div className={`${s.tableWrap} ${s.earningsTable}`} role="region" aria-label="Detalle mensual de ventas y tipos de cambio" tabIndex={0}>
        <table className={s.table}><thead><tr><th>Mes</th><th className={s.right}>Chile · CLP</th><th className={s.right}>Perú · PEN</th><th className={s.right}>CLP por PEN</th><th className={s.right}>Perú · CLP</th>{mpAvailable && <th className={s.right}>Membresías · CLP</th>}<th className={s.right}>Total · CLP</th></tr></thead>
          <tbody>{rows.map(row => <tr key={row.month}>
            <th scope="row"><span className={s.earningsMonth}>{monthName(row.month)}</span>{row.month === currentMonth && <span className={s.small}>En curso</span>}</th>
            <td className={s.right}>{money(row.chile)}</td><td className={s.right}>{money(row.peru, "PEN")}</td>
            <td className={s.right}>{row.rate === null ? "—" : <span title={`${row.rateDays} días con datos · hasta ${row.rateThrough}`}>{number(row.rate, 2)}</span>}</td>
            <td className={s.right}>{row.peruClp === null ? "Pendiente" : money(row.peruClp)}</td>
            {mpAvailable && <td className={s.right}>{money(row.memberships)}</td>}
            <td className={s.right}><strong>{row.total === null ? "Pendiente" : money(row.total)}</strong></td>
          </tr>)}</tbody>
          <tfoot><tr><th scope="row">Total {year}</th><td className={s.right}>{money(totals.chile)}</td><td className={s.right}>{money(totals.peru, "PEN")}</td><td className={s.right}>Por mes</td><td className={s.right}>{money(totals.peruClp)}</td>{mpAvailable && <td className={s.right}>{money(totals.memberships)}</td>}<td className={s.right}>{money(totals.total)}</td></tr></tfoot>
        </table>
      </div>
    </section>
    <details className={s.footer}><summary>Cómo se calculan las ventas y la conversión</summary>
      <p>La tasa de cada mes es el promedio de los cruces diarios CLP/USD ÷ PEN/USD, usando solo fechas con ambas cotizaciones. Chile utiliza la referencia histórica de BigQuery; Perú, la <a className={s.textButton} href="https://estadisticas.bcrp.gob.pe/estadisticas/series/diarias/resultados/PD04638PD" target="_blank" rel="noreferrer">serie interbancaria de venta del BCRP</a>. El mes en curso utiliza las observaciones publicadas hasta ahora. Las tasas y sus fechas están incluidas en el CSV.</p>
      <p>Las ventas mantienen los criterios del reporte histórico: tickets con código FF en eventos GLO/GLP desde 2025, con cargos incluidos. Su cobertura puede diferir del ranking de vendedores. Las membresías corresponden a los cobros aprobados PRIME y PRIME_YEARLY de Mercado Pago.</p>
    </details>
  </>;
}
