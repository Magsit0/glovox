import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canAccessPath } from "@/lib/permissions";
import { INSTRUCTIVO_FINANZAS_PATH } from "@/lib/instructivo/capturas";
import InstructivoFinanzas from "@/components/instructivo/InstructivoFinanzas";
import PaginaGuia from "@/components/instructivo/PaginaGuia";

export const metadata: Metadata = { title: "Cómo leer Cierre mensual y Cierre de negocio — Glovox Data" };
export const dynamic = "force-dynamic";

/**
 * Instructivo de Finanzas en página propia (el mismo contenido que despliega
 * el botón del hub /finanzas). Permiso: grant de /finanzas/instructivo (o
 * superadmin), el mismo que revisa la ruta /api que entrega las capturas.
 */
export default async function InstructivoFinanzasPage() {
  const session = await auth();
  if (!session?.user?.email) redirect("/login");
  const permisos = session.user.permissions ?? [];
  if (!canAccessPath(permisos, INSTRUCTIVO_FINANZAS_PATH)) redirect("/?unauthorized=1");

  return (
    <PaginaGuia volverHref="/finanzas" volverTexto="Finanzas" titulo="Cómo leer Cierre mensual y Cierre de negocio">
      <InstructivoFinanzas permisos={permisos} />
    </PaginaGuia>
  );
}
