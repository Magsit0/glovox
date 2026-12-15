/**
 * Fechas y números de /admin/accesos. Puro y determinista (zona fija
 * America/Santiago, meses escritos a mano): el servidor y el navegador producen
 * el mismo texto, así no hay diferencias de hidratación. Lo "relativo" se mide
 * contra `asOf` (la hora a la que el servidor calculó), nunca contra el reloj
 * del navegador.
 */

export const TZ = "America/Santiago";
export const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"] as const;
export const DIAS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;
export const DIAS_CORTOS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"] as const;

const DOW: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

const PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  weekday: "short",
});

export type LocalParts = { date: string; hour: number; minute: number; dow: number };

/** Epoch en segundos → fecha (YYYY-MM-DD), hora y día ISO (1 = lunes) en Chile. */
export function localParts(t: number): LocalParts {
  const o: Record<string, string> = {};
  for (const p of PARTS.formatToParts(new Date(t * 1000))) o[p.type] = p.value;
  return {
    date: `${o.year}-${o.month}-${o.day}`,
    hour: Number(o.hour),
    minute: Number(o.minute),
    dow: DOW[o.weekday] ?? 1,
  };
}

/** Lunes de la semana de una fecha de calendario. */
export function mondayOf(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const x = new Date(Date.UTC(y, m - 1, d));
  x.setUTCDate(d - ((x.getUTCDay() + 6) % 7));
  return x.toISOString().slice(0, 10);
}

export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** "2026-12-15" → "15 dic 2026" (o "15 dic" sin año). */
export function fmtFecha(date: string, conAnio = true): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${d} ${MESES[m - 1]}${conAnio ? ` ${y}` : ""}`;
}

export function fmtHora(t: number): string {
  const p = localParts(t);
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

/** "hace 12 min", "hace 3 h", "ayer", "hace 5 días" o la fecha. */
export function fmtRelativo(t: number, asOf: number): string {
  const s = asOf - t;
  const hoy = localParts(asOf).date;
  const dia = localParts(t).date;
  if (s < 3600) return `hace ${Math.max(1, Math.round(s / 60))} min`;
  if (dia === hoy) return `hace ${Math.round(s / 3600)} h`;
  const dias = Math.round((Date.parse(hoy) - Date.parse(dia)) / 864e5);
  if (dias <= 1) return "ayer";
  if (dias < 30) return `hace ${dias} días`;
  return fmtFecha(dia);
}

const NF = new Intl.NumberFormat("es-CL");
const NF1 = new Intl.NumberFormat("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
export const fmtN = (n: number) => NF.format(n);
export const fmtN1 = (n: number) => NF1.format(n);

/** "+3", "−2" o "igual" (signo menos tipográfico). */
export function fmtDelta(cur: number, prev: number, decimales = false): string {
  const d = decimales ? Math.round((cur - prev) * 10) / 10 : cur - prev;
  if (d === 0) return "igual";
  const v = decimales ? fmtN1(Math.abs(d)) : fmtN(Math.abs(d));
  return `${d > 0 ? "+" : "−"}${v}`;
}

/** Parte local del email, para los espacios chicos (matriz, actividad). */
export const alias = (email: string) => email.split("@")[0];
