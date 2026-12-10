import { canAccessPath, type DashboardPermissions } from "@/lib/permissions";
import { EVENTOS_CIERRE, mapaHref } from "@/lib/cierres/eventos";

/**
 * Salto directo entre eventos vecinos en fecha, desde una presentación de
 * cierre a la del evento anterior o siguiente, y lo mismo entre mapas.
 *
 * La lista se arma en el servidor con los permisos del usuario: solo trae las
 * rutas que puede abrir, así que el vecino es el más cercano *que ve* (si no
 * tiene un cierre intermedio, salta al siguiente que sí).
 */

export type TipoSalto = "cierre" | "mapa";

export interface EventoNavegable {
  slug: string;
  nombre: string;
  fechaTexto: string;
  /** Presentación de cierre, solo si existe y el usuario la ve. */
  cierre?: string;
  /** Mapa de ventas, solo si existe y el usuario lo ve. */
  mapa?: string;
}

/** Eventos del grupo CIERRES en orden cronológico, con las rutas visibles. */
export function eventosNavegables(permissions: DashboardPermissions): EventoNavegable[] {
  return [...EVENTOS_CIERRE]
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((e) => {
      const mapa = e.mapa ? mapaHref(e.slug) : undefined;
      return {
        slug: e.slug,
        nombre: e.nombre,
        fechaTexto: e.fechaTexto,
        cierre: e.cierre && canAccessPath(permissions, e.cierre) ? e.cierre : undefined,
        mapa: mapa && canAccessPath(permissions, mapa) ? mapa : undefined,
      };
    })
    .filter((e) => e.cierre || e.mapa);
}
