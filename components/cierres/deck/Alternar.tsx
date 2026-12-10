"use client";

import { createContext, useContext, useId, useState } from "react";

/**
 * Dos (o más) lecturas de la misma lámina con un switch, ej. consumo por zona
 * "por entrada" contra "moviendo los upgrades a VIP". Las piezas se arman en el
 * servidor como siempre; esto solo decide cuál se muestra:
 *
 *   <Alternar inicial="entrada">
 *     <SoloEn vista="entrada"><SlideTitle>…</SlideTitle></SoloEn>
 *     <SoloEn vista="upgrades"><SlideTitle>…</SlideTitle></SoloEn>
 *     <ControlAlternar etiqueta="Upgrades a VIP" opciones={[…]} />
 *   </Alternar>
 *
 * El control va donde se lo ponga (no agrega cajas alrededor del contenido) y
 * el PDF sale con la vista elegida en ese momento.
 */

interface Estado {
  vista: string;
  setVista: (v: string) => void;
}

const AlternarContext = createContext<Estado | null>(null);

export function Alternar({ inicial, children }: { inicial: string; children: React.ReactNode }) {
  const [vista, setVista] = useState(inicial);
  return <AlternarContext.Provider value={{ vista, setVista }}>{children}</AlternarContext.Provider>;
}

export function SoloEn({ vista, children }: { vista: string; children: React.ReactNode }) {
  const estado = useContext(AlternarContext);
  return estado?.vista === vista ? <>{children}</> : null;
}

export function ControlAlternar({
  etiqueta,
  opciones,
}: {
  etiqueta: string;
  opciones: { vista: string; label: string }[];
}) {
  const estado = useContext(AlternarContext);
  const id = useId();
  if (!estado) return null;
  return (
    <div className="flex items-center gap-2">
      <span id={id} className="font-sans text-xs text-[var(--ink-muted)]">
        {etiqueta}
      </span>
      <div
        role="radiogroup"
        aria-labelledby={id}
        className="flex h-8 items-stretch overflow-hidden rounded-lg border border-[var(--divider)] bg-[var(--surface)]"
      >
        {opciones.map((o, i) => {
          const activa = estado.vista === o.vista;
          return (
            <button
              key={o.vista}
              type="button"
              role="radio"
              aria-checked={activa}
              onClick={() => estado.setVista(o.vista)}
              className={`cursor-pointer px-3 font-sans text-xs transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-[#9F99F8] ${
                i > 0 ? "border-l border-[var(--divider)] " : ""
              }${
                activa
                  ? "bg-[var(--purple-tint)] font-medium text-[var(--ink)]"
                  : "bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)]"
              }`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
