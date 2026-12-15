import { alias, fmtN, fmtRelativo } from "@/lib/dashboard-traffic/format";
import type { TrafficDashboardRow } from "@/lib/dashboard-traffic/types";
import { CARD, Delta, Meter, Pill, Sparkline, TD, TH } from "./ui";

/**
 * Cada dashboard: cuántos lo usan contra cuántos tienen permiso, sesiones con su
 * variación, última visita y quién más lo usa. Los que nadie abrió van al final.
 */
export default function DashboardsTable({ rows, asOf }: { rows: TrafficDashboardRow[]; asOf: number }) {
  return (
    <div className={`${CARD} overflow-hidden`}>
      <table className="w-full border-collapse [&>tbody>tr:last-child>td]:border-b-0">
        <thead>
          <tr>
            <th className={TH}>Dashboard</th>
            <th className={TH}>Usuarios</th>
            <th className={`${TH} text-right`}>Sesiones</th>
            <th className={TH}>Última visita</th>
            <th className={TH}>12 semanas</th>
            <th className={TH}>Quién más lo usa</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((d) => {
            const sinUso = d.sessions === 0;
            return (
              <tr key={d.key} className="transition-colors duration-150 hover:bg-[var(--surface-alt)]">
                <td className={TD}>
                  <p className="flex flex-wrap items-center gap-2">
                    <span>{d.label}</span>
                    {sinUso && <Pill label="Sin uso" color="var(--ink-subtle)" />}
                  </p>
                  <p className="font-sans text-xs text-[var(--ink-subtle)]">
                    {d.group} · {d.path}
                  </p>
                </td>
                <td className={`${TD} ${sinUso ? "text-[var(--ink-subtle)]" : ""}`}>
                  <span>
                    {fmtN(d.users)} {d.users === 1 ? "usuario" : "usuarios"}
                  </span>
                  <span className="font-sans text-xs text-[var(--ink-subtle)]">
                    {" · "}
                    {d.grantees ? `${d.usersFromGrant} de ${d.grantees} con acceso` : "nadie tiene permiso otorgado"}
                  </span>
                  {d.grantees > 0 && <Meter value={d.usersFromGrant / d.grantees} />}
                </td>
                <td className={`${TD} text-right tabular-nums ${sinUso ? "text-[var(--ink-subtle)]" : ""}`}>
                  <p>{fmtN(d.sessions)}</p>
                  {d.sessionsPrev !== null && (d.sessions > 0 || d.sessionsPrev > 0) && (
                    <Delta cur={d.sessions} prev={d.sessionsPrev} className="mt-0.5 text-[var(--ink-muted)]" />
                  )}
                </td>
                <td className={`${TD} whitespace-nowrap text-[var(--ink-muted)]`}>
                  {d.lastAt ? fmtRelativo(d.lastAt, asOf) : "Nunca"}
                </td>
                <td className={TD}>
                  <Sparkline values={d.spark} />
                </td>
                <td className={`${TD} ${d.topUser ? "" : "text-[var(--ink-subtle)]"}`}>
                  {d.topUser ? (
                    <span title={d.topUser.email}>
                      {alias(d.topUser.email)}
                      <span className="font-sans text-xs text-[var(--ink-subtle)]"> · {d.topUser.sessions}</span>
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
