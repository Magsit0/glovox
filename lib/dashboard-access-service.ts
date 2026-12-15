/**
 * Escritura del log de accesos a dashboards (`dashboard_access_log`).
 *
 * Quién la llama: `POST /api/access-log`, que recibe el aviso de
 * `components/AccessBeacon.tsx` cuando el navegador muestra una página de un
 * dashboard. Antes la llamaba `proxy.ts` en cada request, y eso anotaba como
 * visitas las precargas de Next 16: la estrategia "Full" no manda
 * `next-router-prefetch` y la de PPR manda '2', así que el proxy no las podía
 * separar de una navegación real (60% del log de nov-dic 2026 eran ráfagas de
 * 3 o más dashboards en el mismo segundo). Solo el navegador sabe qué se pintó.
 *
 * La lectura vive en `lib/dashboard-traffic/` (sesiones, días con uso y
 * depuración del histórico); este archivo solo escribe.
 */
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { dashboardAccessLog } from "@/db/schema";
import { ensureDashboardsCatalog } from "@/lib/ensureDashboardsCatalog";

/**
 * Ventana de dedupe: si el mismo usuario ya registró acceso al mismo
 * dashboard dentro de este intervalo, no creamos un nuevo row.
 *
 * Cubre refrescos, aplicación de filtros, navegación entre subpáginas
 * del mismo dashboard (`/club` → `/club/earnings`). Una sesión continua
 * de uso queda como una sola visita. No es atómico (dos avisos simultáneos
 * pueden pasar los dos), pero la lectura agrupa en sesiones y un duplicado no
 * cambia ninguna cifra.
 */
const DEDUPE_WINDOW_MINUTES = 5;

/**
 * Solo producción anota visitas. Previews y el dev local comparten esta misma
 * base (DATABASE_URL de prod), y su tráfico es de quien desarrolla, no de los
 * usuarios. `ACCESS_LOG_ENABLED=1` lo activa a mano para probar el registro.
 */
export function accessLogEnabled(): boolean {
  return (
    process.env.VERCEL_ENV === "production" ||
    process.env.ACCESS_LOG_ENABLED === "1"
  );
}

export async function logDashboardAccess(
  userId: string,
  dashboardKey: string,
  path: string,
): Promise<void> {
  try {
    // Garantiza que el dashboardKey exista en la tabla `dashboards`
    // antes del insert (la FK lo exige). Memoizado in-process, costo
    // despreciable después del primer hit.
    await ensureDashboardsCatalog();

    await db.execute(sql`
      insert into ${dashboardAccessLog} (user_id, dashboard_key, path)
      select ${userId}::uuid, ${dashboardKey}, ${path}
      where not exists (
        select 1 from ${dashboardAccessLog}
        where user_id = ${userId}::uuid
          and dashboard_key = ${dashboardKey}
          and accessed_at >= now() - (${DEDUPE_WINDOW_MINUTES}::int * interval '1 minute')
      )
    `);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(
      `[dashboard-access-service] insert failed (user=${userId}, dashboard=${dashboardKey}): ${msg}`,
    );
  }
}
