"use client";

import { USAGE_RAMP } from "@/lib/chart-colors";
import { alias, fmtFecha, fmtN } from "@/lib/dashboard-traffic/format";
import type { TrafficMatrix } from "@/lib/dashboard-traffic/types";
import { CARD } from "./ui";
import { useHoverTip } from "./useHoverTip";

const BINS = ["1", "2–3", "4–7", "8+"];
const bin = (n: number) => (n <= 1 ? 0 : n <= 3 ? 1 : n <= 7 ? 2 : 3);

const HOVER = "group-hover/cell:outline group-hover/cell:outline-2 group-hover/cell:outline-offset-1 group-hover/cell:outline-[var(--ink)]";

function Cuadro({ n, acceso }: { n: number; acceso: boolean }) {
  if (n > 0) {
    return <span className={`inline-block h-4 w-4 rounded align-middle ${HOVER}`} style={{ background: USAGE_RAMP[bin(n)] }} />;
  }
  if (acceso) return <span className={`inline-block h-4 w-4 rounded align-middle shadow-[inset_0_0_0_1.5px_#C9C9C9] ${HOVER}`} />;
  return <span className={`inline-block h-1 w-1 rounded-full bg-[var(--divider)] align-middle ${HOVER}`} />;
}

/**
 * Usuarios × dashboards: sesiones en el período. Un cuadro vacío es un permiso
 * que no se usa; un punto, que no hay permiso. Sirve para limpiar accesos.
 */
export default function UsageMatrix({ matrix }: { matrix: TrafficMatrix }) {
  const { bind, tip } = useHoverTip();
  const sep = "shadow-[inset_1px_0_0_var(--divider)]";

  return (
    <div className={`${CARD} p-6`}>
      <div className="mb-2 flex flex-wrap items-center gap-4 font-sans text-xs text-[var(--ink-muted)]">
        {BINS.map((b, i) => (
          <span key={b} className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-[3px]" style={{ background: USAGE_RAMP[i] }} />
            {b}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-[3px] shadow-[inset_0_0_0_1.5px_#C9C9C9]" />
          Con acceso, sin uso
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1 w-1 rounded-full bg-[var(--divider)]" />
          Sin acceso
        </span>
      </div>

      {matrix.rows.length === 0 ? (
        <p className="py-12 text-center font-sans text-sm text-[var(--ink-subtle)]">Sin usuarios con acceso para estos filtros.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="mr-24 border-separate border-spacing-0">
            <thead>
              <tr>
                <th />
                {matrix.groups.map((g) => (
                  <th
                    key={g.label}
                    colSpan={g.span}
                    className="border-b border-[var(--divider)] pb-1.5 pl-1 text-left align-bottom font-sans text-[11px] font-medium leading-tight text-[var(--ink-muted)]"
                  >
                    {g.label}
                  </th>
                ))}
              </tr>
              <tr>
                <th />
                {matrix.columns.map((c) => (
                  <th
                    key={c.key}
                    className={`relative h-[150px] w-6 min-w-6 align-bottom ${c.groupStart ? sep : ""}`}
                  >
                    <span
                      className="absolute bottom-1.5 left-3 block max-w-[165px] origin-bottom-left -rotate-60 truncate whitespace-nowrap text-left font-sans text-[11px] font-normal text-[var(--ink-muted)]"
                      title={c.label}
                    >
                      {c.label}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {matrix.rows.map((r) => (
                <tr key={r.userId} className="group">
                  <td
                    className="h-6 max-w-[190px] truncate whitespace-nowrap pr-3 font-sans text-xs text-[var(--ink)] group-hover:font-medium"
                    title={r.email}
                  >
                    {alias(r.email)}
                    {!r.email.endsWith("@glovox.cl") && (
                      <span className="text-[11px] text-[var(--ink-subtle)]">@{r.email.split("@")[1]}</span>
                    )}
                  </td>
                  {r.cells.map((cell, i) => {
                    const c = matrix.columns[i];
                    const acceso = cell.grantedAt !== null || r.superadmin;
                    return (
                      <td
                        key={c.key}
                        className={`group/cell h-6 w-6 text-center ${c.groupStart ? sep : ""}`}
                        {...bind(`${r.email} · ${c.label}`, [
                          [fmtN(cell.n), cell.n === 1 ? "sesión en el período" : "sesiones en el período"],
                          cell.grantedAt
                            ? [fmtFecha(cell.grantedAt), "acceso otorgado"]
                            : r.superadmin
                              ? ["Superadmin", "ve todo"]
                              : ["Sin acceso", "no tiene permiso"],
                        ])}
                      >
                        <Cuadro n={cell.n} acceso={acceso} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {tip}
    </div>
  );
}
