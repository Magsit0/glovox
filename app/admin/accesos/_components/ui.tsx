/**
 * Piezas chicas de /admin/accesos, sin estado: sirven en componentes de
 * servidor y de cliente.
 */
import { BRAND } from "@/lib/chart-colors";
import { fmtDelta } from "@/lib/dashboard-traffic/format";
import type { UserStatus } from "@/lib/dashboard-traffic/types";

export const CARD = "rounded-lg border border-[var(--divider)] bg-[var(--surface)]";
export const TH = "whitespace-nowrap border-b border-[var(--divider)] bg-[var(--surface-alt)] px-3.5 py-3 text-left font-sans text-xs font-medium text-[var(--ink-muted)]";
export const TD = "border-b border-[var(--divider)] px-3.5 py-3 align-middle font-sans text-sm text-[var(--ink)]";

/** Tendencia de 12 semanas: línea de 1,5 px, sin ejes. En cero, gris. */
export function Sparkline({ values, width = 80, height = 28 }: { values: number[]; width?: number; height?: number }) {
  const max = Math.max(1, ...values);
  const step = (width - 4) / Math.max(1, values.length - 1);
  const points = values.map((v, i) => `${2 + i * step},${height - 3 - (v / max) * (height - 6)}`).join(" ");
  const empty = values.every((v) => v === 0);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline
        points={points}
        fill="none"
        stroke={empty ? "var(--divider)" : BRAND.purple}
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Barra fina de proporción (4 px), pista en el tinte del mismo morado. */
export function Meter({ value, width = 80 }: { value: number; width?: number }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--purple-tint)]" style={{ width }}>
      <div className="h-full rounded-full bg-[#9F99F8]" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function Dot({ color }: { color: string }) {
  return <span className="inline-block h-1.5 w-1.5 flex-none rounded-full" style={{ background: color }} />;
}

/** Variación con punto: verde sube, rosado baja, gris igual. */
export function Delta({
  cur,
  prev,
  suffix,
  decimales = false,
  className = "",
}: {
  cur: number;
  prev: number | null;
  suffix?: string;
  decimales?: boolean;
  className?: string;
}) {
  if (prev === null) return null;
  const d = decimales ? Math.round((cur - prev) * 10) / 10 : cur - prev;
  const color = d > 0 ? BRAND.green : d < 0 ? BRAND.pink : "var(--ink-subtle)";
  const txt = fmtDelta(cur, prev, decimales);
  return (
    <span className={`inline-flex items-center gap-1.5 font-sans text-xs font-medium ${className}`}>
      <Dot color={color} />
      {txt === "igual" && suffix ? `igual que los ${suffix}` : suffix ? `${txt} vs ${suffix}` : txt}
    </span>
  );
}

const STATUS: Record<UserStatus, { label: string; color: string }> = {
  activo: { label: "Activo", color: BRAND.green },
  ocasional: { label: "Ocasional", color: BRAND.yellow },
  inactivo: { label: "Inactivo", color: BRAND.orange },
  nunca: { label: "Nunca entró", color: "var(--ink-subtle)" },
};

export function Pill({ label, color }: { label: string; color: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--divider)] bg-[var(--surface)] px-2.5 py-1 font-sans text-xs font-medium text-[var(--ink)]">
      <Dot color={color} />
      {label}
    </span>
  );
}

export function StatusPill({ status }: { status: UserStatus }) {
  return <Pill {...STATUS[status]} />;
}

export function SectionHead({ title, subtitle, id }: { title: string; subtitle: string; id?: string }) {
  return (
    <div id={id} className="mb-4 mt-10 scroll-mt-6">
      <h2 className="font-display text-xl font-bold text-[var(--ink)]">{title}</h2>
      <p className="mt-1 font-sans text-sm text-[var(--ink-muted)]">{subtitle}</p>
    </div>
  );
}
