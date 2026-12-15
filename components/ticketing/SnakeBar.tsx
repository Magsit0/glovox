"use client";

import { useEffect, useRef, useState } from "react";

interface Props {
  /** Parte del recorrido completo que avanza la serpiente (0–1): valor / máximo del ranking. */
  fraction: number;
  /** Retraso de la animación de entrada (ms), para escalonar las filas. */
  delay?: number;
}

const LAPS = 3; // vueltas del riel: el máximo del ranking lo recorre entero
const STROKE = 6; // grosor del trazo (px)
const PITCH = 12; // distancia entre las líneas centrales de dos vueltas
const TURN_R = PITCH / 2; // radio de la curva en "U"
const HEAD_R = 4.5; // radio de la cabeza
const RING = 2; // aro del color de la tarjeta que separa la cabeza del riel
const PAD_Y = HEAD_R + RING; // la cabeza no se corta en la primera ni la última vuelta
const PAD_X = TURN_R + STROKE / 2; // la curva exterior toca justo el borde

/** Alto fijo de la serpiente: todas las filas miden lo mismo. */
export const SNAKE_HEIGHT = 2 * PAD_Y + (LAPS - 1) * PITCH;

const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
const DURATION = 700;

function r2(v: number): number {
  return Math.round(v * 100) / 100;
}

/** Riel completo: LAPS tramos horizontales unidos por vueltas en "U". */
function trackPath(w: number): string {
  const xL = PAD_X;
  const xR = Math.max(xL + 1, w - PAD_X);
  const y = (i: number) => PAD_Y + i * PITCH;
  let d = `M ${r2(xL)} ${r2(y(0))}`;
  for (let i = 0; i < LAPS; i++) {
    const right = i % 2 === 0;
    d += ` L ${r2(right ? xR : xL)} ${r2(y(i))}`;
    if (i < LAPS - 1) {
      d += ` A ${TURN_R} ${TURN_R} 0 0 ${right ? 1 : 0} ${r2(right ? xR : xL)} ${r2(y(i + 1))}`;
    }
  }
  return d;
}

/**
 * Barra "serpiente": un riel gris de LAPS vueltas y, encima, el trazo de color
 * que lo recorre según `fraction`. El largo se lee por cuánto riel recorrió;
 * la cabeza marca dónde termina. Entra creciendo a lo largo del riel y, al
 * cambiar la métrica, se desliza al largo nuevo (el trazo y la cabeza usan la
 * misma transición, así que avanzan juntos).
 */
export default function SnakeBar({ fraction, delay = 0 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.getBoundingClientRect().width);
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect;
      if (cr) setW(cr.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Arranca en 0 y pasa al valor después del primer pintado: eso dispara la
  // transición de entrada. Los cambios siguientes de `fraction` transicionan solos.
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (w === 0 || entered) return;
    const t = setTimeout(() => setEntered(true), 30 + delay);
    return () => clearTimeout(t);
  }, [w, entered, delay]);
  const f = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  const shown = entered ? f : 0;

  const d = w > 0 ? trackPath(w) : "";
  const transition = `${DURATION}ms ${EASE}`;
  // En 0 el trazo (punta redonda de largo 0) y la cabeza dejarían un punto: se
  // ocultan, y al volver a 0 se esconden recién cuando terminó de retraerse.
  const visible = shown > 0;
  const fade = `opacity 0ms linear ${visible ? 0 : DURATION}ms`;

  return (
    <div ref={ref} className="relative w-full" style={{ height: SNAKE_HEIGHT }}>
      {w > 0 && (
        <>
          <svg
            className="absolute inset-0 overflow-visible"
            width={w}
            height={SNAKE_HEIGHT}
            viewBox={`0 0 ${r2(w)} ${SNAKE_HEIGHT}`}
            aria-hidden="true"
          >
            <path
              d={d}
              fill="none"
              stroke="var(--grid)"
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={d}
              pathLength={1}
              fill="none"
              className="stroke-[#9F99F8] group-hover:stroke-[#8780F0]"
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{
                strokeDasharray: `${shown} 2`,
                opacity: visible ? 1 : 0,
                transition: `stroke-dasharray ${transition}, ${fade}, stroke 150ms`,
              }}
            />
          </svg>
          {/* Cabeza: recorre el mismo riel con offset-path, al mismo ritmo que el trazo. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-0 rounded-full bg-[#9F99F8] group-hover:bg-[#8780F0]"
            style={{
              width: HEAD_R * 2,
              height: HEAD_R * 2,
              boxShadow: `0 0 0 ${RING}px var(--surface)`,
              offsetPath: `path("${d}")`,
              offsetRotate: "0deg",
              offsetDistance: `${shown * 100}%`,
              opacity: visible ? 1 : 0,
              transition: `offset-distance ${transition}, ${fade}, background-color 150ms`,
            }}
          />
        </>
      )}
    </div>
  );
}
