/**
 * Lectura de Neon para /admin/accesos. Trae el log completo (pocas columnas) y
 * deja todo el cálculo a `compute.ts`: la depuración de ráfagas necesita ver
 * cada fila, y el log pesa poco (≈8 mil filas a dic-2026, y crece mucho más
 * lento desde que anota el navegador). Si pasa de ~100 mil filas, conviene
 * llevar la serie semanal a SQL y traer solo la ventana del período.
 */
import { inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { dashboardAccessLog, dashboards, userDashboardAccess, users } from "@/db/schema";
import { ALL_DASHBOARD_KEYS, DASHBOARDS_CATALOG } from "@/lib/dashboards-catalog";
import { DASHBOARD_GROUPS } from "@/lib/dashboard-groups";
import { computeTraffic, trafficOptions } from "./compute";
import { localParts } from "./format";
import type { TrafficFilters, TrafficInput, TrafficOptions, TrafficView } from "./types";

export const OTHER_GROUP = "Otros";

/** "REPORTES ESTÁTICOS" → "Reportes estáticos". */
const sentence = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

export async function loadTrafficInput(): Promise<TrafficInput> {
  const [rows, userRows, dashRows, grantRows] = await Promise.all([
    db
      .select({
        userId: dashboardAccessLog.userId,
        key: dashboardAccessLog.dashboardKey,
        path: dashboardAccessLog.path,
        t: sql<number>`extract(epoch from ${dashboardAccessLog.accessedAt})::float8`,
      })
      .from(dashboardAccessLog),
    db
      .select({
        id: users.id,
        email: users.email,
        role: users.role,
        country: users.country,
        revokedAt: users.revokedAt,
      })
      .from(users),
    db
      .select({ key: dashboards.key, label: dashboards.label, sortOrder: dashboards.sortOrder })
      .from(dashboards)
      .where(inArray(dashboards.key, [...ALL_DASHBOARD_KEYS])),
    db
      .select({
        userId: userDashboardAccess.userId,
        key: userDashboardAccess.dashboardKey,
        grantedAt: userDashboardAccess.grantedAt,
      })
      .from(userDashboardAccess),
  ]);

  const groupOf = new Map<string, string>();
  for (const g of DASHBOARD_GROUPS) for (const m of g.members) groupOf.set(m.key, sentence(g.title));
  const groups = [...DASHBOARD_GROUPS.map((g) => sentence(g.title)), OTHER_GROUP];
  const pathOf = new Map(DASHBOARDS_CATALOG.map((d) => [d.key, d.pathPrefix]));
  const labelOf = new Map(dashRows.map((d) => [d.key, d]));

  // Catálogo en ejecución; la etiqueta editable sale de la base si existe.
  const catalog = DASHBOARDS_CATALOG.map((d) => ({
    key: d.key,
    label: labelOf.get(d.key)?.label ?? d.label,
    path: pathOf.get(d.key) ?? d.pathPrefix,
    group: groupOf.get(d.key) ?? OTHER_GROUP,
    sortOrder: labelOf.get(d.key)?.sortOrder ?? d.sortOrder,
  })).sort((a, b) => a.sortOrder - b.sortOrder);

  return {
    rows: rows.map((r) => ({ userId: r.userId, key: r.key, path: r.path, t: Number(r.t) })),
    users: userRows.map((u) => ({
      id: u.id,
      email: u.email,
      role: u.role,
      country: u.country,
      revoked: u.revokedAt !== null,
    })),
    dashboards: catalog.map(({ key, label, path, group }) => ({ key, label, path, group })),
    grants: grantRows.map((g) => ({
      userId: g.userId,
      key: g.key,
      grantedAt: localParts(g.grantedAt.getTime() / 1000).date,
    })),
    groups,
  };
}

export async function getDashboardTraffic(
  filters: TrafficFilters,
): Promise<{ view: TrafficView; options: TrafficOptions }> {
  const input = await loadTrafficInput();
  return {
    view: computeTraffic(input, filters, Date.now() / 1000),
    options: trafficOptions(input, filters),
  };
}
