"use client";

import { useMemo } from "react";
import {
  Bar,
  BarChart,
  Cell,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Inbox } from "lucide-react";
import { useFilters } from "@/components/cierre-mensual/context/DashboardContext";
import { BrutalTooltip } from "@/components/cierre-mensual/charts/ChartTooltip";
import { axisTick, BRAND, INK, SURFACE } from "@/lib/chart-colors";
import {
  BOLSA_DE_AREA,
  categoriaEventoDe,
  CLIENTES_EXTERNOS,
  ESTRUCTURA_AREAS,
  PROPIOS_SIN_EVENTO,
} from "@/lib/unabase/constants";
import { compactCurrency, formatCurrency } from "@/lib/unabase/formatting";

/** Negocios por punta: los N de mayor margen y los N de menor margen. */
const POR_PUNTA = 10;
const NOMBRE_MAX = 30;

// Bolsas anuales de gasto de cada área (BOLSA_DE_AREA, lib/unabase/constants):
// su gasto es real y sigue en los totales, pero no son eventos, así que no
// compiten en el ranking.

export type ResultadoAgrupacion = "negocio" | "area" | "categoria";

export const RESULTADO_AGRUPACIONES: { key: ResultadoAgrupacion; label: string; titulo: string }[] = [
  { key: "negocio", label: "Negocio", titulo: "Resultado por negocio" },
  { key: "area", label: "Área", titulo: "Resultado por área de negocio" },
  { key: "categoria", label: "Categoría", titulo: "Resultado por categoría de evento" },
];

// Negocios sin evento: tres grupos (CLIENTES_EXTERNOS, ESTRUCTURA_AREAS,
// PROPIOS_SIN_EVENTO), definidos junto a categoriaEventoDe en lib/unabase/constants.
const categoriaDe = categoriaEventoDe;

interface Fila {
  nombre: string;
  /** Subtítulo del tooltip: EventoID del negocio o cantidad de negocios del grupo. */
  detalle: string;
  /** Desglose en el tooltip ("Estructura de áreas" y "Propios sin evento asignado"). */
  negocios?: { nombre: string; margen: number }[];
  ingreso: number;
  gasto: number;
  margen: number;
  margenPct: number;
}

const UNIDAD: Record<ResultadoAgrupacion, [string, string]> = {
  negocio: ["negocio", "negocios"],
  area: ["área", "áreas"],
  categoria: ["categoría", "categorías"],
};

export default function BusinessResultChart({
  agrupacion = "negocio",
}: {
  agrupacion?: ResultadoAgrupacion;
}) {
  const { filteredRows } = useFilters();

  // Ranking por margen (mayor arriba). Con más de 2·N filas se muestran solo las
  // dos puntas: el detalle completo vive en la tabla "Resumen por negocio".
  const { data, total } = useMemo(() => {
    let filas: Fila[];
    if (agrupacion === "negocio") {
      filas = filteredRows
        .filter((r) => !BOLSA_DE_AREA.test(r.nombre.trim().toUpperCase()))
        .map((r) => ({
          nombre: r.nombre.trim(),
          detalle: r.EventoID,
          ingreso: r.ingreso,
          gasto: r.gasto,
          margen: r.margen,
          margenPct: r.margenPct,
        }));
    } else {
      // Por área entran también las bolsas anuales: son gasto real del área.
      const grupos = new Map<
        string,
        { ingreso: number; gasto: number; negocios: number; detalle: { nombre: string; margen: number }[] }
      >();
      for (const r of filteredRows) {
        const k = agrupacion === "area" ? r.area_negocio.trim() || "Sin área" : categoriaDe(r);
        const g = grupos.get(k) ?? { ingreso: 0, gasto: 0, negocios: 0, detalle: [] };
        g.ingreso += r.ingreso;
        g.gasto += r.gasto;
        g.negocios += 1;
        g.detalle.push({ nombre: r.nombre.trim(), margen: r.margen });
        grupos.set(k, g);
      }
      filas = [...grupos].map(([nombre, g]) => ({
        nombre,
        detalle: `${g.negocios} ${g.negocios === 1 ? "negocio" : "negocios"}`,
        negocios:
          nombre === PROPIOS_SIN_EVENTO || nombre === ESTRUCTURA_AREAS
            ? [...g.detalle].sort((a, b) => a.margen - b.margen)
            : undefined,
        ingreso: g.ingreso,
        gasto: g.gasto,
        margen: g.ingreso - g.gasto,
        margenPct: g.ingreso ? (g.ingreso - g.gasto) / g.ingreso : 0,
      }));
    }
    filas.sort((a, b) => b.margen - a.margen);
    const data =
      filas.length <= POR_PUNTA * 2
        ? filas
        : [...filas.slice(0, POR_PUNTA), ...filas.slice(-POR_PUNTA)];
    return { data, total: filas.length };
  }, [filteredRows, agrupacion]);

  if (!data.length) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 font-sans text-sm text-[#999999]">
        <Inbox className="h-6 w-6" />
        Sin negocios visibles
      </div>
    );
  }

  const recortado = data.length < total;

  // Aire para el monto escrito al final de cada barra, medido sobre el rango
  // completo: un % de cada punta no alcanza cuando un lado es mucho más corto.
  const min = Math.min(0, ...data.map((f) => f.margen));
  const max = Math.max(0, ...data.map((f) => f.margen));
  const aire = (max - min) * 0.14;
  const dominio: [number, number] = [min < 0 ? min - aire : 0, max > 0 ? max + aire : 0];

  return (
    <div className="flex flex-col gap-2">
      <p className="font-sans text-xs text-[#999999]">
        {recortado
          ? `Las ${POR_PUNTA} filas con mayor margen y las ${POR_PUNTA} con menor, de ${total} ${UNIDAD[agrupacion][1]}.`
          : `${total} ${UNIDAD[agrupacion][total === 1 ? 0 : 1]}, de mayor a menor margen.`}
        {agrupacion === "negocio" &&
          ` Sin las bolsas anuales de gasto por área. El detalle completo está en "Resumen por negocio".`}
        {agrupacion === "area" && " Incluye las bolsas anuales de gasto de cada área."}
        {agrupacion === "categoria" &&
          ` Categoría de evento sin temporada. Los negocios sin evento se separan en "${CLIENTES_EXTERNOS}", "${ESTRUCTURA_AREAS}" (bolsas anuales) y "${PROPIOS_SIN_EVENTO}" (falta vincularlos a su evento en Unabase).`}
      </p>
      <ResponsiveContainer width="100%" height={data.length * 30 + 48}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 8, right: 16, left: 8, bottom: 8 }}
          barCategoryGap="25%"
        >
          {/* Sin eje de montos: cada barra lleva el suyo escrito al final. */}
          <XAxis
            type="number"
            hide
            domain={dominio}
          />
          <YAxis
            type="category"
            dataKey="nombre"
            width={230}
            axisLine={false}
            tickLine={false}
            interval={0}
            tick={({ x, y, payload }) => {
              const nombre = String(payload.value);
              const corto =
                nombre.length > NOMBRE_MAX ? `${nombre.slice(0, NOMBRE_MAX - 1)}…` : nombre;
              return (
                <text x={x} y={y} dy={4} textAnchor="end" {...axisTick} fill={INK.muted}>
                  <title>{nombre}</title>
                  {corto}
                </text>
              );
            }}
          />
          <ReferenceLine x={0} stroke={SURFACE.divider} />
          <Tooltip
            cursor={{ fill: SURFACE.canvas }}
            content={({ active, payload }) => {
              const f = payload?.[0]?.payload as Fila | undefined;
              if (!f) return null;
              return (
                <BrutalTooltip
                  active={active}
                  label={f.detalle && f.detalle !== f.nombre ? `${f.nombre} · ${f.detalle}` : f.nombre}
                  items={[
                    {
                      name: "Margen",
                      color: f.margen >= 0 ? BRAND.green : BRAND.pink,
                      formatted: `${formatCurrency(f.margen)} (${(f.margenPct * 100).toFixed(1)}%)`,
                    },
                    { name: "Ingreso", color: INK.subtle, formatted: formatCurrency(f.ingreso) },
                    { name: "Gasto", color: INK.subtle, formatted: formatCurrency(f.gasto) },
                    ...(f.negocios ?? []).map((n) => ({
                      name: n.nombre,
                      color: n.margen >= 0 ? BRAND.green : BRAND.pink,
                      formatted: compactCurrency(n.margen),
                    })),
                  ]}
                />
              );
            }}
          />
          <Bar
            dataKey="margen"
            name="Margen"
            isAnimationActive
            animationDuration={400}
            animationEasing="ease-out"
          >
            {data.map((f, i) => (
              <Cell key={i} fill={f.margen >= 0 ? BRAND.green : BRAND.pink} />
            ))}
            <LabelList
              dataKey="margen"
              content={({ x, y, width, height, value }) => {
                const v = Number(value);
                const izq = Math.min(Number(x), Number(x) + Number(width));
                const der = Math.max(Number(x), Number(x) + Number(width));
                return (
                  <text
                    x={v >= 0 ? der + 6 : izq - 6}
                    y={Number(y) + Number(height) / 2}
                    dy={4}
                    textAnchor={v >= 0 ? "start" : "end"}
                    fill={INK.primary}
                    fontSize={12}
                    fontWeight={600}
                    fontFamily="var(--font-sans, inherit)"
                  >
                    {compactCurrency(v)}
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
