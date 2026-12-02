import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { FINANZAS_GROUP, accessibleMembers } from "@/lib/dashboard-groups";
import GroupHub from "@/components/groups/GroupHub";
import { canAccessPath } from "@/lib/permissions";
import { INSTRUCTIVO_FINANZAS_PATH } from "@/lib/instructivo/capturas";
import InstructivoPanel from "@/components/instructivo/InstructivoPanel";
import InstructivoFinanzas from "@/components/instructivo/InstructivoFinanzas";

export const dynamic = "force-dynamic";

/**
 * Hub del grupo FINANZAS. Se llega desde la card FINANZAS de la home (morph del
 * hero) y desde acá se entra a Cierre mensual y Cierre negocio. Solo muestra los
 * dashboards que el usuario puede ver.
 */
export default async function FinanzasHubPage() {
  const session = await auth();
  if (!session?.user?.email) redirect("/login");
  const permissions = session.user.permissions ?? [];
  const members = accessibleMembers(FINANZAS_GROUP, permissions);
  if (members.length === 0) redirect("/?unauthorized=1");

  // Instructivo de Cierre mensual y Cierre de negocio: botón bajo el hero, solo
  // con su grant (no es card del grupo).
  const accion = canAccessPath(permissions, INSTRUCTIVO_FINANZAS_PATH) ? (
    <InstructivoPanel
      etiqueta="Cómo leer Cierre mensual y Cierre de negocio"
      titulo="Cómo leer Cierre mensual y Cierre de negocio"
      href={INSTRUCTIVO_FINANZAS_PATH}
    >
      <InstructivoFinanzas permisos={permissions} />
    </InstructivoPanel>
  ) : null;

  return <GroupHub group={FINANZAS_GROUP} members={members} accion={accion} />;
}
