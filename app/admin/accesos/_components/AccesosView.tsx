import { fmtFecha, fmtHora, fmtN, localParts } from "@/lib/dashboard-traffic/format";
import type { TrafficOptions, TrafficView } from "@/lib/dashboard-traffic/types";
import TrafficFilters from "./TrafficFilters";
import TrafficKpis from "./TrafficKpis";
import WeeklyActiveChart from "./WeeklyActiveChart";
import UsageHeatmap from "./UsageHeatmap";
import UsersTable from "./UsersTable";
import DashboardsTable from "./DashboardsTable";
import UsageMatrix from "./UsageMatrix";
import RecentActivity from "./RecentActivity";
import SessionLog from "./SessionLog";
import { CARD, SectionHead } from "./ui";

/**
 * La página completa a partir de los datos ya calculados. Sin acceso a datos:
 * la usa page.tsx y se puede renderizar fuera de Next para revisarla.
 */
export default function AccesosView({ view, options }: { view: TrafficView; options: TrafficOptions }) {
  const asOfLabel = `Datos al ${fmtFecha(localParts(view.asOf).date)}, ${fmtHora(view.asOf)} h`;
  const peak = view.weekly.reduce((a, w) => (a && a.users >= w.users ? a : w), view.weekly[0]);

  return (
    <div className="flex flex-col">
      <h1 className="font-display text-3xl font-bold text-[var(--ink)]">Accesos a dashboards</h1>
      <p className="mt-1 font-sans text-sm text-[var(--ink-muted)]">
        Quién usa cada dashboard, cuánto y cuándo. Una sesión es actividad continua, con pausas de menos de 30
        minutos.
      </p>

      <TrafficFilters options={options} asOfLabel={asOfLabel} />

      <TrafficKpis view={view} />

      <div className="mt-6 grid grid-cols-12 gap-6">
        <div className={`${CARD} col-span-12 p-6 lg:col-span-8`}>
          <h3 className="font-display text-lg font-bold text-[var(--ink)]">Usuarios activos por semana</h3>
          <p className="mt-1 font-sans text-sm text-[var(--ink-muted)]">
            Usuarios distintos con al menos una sesión. En color, las semanas del período elegido.
          </p>
          <div className="mt-6">
            <WeeklyActiveChart weeks={view.weekly} />
          </div>
          {view.firstAt !== null && (
            <p className="mt-3 font-sans text-xs text-[var(--ink-subtle)]">
              Registro desde el {fmtFecha(localParts(view.firstAt).date)}.
              {peak && ` Semana con más usuarios: ${fmtFecha(peak.week, false)} (${peak.users}).`} La última barra es
              la semana en curso. El histórico se depura al leerlo: {fmtN(view.droppedRows)} cargas automáticas
              (precargas) que el registro anotaba como visitas no cuentan.
            </p>
          )}
        </div>
        <div className={`${CARD} col-span-12 p-6 lg:col-span-4`}>
          <h3 className="font-display text-lg font-bold text-[var(--ink)]">Cuándo se usa</h3>
          <p className="mt-1 font-sans text-sm text-[var(--ink-muted)]">
            Aperturas de dashboards por día y hora, hora de Chile.
          </p>
          <div className="mt-6">
            <UsageHeatmap heat={view.heat} />
          </div>
        </div>
      </div>

      <SectionHead
        title="Usuarios"
        subtitle="Haz clic en una fila para ver qué abrió y qué accesos no está usando."
      />
      <UsersTable users={view.users} asOf={view.asOf} />

      <SectionHead
        title="Dashboards"
        subtitle="Alcance contra los permisos otorgados y evolución de las sesiones."
      />
      <DashboardsTable rows={view.dashboards} asOf={view.asOf} />

      <SectionHead
        title="Quién usa qué"
        subtitle="Sesiones por usuario y dashboard en el período. Un cuadro vacío es un acceso que no se está usando."
      />
      <UsageMatrix matrix={view.matrix} />

      <SectionHead
        title="Actividad reciente"
        subtitle="Las últimas aperturas, una línea por sesión en cada dashboard."
      />
      <RecentActivity items={view.feed} asOf={view.asOf} />

      <SessionLog key={JSON.stringify(view.filters)} rows={view.log.rows} total={view.log.total} />
    </div>
  );
}
