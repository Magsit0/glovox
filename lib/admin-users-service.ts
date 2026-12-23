/**
 * Admin-side service for the superadmin UI.
 *
 * Read helpers list users + their dashboard grants. Write helpers mutate
 * the same tables and emit `audit_log` entries.
 *
 * All writes assert a superadmin actor. Self-modification of role/revocation
 * is blocked at this layer; the UI also hides the controls.
 */
import { and, asc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  auditLog,
  dashboards,
  userDashboardAccess,
  users,
  type Country,
  type Role,
  type Team,
} from "@/db/schema";
import { ALL_DASHBOARD_KEYS } from "@/lib/dashboards-catalog";

export type AdminUserRow = {
  id: string;
  email: string;
  role: Role;
  country: Country | null;
  team: Team | null;
  revokedAt: Date | null;
  createdAt: Date;
  dashboardKeys: string[];
};

export type DashboardCatalogRow = {
  key: string;
  pathPrefix: string;
  label: string;
  appliesCountryScope: boolean;
  sortOrder: number;
};

// Solo los dashboards del catálogo en ejecución: la tabla puede tener filas
// que agregó otro deploy de la misma base (ver ensureDashboardsCatalog), y no
// deben aparecer ni poder asignarse desde esta versión.
export async function listDashboards(): Promise<DashboardCatalogRow[]> {
  const rows = await db
    .select({
      key: dashboards.key,
      pathPrefix: dashboards.pathPrefix,
      label: dashboards.label,
      appliesCountryScope: dashboards.appliesCountryScope,
      sortOrder: dashboards.sortOrder,
    })
    .from(dashboards)
    .where(inArray(dashboards.key, [...ALL_DASHBOARD_KEYS]))
    .orderBy(asc(dashboards.sortOrder));
  return rows;
}

export async function listUsers(): Promise<AdminUserRow[]> {
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      role: users.role,
      country: users.country,
      team: users.team,
      revokedAt: users.revokedAt,
      createdAt: users.createdAt,
      dashboardKey: userDashboardAccess.dashboardKey,
    })
    .from(users)
    .leftJoin(userDashboardAccess, eq(userDashboardAccess.userId, users.id))
    .orderBy(asc(users.email));

  const map = new Map<string, AdminUserRow>();
  for (const r of rows) {
    const cur = map.get(r.id) ?? {
      id: r.id,
      email: r.email,
      role: r.role,
      country: r.country,
      team: r.team,
      revokedAt: r.revokedAt,
      createdAt: r.createdAt,
      dashboardKeys: [],
    };
    if (r.dashboardKey) cur.dashboardKeys.push(r.dashboardKey);
    map.set(r.id, cur);
  }
  return Array.from(map.values());
}

async function findUserIdByEmail(email: string): Promise<string | null> {
  const [row] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  return row?.id ?? null;
}

async function logAudit(
  actorId: string | null,
  action: string,
  targetUserId: string | null,
  payload: Record<string, unknown>,
): Promise<void> {
  await db.insert(auditLog).values({
    actorId,
    action,
    targetUserId,
    payload,
  });
}

export type CreateUserInput = {
  email: string;
  role: Role;
  country: Country | null;
  team: Team | null;
  dashboardKeys: string[];
};

export async function createUser(
  actorEmail: string,
  input: CreateUserInput,
): Promise<{ id: string }> {
  const actorId = await findUserIdByEmail(actorEmail);
  const [row] = await db
    .insert(users)
    .values({
      email: input.email,
      role: input.role,
      country: input.country,
      team: input.team,
      createdBy: actorId,
    })
    .returning({ id: users.id });

  if (input.dashboardKeys.length > 0) {
    await db.insert(userDashboardAccess).values(
      input.dashboardKeys.map((dashboardKey) => ({
        userId: row.id,
        dashboardKey,
        grantedBy: actorId,
      })),
    );
  }

  await logAudit(actorId, "user.create", row.id, {
    email: input.email,
    role: input.role,
    country: input.country,
    team: input.team,
    dashboardKeys: input.dashboardKeys,
  });
  return { id: row.id };
}

export async function setUserCountry(
  actorEmail: string,
  userId: string,
  country: Country | null,
): Promise<void> {
  const actorId = await findUserIdByEmail(actorEmail);
  await db
    .update(users)
    .set({ country, updatedAt: new Date() })
    .where(eq(users.id, userId));
  await logAudit(actorId, "user.country", userId, { country });
}

// El equipo solo describe a la persona: no cambia permisos ni la sesión.
export async function setUserTeam(
  actorEmail: string,
  userId: string,
  team: Team | null,
): Promise<void> {
  const actorId = await findUserIdByEmail(actorEmail);
  await db
    .update(users)
    .set({ team, updatedAt: new Date() })
    .where(eq(users.id, userId));
  await logAudit(actorId, "user.team", userId, { team });
}

export async function setUserRole(
  actorEmail: string,
  userId: string,
  role: Role,
): Promise<void> {
  const actorId = await findUserIdByEmail(actorEmail);
  if (actorId === userId && role !== "superadmin") {
    throw new Error("Un superadmin no puede degradarse a sí mismo.");
  }

  if (role !== "superadmin") {
    // Block losing the last active superadmin.
    const [target] = await db
      .select({ role: users.role })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    if (target?.role === "superadmin") {
      const [{ count }] = await db
        .select({ count: countDistinctActiveSuperadmins() })
        .from(users)
        .where(
          and(
            eq(users.role, "superadmin"),
            isNull(users.revokedAt),
            ne(users.id, userId),
          ),
        );
      if (Number(count) === 0) {
        throw new Error("Debe quedar al menos un superadmin activo.");
      }
    }
  }

  await db
    .update(users)
    .set({ role, updatedAt: new Date() })
    .where(eq(users.id, userId));
  await logAudit(actorId, "user.role", userId, { role });
}

function countDistinctActiveSuperadmins() {
  return sql<number>`count(*)`;
}

export async function setUserDashboards(
  actorEmail: string,
  userId: string,
  dashboardKeys: string[],
): Promise<void> {
  const actorId = await findUserIdByEmail(actorEmail);
  await db
    .delete(userDashboardAccess)
    .where(eq(userDashboardAccess.userId, userId));
  if (dashboardKeys.length > 0) {
    await db.insert(userDashboardAccess).values(
      dashboardKeys.map((dashboardKey) => ({
        userId,
        dashboardKey,
        grantedBy: actorId,
      })),
    );
  }
  await db
    .update(users)
    .set({ updatedAt: new Date() })
    .where(eq(users.id, userId));
  await logAudit(actorId, "access.set", userId, { dashboardKeys });
}

/**
 * Da acceso a un dashboard a todos los usuarios activos con rol `user` que aún
 * no lo tienen. Es aditivo: no quita ni reescribe los demás grants de nadie.
 * Los superadmin no se tocan (acceso implícito) y los revocados tampoco: al
 * restaurarlos vuelven con los permisos que tenían.
 *
 * Deja UNA entrada `access.grant_all` en audit_log con la lista de usuarios a
 * los que se les agregó; para reconstruir los grants de alguien hay que mirar
 * su último `access.set` y los `access.grant_all` posteriores que lo incluyan.
 */
export async function grantDashboardToAll(
  actorEmail: string,
  dashboardKey: string,
): Promise<{ granted: number }> {
  if (!ALL_DASHBOARD_KEYS.includes(dashboardKey)) {
    throw new Error(`Dashboard desconocido: ${dashboardKey}`);
  }
  const actorId = await findUserIdByEmail(actorEmail);
  const [dashboard] = await db
    .select({ key: dashboards.key })
    .from(dashboards)
    .where(eq(dashboards.key, dashboardKey))
    .limit(1);
  if (!dashboard) throw new Error(`Dashboard desconocido: ${dashboardKey}`);

  const eligibles = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, "user"), isNull(users.revokedAt)));
  if (eligibles.length === 0) return { granted: 0 };

  // ON CONFLICT DO NOTHING sobre la PK (user_id, dashboard_key): quien ya lo
  // tenía queda igual y `returning` trae solo las filas realmente insertadas.
  const inserted = await db
    .insert(userDashboardAccess)
    .values(
      eligibles.map((u) => ({ userId: u.id, dashboardKey, grantedBy: actorId })),
    )
    .onConflictDoNothing()
    .returning({ userId: userDashboardAccess.userId });
  if (inserted.length === 0) return { granted: 0 };

  const userIds = inserted.map((r) => r.userId);
  await db
    .update(users)
    .set({ updatedAt: new Date() })
    .where(inArray(users.id, userIds));
  await logAudit(actorId, "access.grant_all", null, { dashboardKey, userIds });
  return { granted: userIds.length };
}

export async function revokeUser(
  actorEmail: string,
  userId: string,
): Promise<void> {
  const actorId = await findUserIdByEmail(actorEmail);
  if (actorId === userId) {
    throw new Error("No puedes revocarte a ti mismo.");
  }
  await db
    .update(users)
    .set({ revokedAt: new Date(), updatedAt: new Date() })
    .where(eq(users.id, userId));
  await logAudit(actorId, "user.revoke", userId, {});
}

export async function restoreUser(
  actorEmail: string,
  userId: string,
): Promise<void> {
  const actorId = await findUserIdByEmail(actorEmail);
  await db
    .update(users)
    .set({ revokedAt: null, updatedAt: new Date() })
    .where(eq(users.id, userId));
  await logAudit(actorId, "user.restore", userId, {});
}
