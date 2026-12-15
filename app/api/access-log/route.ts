import { auth } from "@/lib/auth";
import { canAccessPath } from "@/lib/permissions";
import { matchDashboardKey } from "@/lib/dashboards-catalog";
import {
  accessLogEnabled,
  logDashboardAccess,
} from "@/lib/dashboard-access-service";

/**
 * Aviso de visita a un dashboard. Lo manda `components/AccessBeacon.tsx` cuando
 * el navegador muestra la página (no en una precarga). El usuario sale de la
 * sesión, nunca del body: el body solo dice qué ruta se vio.
 *
 * Siempre responde 204 salvo sesión o body inválidos: el beacon no reintenta ni
 * muestra nada, y una ruta que no es dashboard o que el usuario no puede ver
 * simplemente no se anota.
 */
export async function POST(request: Request) {
  const session = await auth();
  const userId = session?.user?.userId;
  if (!userId) return new Response(null, { status: 401 });

  let path: unknown;
  try {
    ({ path } = (await request.json()) as { path?: unknown });
  } catch {
    return new Response(null, { status: 400 });
  }
  if (typeof path !== "string" || !path.startsWith("/") || path.length > 300) {
    return new Response(null, { status: 400 });
  }

  const dashboardKey = matchDashboardKey(path);
  if (
    dashboardKey &&
    accessLogEnabled() &&
    canAccessPath(session.user.permissions ?? [], path)
  ) {
    await logDashboardAccess(userId, dashboardKey, path);
  }
  return new Response(null, { status: 204 });
}
