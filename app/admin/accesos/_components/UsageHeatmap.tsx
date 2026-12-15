"use client";

import { USAGE_RAMP, USAGE_ZERO } from "@/lib/chart-colors";
import { DIAS, DIAS_CORTOS, fmtN } from "@/lib/dashboard-traffic/format";
import { useHoverTip } from "./useHoverTip";

const H0 = 8;
const H1 = 20;
const HORAS = Array.from({ length: H1 - H0 + 1 }, (_, i) => H0 + i);

/**
 * Aperturas de dashboards por día y hora (Chile), de 8 a 20 h. Rampa de un solo
 * tono; lo que cae fuera del horario se informa en el pie.
 */
export default function UsageHeatmap({ heat }: { heat: number[][] }) {
  const { bind, tip } = useHoverTip();
  const max = Math.max(1, ...heat.flatMap((r) => r.slice(H0, H1 + 1)));
  const color = (v: number) => (v === 0 ? USAGE_ZERO : USAGE_RAMP[Math.min(3, Math.floor((v / max) * 4 - 1e-9))]);
  const total = heat.flat().reduce((a, b) => a + b, 0);
  const fuera = heat.reduce((a, r) => a + r.reduce((b, v, h) => b + (h < H0 || h > H1 ? v : 0), 0), 0);
  let pico = { d: 0, h: 0, v: -1 };
  heat.forEach((r, d) => r.forEach((v, h) => { if (v > pico.v) pico = { d, h, v }; }));

  return (
    <div>
      <div
        className="grid gap-[3px]"
        style={{ gridTemplateColumns: `32px repeat(${HORAS.length}, minmax(0, 1fr))` }}
      >
        <span />
        {HORAS.map((h) => (
          <span key={h} className="text-center font-sans text-[11px] text-[var(--ink-subtle)]">
            {h % 2 === 0 ? h : ""}
          </span>
        ))}
        {heat.map((row, d) => (
          <div key={d} className="contents">
            <span className="self-center font-sans text-[11px] text-[var(--ink-subtle)]">{DIAS_CORTOS[d]}</span>
            {HORAS.map((h) => {
              const v = row[h];
              return (
                <span
                  key={h}
                  className="aspect-square rounded-[3px] transition-[outline] hover:outline hover:outline-2 hover:outline-offset-1 hover:outline-[var(--ink)]"
                  style={{ background: color(v) }}
                  {...bind(`${DIAS[d]}, ${h}:00–${h + 1}:00`, [[fmtN(v), v === 1 ? "apertura" : "aperturas"]])}
                />
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-1.5 font-sans text-[11px] text-[var(--ink-subtle)]">
        Menos
        {[USAGE_ZERO, ...USAGE_RAMP].map((c) => (
          <span key={c} className="h-3 w-3 rounded-[3px]" style={{ background: c }} />
        ))}
        Más
      </div>
      <p className="mt-3 font-sans text-xs text-[var(--ink-subtle)]">
        {total === 0
          ? "Sin aperturas en el período."
          : `Pico: ${DIAS[pico.d].toLowerCase()} a las ${pico.h}:00.${fuera ? ` ${fmtN(fuera)} ${fuera === 1 ? "apertura" : "aperturas"} fuera de 8 a 21 h.` : ""}`}
      </p>
      {tip}
    </div>
  );
}
