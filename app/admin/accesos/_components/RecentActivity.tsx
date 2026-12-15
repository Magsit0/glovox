import { addDays, alias, fmtFecha, fmtHora, fmtRelativo, localParts } from "@/lib/dashboard-traffic/format";
import type { TrafficFeedItem } from "@/lib/dashboard-traffic/types";
import { CARD } from "./ui";

/** Últimas aperturas, agrupadas por día. Una línea por sesión en un dashboard. */
export default function RecentActivity({ items, asOf }: { items: TrafficFeedItem[]; asOf: number }) {
  const hoy = localParts(asOf).date;
  const ayer = addDays(hoy, -1);
  const porDia: { dia: string; items: TrafficFeedItem[] }[] = [];
  for (const it of items) {
    const dia = localParts(it.at).date;
    const last = porDia[porDia.length - 1];
    if (last && last.dia === dia) last.items.push(it);
    else porDia.push({ dia, items: [it] });
  }

  return (
    <div className={`${CARD} p-6`}>
      {items.length === 0 && (
        <p className="py-8 text-center font-sans text-sm text-[var(--ink-subtle)]">Sin actividad para estos filtros.</p>
      )}
      {porDia.map(({ dia, items }, i) => (
        <section key={dia} className={i ? "mt-4" : ""}>
          <h3 className="mb-1 font-sans text-xs font-normal text-[var(--ink-subtle)]">
            {dia === hoy ? "Hoy" : dia === ayer ? "Ayer" : fmtFecha(dia)}
          </h3>
          <ul>
            {items.map((it) => (
              <li
                key={`${it.at}-${it.email}-${it.label}`}
                className="grid grid-cols-[56px_28px_1fr_auto] items-center gap-2.5 border-b border-[var(--grid)] py-2 font-sans text-sm last:border-b-0"
              >
                <span className="text-[var(--ink-muted)] tabular-nums">{fmtHora(it.at)}</span>
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--purple-tint)] text-[11px] font-semibold text-[#6E67C4]">
                  {alias(it.email).slice(0, 2).toUpperCase()}
                </span>
                <span className="min-w-0 truncate text-[var(--ink)]">
                  <span className="font-medium" title={it.email}>{alias(it.email)}</span> abrió {it.label}
                  {it.showPath && <span className="ml-2 text-xs text-[var(--ink-subtle)]">{it.path}</span>}
                </span>
                <span className="text-xs text-[var(--ink-subtle)]">{fmtRelativo(it.at, asOf)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
