import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canAccessPath } from "@/lib/permissions";
import { LANZAMIENTOS_URL } from "@/lib/lanzamientos";

export const dynamic = "force-dynamic";

const PATH = "/marketing/lanzamientos";

/**
 * Entrada a Lanzamientos (artefacto de Claude, ver lib/lanzamientos.ts): revisa
 * el grant y redirige. El hub y el switcher de Marketing pasan por acá, y el
 * artefacto trae su propio enlace de vuelta a /marketing.
 */
export default async function LanzamientosPage() {
  const session = await auth();
  if (!session?.user?.email) redirect("/login");
  if (!canAccessPath(session.user.permissions ?? [], PATH)) redirect("/?unauthorized=1");
  redirect(LANZAMIENTOS_URL);
}
