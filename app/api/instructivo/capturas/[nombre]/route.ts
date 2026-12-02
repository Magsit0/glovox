import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { canAccessPath } from "@/lib/permissions";
import { INSTRUCTIVO_FINANZAS_PATH, esCapturaValida } from "@/lib/instructivo/capturas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Captura del instructivo (PNG con cifras de Glovox). El proxy no revisa
 * permisos en /api/*, así que la ruta exige sesión + el grant del instructivo de
 * Finanzas (las capturas son de Cierre mensual y Cierre de negocio).
 * Solo acepta nombres de `CAPTURAS`; los archivos viven en
 * `content/instructivo/` (incluidos en el deploy por `outputFileTracingIncludes`
 * en next.config.ts).
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ nombre: string }> },
) {
  const session = await auth();
  if (!session?.user?.email) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  if (!canAccessPath(session.user.permissions ?? [], INSTRUCTIVO_FINANZAS_PATH)) {
    return NextResponse.json({ error: "Sin acceso" }, { status: 403 });
  }
  const { nombre } = await params;
  if (!esCapturaValida(nombre)) {
    return NextResponse.json({ error: "No existe" }, { status: 404 });
  }

  const png = await readFile(path.join(process.cwd(), "content", "instructivo", `${nombre}.png`));
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      // Corto: si se quita el grant, el navegador deja de mostrarlas pronto.
      "Cache-Control": "private, max-age=300",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
