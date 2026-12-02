"use client";

import { useMemo, useState } from "react";
import { motion } from "motion/react";
import { useDashboard } from "@/components/cierre-mensual/context/DashboardContext";
import { useEstructuraData } from "@/components/cierre-mensual/hooks/useEstructuraData";
import EstadoResultadosSection from "@/components/cierre-mensual/financiero/EstadoResultadosSection";
import AnalisisVerticalSection from "@/components/cierre-mensual/financiero/AnalisisVerticalSection";
import DevengoCajaSection from "@/components/cierre-mensual/financiero/DevengoCajaSection";
import DiferenciaPeriodosSection from "@/components/cierre-mensual/financiero/DiferenciaPeriodosSection";
import Segmentos from "@/components/cierre-mensual/financiero/Segmentos";
import {
  mesDentroDelPeriodo,
  parseDateFlexible,
  pasaFiltroFecha,
  resolveFechaFinanciera,
  SEASON_START_MONTH,
  type PeriodGrain,
} from "@/lib/unabase/dates";
import { formatNumber } from "@/lib/unabase/formatting";
import type { BusinessRow, EstructuraMensualRow } from "@/lib/unabase/types";

/**
 * Pestaña "Análisis financiero" — aplica el método de análisis de estados
 * financieros (análisis vertical, estado de resultados y devengo vs caja) a la
 * data de cierres. Los negocios se imputan al período de su FECHA DE EVENTO
 * (categoriaEvento; devengo: cuándo ocurrió); sin evento, la de realización de
 * Unabase; si tampoco existe, la de asignación, y se advierte cuántos negocios
 * caen en ese último fallback. Los filtros superiores usan la misma fecha.
 */

/**
 * Reparto de la estructura cuando hay un filtro activo (marca, área, evento…):
 * cada mes carga la estructura de Glovox multiplicada por el aporte del filtro
 * a los ingresos de ese mes. Montos del rango de meses visible.
 */
export interface AsignacionEstructura {
  /** Ingresos del filtro / ingresos de todos los negocios del mismo alcance de fechas. */
  aporte: number;
  ingresoFiltro: number;
  ingresoTotal: number;
  estructuraTotal: number;
  estructuraAsignada: number;
}

const ymDeTs = (ts: number): string => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const ymdDe = (fecha: string): string | null => {
  const ts = parseDateFlexible(fecha);
  if (!Number.isFinite(ts)) return null;
  const d = new Date(ts);
  return `${ymDeTs(ts)}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Fecha de devengo: la del evento si existe; si no, la de realización. */
const fechaPrimaria = (b: BusinessRow): string =>
  b.fechaEvento && b.fechaEvento !== "Sin dato" ? b.fechaEvento : b.fechaNegocio;

export interface FinBusiness {
  b: BusinessRow;
  /** Timestamp de la fecha financiera (realización → fallback asignación). */
  ts: number;
  usaFallback: boolean;
}

const GRAINS: { key: PeriodGrain; label: string }[] = [
  { key: "month", label: "Mes" },
  { key: "quarter", label: "Trimestre" },
  { key: "year", label: "Año" },
  { key: "season", label: "Temporada" },
];

const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/**
 * Corte "a la misma fecha" para comparar años o temporadas: cada período se
 * queda con sus meses hasta el último mes completo (hoy 2-dic → ene–nov o
 * jul–nov). Sin esto, el año en curso se compara contra años enteros.
 */
interface CorteMismaFecha {
  /** Último mes incluido, como posición dentro del período (0-11). */
  hasta: number;
  /** "ene–nov" | "jul–nov". */
  etiqueta: string;
}

function corteMismaFecha(grain: "year" | "season", hoy: Date): CorteMismaFecha {
  const ultimoMes = (hoy.getMonth() + 11) % 12;
  const primerMes = grain === "season" ? SEASON_START_MONTH : 0;
  return {
    hasta: mesDentroDelPeriodo(ultimoMes, grain),
    etiqueta: `${MESES_CORTOS[primerMes]}–${MESES_CORTOS[ultimoMes]}`,
  };
}

export default function FinancieroTab() {
  const {
    businessRows,
    filteredRows,
    filteredExpenseRows,
    negociosRows,
    negociosLoading,
    negociosError,
    dateStart,
    dateEnd,
    selectedYears,
  } = useDashboard();
  const estructuraSinCorte = useEstructuraData();
  const [grain, setGrain] = useState<PeriodGrain>("quarter");
  const [mismaFechaElegida, setMismaFecha] = useState(false);

  // El corte solo existe al comparar años o temporadas.
  const grainAnual = grain === "year" || grain === "season" ? grain : null;
  const corte = useMemo(
    () => (grainAnual && mismaFechaElegida ? corteMismaFecha(grainAnual, new Date()) : null),
    [grainAnual, mismaFechaElegida],
  );
  const etiquetaCorte = useMemo(
    () => (grainAnual ? corteMismaFecha(grainAnual, new Date()).etiqueta : ""),
    [grainAnual],
  );
  const dentroDelCorte = useMemo(() => {
    if (!corte || !grainAnual) return null;
    return (mes: number) => mesDentroDelPeriodo(mes, grainAnual) <= corte.hasta;
  }, [corte, grainAnual]);

  const estructuraBruta = useMemo(() => {
    if (!dentroDelCorte) return estructuraSinCorte;
    return {
      ...estructuraSinCorte,
      rows: estructuraSinCorte.rows.filter(
        (r) => r.mes && dentroDelCorte(parseInt(r.mes.slice(5, 7), 10) - 1),
      ),
    };
  }, [estructuraSinCorte, dentroDelCorte]);

  const { finRows, fallbackCount, sinFechaCount } = useMemo(() => {
    const rows: FinBusiness[] = [];
    let fallback = 0;
    let sinFecha = 0;
    filteredRows.forEach((b) => {
      const ff = resolveFechaFinanciera(fechaPrimaria(b), b.fechaAsignacion);
      if (!Number.isFinite(ff.ts)) {
        sinFecha += 1;
        return;
      }
      if (dentroDelCorte && !dentroDelCorte(new Date(ff.ts).getMonth())) return;
      if (ff.usaFallback) fallback += 1;
      rows.push({ b, ts: ff.ts, usaFallback: ff.usaFallback });
    });
    return { finRows: rows, fallbackCount: fallback, sinFechaCount: sinFecha };
  }, [filteredRows, dentroDelCorte]);

  // Universo del mismo alcance de fechas pero SIN los filtros de marca, área,
  // categoría, estado o evento: contra él se mide el aporte del filtro.
  const universo = useMemo(() => {
    const filtro = { dateStart, dateEnd, years: selectedYears };
    return businessRows.filter((b) => pasaFiltroFecha(ymdDe(b.fecha), filtro));
  }, [businessRows, dateStart, dateEnd, selectedYears]);
  const hayFiltro = universo.length !== filteredRows.length;

  const { estructura, asignacion } = useMemo(() => {
    if (!hayFiltro || estructuraBruta.loading || estructuraBruta.error) {
      return { estructura: estructuraBruta, asignacion: null };
    }
    const porMes = (rows: { ingreso: number; ts: number }[]) => {
      const m = new Map<string, number>();
      rows.forEach((r) => m.set(ymDeTs(r.ts), (m.get(ymDeTs(r.ts)) ?? 0) + r.ingreso));
      return m;
    };
    const ingFiltro = porMes(finRows.map(({ b, ts }) => ({ ingreso: b.ingreso, ts })));
    const ingTotal = porMes(
      universo.flatMap((b) => {
        const ff = resolveFechaFinanciera(fechaPrimaria(b), b.fechaAsignacion);
        if (!Number.isFinite(ff.ts)) return [];
        if (dentroDelCorte && !dentroDelCorte(new Date(ff.ts).getMonth())) return [];
        return [{ ingreso: b.ingreso, ts: ff.ts }];
      }),
    );
    // Aporte del mes: un mes sin ingresos del filtro no carga estructura.
    const aporteMes = (mes: string) => {
      const total = ingTotal.get(mes) ?? 0;
      return total > 0 ? Math.min(1, Math.max(0, (ingFiltro.get(mes) ?? 0) / total)) : 0;
    };
    const rows: EstructuraMensualRow[] = estructuraBruta.rows.map((r) => {
      const a = aporteMes(r.mes);
      return {
        mes: r.mes,
        gasto: r.gasto * a,
        categorias: r.categorias
          ? Object.fromEntries(Object.entries(r.categorias).map(([c, v]) => [c, v * a]))
          : undefined,
      };
    });

    // Resumen del rango de meses visible (el mismo que usa la tabla).
    const meses = [...ingFiltro.keys()].sort();
    const [desde, hasta] = [meses[0] ?? "", meses[meses.length - 1] ?? ""];
    const enRango = (mes: string) => mes >= desde && mes <= hasta;
    let ingresoFiltro = 0;
    let ingresoTotal = 0;
    ingFiltro.forEach((v, mes) => {
      if (enRango(mes)) ingresoFiltro += v;
    });
    ingTotal.forEach((v, mes) => {
      if (enRango(mes)) ingresoTotal += v;
    });
    let estructuraTotal = 0;
    let estructuraAsignada = 0;
    estructuraBruta.rows.forEach((r, i) => {
      if (!enRango(r.mes)) return;
      estructuraTotal += r.gasto;
      estructuraAsignada += rows[i].gasto;
    });
    return {
      estructura: { ...estructuraBruta, rows },
      asignacion: {
        aporte: ingresoTotal > 0 ? ingresoFiltro / ingresoTotal : 0,
        ingresoFiltro,
        ingresoTotal,
        estructuraTotal,
        estructuraAsignada,
      } satisfies AsignacionEstructura,
    };
  }, [hayFiltro, estructuraBruta, finRows, universo, dentroDelCorte]);

  return (
    <motion.section
      key="financiero"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-sans text-xs text-[#666666]">Período</span>
          <Segmentos
            opciones={GRAINS}
            activo={grain}
            onChange={setGrain}
          />
          {grainAnual && (
            <>
              <span className="font-sans text-xs text-[#666666]">Comparar</span>
              <Segmentos
                opciones={[
                  { key: "completo", label: grainAnual === "season" ? "Temporada completa" : "Año completo" },
                  { key: "corte", label: `A la misma fecha (${etiquetaCorte})` },
                ]}
                activo={mismaFechaElegida ? "corte" : "completo"}
                onChange={(k) => setMismaFecha(k === "corte")}
              />
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {fallbackCount > 0 && (
            <Chip
              dot="#F6C544"
              text={`${formatNumber(fallbackCount)} negocios sin fecha de evento ni de realización (imputados por fecha de creación)`}
            />
          )}
          {sinFechaCount > 0 && (
            <Chip
              dot="#ED75A0"
              text={`${formatNumber(sinFechaCount)} negocios sin fecha válida (excluidos)`}
            />
          )}
        </div>
      </div>

      <p className="font-sans text-xs text-[#999999]">
        Cada negocio se imputa al período de la fecha de su evento (devengo); si
        no tiene evento, a su fecha de realización en Unabase, y si tampoco
        existe, a su fecha de creación. Los filtros de fecha y año usan la misma
        fecha.
        {grain === "season" && " La temporada va de julio a junio."}
        {corte &&
          ` Cada ${grainAnual === "season" ? "temporada" : "año"} se corta en ${corte.etiqueta} (el último mes completo), para comparar a la misma fecha.`}
      </p>

      <EstadoResultadosSection
        finRows={finRows}
        estructura={estructura}
        asignacion={asignacion}
        grain={grain}
        corte={corte?.etiqueta ?? null}
      />
      {grainAnual && (
        <DiferenciaPeriodosSection
          finRows={finRows}
          grain={grainAnual}
          corte={corte?.etiqueta ?? null}
        />
      )}
      <AnalisisVerticalSection
        finRows={finRows}
        expenseRows={filteredExpenseRows}
        estructura={estructura}
        etiquetaEstructura={asignacion ? "Estructura asignada" : "Gasto de estructura GLOVOX"}
        grain={grain}
      />
      <DevengoCajaSection
        finRows={finRows}
        negociosRows={negociosRows}
        negociosLoading={negociosLoading}
        negociosError={negociosError}
        grain={grain}
      />
    </motion.section>
  );
}

function Chip({ dot, text }: { dot: string; text: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-2.5 py-1 font-sans text-xs font-medium text-[#333333]">
      <span
        className="h-1.5 w-1.5 shrink-0 rounded-full"
        style={{ background: dot }}
      />
      {text}
    </span>
  );
}
