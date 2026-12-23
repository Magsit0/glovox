"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, Plus } from "lucide-react";
import {
  createUserAction,
  grantDashboardToAllAction,
  restoreUserAction,
  revokeUserAction,
  setCountryAction,
  setDashboardsAction,
  setRoleAction,
  setTeamAction,
} from "../actions";
import type { Country, Role, Team } from "@/db/schema";
import { DASHBOARD_GROUPS, byLabel } from "@/lib/dashboard-groups";
import { NO_TEAM_LABEL, TEAMS } from "@/lib/teams";

type DashboardCatalog = {
  key: string;
  pathPrefix: string;
  label: string;
  appliesCountryScope: boolean;
  sortOrder: number;
};

type UserRow = {
  id: string;
  email: string;
  role: Role;
  country: Country | null;
  team: Team | null;
  revokedAt: string | null;
  createdAt: string;
  dashboardKeys: string[];
};

const COUNTRY_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "Sin restricción" },
  { value: "CL", label: "🇨🇱 CL" },
  { value: "PE", label: "🇵🇪 PE" },
];

// "" = sin equipo (externos, cuentas compartidas o aun sin clasificar).
const TEAM_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: NO_TEAM_LABEL },
  ...TEAMS,
];

// Celda de encabezado inmovilizada: fondo opaco propio (el bg del <tr> no viaja
// con una celda sticky) + hairline inferior en la celda, no en el <tr>.
const HEAD_CELL = "border-b border-[#E5E5E5] bg-[#FAFAFA]";

// Hairline vertical que separa un segmento de dashboards del siguiente.
const SEGMENT_EDGE = "border-l border-[#E5E5E5]";

type Segment = { key: string; label: string; dashboards: DashboardCatalog[] };
type MatrixColumn = { dashboard: DashboardCatalog; segmentStart: boolean };

// "REPORTES ESTÁTICOS" -> "Reportes estáticos" (los titulos de la home vienen en
// mayusculas; aca se muestran en sentence case y el header los sube por CSS).
function sentenceCase(text: string): string {
  const lower = text.toLocaleLowerCase("es");
  return lower.charAt(0).toLocaleUpperCase("es") + lower.slice(1);
}

// Segmentos = los mismos grupos de la home (`lib/dashboard-groups.ts`). Todo va
// en orden alfabetico (mismo criterio que la home): los segmentos entre si y los
// dashboards dentro de cada uno, por el label que muestra la matriz. Lo que no
// pertenece a ningun grupo cae en "Otros", que siempre va al final por ser el
// cajon de sastre. Solo se listan dashboards presentes en el catalogo de la DB.
function segmentCatalog(catalog: DashboardCatalog[]): Segment[] {
  const byKey = new Map(catalog.map((d) => [d.key, d]));
  const placed = new Set<string>();
  const segments: Segment[] = [];
  for (const group of DASHBOARD_GROUPS) {
    const dashboards = group.members.flatMap((m) => {
      const d = byKey.get(m.key);
      if (!d || placed.has(d.key)) return [];
      placed.add(d.key);
      return [d];
    });
    if (dashboards.length > 0) {
      segments.push({
        key: group.key,
        label: sentenceCase(group.title),
        dashboards: dashboards.sort(byLabel),
      });
    }
  }
  segments.sort(byLabel);
  const rest = catalog.filter((d) => !placed.has(d.key));
  if (rest.length > 0) {
    segments.push({ key: "otros", label: "Otros", dashboards: rest.sort(byLabel) });
  }
  return segments;
}

// Agrupacion visual por la empresa que hay detras del dominio del email:
// alguien@glovox.cl -> Glovox, alguien@cencosud.cl -> Cencosud.
// Es solo UI: no cambia el orden ni el origen del dato, solo como se lista.
const PERSONAL_PROVIDERS = new Set([
  "gmail",
  "hotmail",
  "outlook",
  "yahoo",
  "icloud",
  "live",
  "proton",
  "protonmail",
]);
const PERSONAL_LABEL = "Correos personales";

function companyOf(email: string): string {
  const domain = email.split("@")[1]?.trim().toLowerCase();
  if (!domain) return "Sin dominio";
  // Primer label del dominio: "glovox.cl" -> "glovox", "mail.cencosud.cl" -> "mail".
  const name = domain.split(".")[0];
  if (!name) return domain;
  if (PERSONAL_PROVIDERS.has(name)) return PERSONAL_LABEL;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

function groupByCompany(users: UserRow[]): { company: string; rows: UserRow[] }[] {
  const map = new Map<string, UserRow[]>();
  for (const u of users) {
    const key = companyOf(u.email);
    const bucket = map.get(key);
    if (bucket) bucket.push(u);
    else map.set(key, [u]);
  }
  return Array.from(map, ([company, rows]) => ({ company, rows })).sort((a, b) => {
    // El bucket de correos personales siempre al final; el resto alfabetico.
    if (a.company === PERSONAL_LABEL) return 1;
    if (b.company === PERSONAL_LABEL) return -1;
    return a.company.localeCompare(b.company, "es");
  });
}

export function UsersMatrix({
  users,
  catalog,
  myId,
}: {
  users: UserRow[];
  catalog: DashboardCatalog[];
  myId: string | null;
}) {
  const [isPending, startTransition] = useTransition();
  const [showAdd, setShowAdd] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const groups = useMemo(() => groupByCompany(users), [users]);
  const companyCount = groups.filter((g) => g.company !== PERSONAL_LABEL).length;
  const segments = useMemo(() => segmentCatalog(catalog), [catalog]);
  // Columnas de dashboards en orden de segmento; `segmentStart` marca la
  // primera de cada segmento para dibujar el separador vertical.
  const columns = useMemo<MatrixColumn[]>(
    () =>
      segments.flatMap((seg) =>
        seg.dashboards.map((d, i) => ({ dashboard: d, segmentStart: i === 0 })),
      ),
    [segments],
  );
  // Email + Rol + Pais + Equipo + Estado + accion, mas una columna por dashboard.
  const totalCols = 6 + columns.length;
  // A quienes alcanza "+ Todos": activos con rol user. Los superadmin ya tienen
  // acceso implicito y los revocados no se tocan (mismo criterio que el servidor).
  const eligibleUsers = useMemo(
    () => users.filter((u) => !u.revokedAt && u.role !== "superadmin"),
    [users],
  );

  const run = (fn: () => Promise<void>) => {
    setError(null);
    startTransition(async () => {
      try {
        await fn();
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <div className="rounded-md border border-[#ED75A0] bg-white px-4 py-3 font-sans text-sm text-[#333333]">
          {error}
        </div>
      ) : null}

      <div className="flex items-center justify-between">
        <span className="font-sans text-sm text-[#666666]">
          {users.length} {users.length === 1 ? "usuario" : "usuarios"}
          {companyCount > 0 ? (
            <span className="text-[#999999]">
              {" · "}
              {companyCount} {companyCount === 1 ? "empresa" : "empresas"}
            </span>
          ) : null}
        </span>
        <button
          type="button"
          onClick={() => setShowAdd((v) => !v)}
          className="rounded-md bg-[#9F99F8] px-4 py-2 font-sans text-sm font-medium text-white hover:opacity-90"
        >
          {showAdd ? "Cancelar" : "+ Agregar usuario"}
        </button>
      </div>

      {showAdd ? (
        <AddUserForm
          segments={segments}
          disabled={isPending}
          onCancel={() => setShowAdd(false)}
          onSubmit={(input) =>
            run(async () => {
              await createUserAction(input);
              setShowAdd(false);
            })
          }
        />
      ) : null}

      {/* Scroll en ambos ejes con encabezado y columna Email inmovilizados.
          border-separate: con border-collapse los bordes de las celdas sticky
          no viajan con la celda al hacer scroll. El encabezado tiene dos filas
          (segmento / dashboard), asi que lo inmovilizado es el <thead> completo:
          ambas filas viajan juntas sin calcular el alto de la primera. */}
      <div className="max-h-[600px] overflow-auto rounded-lg border border-[#E5E5E5] bg-white">
        <table className="w-full border-separate border-spacing-0 font-sans text-sm">
          <thead className="sticky top-0 z-20">
            <tr className="text-left text-xs uppercase tracking-wide text-[#666666]">
              <th
                rowSpan={2}
                className={`sticky left-0 z-10 min-w-[220px] border-r ${HEAD_CELL} px-4 py-3 align-bottom`}
              >
                Email
              </th>
              <th rowSpan={2} className={`${HEAD_CELL} px-4 py-3 align-bottom`}>
                Rol
              </th>
              <th rowSpan={2} className={`${HEAD_CELL} px-4 py-3 align-bottom`}>
                País
              </th>
              <th rowSpan={2} className={`${HEAD_CELL} px-4 py-3 align-bottom`}>
                Equipo
              </th>
              {segments.map((seg) => (
                <th
                  key={seg.key}
                  scope="colgroup"
                  colSpan={seg.dashboards.length}
                  className={`${HEAD_CELL} ${SEGMENT_EDGE} whitespace-nowrap px-2 py-2 text-center font-medium text-[#333333]`}
                >
                  {seg.label}
                </th>
              ))}
              <th
                rowSpan={2}
                className={`${HEAD_CELL} ${SEGMENT_EDGE} px-4 py-3 align-bottom`}
              >
                Estado
              </th>
              <th rowSpan={2} className={`${HEAD_CELL} px-4 py-3`}></th>
            </tr>
            <tr className="uppercase tracking-wide text-[#666666]">
              {columns.map(({ dashboard: d, segmentStart }) => (
                <th
                  key={d.key}
                  scope="col"
                  className={`${HEAD_CELL} ${segmentStart ? SEGMENT_EDGE : ""} px-2 py-3 text-center align-bottom`}
                >
                  <div className="text-[10px] font-semibold leading-tight">
                    {d.label}
                  </div>
                  <GrantAllControl
                    dashboard={d}
                    missing={
                      eligibleUsers.filter((u) => !u.dashboardKeys.includes(d.key))
                        .length
                    }
                    eligible={eligibleUsers.length}
                    disabled={isPending}
                    onGrant={() => run(() => grantDashboardToAllAction(d.key))}
                  />
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((g) => (
            <tbody key={g.company}>
              <tr>
                {/* La etiqueta de la empresa vive en la columna inmovilizada, asi
                    sigue visible al desplazarse por las columnas de dashboards. */}
                <th
                  scope="rowgroup"
                  className="sticky left-0 z-10 whitespace-nowrap border-b border-r border-[#E5E5E5] bg-[#FAFAFA] px-4 py-2 text-left font-sans text-xs font-medium uppercase tracking-wide text-[#666666]"
                >
                  {g.company}
                  <span className="ml-2 font-normal normal-case text-[#999999]">
                    {g.rows.length}
                  </span>
                </th>
                <td
                  colSpan={totalCols - 1}
                  className="border-b border-[#E5E5E5] bg-[#FAFAFA]"
                />
              </tr>
              {g.rows.map((u) => (
                <UserMatrixRow
                  key={u.id}
                  user={u}
                  columns={columns}
                  isMe={u.id === myId}
                  disabled={isPending}
                  run={run}
                />
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </div>
  );
}

// Boton "+ Todos" bajo el nombre de cada dashboard: da acceso de una vez a todos
// los usuarios activos que aun no lo tienen. Si ya lo tienen todos, queda un
// "✓ Todos" apagado en su lugar (mismo alto, el encabezado no salta).
function GrantAllControl({
  dashboard,
  missing,
  eligible,
  disabled,
  onGrant,
}: {
  dashboard: DashboardCatalog;
  missing: number;
  eligible: number;
  disabled: boolean;
  onGrant: () => void;
}) {
  if (eligible === 0) return null;

  if (missing === 0) {
    return (
      <span
        title={`Todos los usuarios activos tienen acceso a ${dashboard.label}`}
        className="mt-1.5 inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border border-transparent px-1.5 py-0.5 text-[10px] font-medium normal-case tracking-normal text-[#999999]"
      >
        <Check className="h-3 w-3" aria-hidden />
        Todos
      </span>
    );
  }

  const usuarios = missing === 1 ? "usuario" : "usuarios";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => {
        if (
          confirm(
            `¿Dar acceso a "${dashboard.label}" a ${missing} ${usuarios} que aún no lo ${missing === 1 ? "tiene" : "tienen"}?\n\n` +
              "Los superadmin ya tienen acceso y los usuarios revocados no se modifican.",
          )
        ) {
          onGrant();
        }
      }}
      title={`Dar acceso a ${dashboard.label} a ${missing} ${usuarios} sin acceso`}
      aria-label={`Dar acceso a ${dashboard.label} a todos los usuarios`}
      className="mt-1.5 inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border border-[#E5E5E5] bg-white px-1.5 py-0.5 text-[10px] font-medium normal-case tracking-normal text-[#666666] transition-colors hover:border-[#9F99F8] hover:text-[#9F99F8] disabled:cursor-not-allowed disabled:opacity-60"
    >
      <Plus className="h-3 w-3" aria-hidden />
      Todos
    </button>
  );
}

function UserMatrixRow({
  user,
  columns,
  isMe,
  disabled,
  run,
}: {
  user: UserRow;
  columns: MatrixColumn[];
  isMe: boolean;
  disabled: boolean;
  run: (fn: () => Promise<void>) => void;
}) {
  const isSuperadmin = user.role === "superadmin";
  const isRevoked = !!user.revokedAt;
  const granted = new Set(user.dashboardKeys);
  // Con border-separate el divisor de fila va en cada celda (el <tr> no pinta
  // borde) y el fondo tambien, porque la celda Email es sticky.
  const cell = `border-b border-[#E5E5E5] ${isRevoked ? "bg-[#FAFAFA]" : "bg-white"}`;

  const toggleDashboard = (key: string) => {
    if (isSuperadmin) return; // superadmin tiene acceso implícito
    const next = new Set(granted);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    run(() => setDashboardsAction(user.id, Array.from(next)));
  };

  return (
    <tr className={isRevoked ? "text-[#999999]" : ""}>
      <td
        className={`sticky left-0 z-10 whitespace-nowrap border-r ${cell} px-4 py-3 font-medium`}
      >
        {user.email}
      </td>

      <td className={`${cell} px-4 py-3`}>
        <select
          value={user.role}
          disabled={disabled || isMe || isRevoked}
          onChange={(e) =>
            run(() => setRoleAction(user.id, e.currentTarget.value))
          }
          className="rounded-md border border-[#E5E5E5] bg-white px-2 py-1 text-xs"
        >
          <option value="user">user</option>
          <option value="superadmin">superadmin</option>
        </select>
      </td>

      <td className={`${cell} px-4 py-3`}>
        <select
          value={user.country ?? ""}
          disabled={disabled || isRevoked}
          onChange={(e) =>
            run(() =>
              setCountryAction(
                user.id,
                e.currentTarget.value === "" ? null : e.currentTarget.value,
              ),
            )
          }
          className="rounded-md border border-[#E5E5E5] bg-white px-2 py-1 text-xs"
        >
          {COUNTRY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </td>

      <td className={`${cell} px-4 py-3`}>
        <select
          value={user.team ?? ""}
          disabled={disabled || isRevoked}
          onChange={(e) =>
            run(() =>
              setTeamAction(
                user.id,
                e.currentTarget.value === "" ? null : e.currentTarget.value,
              ),
            )
          }
          aria-label={`Equipo de ${user.email}`}
          className={`rounded-md border border-[#E5E5E5] bg-white px-2 py-1 text-xs ${user.team ? "" : "text-[#999999]"}`}
        >
          {TEAM_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value} className="text-[#333333]">
              {opt.label}
            </option>
          ))}
        </select>
      </td>

      {columns.map(({ dashboard: d, segmentStart }) => (
        <td
          key={d.key}
          className={`${cell} ${segmentStart ? SEGMENT_EDGE : ""} px-2 py-3 text-center`}
        >
          <input
            type="checkbox"
            checked={isSuperadmin || granted.has(d.key)}
            disabled={disabled || isSuperadmin || isRevoked}
            onChange={() => toggleDashboard(d.key)}
            aria-label={`${user.email} → ${d.label}`}
            className="h-4 w-4 cursor-pointer accent-[#9F99F8] disabled:cursor-not-allowed"
          />
        </td>
      ))}

      <td className={`${cell} ${SEGMENT_EDGE} px-4 py-3`}>
        {isRevoked ? (
          <span className="inline-flex rounded-full bg-[#FAFAFA] px-2 py-0.5 text-xs text-[#999999]">
            Revocado
          </span>
        ) : (
          <span className="inline-flex rounded-full bg-[#B1D750]/20 px-2 py-0.5 text-xs text-[#333333]">
            Activo
          </span>
        )}
      </td>

      <td className={`${cell} px-4 py-3 text-right`}>
        {isMe ? (
          <span className="text-xs text-[#999999]">tú</span>
        ) : isRevoked ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => run(() => restoreUserAction(user.id))}
            className="text-xs text-[#9F99F8] hover:underline"
          >
            Restaurar
          </button>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              if (
                confirm(
                  `¿Revocar acceso a ${user.email}? El usuario no podrá ingresar.`,
                )
              ) {
                run(() => revokeUserAction(user.id));
              }
            }}
            className="text-xs text-[#ED75A0] hover:underline"
          >
            Revocar
          </button>
        )}
      </td>
    </tr>
  );
}

function AddUserForm({
  segments,
  disabled,
  onCancel,
  onSubmit,
}: {
  segments: Segment[];
  disabled: boolean;
  onCancel: () => void;
  onSubmit: (input: {
    email: string;
    role: Role;
    country: Country | null;
    team: Team | null;
    dashboardKeys: string[];
  }) => void;
}) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("user");
  const [country, setCountry] = useState<string>("");
  const [team, setTeam] = useState<string>("");
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    onSubmit({
      email: email.trim(),
      role,
      country: country === "" ? null : (country as Country),
      team: team === "" ? null : (team as Team),
      dashboardKeys: Array.from(selectedKeys),
    });
  };

  const toggle = (key: string) => {
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <form
      onSubmit={submit}
      className="rounded-lg border border-[#E5E5E5] bg-white p-6"
    >
      <h2 className="mb-4 font-display text-lg font-bold text-[#333333]">
        Agregar usuario
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <label className="flex flex-col gap-1 text-xs text-[#666666]">
          Email
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="alguien@glovox.cl"
            className="rounded-md border border-[#E5E5E5] bg-white px-3 py-2 text-sm text-[#333333] focus:border-[#9F99F8] focus:outline-none"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-[#666666]">
          Rol
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as Role)}
            className="rounded-md border border-[#E5E5E5] bg-white px-3 py-2 text-sm"
          >
            <option value="user">user</option>
            <option value="superadmin">superadmin</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-[#666666]">
          País
          <select
            value={country}
            onChange={(e) => setCountry(e.target.value)}
            className="rounded-md border border-[#E5E5E5] bg-white px-3 py-2 text-sm"
          >
            {COUNTRY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-[#666666]">
          Equipo
          <select
            value={team}
            onChange={(e) => setTeam(e.target.value)}
            className="rounded-md border border-[#E5E5E5] bg-white px-3 py-2 text-sm"
          >
            {TEAM_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4">
        <p className="mb-3 text-xs text-[#666666]">Dashboards</p>
        {/* Misma segmentacion que las columnas de la matriz. */}
        <div className="flex flex-col gap-4">
          {segments.map((seg) => (
            <fieldset key={seg.key}>
              <legend className="mb-2 text-xs font-medium text-[#333333]">
                {seg.label}
              </legend>
              <div className="flex flex-wrap gap-x-4 gap-y-2">
                {seg.dashboards.map((d) => (
                  <label
                    key={d.key}
                    className="flex items-center gap-2 text-sm text-[#333333]"
                  >
                    <input
                      type="checkbox"
                      checked={role === "superadmin" || selectedKeys.has(d.key)}
                      disabled={role === "superadmin"}
                      onChange={() => toggle(d.key)}
                      className="h-4 w-4 accent-[#9F99F8]"
                    />
                    {d.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        {role === "superadmin" ? (
          <p className="mt-2 text-xs text-[#999999]">
            Un superadmin tiene acceso implícito a todos los dashboards.
          </p>
        ) : null}
      </div>

      <div className="mt-6 flex items-center gap-3">
        <button
          type="submit"
          disabled={disabled}
          className="rounded-md bg-[#9F99F8] px-4 py-2 font-sans text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
        >
          Crear
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={disabled}
          className="font-sans text-sm text-[#666666] hover:text-[#333333]"
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}
