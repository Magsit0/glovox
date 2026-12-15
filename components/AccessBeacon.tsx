"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { matchDashboardKey } from "@/lib/dashboards-catalog";

/** Último aviso enviado, compartido por todo el documento. */
let ultimo: { path: string; at: number } | null = null;
/** Mismo path dentro de esta ventana = el mismo render (Strict Mode, remount). */
const MISMO_RENDER_MS = 5_000;

/**
 * Anota la visita a un dashboard cuando el navegador lo muestra.
 *
 * Vive en el layout raíz y escucha el pathname: corre al cargar la página y en
 * cada navegación del cliente, nunca en una precarga (las precargas no montan
 * la ruta). Fire-and-forget: si el aviso falla, nadie se entera. El servidor
 * (`/api/access-log`) valida la sesión, el permiso y el dedupe de 5 minutos.
 */
export default function AccessBeacon({ enabled }: { enabled: boolean }) {
  const pathname = usePathname();

  useEffect(() => {
    if (!enabled || !pathname || !matchDashboardKey(pathname)) return;
    const now = Date.now();
    if (ultimo && ultimo.path === pathname && now - ultimo.at < MISMO_RENDER_MS) {
      return;
    }
    ultimo = { path: pathname, at: now };
    fetch("/api/access-log", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: pathname }),
      keepalive: true,
    }).catch(() => {});
  }, [enabled, pathname]);

  return null;
}
