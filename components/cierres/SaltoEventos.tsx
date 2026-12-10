"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { NAV_BACK, NAV_FORWARD } from "@/lib/dashboard-groups";
import type { EventoNavegable, TipoSalto } from "@/lib/cierres/navegacion";

/**
 * Botones "evento anterior / siguiente" en la barra de una presentación de
 * cierre o de un mapa de ventas: saltan al cierre (o mapa) del evento vecino en
 * fecha, sin pasar por el hub.
 *
 * La lista de eventos la arma `app/cierres/layout.tsx` en el servidor con los
 * permisos del usuario y la entrega por contexto, así ni las presentaciones ni
 * sus páginas tienen que pasarla. Quien no ve el vecino no ve el botón.
 */

const EventosCierreContext = createContext<readonly EventoNavegable[]>([]);

export function EventosCierreProvider({
  eventos,
  children,
}: {
  eventos: readonly EventoNavegable[];
  children: React.ReactNode;
}) {
  return (
    <EventosCierreContext.Provider value={eventos}>{children}</EventosCierreContext.Provider>
  );
}

function vecinosDe(eventos: readonly EventoNavegable[], tipo: TipoSalto, ruta: string) {
  const conTipo = eventos.filter((e) => e[tipo]);
  const i = conTipo.findIndex((e) => e[tipo] === ruta);
  if (i < 0) return {};
  return { anterior: conTipo[i - 1], siguiente: conTipo[i + 1] };
}

const SEGMENTO =
  "inline-flex h-full min-w-0 items-center gap-1 px-2 font-sans text-sm text-[var(--ink-muted)] transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#9F99F8]";

export default function SaltoEventos({ tipo }: { tipo: TipoSalto }) {
  const eventos = useContext(EventosCierreContext);
  const ruta = usePathname();
  const { anterior, siguiente } = vecinosDe(eventos, tipo, ruta);
  if (!anterior && !siguiente) return null;

  const que = tipo === "cierre" ? "Cierre" : "Mapa";
  return (
    <nav
      aria-label={tipo === "cierre" ? "Cierres de fechas cercanas" : "Mapas de fechas cercanas"}
      className="flex h-9 shrink-0 items-stretch overflow-hidden rounded-lg border border-[var(--divider)] bg-[var(--surface)]"
    >
      {anterior && (
        <Link
          href={anterior[tipo]!}
          transitionTypes={[NAV_BACK]}
          className={SEGMENTO}
          title={`${que} anterior: ${anterior.nombre} · ${anterior.fechaTexto}`}
          aria-label={`${que} anterior: ${anterior.nombre}`}
        >
          <ChevronLeft className="h-4 w-4 shrink-0" />
          <span className="hidden max-w-36 truncate xl:inline">{anterior.nombre}</span>
        </Link>
      )}
      {siguiente && (
        <Link
          href={siguiente[tipo]!}
          transitionTypes={[NAV_FORWARD]}
          className={`${SEGMENTO}${anterior ? " border-l border-[var(--divider)]" : ""}`}
          title={`${que} siguiente: ${siguiente.nombre} · ${siguiente.fechaTexto}`}
          aria-label={`${que} siguiente: ${siguiente.nombre}`}
        >
          <span className="hidden max-w-36 truncate xl:inline">{siguiente.nombre}</span>
          <ChevronRight className="h-4 w-4 shrink-0" />
        </Link>
      )}
    </nav>
  );
}
