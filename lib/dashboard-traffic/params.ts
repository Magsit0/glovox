/**
 * Filtros de /admin/accesos en la URL. Puro: lo usan la página (servidor) y la
 * barra de filtros (cliente), así los dos leen la URL igual.
 *
 *   ?periodo=7|30|90|todo   (default 30, ausente = 30)
 *   ?superadmins=1          (default: fuera; el superadmin es casi la mitad del tráfico)
 *   ?usuario=<uuid>&usuario=…      (ausente = todos)
 *   ?dashboard=<key>&dashboard=…   (ausente = todos)
 */
import type { TrafficFilters, TrafficPeriod } from "./types";

export const RUTA_ACCESOS = "/admin/accesos";
export const DEFAULT_PERIOD: TrafficPeriod = 30;
export const PERIODOS: { id: string; value: TrafficPeriod; label: string }[] = [
  { id: "7", value: 7, label: "7 días" },
  { id: "30", value: 30, label: "30 días" },
  { id: "90", value: 90, label: "90 días" },
  { id: "todo", value: "all", label: "Desde el inicio" },
];

type Raw = Record<string, string | string[] | undefined>;

const lista = (v: string | string[] | undefined) =>
  [...new Set((Array.isArray(v) ? v : v ? [v] : []).map((s) => s.trim()).filter(Boolean))];
const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export function parseTrafficParams(sp: Raw): TrafficFilters {
  const p = PERIODOS.find((x) => x.id === uno(sp.periodo));
  return {
    period: p ? p.value : DEFAULT_PERIOD,
    includeSuperadmins: uno(sp.superadmins) === "1",
    userIds: lista(sp.usuario),
    dashboardKeys: lista(sp.dashboard),
  };
}

export const periodId = (p: TrafficPeriod) => PERIODOS.find((x) => x.value === p)?.id ?? "30";
