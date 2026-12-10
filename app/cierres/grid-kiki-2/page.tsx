import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { canAccessPath } from "@/lib/permissions";
import { mapaHref } from "@/lib/cierres/eventos";
import { getFechaClaveEvento } from "@/lib/produccion/fechas-clave";
import { esSuperadminVigente } from "@/lib/access";
import { META } from "@/lib/cierres/grid-kiki-2";
import CierreGridKiki2Deck from "@/components/cierres/grid-kiki-2/CierreGridKiki2Deck";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Cierre Grid Kiki 2 — Glovox Data",
};

const PATH = "/cierres/grid-kiki-2";

/**
 * Presentación de la reunión de cierre del Grid Kiki 2 (GLO203), dentro del
 * grupo CIERRES. Requiere grant explícito (o superadmin). El botón del mapa de
 * ventas aparece solo si el usuario también ve /cierres/mapas.
 */
export default async function CierreGridKiki2Page() {
  const session = await auth();
  if (!session?.user?.email) redirect("/login");
  const permissions = session.user.permissions ?? [];
  if (!canAccessPath(permissions, PATH)) redirect("/?unauthorized=1");

  const mapa = mapaHref("grid-kiki-2");
  // En vivo desde la carta Gantt (plan 1245, plazos de la categoría GRID). Un
  // superadmin puede anotar la fecha real desde la lámina 2 (escribe en la Gantt).
  const [lineup, informe, editar] = await Promise.all([
    getFechaClaveEvento(META.planGantt, "lineup_confirmado", META.categoriaPlazos),
    getFechaClaveEvento(META.planGantt, "informe_marcas", META.categoriaPlazos),
    session.user.role === "superadmin"
      ? esSuperadminVigente(session.user.email).catch(() => false)
      : Promise.resolve(false),
  ]);
  return (
    <CierreGridKiki2Deck
      mapaHref={canAccessPath(permissions, mapa) ? mapa : undefined}
      fechasClave={{ lineup_confirmado: lineup, informe_marcas: informe }}
      editarFechasClave={editar}
    />
  );
}
