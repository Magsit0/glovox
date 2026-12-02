"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useFilters } from "@/components/cierre-mensual/context/DashboardContext";
import CierreNegocioLink from "@/components/cierre-mensual/CierreNegocioLink";
import { useIngresosFuente } from "@/components/cierre-mensual/hooks/useIngresosFuente";
import { compactCurrency, formatCurrency, formatNumber } from "@/lib/unabase/formatting";
import { parseDateFlexible } from "@/lib/unabase/dates";
import type { IngresosFuenteEvento } from "@/lib/queries/ingresosFuente";
import type { BusinessRow } from "@/lib/unabase/types";

type Health = "ok" | "risk" | "bad";

function getHealth(row: BusinessRow): Health {
  const margenPct = row.margenPct;
  const gastoPptoPct = row.presupuesto > 0 ? row.gasto / row.presupuesto : 0;
  const facturacionPct = row.ingreso > 0 ? row.facturado / row.ingreso : 1;
  if (margenPct < 0 || (row.presupuesto > 0 && row.gasto > row.presupuesto)) return "bad";
  if (gastoPptoPct > 0.9 || facturacionPct < 0.4) return "risk";
  return "ok";
}

function healthPill(h: Health) {
  if (h === "bad") return { dot: "bg-[#ED75A0]", label: "Crítico" };
  if (h === "risk") return { dot: "bg-[#F6C544]", label: "Riesgo" };
  return { dot: "bg-[#B1D750]", label: "OK" };
}

const HEALTH_RANK: Record<Health, number> = { ok: 0, risk: 1, bad: 2 };

type SortDir = "asc" | "desc";
type Modo = "total" | "percapita";

interface Ctx {
  modo: Modo;
  fuentes: Map<string, IngresosFuenteEvento>;
  cargandoFuentes: boolean;
  /** Hoy en YYYY-MM-DD (fijo por montaje): para no mostrar "Otros" de eventos futuros. */
  hoy: string;
}

/** Monto en el modo elegido. Per cápita sin asistentes = null ("—"). */
const enModo = (v: number | null, r: BusinessRow, ctx: Ctx): number | null => {
  if (v === null) return null;
  if (ctx.modo === "total") return v;
  return r.asistentes > 0 ? v / r.asistentes : null;
};

/** Totales compactos ($243.5M); per cápita el monto completo ($53.412). */
const fmt = (v: number | null, ctx: Ctx): string =>
  v === null ? "—" : ctx.modo === "total" ? compactCurrency(v) : formatCurrency(v);

const fuenteDe = (r: BusinessRow, ctx: Ctx): IngresosFuenteEvento | null =>
  r.EventoID && r.EventoID !== "Sin dato"
    ? (ctx.fuentes.get(r.EventoID.trim().toUpperCase()) ?? null)
    : null;

interface Col {
  key: string;
  label: string;
  align: "left" | "right" | "center";
  /** Primer clic: textos A→Z, números de mayor a menor. */
  texto: boolean;
  /** Columna del desglose del Ingreso (fondo morado suave). */
  fuente?: boolean;
  titulo?: string;
  /** Valor por el que se ordena. `null` = sin dato: va al final. */
  valor: (r: BusinessRow, ctx: Ctx) => string | number | null;
  celda: (r: BusinessRow, ctx: Ctx) => ReactNode;
  claseCelda?: (r: BusinessRow, ctx: Ctx) => string;
}

const montoCol = (
  key: string,
  label: string,
  get: (r: BusinessRow) => number,
  claseCelda?: Col["claseCelda"],
): Col => ({
  key,
  label,
  align: "right",
  texto: false,
  valor: (r, ctx) => enModo(get(r), r, ctx),
  celda: (r, ctx) => fmt(enModo(get(r), r, ctx), ctx),
  claseCelda,
});

const fuenteCol = (
  key: keyof Omit<IngresosFuenteEvento, "eventoId">,
  label: string,
  titulo: string,
): Col => ({
  key,
  label,
  align: "right",
  texto: false,
  fuente: true,
  titulo,
  valor: (r, ctx) => {
    const f = fuenteDe(r, ctx);
    return f ? enModo(f[key], r, ctx) : null;
  },
  celda: (r, ctx) => {
    if (ctx.cargandoFuentes) return "…";
    const f = fuenteDe(r, ctx);
    return f ? fmt(enModo(f[key], r, ctx), ctx) : "—";
  },
});

const margenCls = (r: BusinessRow) =>
  r.margen >= 0 ? "text-[#333333] font-medium" : "text-[#ED75A0] font-medium";

const COLS_ANTES: Col[] = [
  {
    key: "negocio",
    label: "Negocio",
    align: "left",
    texto: true,
    valor: (r) => r.nombre,
    celda: (r) => (
      <CierreNegocioLink
        negocioIds={r.negocioIds}
        subtitle={
          r.asistentes > 0
            ? `${r.EventoID} · ${formatNumber(r.asistentes)} asistentes`
            : r.EventoID
        }
      >
        {r.nombre}
      </CierreNegocioLink>
    ),
    // Con el desglose abierto hay muchas columnas: el nombre no debe apretarse.
    claseCelda: () => "min-w-[240px] text-[#333333]",
  },
  {
    key: "estado",
    label: "Estado",
    align: "left",
    texto: true,
    valor: (r) => r.estado,
    celda: (r) => r.estado,
    claseCelda: () => "whitespace-nowrap text-[#333333]",
  },
  {
    key: "fecha",
    label: "Fecha",
    align: "left",
    texto: false,
    valor: (r) => {
      const ts = parseDateFlexible(r.fecha);
      return Number.isFinite(ts) ? ts : null;
    },
    celda: (r) => (
      <>
        {r.fecha}
        {/* Sin fecha de evento: se dice de dónde salió la fecha. */}
        {r.fechaFuente && r.fechaFuente !== "evento" && (
          <span
            className="block text-xs text-[#999999]"
            title={
              r.fechaFuente === "realizacion"
                ? "Sin evento asociado: fecha de realización en Unabase"
                : "Sin evento ni fecha de realización: fecha de creación del negocio"
            }
          >
            {r.fechaFuente === "realizacion" ? "Realización" : "Creación"}
          </span>
        )}
      </>
    ),
    claseCelda: () => "whitespace-nowrap text-[#666666]",
  },
  montoCol("ingreso", "Ingreso", (r) => r.ingresoProrrateado),
];

/** Desglose del Ingreso: recaudación por fuente del evento (neto, onepager). */
/**
 * Otros y ajustes = venta NETA de la nota de venta − suma de las 4 fuentes, para
 * que el desglose cuadre con el Ingreso. En neto, como las fuentes y el resto
 * del dashboard. Puede ser negativa: rebate estimado vs
 * facturado, imputaciones que faltan, ventas cargadas en otro negocio, IVA.
 * Evento que aún no se realiza → null: la NV se carga después y la diferencia
 * sería solo desfase de carga.
 */
const otrosDe = (r: BusinessRow, ctx: Ctx): number | null => {
  const f = fuenteDe(r, ctx);
  if (!f) return null;
  if (r.fechaFuente === "evento" && r.fecha > ctx.hoy) return null;
  return r.ventaNetaMaestro - (f.tickets + f.barras + f.marcas + f.mesasVip);
};

const COLS_FUENTES: Col[] = [
  fuenteCol("tickets", "Tickets", "Venta de tickets + rebate del cargo por servicio (neto)"),
  fuenteCol("barras", "Barras", "Venta de alimentos y bebidas, FF&BB (neto)"),
  fuenteCol("marcas", "Marcas", "Fee de marcas + medios + producto (neto)"),
  fuenteCol("mesasVip", "Mesas VIP", "Venta de mesas VIP (neto)"),
  {
    key: "otros",
    label: "Otros y ajustes",
    align: "right",
    texto: false,
    fuente: true,
    titulo:
      "Venta neta de la nota de venta menos las 4 fuentes, para que el desglose sume el Ingreso. " +
      "Incluye rebate facturado distinto al estimado, ingresos sin imputar y ventas cargadas en otro negocio. " +
      "Vacío en eventos que aún no se realizan.",
    valor: (r, ctx) => enModo(otrosDe(r, ctx), r, ctx),
    celda: (r, ctx) => {
      if (ctx.cargandoFuentes) return "…";
      const otros = otrosDe(r, ctx);
      if (otros === null) return "—";
      const pct = r.ventaNetaMaestro !== 0 ? (otros / r.ventaNetaMaestro) * 100 : null;
      return (
        <>
          {fmt(enModo(otros, r, ctx), ctx)}
          {pct !== null && (
            <span className="ml-1.5 text-xs text-[#999999]">
              {pct > 0 ? "+" : ""}
              {pct.toFixed(1)}%
            </span>
          )}
        </>
      );
    },
    claseCelda: () => "text-[#666666]",
  },
];

const COLS_DESPUES: Col[] = [
  montoCol("facturado", "Facturado", (r) => r.facturado),
  montoCol("gasto", "Gasto", (r) => r.gasto),
  montoCol("ppto", "Ppto", (r) => r.presupuesto),
  {
    key: "vsPpto",
    label: "vs ppto",
    align: "right",
    texto: false,
    valor: (r) => (r.presupuesto > 0 ? r.gasto / r.presupuesto : null),
    celda: (r, ctx) => {
      if (r.presupuesto <= 0) return "—";
      const pct = ((r.gasto / r.presupuesto) * 100).toFixed(1);
      const exceso = r.gasto - r.presupuesto;
      if (exceso <= 0) return `${pct}%`;
      return `+${fmt(enModo(exceso, r, ctx), ctx)} (${pct}%)`;
    },
    claseCelda: (r) =>
      r.presupuesto <= 0
        ? "text-[#333333]"
        : r.gasto > r.presupuesto
          ? "text-[#ED75A0] font-medium"
          : r.gasto > r.presupuesto * 0.9
            ? "text-[#EF8C34] font-medium"
            : "text-[#333333]",
  },
  montoCol("margen", "Margen", (r) => r.margen, margenCls),
  {
    key: "margenPct",
    label: "Ut. %",
    align: "right",
    texto: false,
    valor: (r) => r.margenPct,
    celda: (r) => `${(r.margenPct * 100).toFixed(1)}%`,
    claseCelda: margenCls,
  },
  {
    key: "salud",
    label: "Salud",
    align: "center",
    texto: false,
    valor: (r) => HEALTH_RANK[getHealth(r)],
    celda: (r) => {
      const pill = healthPill(getHealth(r));
      return (
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-2.5 py-1 font-sans text-xs font-medium text-[#333333]">
          <span className={`h-1.5 w-1.5 rounded-full ${pill.dot}`} />
          {pill.label}
        </span>
      );
    },
  },
];

const JUSTIFY = { left: "justify-start", right: "justify-end", center: "justify-center" } as const;

/** Todas las columnas; las del desglose se pliegan animadas (ancho 0), no se quitan. */
const COLS: Col[] = [...COLS_ANTES, ...COLS_FUENTES, ...COLS_DESPUES];

// Despliegue del Ingreso: ancho, opacidad y padding animados en vez de
// agregar/quitar columnas de golpe.
// El tope (160px) se acerca al ancho real de las celdas para que el
// despliegue dure lo que dice la transición y no se resuelva en los primeros ms.
const PLIEGUE = "transition-all duration-500 ease-in-out motion-reduce:transition-none";
const contenidoPliegue = (oculta: boolean) =>
  `overflow-hidden whitespace-nowrap ${PLIEGUE} ${
    oculta ? "max-w-0 opacity-0" : "max-w-[160px] opacity-100"
  }`;
const TEXT_ALIGN = { left: "text-left", right: "text-right", center: "text-center" } as const;

export default function SummaryBusinessTable() {
  const { filteredRows } = useFilters();
  const [sortKey, setSortKey] = useState("fecha");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [modo, setModo] = useState<Modo>("total");
  const [desglose, setDesglose] = useState(false);
  // Hoy fijo por montaje (regla de pureza de render), en YYYY-MM-DD.
  const [hoy] = useState(() => new Date().toLocaleDateString("sv-SE"));
  const fuentes = useIngresosFuente(desglose);

  const cols = COLS;
  const ctx: Ctx = { modo, fuentes: fuentes.porEvento, cargandoFuentes: fuentes.loading, hoy };

  const ordered = useMemo(() => {
    // Si se plegó el desglose ordenando por una fuente, vuelve a Fecha.
    const elegida = cols.find((c) => c.key === sortKey);
    const col = elegida && !(elegida.fuente && !desglose) ? elegida : cols[2];
    const c: Ctx = { modo, fuentes: fuentes.porEvento, cargandoFuentes: false, hoy };
    const conValor = filteredRows.map((row) => ({ row, v: col.valor(row, c) }));
    conValor.sort((a, b) => {
      // Sin dato siempre al final, sin importar la dirección.
      if (a.v === null && b.v === null) return 0;
      if (a.v === null) return 1;
      if (b.v === null) return -1;
      const cmp =
        typeof a.v === "number" && typeof b.v === "number"
          ? a.v - b.v
          : // Unabase trae nombres con espacios al inicio: no deben ir primero.
            String(a.v).trim().localeCompare(String(b.v).trim(), "es", { numeric: true });
      return sortDir === "asc" ? cmp : -cmp;
    });
    return conValor.map((x) => x.row);
  }, [filteredRows, cols, sortKey, sortDir, modo, fuentes.porEvento, hoy, desglose]);

  // Primer clic: textos A→Z, números de mayor a menor. Clic de nuevo: invierte.
  function toggleSort(col: Col) {
    if (col.key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(col.key);
      setSortDir(col.texto ? "asc" : "desc");
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-lg border border-[#E5E5E5] bg-white p-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-extrabold tracking-tight text-[#333333]">
          Resumen por negocio
        </h2>
        <div
          role="group"
          aria-label="Montos totales o por asistente"
          className="inline-flex rounded-lg border border-[#E5E5E5] bg-white p-0.5"
        >
          {(["total", "percapita"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModo(m)}
              aria-pressed={modo === m}
              className={`rounded-md px-3 py-1 font-sans text-xs font-medium transition-colors ${
                modo === m ? "bg-[#F0EFFE] text-[#9F99F8]" : "text-[#666666] hover:text-[#333333]"
              }`}
            >
              {m === "total" ? "Totales" : "Per cápita"}
            </button>
          ))}
        </div>
      </header>
      <div className="overflow-hidden rounded-lg border border-[#E5E5E5]">
        <div className="max-h-[600px] overflow-auto">
          <table className="min-w-full border-collapse font-sans text-sm">
            <thead>
              <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA]">
                {cols.map((h) => {
                  const oculta = !!h.fuente && !desglose;
                  const active = h.key === sortKey && !oculta;
                  const Icon = active ? (sortDir === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;
                  return (
                    <th
                      key={h.key}
                      aria-sort={
                        active ? (sortDir === "asc" ? "ascending" : "descending") : "none"
                      }
                      title={oculta ? undefined : h.titulo}
                      aria-hidden={oculta || undefined}
                      className={`sticky top-0 z-10 whitespace-nowrap border-b border-[#E5E5E5] py-3 ${TEXT_ALIGN[h.align]} font-sans text-xs font-medium text-[#666666] ${
                        h.fuente ? `bg-[var(--purple-tint)] ${PLIEGUE} ${oculta ? "px-0" : "px-4"}` : "bg-[#FAFAFA] px-4"
                      }`}
                    >
                      <div
                        className={`flex items-center gap-1 ${JUSTIFY[h.align]} ${
                          h.fuente ? contenidoPliegue(oculta) : ""
                        }`}
                      >
                        <button
                          type="button"
                          tabIndex={oculta ? -1 : undefined}
                          onClick={() => toggleSort(h)}
                          aria-label={`Ordenar por ${h.label}`}
                          className={`flex items-center gap-1 transition-colors hover:text-[#333333] ${
                            active ? "text-[#333333]" : ""
                          }`}
                        >
                          {h.label}
                          <Icon
                            className={`h-3 w-3 shrink-0 ${active ? "text-[#333333]" : "text-[#999999]"}`}
                          />
                        </button>
                        {h.key === "ingreso" && (
                          <button
                            type="button"
                            onClick={() => setDesglose((d) => !d)}
                            aria-expanded={desglose}
                            aria-label={desglose ? "Ocultar ingreso por fuente" : "Ver ingreso por fuente"}
                            title={desglose ? "Ocultar ingreso por fuente" : "Ver ingreso por fuente: tickets, barras, marcas y mesas VIP"}
                            className="ml-0.5 inline-flex h-5 w-5 items-center justify-center rounded-md border border-[#E5E5E5] bg-white text-[#9F99F8] transition-colors hover:border-[#9F99F8]"
                          >
                            {desglose ? (
                              <ChevronLeft className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                          </button>
                        )}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {ordered.length === 0 && (
                <tr>
                  <td
                    colSpan={cols.length}
                    className="px-4 py-8 text-center font-sans text-sm text-[#999999]"
                  >
                    Sin negocios con los filtros actuales.
                  </td>
                </tr>
              )}
              {ordered.map((row, i) => {
                const isLast = i === ordered.length - 1;
                return (
                  <tr
                    key={row.key}
                    className={`${isLast ? "" : "border-b border-[#E5E5E5]"} transition-colors duration-150 hover:bg-[#FAFAFA]`}
                  >
                    {cols.map((c) => {
                      const oculta = !!c.fuente && !desglose;
                      return (
                        <td
                          key={c.key}
                          aria-hidden={oculta || undefined}
                          className={`py-3 ${TEXT_ALIGN[c.align]} ${
                            c.align === "right" ? "whitespace-nowrap tabular-nums" : ""
                          } ${
                            c.fuente
                              ? `bg-[var(--purple-tint)]/40 ${PLIEGUE} ${oculta ? "px-0" : "px-4"}`
                              : "px-4"
                          } ${c.claseCelda ? c.claseCelda(row, ctx) : "text-[#333333]"}`}
                        >
                          {c.fuente ? (
                            <div className={contenidoPliegue(oculta)}>{c.celda(row, ctx)}</div>
                          ) : (
                            c.celda(row, ctx)
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      {(modo === "percapita" || desglose) && (
        <p className="font-sans text-xs text-[#999999]">
          {modo === "percapita" &&
            "Per cápita: cada monto dividido por los asistentes del evento; los negocios sin asistentes muestran «—». "}
          {desglose &&
            "Ingreso por fuente: lo recaudado por el evento según el onepager (neto). Tickets incluye el rebate; Marcas suma fee, medios y producto. «Otros y ajustes» es la venta neta de la nota de venta en Unabase menos esas 4 fuentes, con su % sobre esa venta: así el desglose suma el Ingreso neto. Los negocios sin evento y los eventos que aún no se realizan muestran «—»."}
          {fuentes.error && ` No se pudo cargar el ingreso por fuente: ${fuentes.error}.`}
        </p>
      )}
    </section>
  );
}
