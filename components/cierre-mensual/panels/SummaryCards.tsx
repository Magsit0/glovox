"use client";

import { useMemo } from "react";
import { useFilters } from "@/components/cierre-mensual/context/DashboardContext";
import { compactCurrency, formatNumber } from "@/lib/unabase/formatting";

type Delta = "neutral" | "positive" | "negative";

/**
 * Razón social de Unabase (en MAYÚSCULAS) acortada para que quepa en la tarjeta:
 * sin la terminación legal y en tipo título ("JUMBO SUPERMERCADOS ADM" → "Jumbo
 * Supermercados"). Las palabras de hasta 3 letras quedan en mayúsculas (siglas:
 * BAT), salvo los conectores ("Servicios de Eventos"). El `title` de la tarjeta
 * conserva la razón social completa.
 */
const TERMINACION_LEGAL = /(\s+(ADM|SPA|S\.?P\.?A\.?|LTDA\.?|LIMITADA|S\.?A\.?))+$/i;

const CONECTORES = new Set(["de", "del", "la", "las", "los", "el", "y", "e", "en", "por", "con"]);

function nombreLegible(nombre: string): string {
  return (nombre.replace(TERMINACION_LEGAL, "") || nombre)
    .toLocaleLowerCase("es")
    .split(" ")
    .map((w, i) => {
      if (i > 0 && CONECTORES.has(w)) return w;
      if (w.length <= 3 && /^[a-zñ]+$/.test(w)) return w.toLocaleUpperCase("es");
      return w.charAt(0).toLocaleUpperCase("es") + w.slice(1);
    })
    .join(" ");
}

interface Card {
  label: string;
  value: string;
  sub: string;
  delta: Delta;
  /** El valor es un nombre, no una cifra: va más chico y en hasta 2 líneas. */
  texto?: boolean;
  /** Texto completo del tooltip, si `value` es una versión abreviada. */
  titulo?: string;
}

export default function SummaryCards() {
  const { filteredRows } = useFilters();

  const cards = useMemo<Card[]>(() => {
    if (!filteredRows.length) return [];

    const totalIngreso = filteredRows.reduce((s, r) => s + r.ingreso, 0);
    const totalFacturado = filteredRows.reduce((s, r) => s + r.facturado, 0);
    const totalGasto = filteredRows.reduce((s, r) => s + r.gasto, 0);
    const totalPresupuesto = filteredRows.reduce((s, r) => s + r.presupuesto, 0);
    const totalMargen = totalIngreso - totalGasto;
    const margenPct = totalIngreso ? totalMargen / totalIngreso : 0;
    const facturadoPct = totalIngreso ? totalFacturado / totalIngreso : 0;

    const topBusiness = [...filteredRows].sort((a, b) => b.ingreso - a.ingreso)[0];
    // Clientes externos: fuera Glovox misma (los eventos propios se le facturan a
    // GLOVOX SPA / GLOVOX PRODUCCIONES LTDA). Se agrupa por nombre normalizado
    // porque Unabase escribe la misma razón social con espacios y mayúsculas
    // distintas.
    const clientMap: Record<string, { name: string; ingreso: number; negocios: number }> = {};
    filteredRows.forEach((r) => {
      const name = r.principalCliente.trim().replace(/\s+/g, " ");
      const k = name.toUpperCase();
      if (!name || r.principalCliente === "Sin dato" || k.includes("GLOVOX")) return;
      if (!clientMap[k]) clientMap[k] = { name, ingreso: 0, negocios: 0 };
      clientMap[k].ingreso += r.ingreso;
      clientMap[k].negocios += 1;
    });
    const topClient = Object.values(clientMap).sort((a, b) => b.ingreso - a.ingreso)[0];

    return [
      {
        label: "Ingreso total",
        value: compactCurrency(totalIngreso),
        sub: `${formatNumber(filteredRows.length)} negocios visibles`,
        delta: "neutral",
      },
      {
        label: "Facturado",
        value: compactCurrency(totalFacturado),
        sub: `Sobre ingreso: ${(facturadoPct * 100).toFixed(1)}%`,
        delta: facturadoPct >= 0.6 ? "positive" : "negative",
      },
      {
        label: "Gasto total",
        value: compactCurrency(totalGasto),
        sub: `Presupuesto: ${compactCurrency(totalPresupuesto)}`,
        delta: totalGasto > totalPresupuesto ? "negative" : "neutral",
      },
      {
        label: "Margen",
        value: compactCurrency(totalMargen),
        sub: `Margen %: ${(margenPct * 100).toFixed(1)}%`,
        delta: totalMargen >= 0 ? "positive" : "negative",
      },
      {
        label: "Top negocio",
        value: topBusiness?.nombre ?? "Sin dato",
        sub: topBusiness?.EventoID ?? "—",
        delta: "neutral",
        texto: true,
      },
      {
        label: "Top cliente externo",
        value: topClient ? nombreLegible(topClient.name) : "Sin dato",
        titulo: topClient?.name,
        sub: topClient
          ? `${compactCurrency(topClient.ingreso)} · ${formatNumber(topClient.negocios)} ${
              topClient.negocios === 1 ? "negocio" : "negocios"
            }`
          : "Sin clientes externos en el filtro",
        delta: "neutral",
        texto: true,
      },
    ];
  }, [filteredRows]);

  if (!cards.length) return null;

  return (
    <section className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => (
        <article
          key={card.label}
          className="flex flex-col gap-2 rounded-lg border border-[#E5E5E5] bg-white p-6"
        >
          <div className="font-sans text-xs text-[#666666]">{card.label}</div>
          <div
            title={card.titulo ?? card.value}
            className={`mt-2 font-display font-extrabold tracking-tight text-[#333333] ${
              card.texto
                ? "line-clamp-2 break-words text-lg leading-tight"
                : "truncate text-4xl leading-none"
            }`}
          >
            {card.value}
          </div>
          <div className="mt-3 flex items-center gap-2">
            {card.delta !== "neutral" && <DeltaDot delta={card.delta} />}
            <span className="truncate font-sans text-xs text-[#666666]">{card.sub}</span>
          </div>
        </article>
      ))}
    </section>
  );
}

function DeltaDot({ delta }: { delta: Delta }) {
  const bg =
    delta === "positive"
      ? "bg-[#B1D750]"
      : delta === "negative"
        ? "bg-[#ED75A0]"
        : "bg-[#999999]";
  return <span className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${bg}`} />;
}
