"use client";

import { useCallback, useState, type PointerEvent, type ReactNode } from "react";

type Tip = { x: number; y: number; head: string; rows: [string, string][] };

/**
 * Tooltip que sigue al puntero, para celdas (mapa de calor, matriz). El valor
 * va primero y fuerte, la etiqueta después. Posición fija y volteo en los bordes.
 */
export function useHoverTip(): {
  bind: (head: string, rows: [string, string][]) => {
    onPointerEnter: (e: PointerEvent) => void;
    onPointerMove: (e: PointerEvent) => void;
    onPointerLeave: () => void;
  };
  tip: ReactNode;
} {
  const [tip, setTip] = useState<Tip | null>(null);
  const bind = useCallback(
    (head: string, rows: [string, string][]) => ({
      onPointerEnter: (e: PointerEvent) => setTip({ x: e.clientX, y: e.clientY, head, rows }),
      onPointerMove: (e: PointerEvent) => setTip({ x: e.clientX, y: e.clientY, head, rows }),
      onPointerLeave: () => setTip(null),
    }),
    [],
  );
  const flipX = tip && typeof window !== "undefined" && tip.x > window.innerWidth - 300;
  const flipY = tip && typeof window !== "undefined" && tip.y > window.innerHeight - 120;
  return {
    bind,
    tip: tip ? (
      <div
        className="pointer-events-none fixed z-50 min-w-[150px] max-w-[280px] rounded-lg border border-[var(--divider)] bg-[var(--surface)] px-3 py-2 font-sans text-sm text-[var(--ink)] shadow-md"
        style={{
          left: tip.x + (flipX ? -14 : 14),
          top: tip.y + (flipY ? -14 : 14),
          transform: `translate(${flipX ? "-100%" : "0"}, ${flipY ? "-100%" : "0"})`,
        }}
        role="tooltip"
      >
        <p className="mb-1 text-xs text-[var(--ink-muted)]">{tip.head}</p>
        {tip.rows.map(([v, l]) => (
          <p key={l} className="flex items-baseline gap-2 leading-relaxed">
            <span className="font-semibold">{v}</span>
            <span className="text-[var(--ink-muted)]">{l}</span>
          </p>
        ))}
      </div>
    ) : null,
  };
}
