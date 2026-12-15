"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { fmtFecha, fmtHora, fmtN, fmtRelativo, localParts } from "@/lib/dashboard-traffic/format";
import type { TrafficUserRow } from "@/lib/dashboard-traffic/types";
import { CARD, Delta, Meter, Pill, Sparkline, StatusPill, TD, TH } from "./ui";

const ANCLA_INACTIVOS = "sin-actividad";

function subtitulo(u: TrafficUserRow): string {
  if (u.revoked) return "Acceso revocado";
  if (u.superadmin) return "Superadmin · ve todo";
  if (u.country === "PE") return "Perú";
  return u.email.endsWith("@glovox.cl") ? "" : "Externo";
}

function Detalle({ u }: { u: TrafficUserRow }) {
  const maxB = Math.max(1, ...u.byDashboard.map((b) => b.sessions));
  return (
    <div className="grid grid-cols-1 gap-8 md:grid-cols-[1.2fr_1fr_1fr]">
      <div>
        <p className="font-sans text-xs text-[var(--ink-muted)]">Sesiones por dashboard en el período</p>
        {u.byDashboard.length === 0 ? (
          <p className="mt-2 font-sans text-xs text-[var(--ink-subtle)]">Sin sesiones en el período.</p>
        ) : (
          u.byDashboard.map((b) => (
            <div key={b.label} className="mt-2 grid grid-cols-[150px_1fr] items-center gap-2.5 font-sans text-[13px]">
              <span className="truncate text-[var(--ink-muted)]" title={b.label}>{b.label}</span>
              <span className="flex items-center gap-2">
                <span className="block h-2.5 rounded-r bg-[#9F99F8]" style={{ width: `${(b.sessions / maxB) * 100}%` }} />
                <span className="text-xs tabular-nums">{b.sessions}</span>
              </span>
            </div>
          ))
        )}
      </div>
      <div>
        <p className="font-sans text-xs text-[var(--ink-muted)]">Últimas sesiones</p>
        {u.recentSessions.length === 0 ? (
          <p className="mt-2 font-sans text-xs text-[var(--ink-subtle)]">
            {u.lastAt ? `Última visita: ${fmtFecha(localParts(u.lastAt).date)}.` : "Nunca ha entrado."}
          </p>
        ) : (
          <ul className="mt-2">
            {u.recentSessions.map((s) => (
              <li
                key={s.at}
                className="grid grid-cols-[96px_1fr] gap-2 border-b border-[var(--grid)] py-1.5 font-sans text-[13px] last:border-b-0"
              >
                <span className="text-[var(--ink-muted)]">
                  {fmtFecha(localParts(s.at).date, false)} · {fmtHora(s.at)}
                </span>
                <span>{s.labels.join(", ")}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="font-sans text-xs text-[var(--ink-muted)]">
          {u.superadmin ? "Accesos" : `Con acceso y sin abrir en el período (${u.unusedGrants.length})`}
        </p>
        {u.superadmin ? (
          <p className="mt-2 font-sans text-xs text-[var(--ink-subtle)]">Superadmin: ve todo, sin permisos por dashboard.</p>
        ) : (
          <>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {u.unusedGrants.map((g) => (
                <span key={g.label} title={`Acceso desde el ${fmtFecha(g.grantedAt)}`}>
                  <Pill label={g.label} color="var(--ink-subtle)" />
                </span>
              ))}
            </div>
            <p className="mt-3 font-sans text-xs text-[var(--ink-subtle)]">
              Los permisos se editan en{" "}
              <Link href="/admin/users" className="text-[var(--ink)] underline underline-offset-2">
                Usuarios
              </Link>
              .
            </p>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Usuarios con su uso en el período. Los que no tuvieron sesiones van al final,
 * plegados. Al hacer clic en una fila se abre qué abrió y qué accesos no usa.
 */
export default function UsersTable({ users, asOf }: { users: TrafficUserRow[]; asOf: number }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const [inactivosAbiertos, setInactivosAbiertos] = useState(false);

  // El "Ver quiénes →" de las cifras de arriba apunta aquí.
  useEffect(() => {
    const sync = () => {
      if (window.location.hash === `#${ANCLA_INACTIVOS}`) setInactivosAbiertos(true);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const activos = users.filter((u) => u.sessions > 0);
  const inactivos = users.filter((u) => u.sessions === 0);

  const fila = (u: TrafficUserRow) => {
    const open = abierto === u.id;
    const sub = subtitulo(u);
    return (
      <Fragment key={u.id}>
        <tr
          className={`cursor-pointer transition-colors duration-150 ${
            open ? "bg-[var(--surface-sunken)]" : "hover:bg-[var(--surface-alt)]"
          }`}
          onClick={() => setAbierto(open ? null : u.id)}
          aria-expanded={open}
        >
          <td className={`${TD} max-w-[240px]`}>
            <div className="flex items-center gap-2">
              <ChevronRight
                className={`h-3.5 w-3.5 flex-none text-[var(--ink-subtle)] transition-transform ${open ? "rotate-90" : ""}`}
              />
              <div className="min-w-0">
                <p className="truncate" title={u.email}>{u.email}</p>
                {sub && <p className="font-sans text-xs text-[var(--ink-subtle)]">{sub}</p>}
              </div>
            </div>
          </td>
          <td className={TD}>
            <StatusPill status={u.status} />
            <p className="mt-1 font-sans text-xs text-[var(--ink-subtle)]">
              {u.lastAt ? `Última: ${fmtRelativo(u.lastAt, asOf)}` : "Sin visitas"}
            </p>
          </td>
          <td className={`${TD} text-right tabular-nums`}>{u.sessions ? fmtN(u.days) : "—"}</td>
          <td className={`${TD} text-right tabular-nums`}>
            <p>{u.sessions ? fmtN(u.sessions) : "—"}</p>
            {u.sessionsPrev !== null && (u.sessions > 0 || u.sessionsPrev > 0) && (
              <Delta cur={u.sessions} prev={u.sessionsPrev} className="mt-0.5 text-[var(--ink-muted)]" />
            )}
          </td>
          <td className={TD}>
            {u.superadmin ? (
              <span>{u.dashboardsUsed} · acceso total</span>
            ) : (
              <>
                <span>
                  {u.dashboardsUsed - u.usedWithoutGrant} de {u.grants}
                </span>
                {u.usedWithoutGrant > 0 && (
                  <span
                    className="font-sans text-xs text-[var(--ink-subtle)]"
                    title="Los abrió en el período, pero hoy ya no tiene acceso a ellos."
                  >
                    {" "}
                    +{u.usedWithoutGrant} sin acceso hoy
                  </span>
                )}
                <Meter value={u.grants ? (u.dashboardsUsed - u.usedWithoutGrant) / u.grants : 0} />
              </>
            )}
          </td>
          <td className={TD}>
            <Sparkline values={u.spark} />
          </td>
          <td className={`${TD} max-w-[180px] truncate ${u.topDashboard ? "" : "text-[var(--ink-subtle)]"}`}>
            {u.topDashboard ?? "—"}
          </td>
        </tr>
        {open && (
          <tr>
            <td colSpan={7} className="border-b border-[var(--divider)] bg-[var(--surface-sunken)] px-6 pb-6 pt-5">
              <Detalle u={u} />
            </td>
          </tr>
        )}
      </Fragment>
    );
  };

  return (
    <div className={`${CARD} overflow-hidden`}>
      <table className="w-full border-collapse [&>tbody>tr:last-child>td]:border-b-0">
        <thead>
          <tr>
            <th className={TH}>Usuario</th>
            <th className={TH}>Estado</th>
            <th className={`${TH} text-right`}>Días con uso</th>
            <th className={`${TH} text-right`}>Sesiones</th>
            <th className={TH}>Dashboards usados</th>
            <th className={TH}>12 semanas</th>
            <th className={TH}>Más usado</th>
          </tr>
        </thead>
        <tbody>
          {activos.length === 0 && (
            <tr>
              <td colSpan={7} className="py-12 text-center font-sans text-sm text-[var(--ink-subtle)]">
                Nadie usó un dashboard con estos filtros.
              </td>
            </tr>
          )}
          {activos.map(fila)}
          {inactivos.length > 0 && (
            <tr
              id={ANCLA_INACTIVOS}
              className="cursor-pointer scroll-mt-24"
              onClick={() => setInactivosAbiertos((v) => !v)}
              aria-expanded={inactivosAbiertos}
            >
              <td colSpan={7} className="border-b border-[var(--divider)] bg-[var(--surface-alt)] px-3.5 py-3 font-sans text-[13px] text-[var(--ink-muted)] hover:text-[var(--ink)]">
                <ChevronRight
                  className={`mr-1.5 inline h-3.5 w-3.5 align-[-2px] transition-transform ${inactivosAbiertos ? "rotate-90" : ""}`}
                />
                Sin actividad en el período · {inactivos.length} {inactivos.length === 1 ? "usuario" : "usuarios"} (
                {inactivos.filter((u) => u.lastAt === null).length} nunca han entrado)
              </td>
            </tr>
          )}
          {inactivosAbiertos && inactivos.map(fila)}
        </tbody>
      </table>
    </div>
  );
}
