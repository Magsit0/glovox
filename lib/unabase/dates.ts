import { safeText } from "@/lib/unabase/formatting";

export const parseDateFlexible = (value: unknown): number => {
  const text = safeText(value);
  if (text === "Sin dato") return Number.POSITIVE_INFINITY;

  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return new Date(`${text}T00:00:00`).getTime();
  }

  if (/^\d{2}-\d{2}-\d{4}$/.test(text)) {
    const [day, month, year] = text.split("-");
    return new Date(`${year}-${month}-${day}T00:00:00`).getTime();
  }

  const ts = Date.parse(text);
  return Number.isFinite(ts) ? ts : Number.POSITIVE_INFINITY;
};

export const sortRowsByFechaAsc = <T extends { fecha: string; nombre: string }>(
  rows: T[],
): T[] =>
  [...rows].sort((a, b) => {
    const diff = parseDateFlexible(a.fecha) - parseDateFlexible(b.fecha);
    if (diff !== 0) return diff;
    return a.nombre.localeCompare(b.nombre, "es");
  });

export const compareEventsByFechaAsc = (
  a: { fecha: string; eventName?: string; nombre?: string },
  b: { fecha: string; eventName?: string; nombre?: string },
): number => {
  const diff = parseDateFlexible(a.fecha) - parseDateFlexible(b.fecha);
  if (diff !== 0) return diff;
  return safeText(a.eventName || a.nombre).localeCompare(
    safeText(b.eventName || b.nombre),
    "es",
  );
};

export const toMonthKey = (value: unknown): string => {
  const ts = parseDateFlexible(value);
  if (!Number.isFinite(ts)) return "Sin fecha";
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

// --- Fecha financiera (pestaña "Análisis financiero" de /cierre-mensual) ---
// El análisis financiero imputa cada negocio al período de su fecha de
// realización (devengo: cuándo ocurrió el evento). Si no existe, cae a la
// fecha de asignación y se marca el fallback para advertirlo en la UI.

export interface FechaFinanciera {
  /** Timestamp; POSITIVE_INFINITY si ninguna fecha parsea (año fuera de 2000-2100 incluido). */
  ts: number;
  /** true = se usó fecha de asignación porque no hay fecha de realización válida. */
  usaFallback: boolean;
}

const isValidFinancialTs = (ts: number): boolean => {
  if (!Number.isFinite(ts)) return false;
  const y = new Date(ts).getFullYear();
  return y >= 2000 && y <= 2100;
};

export const resolveFechaFinanciera = (
  fechaRealizacion: unknown,
  fechaAsignacion: unknown,
): FechaFinanciera => {
  const real = parseDateFlexible(fechaRealizacion);
  if (isValidFinancialTs(real)) return { ts: real, usaFallback: false };
  const asig = parseDateFlexible(fechaAsignacion);
  if (isValidFinancialTs(asig)) return { ts: asig, usaFallback: true };
  return { ts: Number.POSITIVE_INFINITY, usaFallback: false };
};

// --- Fecha del negocio (/cierre-mensual) ---
// La fecha de asignación es cuándo se CREÓ el negocio en Unabase, no cuándo
// ocurre. La fecha del negocio es la del evento (glovox.categoriaEvento, vía
// marts.finanzas_negocios.fecha_evento); si el negocio no tiene evento, la de
// realización de Unabase; y solo como último recurso, la de asignación.

export type FuenteFecha = "evento" | "realizacion" | "asignacion";

export interface FechaNegocio {
  /** YYYY-MM-DD, o "Sin dato" si ninguna fecha es válida. */
  fecha: string;
  fuente: FuenteFecha | null;
}

const ymdLocal = (ts: number): string => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function fechaDelNegocio(
  fechaEvento: unknown,
  fechaRealizacion: unknown,
  fechaAsignacion: unknown,
): FechaNegocio {
  const candidatas: [unknown, FuenteFecha][] = [
    [fechaEvento, "evento"],
    [fechaRealizacion, "realizacion"],
    [fechaAsignacion, "asignacion"],
  ];
  for (const [valor, fuente] of candidatas) {
    const ts = parseDateFlexible(valor);
    if (isValidFinancialTs(ts)) return { fecha: ymdLocal(ts), fuente };
  }
  return { fecha: "Sin dato", fuente: null };
}

/** Fecha del negocio para las filas del maestro (pestaña "Resumen por área"). */
export const fechaDeNegocioRow = (n: {
  fecha_evento?: string | null;
  fecha_realizacion?: string | null;
  fecha_asignacion?: string | null;
}): string => fechaDelNegocio(n.fecha_evento, n.fecha_realizacion, n.fecha_asignacion).fecha;

// --- Períodos (mes / trimestre / año / temporada) ---

/** "season" = temporada de eventos, de julio a junio (la 25-26 va de jul-2025 a jun-2026). */
export type PeriodGrain = "month" | "quarter" | "year" | "season";

/** Primer mes de la temporada (0 = enero; 6 = julio). */
export const SEASON_START_MONTH = 6;

const MONTHS_ES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

/** Llave de temporada "2025-26" para un año y mes (0-11). */
const seasonKey = (y: number, m: number): string => {
  const inicio = m >= SEASON_START_MONTH ? y : y - 1;
  return `${inicio}-${String((inicio + 1) % 100).padStart(2, "0")}`;
};

/** Llave de período ordenable lexicográficamente: "2026-03" | "2026-T1" | "2026" | "2025-26". */
export const periodKeyFromTs = (ts: number, grain: PeriodGrain): string => {
  const d = new Date(ts);
  const y = d.getFullYear();
  if (grain === "year") return String(y);
  const m = d.getMonth();
  if (grain === "season") return seasonKey(y, m);
  if (grain === "quarter") return `${y}-T${Math.floor(m / 3) + 1}`;
  return `${y}-${String(m + 1).padStart(2, "0")}`;
};

/** Llave de período a partir de un mes "YYYY-MM" (serie de estructura). */
export const periodKeyFromMonth = (monthKey: string, grain: PeriodGrain): string => {
  const [y, m] = monthKey.split("-");
  if (grain === "year") return y;
  if (grain === "season") return seasonKey(parseInt(y, 10), parseInt(m, 10) - 1);
  if (grain === "quarter") return `${y}-T${Math.floor((parseInt(m, 10) - 1) / 3) + 1}`;
  return monthKey;
};

/** Etiqueta corta para ejes/columnas: "Mar 26" | "T1 26" | "2026" | "25-26". */
export const periodLabel = (key: string, grain: PeriodGrain): string => {
  if (grain === "year") return key;
  const [y, rest] = key.split("-");
  if (grain === "season") return `${y.slice(2)}-${rest}`;
  if (grain === "quarter") return `${rest} ${y.slice(2)}`;
  return `${MONTHS_ES[parseInt(rest, 10) - 1]} ${y.slice(2)}`;
};

/**
 * Llave del mismo período un año antes: 2026 → 2025, "2025-26" → "2024-25",
 * "2026-T1" → "2025-T1", "2026-03" → "2025-03".
 */
export const periodKeyAnterior = (key: string, grain: PeriodGrain): string => {
  const [y, rest] = key.split("-");
  const prev = parseInt(y, 10) - 1;
  if (grain === "year") return String(prev);
  if (grain === "season") return seasonKey(prev, SEASON_START_MONTH);
  return `${prev}-${rest}`;
};

/**
 * Posición del mes (0-11) dentro del período anual: el mes calendario para
 * "year" y los meses desde julio para "season". Sirve para cortar dos períodos
 * "a la misma fecha".
 */
export const mesDentroDelPeriodo = (m: number, grain: "year" | "season"): number =>
  grain === "season" ? (m - SEASON_START_MONTH + 12) % 12 : m;

export interface FiltroFecha {
  dateStart: string;
  dateEnd: string;
  /** Años elegidos en los chips. Vacío = todos. */
  years: ReadonlySet<number>;
}

/**
 * Filtro de fecha de /cierre-mensual sobre un YYYY-MM-DD: rango [dateStart,
 * dateEnd] y, si hay años elegidos, que su año esté entre ellos (se combinan).
 * Una fila sin fecha válida no se descarta.
 */
export function pasaFiltroFecha(ymd: string | null, f: FiltroFecha): boolean {
  if (!ymd) return true;
  if (f.dateStart && ymd < f.dateStart) return false;
  if (f.dateEnd && ymd > f.dateEnd) return false;
  if (f.years.size > 0 && !f.years.has(parseInt(ymd.slice(0, 4), 10))) return false;
  return true;
}
