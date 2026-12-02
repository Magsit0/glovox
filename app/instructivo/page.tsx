import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canAccessPath } from "@/lib/permissions";
import { GUIA_RAPIDA_PATH } from "@/lib/instructivo/capturas";
import GuiaRapida from "@/components/instructivo/GuiaRapida";
import PaginaGuia from "@/components/instructivo/PaginaGuia";

export const metadata: Metadata = { title: "Guía rápida de los dashboards — Glovox Data" };
export const dynamic = "force-dynamic";

/**
 * Guía rápida en página propia (el mismo contenido que despliega el botón de la
 * portada). Permiso: grant de /instructivo (o superadmin).
 */
export default async function GuiaRapidaPage() {
  const session = await auth();
  if (!session?.user?.email) redirect("/login");
  const permisos = session.user.permissions ?? [];
  if (!canAccessPath(permisos, GUIA_RAPIDA_PATH)) redirect("/?unauthorized=1");

  return (
    <PaginaGuia volverHref="/" volverTexto="Inicio" titulo="Guía rápida de los dashboards">
      <GuiaRapida permisos={permisos} />
    </PaginaGuia>
  );
}
