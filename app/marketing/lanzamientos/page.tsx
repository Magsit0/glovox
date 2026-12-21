import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canAccessPath } from "@/lib/permissions";
import { LANZAMIENTOS_URL } from "@/lib/lanzamientos";

export const dynamic = "force-dynamic";

const PATH = "/marketing/lanzamientos";

/**
 * Entrada a Lanzamientos (artefacto de Claude, ver lib/lanzamientos.ts). El hub
 * y el switcher de Marketing abren la URL directo en otra pestaña; esta ruta
 * cubre el acceso por URL y deja el permiso en el grant de /marketing/lanzamientos.
 */
export default async function LanzamientosPage() {
  const session = await auth();
  if (!session?.user?.email) redirect("/login");
  if (!canAccessPath(session.user.permissions ?? [], PATH)) redirect("/?unauthorized=1");
  redirect(LANZAMIENTOS_URL);
}
