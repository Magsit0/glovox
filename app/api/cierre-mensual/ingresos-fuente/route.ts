import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { canAccessPath } from "@/lib/permissions";
import { getIngresosPorFuente } from "@/lib/queries/ingresosFuente";

export const dynamic = "force-dynamic";

const RUTA = "/cierre-mensual";

// Recaudación por fuente (tickets, barras, marcas, mesas VIP; neto) por evento,
// para desplegar el Ingreso en "Resumen por negocio". El proxy no revisa
// permisos en /api/*: esta ruta exige sesión y el grant del dashboard.
export async function GET() {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (!canAccessPath(session.user.permissions ?? [], RUTA)) {
    return NextResponse.json({ error: "Sin acceso" }, { status: 403 });
  }

  try {
    const { rows, cached } = await getIngresosPorFuente();
    return NextResponse.json(rows, { headers: { "X-Cache": cached ? "HIT" : "MISS" } });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Error desconocido";
    console.error("[api/cierre-mensual/ingresos-fuente]", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
