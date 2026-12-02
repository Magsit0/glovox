"use client";

import { useMemo, type CSSProperties } from "react";
import { tonosMarca } from "@/lib/marketing/vistasRapidas";

/**
 * Áreas principales con filtro rápido, en el orden en que se muestran. `area`
 * es el texto exacto de Unabase (área de negocio); `label`, el rótulo corto.
 */
const AREAS: { area: string; label: string }[] = [
  { area: "PRODUCCION DE EVENTOS PROPIOS", label: "Eventos propios" },
  { area: "Eventos de Marcas", label: "Eventos de marca" },
  { area: "BTL", label: "BTL" },
  { area: "CORPORATIVOS", label: "Corporativos" },
];

/**
 * Grupo "Áreas" de los filtros rápidos de /cierre-mensual: cada segmento escribe
 * SOLO el filtro Área de negocio. Está encendido cuando el filtro es exactamente
 * esa área; presionarlo encendido lo deja en "Todos". Mismo dibujo que los
 * grupos de marca de components/marketing/VistasRapidas.tsx, con el morado de
 * Glovox como acento.
 */
export default function AreasRapidas({
  disponibles,
  seleccion,
  onSelect,
}: {
  /** Áreas presentes en los datos: las que no tienen negocios no se muestran. */
  disponibles: ReadonlySet<string>;
  seleccion: ReadonlySet<string>;
  onSelect: (areas: string[]) => void;
}) {
  const vars = useMemo(() => {
    const t = tonosMarca({ color: "#9F99F8" });
    return {
      "--marca": t.acento,
      "--marca-tinte": t.tinte,
      "--marca-tenue": t.tenue,
      "--marca-tinta": t.tinta,
      "--marca-tinta-clara": t.tintaClara,
    } as CSSProperties;
  }, []);

  const areas = AREAS.filter((a) => disponibles.has(a.area));
  if (areas.length === 0) return null;
  const activa = areas.find(
    (a) => seleccion.size === 1 && seleccion.has(a.area),
  );

  return (
    <div className="flex flex-col gap-1.5">
      <span className="font-sans text-xs text-[var(--ink-muted)]">Áreas</span>
      <div
        role="group"
        aria-label="Áreas"
        style={vars}
        className={`inline-flex h-9 items-stretch overflow-hidden rounded-lg border bg-[var(--surface)] transition-colors ${
          activa
            ? "border-[var(--marca)]"
            : "border-[var(--divider)] hover:border-[var(--ink-subtle)]"
        }`}
      >
        {areas.map((a, i) => {
          const on = activa?.area === a.area;
          return (
            <button
              key={a.area}
              type="button"
              onClick={() => onSelect(on ? [] : [a.area])}
              aria-pressed={on}
              title={`Área de negocio: ${a.label}`}
              className={`px-3 font-sans text-sm transition-colors ${i > 0 ? "border-l border-[var(--divider)]" : ""} ${
                on
                  ? "bg-[var(--marca-tinte)] text-[var(--marca-tinta)]"
                  : "text-[var(--ink-muted)] hover:bg-[var(--marca-tenue)] hover:text-[var(--marca-tinta-clara)]"
              }`}
            >
              {a.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
