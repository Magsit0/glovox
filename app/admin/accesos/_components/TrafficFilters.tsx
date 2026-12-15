"use client";

import { useSearchParams } from "next/navigation";
import { X } from "lucide-react";
import StandardMultiFilter from "@/components/filters/StandardMultiFilter";
import { useQueryFiltros } from "@/components/filters/useQueryFiltros";
import { escribirSeleccion, normalizarSeleccion } from "@/lib/filters/url";
import { PERIODOS, RUTA_ACCESOS, parseTrafficParams, periodId } from "@/lib/dashboard-traffic/params";
import type { TrafficOptions } from "@/lib/dashboard-traffic/types";

const TOGGLE_GROUP = "flex gap-1 rounded-lg border border-[var(--divider)] bg-[var(--surface)] p-1";
const toggleBtn = (active: boolean) =>
  `rounded-md px-3 py-1.5 font-sans text-sm font-medium transition-colors ${
    active ? "bg-[var(--purple-tint)] text-[#9F99F8]" : "text-[var(--ink-muted)] hover:text-[var(--ink)]"
  }`;

/** Query string → params crudos, con la misma forma que recibe la página. */
function paramsCrudos(search: string): Record<string, string[]> {
  const raw: Record<string, string[]> = {};
  for (const [k, v] of new URLSearchParams(search)) (raw[k] ??= []).push(v);
  return raw;
}

/**
 * Barra de filtros de /admin/accesos. Todo vive en la URL y cada control
 * escribe solo su param, sobre la query vigente (`useQueryFiltros`), así dos
 * cambios seguidos se suman aunque el servidor no haya respondido.
 */
export default function TrafficFilters({ options, asOfLabel }: { options: TrafficOptions; asOfLabel: string }) {
  const { search, navegar } = useQueryFiltros(RUTA_ACCESOS);
  const confirmada = useSearchParams().toString();
  const pending = search !== confirmada;
  const f = parseTrafficParams(paramsCrudos(search));

  const cambiar = (mut: (p: URLSearchParams) => void) => {
    const p = new URLSearchParams(search);
    mut(p);
    navegar(p.toString());
  };
  const isDefault =
    f.period === 30 && !f.includeSuperadmins && f.userIds.length === 0 && f.dashboardKeys.length === 0;

  return (
    <div className={`my-6 flex flex-wrap items-end gap-3 transition-opacity ${pending ? "opacity-70" : ""}`}>
      <div className="flex flex-col gap-1.5">
        <span className="font-sans text-xs text-[var(--ink-muted)]">Período</span>
        <div className={TOGGLE_GROUP} role="radiogroup" aria-label="Período">
          {PERIODOS.map((p) => {
            const active = periodId(f.period) === p.id;
            return (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => cambiar((q) => (p.id === "30" ? q.delete("periodo") : q.set("periodo", p.id)))}
                className={toggleBtn(active)}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      <StandardMultiFilter
        label="Usuario"
        options={options.users}
        selected={new Set(f.userIds)}
        onChange={(next) =>
          cambiar((q) => escribirSeleccion(q, "usuario", normalizarSeleccion(next, options.users.map((o) => o.value))))
        }
        allLabel="Todos"
        searchPlaceholder="Buscar usuario…"
      />

      <StandardMultiFilter
        label="Dashboard"
        options={options.dashboards}
        selected={new Set(f.dashboardKeys)}
        onChange={(next) =>
          cambiar((q) =>
            escribirSeleccion(q, "dashboard", normalizarSeleccion(next, options.dashboards.map((o) => o.value))),
          )
        }
        allLabel="Todos"
        searchPlaceholder="Buscar dashboard…"
      />

      <div className="flex flex-col gap-1.5">
        <span className="font-sans text-xs text-[var(--ink-muted)]">Superadmins</span>
        <button
          type="button"
          role="switch"
          aria-checked={f.includeSuperadmins}
          onClick={() => cambiar((q) => (f.includeSuperadmins ? q.delete("superadmins") : q.set("superadmins", "1")))}
          className="flex h-[42px] items-center gap-2.5 rounded-lg border border-[var(--divider)] bg-[var(--surface)] px-3 font-sans text-sm text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
        >
          <span
            className={`relative h-[18px] w-[30px] rounded-full transition-colors ${
              f.includeSuperadmins ? "bg-[#9F99F8]" : "bg-[var(--divider)]"
            }`}
          >
            <span
              className={`absolute top-[2px] h-[14px] w-[14px] rounded-full bg-white transition-[left] ${
                f.includeSuperadmins ? "left-[14px]" : "left-[2px]"
              }`}
            />
          </span>
          Incluir
        </button>
      </div>

      {!isDefault && (
        <button
          type="button"
          onClick={() => navegar("")}
          className="flex items-center gap-1 px-2 py-2 font-sans text-sm text-[var(--ink-muted)] hover:text-[var(--ink)]"
        >
          <X className="h-4 w-4" />
          Limpiar filtros
        </button>
      )}

      <p className="ml-auto self-end pb-2 font-sans text-xs text-[var(--ink-subtle)]">{asOfLabel}</p>
    </div>
  );
}
