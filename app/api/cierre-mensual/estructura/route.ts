import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { canAccessPath } from "@/lib/permissions";
import { getEstructuraMensual } from "@/lib/queries/cierreMensual";

export const dynamic = "force-dynamic";

const RUTA = "/cierre-mensual";

// Total mensual del gasto interno GLOVOX (estructura) para la pestaña
// "Análisis financiero". A todos: solo el total por mes. El desglose por
// categoría (incluye sueldos) va SOLO a quien tiene acceso a /interno, el mismo
// criterio de /proveedor/documento. Nunca proveedores ni documentos.
export async function GET() {
  // El proxy no revisa permisos en /api/*: esta ruta exige sesión y el mismo
  // grant del dashboard que la consume. Sin esto, cualquier usuario con sesión
  // (incluidos externos sin acceso a /cierre-mensual) descargaba el dataset.
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (!canAccessPath(session.user.permissions ?? [], RUTA)) {
    return NextResponse.json({ error: "Sin acceso" }, { status: 403 });
  }

  try {
    const { rows, cached, cacheAgeSeconds } = await getEstructuraMensual();
    const verDesglose = canAccessPath(session.user.permissions ?? [], "/interno");
    const body = verDesglose ? rows : rows.map(({ mes, gasto }) => ({ mes, gasto }));
    return NextResponse.json(body, {
      headers: {
        "X-Cache": cached ? "HIT" : "MISS",
        "X-Cache-Age": String(cacheAgeSeconds),
      },
    });
  } catch (error) {
    const msg = error instanceof Error ? error.message : "Error desconocido";
    const isTimeout = msg.includes("tardó demasiado");
    console.error("[api/cierre-mensual/estructura]", msg);
    return NextResponse.json({ error: msg }, { status: isTimeout ? 504 : 500 });
  }
}
