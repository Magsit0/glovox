import { fmtN, fmtN1 } from "@/lib/dashboard-traffic/format";
import type { TrafficView } from "@/lib/dashboard-traffic/types";
import { CARD, Delta, Dot } from "./ui";

/** Las cuatro cifras de arriba. La primera es el spotlight de la vista. */
export default function TrafficKpis({ view }: { view: TrafficView }) {
  const k = view.kpis;
  const p = view.filters.period;
  const prev = p === "all" ? undefined : `${p} días anteriores`;
  const ventana = p === "all" ? "desde el inicio" : `en los últimos ${p} días`;
  const pct = k.accessUsers ? Math.round((k.activeWithAccess / k.accessUsers) * 100) : 0;
  const deltaActivos = k.activeUsersPrev === null ? null : k.activeUsers - k.activeUsersPrev;

  return (
    <div className="grid grid-cols-12 gap-6">
      <div className="col-span-12 rounded-xl bg-[#9F99F8] p-6 sm:col-span-6 lg:col-span-3">
        <p className="font-sans text-xs text-white/80">Usuarios activos</p>
        <p className="mt-2 font-display text-5xl font-bold leading-none text-white">{fmtN(k.activeUsers)}</p>
        <p className="mt-3 font-sans text-xs text-white/80">
          {k.activeWithAccess} de {k.accessUsers} con acceso ({pct}%) {ventana}
        </p>
        {deltaActivos !== null && (
          <p className="mt-3 inline-flex items-center gap-1.5 font-sans text-xs font-medium text-white">
            <Dot color="#FFFFFF" />
            {deltaActivos === 0
              ? `igual que los ${prev}`
              : `${deltaActivos > 0 ? "+" : "−"}${Math.abs(deltaActivos)} vs ${prev}`}
          </p>
        )}
      </div>

      <div className={`${CARD} col-span-12 p-6 sm:col-span-6 lg:col-span-3`}>
        <p className="font-sans text-xs text-[var(--ink-muted)]">Sesiones</p>
        <p className="mt-2 font-display text-4xl font-bold leading-none text-[var(--ink)]">{fmtN(k.sessions)}</p>
        <p className="mt-3 font-sans text-xs text-[var(--ink-subtle)]">
          {fmtN1(k.activeUsers ? k.sessions / k.activeUsers : 0)} por usuario activo
        </p>
        <Delta cur={k.sessions} prev={k.sessionsPrev} suffix={prev} className="mt-3 text-[var(--ink)]" />
      </div>

      <div className={`${CARD} col-span-12 p-6 sm:col-span-6 lg:col-span-3`}>
        <p className="font-sans text-xs text-[var(--ink-muted)]">Días con uso por usuario activo</p>
        <p className="mt-2 font-display text-4xl font-bold leading-none text-[var(--ink)]">{fmtN1(k.avgDays)}</p>
        <p className="mt-3 font-sans text-xs text-[var(--ink-subtle)]">Promedio de días distintos {ventana}</p>
        <Delta
          cur={k.avgDays}
          prev={k.avgDaysPrev}
          suffix={prev}
          decimales
          className="mt-3 text-[var(--ink)]"
        />
      </div>

      <div className={`${CARD} col-span-12 p-6 sm:col-span-6 lg:col-span-3`}>
        <p className="font-sans text-xs text-[var(--ink-muted)]">Con acceso y sin uso en el período</p>
        <p className="mt-2 font-display text-4xl font-bold leading-none text-[var(--ink)]">{fmtN(k.idleUsers)}</p>
        <p className="mt-3 font-sans text-xs text-[var(--ink-subtle)]">
          {k.neverUsers === 1 ? "1 nunca ha entrado" : `${k.neverUsers} nunca han entrado`}
        </p>
        <a
          href="#sin-actividad"
          className="mt-3 inline-block border-b border-[var(--divider)] font-sans text-xs font-medium text-[var(--ink)] hover:border-[var(--ink)]"
        >
          Ver quiénes →
        </a>
      </div>
    </div>
  );
}
