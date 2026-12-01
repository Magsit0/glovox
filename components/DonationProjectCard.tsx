"use client";

import type { DonationProject } from "@/lib/donations/report";
import { Download } from "lucide-react";
import styles from "@/app/donations/donations.module.css";

const clp = new Intl.NumberFormat("es-CL", {
  style: "currency",
  currency: "CLP",
  maximumFractionDigits: 0,
});

const dateFmt = new Intl.DateTimeFormat("es-CL", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  timeZone: "America/Santiago",
});

function fmt(iso: string) {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : dateFmt.format(d);
}

function downloadCsv(project: DonationProject) {
  const header = [
    "Fecha",
    "ID Pago",
    "Monto Bruto (CLP)",
    "Comisión estimada 3.19% (CLP)",
    "Monto Neto Estimado (CLP)",
    "Acumulado Neto Estimado (CLP)",
    "Asignación Estimada Jardín Bosko",
  ].join(",");

  const body = project.payments.map((r) =>
    [
      r.date,
      r.id,
      r.gross,
      r.fee,
      r.net,
      r.runningNet,
      r.allocated ? "Sí" : "No",
    ].join(",")
  );

  const csv = [header, ...body].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `jardin_bosko_donaciones_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function DonationProjectCard({ project }: { project: DonationProject }) {
  const progress = Math.min(project.allocatedNet / project.targetNet, 1);

  return (
    <div className="bg-[var(--color-surface-card)] border border-[var(--color-border-subtle)] rounded-[var(--radius-lg)] p-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
        <div>
          <h3 className="font-bold text-base text-[var(--color-text-primary)]">{project.name}</h3>
          <p className="text-sm text-[var(--color-text-secondary)] mt-1">
            Objetivo: {clp.format(project.targetNet)} neto · Bruto necesario:{" "}
            {clp.format(project.grossNeeded)}
          </p>
          <p className="mt-2 max-w-2xl text-sm text-[var(--color-text-secondary)]">
            Estimación histórica: cortesías DONATION de al menos $2.000, por orden de pago,
            con comisión fija estimada de 3,19%. No acredita transferencias al proyecto.
            Estos pagos ya están incluidos en los totales de donaciones.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-sm)] text-xs font-bold text-[var(--color-text-primary)] bg-[var(--color-surface-card)] border border-[var(--color-border-subtle)]">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-surface-brand-orange)]" />
          {project.allocatedCount} pagos en la estimación
        </span>
      </div>

      {/* KPI chips */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-6">
        {[
          { label: "Objetivo neto", value: project.targetNet },
          { label: "Neto estimado", value: project.allocatedNet },
          { label: "Bruto considerado", value: project.allocatedGross },
        ].map(({ label, value }) => (
          <div key={label} className="bg-[var(--color-surface-muted)] rounded-[var(--radius-lg)] px-4 py-3">
            <p className="text-xs text-[var(--color-text-secondary)]">{label}</p>
            <p className="font-bold text-[22px] text-[var(--color-text-primary)] mt-1 leading-none tabular-nums">
              {clp.format(value)}
            </p>
          </div>
        ))}
      </div>

      {/* Progress bar */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-xs text-[var(--color-text-secondary)]">Progreso hacia objetivo</span>
          <span className="text-xs font-bold text-[var(--color-text-primary)] tabular-nums">
            {(progress * 100).toFixed(1)}%
          </span>
        </div>
        <div className="h-2 bg-[var(--color-surface-muted)] rounded-full overflow-hidden">
          <div
            className="h-full bg-[var(--color-surface-brand-orange)] rounded-full"
            style={{ width: `${progress * 100}%` }}
          />
        </div>
      </div>

      {/* Download button */}
      <div className="flex justify-end mb-4">
        <button
          onClick={() => downloadCsv(project)}
          className={`${styles.button} gap-2`}
        >
          <Download className="w-4 h-4 text-[var(--color-text-secondary)]" />
          Descargar CSV
        </button>
      </div>

      {/* Table */}
      <div className="bg-[var(--color-surface-card)] border border-[var(--color-border-subtle)] rounded-[var(--radius-lg)] overflow-auto max-h-[480px]">
        <table className={`${styles.table} min-w-[700px] text-left`}>
          <thead>
            <tr className="bg-[var(--color-surface-muted)] border-b border-[var(--color-border-subtle)] sticky top-0 z-10">
              {["Fecha", "ID", "Bruto (CLP)", "Comisión est. (CLP)", "Neto est. (CLP)", "Neto acumulado est. (CLP)", "Estimación"].map(
                (h) => (
                  <th
                    key={h}
                    className="text-xs font-bold text-[var(--color-text-secondary)] px-4 py-3 uppercase tracking-wide text-left last:text-right"
                  >
                    {h}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody>
            {project.payments.map((row, i) => {
              const isFirstUnallocated =
                !row.allocated && (i === 0 || project.payments[i - 1].allocated);
              return (
                <tr
                  key={row.id}
                  className={[
                    "border-b border-[var(--color-border-subtle)] hover:bg-[var(--color-surface-tint)] transition-colors duration-150",
                    isFirstUnallocated ? "border-t-2 border-t-[var(--color-border-brand)]" : "",
                  ].join(" ")}
                >
                  <td className="text-sm text-[var(--color-text-primary)] px-4 py-3">{fmt(row.date)}</td>
                  <td className="text-sm text-[var(--color-text-secondary)] px-4 py-3 tabular-nums">{row.id}</td>
                  <td className="text-sm text-[var(--color-text-primary)] px-4 py-3 tabular-nums text-right">
                    {clp.format(row.gross)}
                  </td>
                  <td className="text-sm text-[var(--color-text-secondary)] px-4 py-3 tabular-nums text-right">
                    {clp.format(row.fee)}
                  </td>
                  <td className="text-sm text-[var(--color-text-primary)] px-4 py-3 tabular-nums text-right">
                    {clp.format(row.net)}
                  </td>
                  <td className="text-sm text-[var(--color-text-primary)] px-4 py-3 tabular-nums text-right">
                    {clp.format(row.runningNet)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {row.allocated && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--radius-sm)] text-xs font-bold text-[var(--color-text-primary)] bg-[var(--color-surface-card)] border border-[var(--color-border-subtle)]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[var(--color-status-success-strong)]" />
                        Incluido
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
