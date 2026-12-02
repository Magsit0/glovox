"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChevronRight, Inbox } from "lucide-react";
import Panel from "@/components/cierre-mensual/financiero/Panel";
import type {
  AsignacionEstructura,
  FinBusiness,
} from "@/components/cierre-mensual/financiero/FinancieroTab";
import { ChartTooltip } from "@/components/cierre-mensual/charts/ChartTooltip";
import { axisTick, BRAND, gridProps, SURFACE } from "@/lib/chart-colors";
import {
  periodKeyAnterior,
  periodKeyFromMonth,
  periodKeyFromTs,
  periodLabel,
  type PeriodGrain,
} from "@/lib/unabase/dates";
import { esBolsaDeArea } from "@/lib/unabase/constants";
import { compactCurrency, formatCurrency } from "@/lib/unabase/formatting";
import type { EstructuraMensualRow } from "@/lib/unabase/types";

interface EstructuraState {
  rows: EstructuraMensualRow[];
  loading: boolean;
  error: string | null;
}

interface Props {
  finRows: FinBusiness[];
  estructura: EstructuraState;
  /** Presente cuando hay un filtro activo: la estructura viene ya repartida. */
  asignacion: AsignacionEstructura | null;
  grain: PeriodGrain;
  /** "ene–nov" si cada período está cortado a la misma fecha; null si va completo. */
  corte?: string | null;
}

/** Texto de la fila de variación según el período. */
const ETIQUETA_VARIACION: Record<PeriodGrain, string> = {
  year: "vs año anterior",
  season: "vs temporada anterior",
  quarter: "vs mismo trimestre del año anterior",
  month: "vs mismo mes del año anterior",
};

interface PeriodValues {
  ingreso: number;
  gastoDirecto: number;
  estructura: number;
  /** Desglose por categoría (montos positivos). */
  gastoPorCat: Record<string, number>;
  estructuraPorCat: Record<string, number>;
}

type Desplegable = "gasto" | "estructura";

/** Categorías que no cuadran con el total (notas de crédito, líneas negativas). */
const AJUSTES = "Ajustes y notas de crédito";

const vacio = (): PeriodValues => ({
  ingreso: 0,
  gastoDirecto: 0,
  estructura: 0,
  gastoPorCat: {},
  estructuraPorCat: {},
});

/** Categorías de un desglose ordenadas por total, de mayor a menor. */
function categoriasOrdenadas(byPeriod: Map<string, PeriodValues>, campo: "gastoPorCat" | "estructuraPorCat") {
  const totales = new Map<string, number>();
  byPeriod.forEach((v) => {
    for (const [cat, monto] of Object.entries(v[campo])) {
      totales.set(cat, (totales.get(cat) ?? 0) + monto);
    }
  });
  return [...totales]
    .filter(([, t]) => Math.abs(t) >= 1)
    .sort((a, b) => (a[0] === AJUSTES ? 1 : b[0] === AJUSTES ? -1 : b[1] - a[1]))
    .map(([cat, total]) => ({ cat, total }));
}

const ymFromTs = (ts: number): string => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

export default function EstadoResultadosSection({
  finRows,
  estructura,
  asignacion,
  grain,
  corte = null,
}: Props) {
  const etiquetaEstructura = asignacion ? "Estructura asignada" : "Gasto de estructura GLOVOX";
  const estructuraOk = !estructura.loading && !estructura.error;
  const [abiertas, setAbiertas] = useState<ReadonlySet<Desplegable>>(() => new Set());
  const toggle = (d: Desplegable) =>
    setAbiertas((prev) => {
      const next = new Set(prev);
      if (next.has(d)) next.delete(d);
      else next.add(d);
      return next;
    });

  const data = useMemo(() => {
    if (!finRows.length) return null;

    const byPeriod = new Map<string, PeriodValues>();
    // Por año calendario, para la nota de comparabilidad entre años.
    const porAnio = new Map<string, { bolsas: number; estructura: number }>();
    const anio = (y: string) => {
      const curr = porAnio.get(y) ?? { bolsas: 0, estructura: 0 };
      porAnio.set(y, curr);
      return curr;
    };
    let minYM = "9999-99";
    let maxYM = "0000-00";

    finRows.forEach(({ b, ts }) => {
      const key = periodKeyFromTs(ts, grain);
      const curr = byPeriod.get(key) ?? vacio();
      curr.ingreso += b.ingreso;
      curr.gastoDirecto += b.gasto;
      for (const [cat, monto] of Object.entries(b.categoriasGasto)) {
        curr.gastoPorCat[cat] = (curr.gastoPorCat[cat] ?? 0) + monto;
      }
      byPeriod.set(key, curr);
      const ym = ymFromTs(ts);
      if (ym < minYM) minYM = ym;
      if (ym > maxYM) maxYM = ym;
      if (esBolsaDeArea(b.nombre)) anio(ym.slice(0, 4)).bolsas += b.gasto;
    });

    // La estructura se acota al rango de meses visibles: la nómina/oficina de
    // un mes cuenta aunque ese mes no tenga eventos (el overhead corre igual),
    // pero no se arrastran meses fuera del timeline mostrado.
    estructura.rows.forEach((r) => {
      if (!r.mes || r.mes < minYM || r.mes > maxYM) return;
      const key = periodKeyFromMonth(r.mes, grain);
      const curr = byPeriod.get(key) ?? vacio();
      curr.estructura += r.gasto;
      anio(r.mes.slice(0, 4)).estructura += r.gasto;
      for (const [cat, monto] of Object.entries(r.categorias ?? {})) {
        curr.estructuraPorCat[cat] = (curr.estructuraPorCat[cat] ?? 0) + monto;
      }
      byPeriod.set(key, curr);
    });

    // El desglose siempre cuadra con su total: lo que las categorías no
    // explican (líneas negativas que no entran a categoriasGasto) va a AJUSTES.
    byPeriod.forEach((v) => {
      const sumaGasto = Object.values(v.gastoPorCat).reduce((a, n) => a + n, 0);
      if (Math.abs(v.gastoDirecto - sumaGasto) >= 1) v.gastoPorCat[AJUSTES] = v.gastoDirecto - sumaGasto;
      const sumaEstr = Object.values(v.estructuraPorCat).reduce((a, n) => a + n, 0);
      if (sumaEstr && Math.abs(v.estructura - sumaEstr) >= 1) v.estructuraPorCat[AJUSTES] = v.estructura - sumaEstr;
    });

    const keys = [...byPeriod.keys()].sort((a, b) => a.localeCompare(b));
    const totals = { ingreso: 0, gastoDirecto: 0, estructura: 0 };
    keys.forEach((k) => {
      const v = byPeriod.get(k)!;
      totals.ingreso += v.ingreso;
      totals.gastoDirecto += v.gastoDirecto;
      totals.estructura += v.estructura;
    });

    const anios = [...porAnio.keys()].sort();
    const primero = anios[0];
    const ultimo = anios[anios.length - 1];
    const comparabilidad =
      anios.length >= 2
        ? {
            desde: primero,
            hasta: ultimo,
            bolsasDesde: porAnio.get(primero)!.bolsas,
            bolsasHasta: porAnio.get(ultimo)!.bolsas,
            estructuraDesde: porAnio.get(primero)!.estructura,
            estructuraHasta: porAnio.get(ultimo)!.estructura,
            ultimoParcial: maxYM.slice(0, 4) === ultimo && maxYM.slice(5) !== "12",
          }
        : null;

    return {
      byPeriod,
      keys,
      totals,
      comparabilidad,
      catsGasto: categoriasOrdenadas(byPeriod, "gastoPorCat"),
      catsEstructura: categoriasOrdenadas(byPeriod, "estructuraPorCat"),
    };
  }, [finRows, estructura.rows, grain]);

  if (!data) {
    return (
      <Panel title="Estado de resultados">
        <EmptyState />
      </Panel>
    );
  }

  const { byPeriod, keys, totals, comparabilidad, catsGasto, catsEstructura } = data;
  // Solo en la vista de compañía (sin filtro) y si el período cruza años con
  // bolsas de área: con un filtro de evento las bolsas no entran.
  const mostrarComparabilidad =
    !asignacion &&
    estructuraOk &&
    comparabilidad !== null &&
    (comparabilidad.bolsasDesde > 0 || comparabilidad.bolsasHasta > 0);
  // Sin desglose de estructura (no llegó del servidor) no hay flecha ni aviso.
  const estructuraDesglosable = catsEstructura.length > 0;
  const margen = totals.ingreso - totals.gastoDirecto;
  const margenPct = totals.ingreso ? margen / totals.ingreso : 0;
  const resultado = margen - totals.estructura;
  const resultadoPct = totals.ingreso ? resultado / totals.ingreso : 0;

  // Variación contra el mismo período un año (o temporada) antes, si está en
  // la tabla. Solo sobre una base positiva: desde una pérdida el % no se lee.
  const etiquetaVar = ETIQUETA_VARIACION[grain];
  const variacion = (k: string, valor: (v: PeriodValues) => number): number | null => {
    const prev = byPeriod.get(periodKeyAnterior(k, grain));
    if (!prev) return null;
    const antes = valor(prev);
    if (antes < 1) return null;
    return (valor(byPeriod.get(k)!) - antes) / antes;
  };
  const hayVariacion = keys.some((k) => byPeriod.has(periodKeyAnterior(k, grain)));
  const ingresoDe = (v: PeriodValues) => v.ingreso;
  const margenDe = (v: PeriodValues) => v.ingreso - v.gastoDirecto;
  const resultadoDe = (v: PeriodValues) => v.ingreso - v.gastoDirecto - v.estructura;

  // Segmentos de la cascada: barra invisible `base` + barra visible `val`
  // (waterfall clásico con barras apiladas). `display` guarda el valor con
  // signo para el tooltip.
  const waterfall = [
    seg("Ingresos", 0, totals.ingreso, totals.ingreso, BRAND.green),
    seg("Gasto directo", totals.ingreso, margen, -totals.gastoDirecto, BRAND.pink),
    seg("Margen de contribución", 0, margen, margen, BRAND.purple),
    ...(estructuraOk
      ? [
          seg(
            asignacion ? "Estructura asignada" : "Gasto de estructura",
            margen,
            resultado,
            -totals.estructura,
            BRAND.orange,
          ),
          seg("Resultado operacional", 0, resultado, resultado, resultado >= 0 ? BRAND.green : BRAND.pink),
        ]
      : []),
  ];

  const kpis = [
    {
      label: "Ingresos",
      value: compactCurrency(totals.ingreso),
      sub: "Venta de los negocios visibles",
      dot: null as string | null,
    },
    {
      label: "Margen de contribución",
      value: compactCurrency(margen),
      sub: totals.ingreso ? `${(margenPct * 100).toFixed(1)}% del ingreso` : "—",
      dot: margen >= 0 ? "#B1D750" : "#ED75A0",
    },
    {
      label: asignacion ? "Estructura asignada" : "Gasto de estructura",
      value: estructuraOk ? compactCurrency(totals.estructura) : estructura.loading ? "…" : "—",
      sub: asignacion
        ? `${pctTexto(asignacion.aporte)} de la estructura GLOVOX, según aporte a ingresos`
        : "Total GLOVOX del período",
      dot: null,
    },
    {
      label: "Resultado operacional",
      value: estructuraOk ? compactCurrency(resultado) : estructura.loading ? "…" : "—",
      sub: estructuraOk && totals.ingreso ? `${(resultadoPct * 100).toFixed(1)}% del ingreso` : "—",
      dot: estructuraOk ? (resultado >= 0 ? "#B1D750" : "#ED75A0") : null,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((k) => (
          <article
            key={k.label}
            className="flex flex-col gap-2 rounded-lg border border-[#E5E5E5] bg-white p-6"
          >
            <div className="font-sans text-xs text-[#666666]">{k.label}</div>
            <div className="mt-2 truncate font-display text-4xl font-extrabold leading-none tracking-tight text-[#333333]">
              {k.value}
            </div>
            <div className="mt-3 flex items-center gap-2">
              {k.dot && (
                <span
                  className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: k.dot }}
                />
              )}
              <span className="truncate font-sans text-xs text-[#666666]">{k.sub}</span>
            </div>
          </article>
        ))}
      </section>

      <Panel
        title="Estado de resultados"
        subtitle="Ingresos → gasto directo de eventos → margen de contribución → estructura → resultado operacional"
      >
        {estructura.error && (
          <div className="flex items-start gap-3 rounded-lg border border-[#ED75A0] bg-white p-4">
            <span className="mt-1.5 inline-block h-2 w-2 shrink-0 rounded-full bg-[#ED75A0]" />
            <p className="flex-1 font-sans text-sm text-[#333333]">
              No se pudo cargar el gasto de estructura: {estructura.error}. Se
              muestra el estado de resultados hasta el margen de contribución.
            </p>
          </div>
        )}
        <ResponsiveContainer width="100%" height={320}>
          <BarChart
            data={waterfall}
            margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
            barCategoryGap="25%"
          >
            <CartesianGrid {...gridProps} />
            <XAxis
              dataKey="name"
              tick={axisTick}
              axisLine={{ stroke: SURFACE.divider }}
              tickLine={false}
              interval={0}
            />
            <YAxis
              tick={axisTick}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v: number) => compactCurrency(v)}
            />
            <Tooltip
              cursor={{ fill: SURFACE.canvas }}
              content={({ active, label, payload }) => {
                const row = payload?.find((p) => p.dataKey === "val");
                const datum = row?.payload as (typeof waterfall)[number] | undefined;
                return (
                  <ChartTooltip
                    active={active}
                    label={label}
                    items={
                      datum
                        ? [
                            {
                              name: "Monto",
                              color: datum.color,
                              formatted: formatCurrency(datum.display),
                            },
                          ]
                        : []
                    }
                  />
                );
              }}
            />
            <Bar dataKey="base" stackId="wf" fill="transparent" isAnimationActive={false} />
            <Bar
              dataKey="val"
              stackId="wf"
              radius={[4, 4, 0, 0]}
              isAnimationActive
              animationDuration={400}
              animationEasing="ease-out"
            >
              {waterfall.map((w) => (
                <Cell key={w.name} fill={w.color} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
        <p className="font-sans text-xs text-[#999999]">
          {asignacion
            ? "La estructura asignada es la parte del gasto interno GLOVOX (sueldos, oficina y administración, en neto) que corresponde al filtro según su aporte a los ingresos, mes a mes."
            : "El gasto de estructura es el total del gasto interno GLOVOX (sueldos, oficina y administración, en neto) de los meses visibles."}
        </p>
      </Panel>

      <Panel
        title="Estado de resultados por período"
        subtitle={
          corte
            ? `Cada negocio imputado al período de su fecha de realización · cada período cortado en ${corte}`
            : "Cada negocio imputado al período de su fecha de realización"
        }
      >
        {asignacion && estructuraOk && <NotaAsignacion a={asignacion} />}
        {mostrarComparabilidad && comparabilidad && (
          <NotaComparabilidad c={comparabilidad} />
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
                <th className="sticky left-0 z-10 whitespace-nowrap bg-[#FAFAFA] px-4 py-3 text-left font-sans text-xs font-medium text-[#666666]">
                  Línea
                </th>
                {keys.map((k) => (
                  <th
                    key={k}
                    className="px-4 py-3 text-right font-sans text-xs font-medium text-[#666666]"
                  >
                    {periodLabel(k, grain)}
                  </th>
                ))}
                <th className="px-4 py-3 text-right font-sans text-xs font-medium text-[#333333]">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              <MoneyRow
                label="Ingresos"
                keys={keys}
                get={(k) => byPeriod.get(k)!.ingreso}
                total={totals.ingreso}
              />
              {hayVariacion && (
                <VarRow label={`Var. ingresos ${etiquetaVar}`} keys={keys} get={(k) => variacion(k, ingresoDe)} />
              )}
              <MoneyRow
                label="Gasto directo de eventos"
                keys={keys}
                get={(k) => -byPeriod.get(k)!.gastoDirecto}
                total={-totals.gastoDirecto}
                abierto={abiertas.has("gasto")}
                onToggle={catsGasto.length ? () => toggle("gasto") : undefined}
              />
              {abiertas.has("gasto") &&
                catsGasto.map(({ cat, total }) => (
                  <DetailRow
                    key={cat}
                    label={cat}
                    keys={keys}
                    get={(k) => -(byPeriod.get(k)!.gastoPorCat[cat] ?? 0)}
                    total={-total}
                  />
                ))}
              <MoneyRow
                label="Margen de contribución"
                keys={keys}
                get={(k) => {
                  const v = byPeriod.get(k)!;
                  return v.ingreso - v.gastoDirecto;
                }}
                total={margen}
                bold
                signColor
              />
              <PercentRow
                label="% margen de contribución"
                keys={keys}
                get={(k) => {
                  const v = byPeriod.get(k)!;
                  return v.ingreso ? (v.ingreso - v.gastoDirecto) / v.ingreso : null;
                }}
                total={totals.ingreso ? margenPct : null}
              />
              {hayVariacion && (
                <VarRow label={`Var. margen ${etiquetaVar}`} keys={keys} get={(k) => variacion(k, margenDe)} />
              )}
              {estructuraOk && (
                <>
                  <MoneyRow
                    label={etiquetaEstructura}
                    keys={keys}
                    get={(k) => -byPeriod.get(k)!.estructura}
                    total={-totals.estructura}
                    abierto={abiertas.has("estructura")}
                    onToggle={estructuraDesglosable ? () => toggle("estructura") : undefined}
                  />
                  {abiertas.has("estructura") &&
                    estructuraDesglosable &&
                    catsEstructura.map(({ cat, total }) => (
                      <DetailRow
                        key={cat}
                        label={cat}
                        keys={keys}
                        get={(k) => -(byPeriod.get(k)!.estructuraPorCat[cat] ?? 0)}
                        total={-total}
                      />
                    ))}
                  <MoneyRow
                    label="Resultado operacional"
                    keys={keys}
                    get={(k) => {
                      const v = byPeriod.get(k)!;
                      return v.ingreso - v.gastoDirecto - v.estructura;
                    }}
                    total={resultado}
                    bold
                    signColor
                  />
                  <PercentRow
                    label="% resultado operacional"
                    keys={keys}
                    get={(k) => {
                      const v = byPeriod.get(k)!;
                      return v.ingreso
                        ? (v.ingreso - v.gastoDirecto - v.estructura) / v.ingreso
                        : null;
                    }}
                    total={totals.ingreso ? resultadoPct : null}
                  />
                  {hayVariacion && (
                    <VarRow
                      label={`Var. resultado ${etiquetaVar}`}
                      keys={keys}
                      get={(k) => variacion(k, resultadoDe)}
                    />
                  )}
                </>
              )}
            </tbody>
          </table>
        </div>
        {!asignacion && (
          <p className="font-sans text-xs text-[#999999]">
            Un período puede mostrar estructura sin ingresos (meses sin eventos
            dentro del rango visible): el overhead corre igual.
          </p>
        )}
      </Panel>
    </div>
  );
}

function pctTexto(v: number): string {
  if (v > 0 && v < 0.001) return "<0,1%";
  return `${(v * 100).toFixed(1).replace(".", ",")}%`;
}

/**
 * Explica el reparto cuando hay un filtro activo: qué parte de los ingresos
 * aportó el filtro y cuánta estructura carga por eso.
 */
function NotaAsignacion({ a }: { a: AsignacionEstructura }) {
  return (
    <div className="flex items-start gap-3 rounded-lg border border-[#E5E5E5] bg-[var(--surface-sunken)] px-4 py-3">
      <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#9F99F8]" />
      <p className="font-sans text-sm text-[#333333]">
        <span className="font-medium">Filtro activo: la estructura se reparte según aporte.</span>{" "}
        En los meses visibles, el filtro aportó{" "}
        <span className="font-medium tabular-nums">{pctTexto(a.aporte)}</span> de los ingresos
        de Glovox ({compactCurrency(a.ingresoFiltro)} de {compactCurrency(a.ingresoTotal)}), así
        que carga <span className="font-medium tabular-nums">{compactCurrency(a.estructuraAsignada)}</span>{" "}
        de los {compactCurrency(a.estructuraTotal)} de estructura. El reparto es mes a mes: un mes
        sin ingresos del filtro no carga estructura.
      </p>
    </div>
  );
}

interface Comparabilidad {
  desde: string;
  hasta: string;
  bolsasDesde: number;
  bolsasHasta: number;
  estructuraDesde: number;
  estructuraHasta: number;
  /** El último año visible no llega a diciembre (año en curso o rango cortado). */
  ultimoParcial: boolean;
}

/**
 * Explica por qué la estructura y el margen de contribución no se comparan
 * solos entre años: parte del gasto fijo vive en bolsas anuales de área
 * (dentro del gasto directo) y con los años fue pasando a la estructura.
 */
function NotaComparabilidad({ c }: { c: Comparabilidad }) {
  const hasta = c.ultimoParcial ? `${c.hasta} a la fecha` : c.hasta;
  return (
    <div className="flex items-start gap-3 rounded-lg border border-[#E5E5E5] bg-[var(--surface-sunken)] px-4 py-3">
      <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[#F6C544]" />
      <p className="font-sans text-sm text-[#333333]">
        <span className="font-medium">Ojo al comparar años.</span> Parte del gasto fijo de
        oficina, comunicaciones y operaciones se carga en bolsas anuales por área (como
        «GASTOS OFICINA 2024»), que quedan dentro del gasto directo, y con los años fue
        pasando a la estructura GLOVOX. Bolsas:{" "}
        <span className="font-medium tabular-nums">{compactCurrency(c.bolsasDesde)}</span> en{" "}
        {c.desde} y <span className="font-medium tabular-nums">{compactCurrency(c.bolsasHasta)}</span>{" "}
        en {hasta}; estructura:{" "}
        <span className="font-medium tabular-nums">{compactCurrency(c.estructuraDesde)}</span> y{" "}
        <span className="font-medium tabular-nums">{compactCurrency(c.estructuraHasta)}</span>. Por
        eso el margen de contribución y la estructura no se comparan solos entre años: para
        comparar el gasto fijo, súmalos.
      </p>
    </div>
  );
}

function seg(name: string, start: number, end: number, display: number, color: string) {
  return {
    name,
    base: Math.min(start, end),
    val: Math.abs(end - start),
    display,
    color,
  };
}

function MoneyRow({
  label,
  keys,
  get,
  total,
  bold = false,
  signColor = false,
  abierto = false,
  onToggle,
}: {
  label: string;
  keys: string[];
  get: (k: string) => number;
  total: number;
  bold?: boolean;
  signColor?: boolean;
  /** Fila desplegable: muestra la flecha y abre/cierra su detalle. */
  abierto?: boolean;
  onToggle?: () => void;
}) {
  const cellClass = (v: number) =>
    `px-4 py-3 text-right font-sans text-sm tabular-nums ${
      signColor && v < 0 ? "text-[#ED75A0]" : "text-[#333333]"
    } ${bold ? "font-medium" : ""}`;
  return (
    <tr className="border-b border-[#E5E5E5] transition-colors hover:bg-[#FAFAFA]">
      <td
        className={`sticky left-0 z-10 whitespace-nowrap bg-white px-4 py-3 text-left font-sans text-sm text-[#333333] ${
          bold ? "font-medium" : ""
        }`}
      >
        {onToggle ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={abierto}
            className="-ml-1 inline-flex items-center gap-1 rounded-md px-1 py-0.5 text-left transition-colors hover:bg-[#F0EFFE] hover:text-[#333333]"
          >
            <ChevronRight
              className={`h-4 w-4 shrink-0 text-[#999999] transition-transform duration-150 ${
                abierto ? "rotate-90" : ""
              }`}
            />
            {label}
          </button>
        ) : (
          label
        )}
      </td>
      {keys.map((k) => {
        const v = get(k);
        return (
          <td key={k} className={cellClass(v)}>
            {formatCurrency(v)}
          </td>
        );
      })}
      <td className={cellClass(total)}>{formatCurrency(total)}</td>
    </tr>
  );
}

/** Fila de detalle bajo una fila desplegada: sangría, texto chico, fondo hundido. */
function DetailRow({
  label,
  keys,
  get,
  total,
}: {
  label: string;
  keys: string[];
  get: (k: string) => number;
  total: number;
}) {
  const cls = "px-4 py-2 text-right font-sans text-xs tabular-nums text-[#666666]";
  return (
    <tr className="border-b border-[#E5E5E5] bg-[var(--surface-sunken)]">
      <td className="sticky left-0 z-10 whitespace-nowrap bg-[var(--surface-sunken)] py-2 pl-10 pr-4 text-left font-sans text-xs text-[#666666]">
        {label}
      </td>
      {keys.map((k) => {
        const v = get(k);
        return (
          <td key={k} className={cls}>
            {v ? formatCurrency(v) : "—"}
          </td>
        );
      })}
      <td className={`${cls} font-medium text-[#333333]`}>{formatCurrency(total)}</td>
    </tr>
  );
}

function PercentRow({
  label,
  keys,
  get,
  total,
}: {
  label: string;
  keys: string[];
  get: (k: string) => number | null;
  total: number | null;
}) {
  const fmt = (v: number | null) => (v === null ? "—" : `${(v * 100).toFixed(1)}%`);
  const cls = (v: number | null) =>
    `px-4 py-3 text-right font-sans text-xs tabular-nums ${
      v !== null && v < 0 ? "text-[#ED75A0]" : "text-[#666666]"
    }`;
  return (
    <tr className="border-b border-[#E5E5E5] transition-colors hover:bg-[#FAFAFA]">
      <td className="sticky left-0 z-10 whitespace-nowrap bg-white px-4 py-3 text-left font-sans text-xs text-[#666666]">
        {label}
      </td>
      {keys.map((k) => {
        const v = get(k);
        return (
          <td key={k} className={cls(v)}>
            {fmt(v)}
          </td>
        );
      })}
      <td className={cls(total)}>{fmt(total)}</td>
    </tr>
  );
}

/**
 * Variación contra el mismo período un año antes: punto verde si sube, rosado
 * si baja, "—" si el período anterior no está en la tabla. Sin total: la suma
 * de variaciones no significa nada.
 */
function VarRow({
  label,
  keys,
  get,
}: {
  label: string;
  keys: string[];
  get: (k: string) => number | null;
}) {
  const cls = "px-4 py-2 text-right font-sans text-xs tabular-nums text-[#666666]";
  return (
    <tr className="border-b border-[#E5E5E5] bg-[var(--surface-sunken)]">
      <td className="sticky left-0 z-10 whitespace-nowrap bg-[var(--surface-sunken)] py-2 pl-10 pr-4 text-left font-sans text-xs text-[#666666]">
        {label}
      </td>
      {keys.map((k) => {
        const v = get(k);
        return (
          <td key={k} className={cls}>
            {v === null ? (
              "—"
            ) : (
              <span className="inline-flex items-center justify-end gap-1.5">
                <span
                  className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: Math.abs(v) < 0.0005 ? "#999999" : v > 0 ? "#B1D750" : "#ED75A0" }}
                />
                {v > 0 ? "+" : v < 0 ? "−" : ""}
                {Math.abs(v * 100).toFixed(1).replace(".", ",")}%
              </span>
            )}
          </td>
        );
      })}
      <td className={cls}>—</td>
    </tr>
  );
}

function EmptyState() {
  return (
    <div className="flex h-64 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
      <Inbox className="h-6 w-6" />
      Sin negocios en el alcance filtrado
    </div>
  );
}
