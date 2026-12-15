import { requireSuperadmin } from "@/lib/access";
import { getDashboardTraffic } from "@/lib/dashboard-traffic/load";
import { parseTrafficParams } from "@/lib/dashboard-traffic/params";
import AccesosView from "./_components/AccesosView";

export const dynamic = "force-dynamic";

/**
 * Tráfico de dashboards: quién usa qué, cuánto y cuándo. Solo lectura y solo
 * superadmin. Las cifras son sesiones y días con uso, no filas del log (ver
 * lib/dashboard-traffic/compute.ts).
 */
export default async function AdminAccesosPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSuperadmin();
  const filters = parseTrafficParams(await searchParams);
  const { view, options } = await getDashboardTraffic(filters);
  return <AccesosView view={view} options={options} />;
}
