/**
 * Tráfico de dashboards: de filas crudas de `dashboard_access_log` a lo que
 * muestra /admin/accesos. Puro (sin base ni Next): se prueba con datos reales
 * desde un script.
 *
 * Las cifras NO cuentan filas, por dos razones:
 *  1. Hasta dic-2026 el proxy anotaba precargas de Next como visitas: ráfagas de
 *     3+ dashboards del mismo usuario en el mismo segundo (60% del log de
 *     nov-dic). `cleanBursts` las saca al leer. Desde que anota el navegador
 *     (components/AccessBeacon.tsx) ya no se producen, y la regla no toca una
 *     navegación real: nadie abre 3 dashboards en un segundo.
 *  2. Una fila es "abrió el dashboard y lo siguió usando hasta 5 minutos". Se
 *     agrupan en SESIONES: actividad continua con pausas de menos de 30 min.
 *     Una sesión de usuario cruza dashboards; una sesión de dashboard es la de
 *     un usuario en un dashboard.
 */
import { addDays, localParts, mondayOf, type LocalParts } from "./format";
import type {
  RawAccess,
  TrafficFilters,
  TrafficInput,
  TrafficOptions,
  TrafficUserRow,
  TrafficView,
  UserStatus,
} from "./types";

export const SESSION_GAP_S = 30 * 60;
export const BURST_WINDOW_S = 1;
export const BURST_MIN_DASHBOARDS = 3;
export const LOG_CAP = 2000;
const DAY = 86400;
const SPARK_WEEKS = 12;
const FEED_SIZE = 15;

/**
 * Saca las ráfagas de precarga. Ráfaga = filas de un usuario separadas por
 * ≤1 s que tocan 3+ dashboards. De una ráfaga queda solo el dashboard con más
 * filas, si gana solo (la página realmente abierta pide más de una vez); si
 * empatan, no queda ninguno.
 */
export function cleanBursts(rows: RawAccess[]): { kept: RawAccess[]; dropped: number } {
  const byUser = groupBy(rows, (r) => r.userId);
  const kept: RawAccess[] = [];
  let dropped = 0;
  for (const list of byUser.values()) {
    list.sort((a, b) => a.t - b.t);
    let cluster: RawAccess[] = [];
    const flush = () => {
      if (cluster.length === 0) return;
      const counts = new Map<string, number>();
      for (const r of cluster) counts.set(r.key, (counts.get(r.key) ?? 0) + 1);
      if (counts.size < BURST_MIN_DASHBOARDS) {
        kept.push(...cluster);
      } else {
        const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
        const keep = ranked[0][1] > ranked[1][1] ? ranked[0][0] : null;
        for (const r of cluster) {
          if (r.key === keep) kept.push(r);
          else dropped++;
        }
      }
      cluster = [];
    };
    for (const r of list) {
      if (cluster.length > 0 && r.t - cluster[cluster.length - 1].t > BURST_WINDOW_S) flush();
      cluster.push(r);
    }
    flush();
  }
  return { kept, dropped };
}

type Session = { userId: string; t: number; end: number; local: LocalParts };
type DashSession = Session & { key: string; path: string };

/** Sesiones de usuario y de usuario×dashboard, ambas en orden de inicio. */
export function buildSessions(rows: RawAccess[]): { us: Session[]; ds: DashSession[] } {
  const sorted = [...rows].sort((a, b) => a.t - b.t);
  const us: Session[] = [];
  const ds: DashSession[] = [];
  const lastU = new Map<string, Session>();
  const lastD = new Map<string, DashSession>();
  for (const r of sorted) {
    const u = lastU.get(r.userId);
    if (u && r.t - u.end <= SESSION_GAP_S) {
      u.end = r.t;
    } else {
      const s: Session = { userId: r.userId, t: r.t, end: r.t, local: localParts(r.t) };
      us.push(s);
      lastU.set(r.userId, s);
    }
    const dk = `${r.userId}|${r.key}`;
    const d = lastD.get(dk);
    if (d && r.t - d.end <= SESSION_GAP_S) {
      d.end = r.t;
    } else {
      const s: DashSession = { userId: r.userId, key: r.key, path: r.path, t: r.t, end: r.t, local: localParts(r.t) };
      ds.push(s);
      lastD.set(dk, s);
    }
  }
  return { us, ds };
}

function groupBy<T>(items: T[], key: (x: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const x of items) {
    const k = key(x);
    const list = m.get(k);
    if (list) list.push(x);
    else m.set(k, [x]);
  }
  return m;
}

function countBy<T>(items: T[], key: (x: T) => string): Map<string, number> {
  const m = new Map<string, number>();
  for (const x of items) m.set(key(x), (m.get(key(x)) ?? 0) + 1);
  return m;
}

const maxEnd = (list: { end: number }[]) =>
  list.length ? list.reduce((a, s) => Math.max(a, s.end), 0) : null;

function statusOf(lastAt: number | null, asOf: number): UserStatus {
  if (lastAt === null) return "nunca";
  const days = (asOf - lastAt) / DAY;
  if (days <= 7) return "activo";
  if (days <= 30) return "ocasional";
  return "inactivo";
}

export function computeTraffic(
  input: TrafficInput,
  filters: TrafficFilters,
  asOf: number,
): TrafficView {
  const P = filters.period;
  const from = P === "all" ? -Infinity : asOf - P * DAY;
  const prevFrom = P === "all" ? null : from - P * DAY;
  const inCur = (t: number) => t >= from;
  const inPrev = (t: number) => prevFrom !== null && t >= prevFrom && t < from;

  const userById = new Map(input.users.map((u) => [u.id, u]));
  const dashByKey = new Map(input.dashboards.map((d) => [d.key, d]));
  const userSel = new Set(filters.userIds);
  const dashSel = new Set(filters.dashboardKeys);
  const userIncluded = (id: string) => {
    const u = userById.get(id);
    return (
      !!u &&
      (filters.includeSuperadmins || u.role !== "superadmin") &&
      (userSel.size === 0 || userSel.has(id))
    );
  };
  const dashIncluded = (k: string) => dashByKey.has(k) && (dashSel.size === 0 || dashSel.has(k));
  const label = (k: string) => dashByKey.get(k)?.label ?? k;
  const email = (id: string) => userById.get(id)?.email ?? id;

  // Depurar sobre TODAS las filas (una ráfaga se reconoce entera) y filtrar después.
  const { kept, dropped } = cleanBursts(input.rows);
  const rows = kept.filter((r) => userIncluded(r.userId) && dashIncluded(r.key));
  const { us, ds } = buildSessions(rows);

  const today = localParts(asOf).date;
  const thisWeek = mondayOf(today);
  const sparkWeeks = Array.from({ length: SPARK_WEEKS }, (_, i) => addDays(thisWeek, -7 * (SPARK_WEEKS - 1 - i)));
  const sparkIdx = new Map(sparkWeeks.map((w, i) => [w, i]));
  const spark = (list: Session[]) => {
    const out = Array<number>(SPARK_WEEKS).fill(0);
    for (const s of list) {
      const i = sparkIdx.get(mondayOf(s.local.date));
      if (i !== undefined) out[i]++;
    }
    return out;
  };

  // Permisos dentro del filtro.
  const grantsByUser = new Map<string, Map<string, string>>();
  const granteesByDash = new Map<string, Set<string>>();
  for (const g of input.grants) {
    if (!userIncluded(g.userId) || !dashIncluded(g.key)) continue;
    if (!grantsByUser.has(g.userId)) grantsByUser.set(g.userId, new Map());
    grantsByUser.get(g.userId)!.set(g.key, g.grantedAt);
    if (!granteesByDash.has(g.key)) granteesByDash.set(g.key, new Set());
    granteesByDash.get(g.key)!.add(g.userId);
  }

  const usByUser = groupBy(us, (s) => s.userId);
  const dsByUser = groupBy(ds, (s) => s.userId);
  const dsByDash = groupBy(ds, (s) => s.key);
  const dsCur = ds.filter((s) => inCur(s.t));
  const cellCounts = countBy(dsCur, (s) => `${s.userId}|${s.key}`);

  // ---------- usuarios ----------
  const users: TrafficUserRow[] = [];
  for (const u of input.users) {
    if (!userIncluded(u.id)) continue;
    const uss = usByUser.get(u.id) ?? [];
    const dss = dsByUser.get(u.id) ?? [];
    const grants = grantsByUser.get(u.id) ?? new Map<string, string>();
    const superadmin = u.role === "superadmin";
    const cur = uss.filter((s) => inCur(s.t));
    const lastAt = maxEnd(uss);
    if (u.revoked && cur.length === 0) continue;
    if (!superadmin && grants.size === 0 && lastAt === null) continue;

    const curDash = dss.filter((s) => inCur(s.t));
    const byDash = [...countBy(curDash, (s) => s.key).entries()].sort((a, b) => b[1] - a[1]);
    const recentSessions = [...cur]
      .sort((a, b) => b.t - a.t)
      .slice(0, 6)
      .map((s) => ({
        at: s.t,
        labels: [...new Set(curDash.filter((d) => d.t >= s.t && d.t <= s.end).map((d) => label(d.key)))],
      }));
    const used = new Set(byDash.map(([k]) => k));
    users.push({
      id: u.id,
      email: u.email,
      superadmin,
      country: u.country,
      revoked: u.revoked,
      status: statusOf(lastAt, asOf),
      lastAt,
      sessions: cur.length,
      sessionsPrev: prevFrom === null ? null : uss.filter((s) => inPrev(s.t)).length,
      days: new Set(cur.map((s) => s.local.date)).size,
      dashboardsUsed: used.size,
      usedWithoutGrant: superadmin ? 0 : [...used].filter((k) => !grants.has(k)).length,
      grants: grants.size,
      spark: spark(uss),
      topDashboard: byDash.length ? label(byDash[0][0]) : null,
      byDashboard: byDash.slice(0, 8).map(([k, n]) => ({ label: label(k), sessions: n })),
      recentSessions,
      unusedGrants: [...grants.entries()]
        .filter(([k]) => !used.has(k))
        .map(([k, grantedAt]) => ({ label: label(k), grantedAt }))
        .sort((a, b) => a.label.localeCompare(b.label, "es")),
    });
  }
  users.sort(
    (a, b) =>
      b.sessions - a.sessions ||
      (b.lastAt ?? 0) - (a.lastAt ?? 0) ||
      b.grants - a.grants ||
      a.email.localeCompare(b.email),
  );

  // ---------- KPIs ----------
  const access = users.filter((r) => !r.revoked && (r.grants > 0 || r.superadmin));
  const active = users.filter((r) => r.sessions > 0);
  const usPrev = prevFrom === null ? null : us.filter((s) => inPrev(s.t));
  const prevDays = usPrev
    ? [...groupBy(usPrev, (s) => s.userId).values()].map((l) => new Set(l.map((s) => s.local.date)).size)
    : null;
  const kpis = {
    activeUsers: active.length,
    activeUsersPrev: prevDays ? prevDays.length : null,
    accessUsers: access.length,
    activeWithAccess: access.filter((r) => r.sessions > 0).length,
    sessions: active.reduce((a, r) => a + r.sessions, 0),
    sessionsPrev: usPrev ? usPrev.length : null,
    avgDays: active.length ? active.reduce((a, r) => a + r.days, 0) / active.length : 0,
    avgDaysPrev: prevDays && prevDays.length ? prevDays.reduce((a, n) => a + n, 0) / prevDays.length : null,
    idleUsers: access.filter((r) => r.sessions === 0).length,
    neverUsers: access.filter((r) => r.lastAt === null).length,
  };

  // ---------- semanas ----------
  const weekly: TrafficView["weekly"] = [];
  if (us.length > 0) {
    const byWeek = groupBy(us, (s) => mondayOf(s.local.date));
    const fromDate = P === "all" ? null : localParts(from).date;
    for (let w = mondayOf(us[0].local.date); w <= thisWeek; w = addDays(w, 7)) {
      const list = byWeek.get(w) ?? [];
      weekly.push({
        week: w,
        users: new Set(list.map((s) => s.userId)).size,
        sessions: list.length,
        inPeriod: fromDate === null || addDays(w, 6) >= fromDate,
        current: w === thisWeek,
      });
    }
  }

  // ---------- mapa de calor ----------
  const heat = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  for (const s of dsCur) heat[s.local.dow - 1][s.local.hour]++;

  // ---------- dashboards ----------
  const dashboards: TrafficView["dashboards"] = input.dashboards
    .filter((d) => dashIncluded(d.key))
    .map((d) => {
      const dss = dsByDash.get(d.key) ?? [];
      const cur = dss.filter((s) => inCur(s.t));
      const byUser = [...countBy(cur, (s) => s.userId).entries()].sort((a, b) => b[1] - a[1]);
      const grantees = granteesByDash.get(d.key) ?? new Set<string>();
      return {
        key: d.key,
        label: d.label,
        group: d.group,
        path: d.path,
        users: byUser.length,
        usersFromGrant: byUser.filter(([u]) => grantees.has(u)).length,
        grantees: grantees.size,
        sessions: cur.length,
        sessionsPrev: prevFrom === null ? null : dss.filter((s) => inPrev(s.t)).length,
        lastAt: maxEnd(dss),
        spark: spark(dss),
        topUser: byUser.length ? { email: email(byUser[0][0]), sessions: byUser[0][1] } : null,
      };
    })
    .sort((a, b) => b.sessions - a.sessions || (b.lastAt ?? 0) - (a.lastAt ?? 0));

  // ---------- matriz ----------
  const columnsDash = input.groups.flatMap((g) => input.dashboards.filter((d) => d.group === g && dashIncluded(d.key)));
  const matrix: TrafficView["matrix"] = {
    groups: input.groups
      .map((g) => ({ label: g, span: columnsDash.filter((d) => d.group === g).length }))
      .filter((g) => g.span > 0),
    columns: columnsDash.map((d, i) => ({
      key: d.key,
      label: d.label,
      groupStart: i > 0 && columnsDash[i - 1].group !== d.group,
    })),
    rows: users
      .filter((r) => r.grants > 0 || r.sessions > 0)
      .map((r) => {
        const grants = grantsByUser.get(r.id);
        return {
          userId: r.id,
          email: r.email,
          superadmin: r.superadmin,
          cells: columnsDash.map((d) => ({
            n: cellCounts.get(`${r.id}|${d.key}`) ?? 0,
            grantedAt: grants?.get(d.key) ?? null,
          })),
        };
      }),
  };

  // ---------- actividad y registro ----------
  const feed = [...ds]
    .sort((a, b) => b.t - a.t)
    .slice(0, FEED_SIZE)
    .map((s) => ({
      at: s.t,
      email: email(s.userId),
      label: label(s.key),
      path: s.path,
      showPath: s.path !== dashByKey.get(s.key)?.path,
    }));
  const logAll = [...dsCur].sort((a, b) => b.t - a.t);

  return {
    asOf,
    filters,
    firstAt: input.rows.length ? input.rows.reduce((a, r) => Math.min(a, r.t), Infinity) : null,
    rawRows: input.rows.length,
    droppedRows: dropped,
    kpis,
    weekly,
    heat,
    users,
    dashboards,
    matrix,
    feed,
    log: {
      total: logAll.length,
      rows: logAll.slice(0, LOG_CAP).map((s) => ({ at: s.t, email: email(s.userId), label: label(s.key), path: s.path })),
    },
  };
}

/** Opciones de los filtros Usuario y Dashboard. Sin revocados; superadmins solo si se incluyen. */
export function trafficOptions(input: TrafficInput, filters: TrafficFilters): TrafficOptions {
  return {
    users: input.users
      .filter((u) => !u.revoked && (filters.includeSuperadmins || u.role !== "superadmin"))
      .sort((a, b) => a.email.localeCompare(b.email))
      .map((u) => ({ value: u.id, label: u.email })),
    dashboards: input.dashboards
      .map((d) => ({ value: d.key, label: d.label }))
      .sort((a, b) => a.label.localeCompare(b.label, "es")),
  };
}
