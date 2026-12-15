/** Tipos de /admin/accesos. Solo tipos: se importan desde cliente y servidor. */

export type TrafficPeriod = 7 | 30 | 90 | "all";

export type TrafficFilters = {
  period: TrafficPeriod;
  includeSuperadmins: boolean;
  userIds: string[];
  dashboardKeys: string[];
};

// ---------- entrada (filas de Neon) ----------

export type RawAccess = { userId: string; key: string; path: string; t: number };

export type TrafficUser = {
  id: string;
  email: string;
  role: "superadmin" | "user";
  country: "CL" | "PE" | null;
  revoked: boolean;
};

export type TrafficDashboard = { key: string; label: string; path: string; group: string };

export type TrafficGrant = { userId: string; key: string; grantedAt: string };

export type TrafficInput = {
  rows: RawAccess[];
  users: TrafficUser[];
  /** Catálogo en ejecución, en orden de grupo y luego de `sortOrder`. */
  dashboards: TrafficDashboard[];
  grants: TrafficGrant[];
  /** Orden de los grupos para la matriz. */
  groups: string[];
};

// ---------- salida (lo que pinta la página) ----------

export type UserStatus = "activo" | "ocasional" | "inactivo" | "nunca";

export type TrafficUserRow = {
  id: string;
  email: string;
  superadmin: boolean;
  country: "CL" | "PE" | null;
  revoked: boolean;
  status: UserStatus;
  lastAt: number | null;
  sessions: number;
  sessionsPrev: number | null;
  days: number;
  dashboardsUsed: number;
  /** Usados en el período a los que hoy no tiene acceso (permiso quitado después). */
  usedWithoutGrant: number;
  grants: number;
  spark: number[];
  topDashboard: string | null;
  byDashboard: { label: string; sessions: number }[];
  recentSessions: { at: number; labels: string[] }[];
  unusedGrants: { label: string; grantedAt: string }[];
};

export type TrafficDashboardRow = {
  key: string;
  label: string;
  group: string;
  path: string;
  users: number;
  usersFromGrant: number;
  grantees: number;
  sessions: number;
  sessionsPrev: number | null;
  lastAt: number | null;
  spark: number[];
  topUser: { email: string; sessions: number } | null;
};

export type TrafficWeek = {
  week: string;
  users: number;
  sessions: number;
  inPeriod: boolean;
  current: boolean;
};

export type TrafficMatrix = {
  groups: { label: string; span: number }[];
  columns: { key: string; label: string; groupStart: boolean }[];
  rows: {
    userId: string;
    email: string;
    superadmin: boolean;
    cells: { n: number; grantedAt: string | null }[];
  }[];
};

export type TrafficFeedItem = { at: number; email: string; label: string; path: string; showPath: boolean };

export type TrafficLogRow = { at: number; email: string; label: string; path: string };

export type TrafficView = {
  asOf: number;
  filters: TrafficFilters;
  firstAt: number | null;
  rawRows: number;
  droppedRows: number;
  kpis: {
    activeUsers: number;
    activeUsersPrev: number | null;
    accessUsers: number;
    /** Activos que además tienen acceso hoy (para el %; un activo puede haber perdido el permiso). */
    activeWithAccess: number;
    sessions: number;
    sessionsPrev: number | null;
    avgDays: number;
    avgDaysPrev: number | null;
    idleUsers: number;
    neverUsers: number;
  };
  weekly: TrafficWeek[];
  /** [día ISO 1..7 → índice 0..6][hora 0..23] = aperturas. */
  heat: number[][];
  users: TrafficUserRow[];
  dashboards: TrafficDashboardRow[];
  matrix: TrafficMatrix;
  feed: TrafficFeedItem[];
  log: { rows: TrafficLogRow[]; total: number };
};

/** Opciones de los filtros Usuario y Dashboard. */
export type TrafficOptions = {
  users: { value: string; label: string }[];
  dashboards: { value: string; label: string }[];
};
