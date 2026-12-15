"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { fmtFecha, fmtHora, fmtN, localParts } from "@/lib/dashboard-traffic/format";
import type { TrafficLogRow } from "@/lib/dashboard-traffic/types";
import { CARD, TD, TH } from "./ui";

const PAGE = 50;

/**
 * Registro de auditoría: cada apertura de un dashboard en el período (una
 * sesión en ese dashboard), con ruta y hora. Plegado por defecto; paginado en el navegador (el servidor manda hasta
 * 2.000 filas, las más recientes).
 */
export default function SessionLog({ rows, total }: { rows: TrafficLogRow[]; total: number }) {
  const [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const p = Math.min(page, pages - 1);
  const slice = rows.slice(p * PAGE, (p + 1) * PAGE);

  return (
    <details className={`${CARD} group mt-6 overflow-hidden`}>
      <summary className="flex cursor-pointer list-none items-center gap-2 px-6 py-4 font-sans text-sm text-[var(--ink-muted)] hover:text-[var(--ink)] group-open:border-b group-open:border-[var(--divider)] [&::-webkit-details-marker]:hidden">
        <ChevronRight className="h-3.5 w-3.5 transition-transform group-open:rotate-90" />
        Registro detallado: cada apertura de un dashboard, con usuario, ruta y hora ({fmtN(total)} en el período)
      </summary>
      {rows.length === 0 ? (
        <p className="py-12 text-center font-sans text-sm text-[var(--ink-subtle)]">Sin aperturas para estos filtros.</p>
      ) : (
        <>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={TH}>Fecha</th>
                <th className={TH}>Usuario</th>
                <th className={TH}>Dashboard</th>
                <th className={TH}>Ruta</th>
              </tr>
            </thead>
            <tbody>
              {slice.map((r) => (
                <tr key={`${r.at}-${r.email}-${r.label}`} className="transition-colors duration-150 hover:bg-[var(--surface-alt)]">
                  <td className={`${TD} whitespace-nowrap text-[var(--ink-muted)]`}>
                    {fmtFecha(localParts(r.at).date)} · {fmtHora(r.at)}
                  </td>
                  <td className={TD}>{r.email}</td>
                  <td className={TD}>{r.label}</td>
                  <td className={`${TD} text-[var(--ink-muted)]`}>{r.path}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between bg-[var(--surface)] px-4 py-3">
            <p className="font-sans text-sm text-[var(--ink-muted)]">
              {fmtN(p * PAGE + 1)}–{fmtN(p * PAGE + slice.length)} de {fmtN(total)}
              {rows.length < total && ` · se muestran las ${fmtN(rows.length)} más recientes`}
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Página anterior"
                disabled={p === 0}
                onClick={() => setPage(p - 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink)] hover:bg-[var(--surface-alt)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 font-sans text-sm text-[var(--ink-muted)]">
                {p + 1} / {pages}
              </span>
              <button
                type="button"
                aria-label="Página siguiente"
                disabled={p >= pages - 1}
                onClick={() => setPage(p + 1)}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[var(--ink)] hover:bg-[var(--surface-alt)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </details>
  );
}
