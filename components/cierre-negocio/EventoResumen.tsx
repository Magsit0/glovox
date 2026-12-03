"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, Users } from "lucide-react";
import type { CierreEventoRow, IngresoDetalleRow } from "@/lib/unabase/types";
import { compactCurrency, formatCurrency, formatNumber } from "@/lib/unabase/formatting";
import { REBATE_PCT_DEFAULT, rebateFrom } from "@/lib/constants/rebate";
import RebatePctEditor from "@/components/cierre-negocio/RebatePctEditor";
import TotalIngresosDonut from "@/components/cierre-negocio/TotalIngresosDonut";
import type { PaseCuota } from "@/lib/queries/paseTemporada";
import type { FfbbSplit } from "@/lib/queries/ffbbSplit";
import type { Canje } from "@/lib/unabase/canje";

interface Props {
  evento: CierreEventoRow;
  /** EventoID (6 chars) — llave del % de rebate editable. */
  eventoId: string | null;
  marcaIngresoNeto: number | null;
  marcaIngresoBruto: number | null;
  mesasVipNeto: number | null;
  mesasVipBruto: number | null;
  mediosNeto: number | null;
  mediosBruto: number | null;
  productoNeto: number | null;
  productoBruto: number | null;
  /** % de rebate en puntos porcentuales (55 = 55%). */
  rebatePorcentaje: number | null;
  marcaDetalle: IngresoDetalleRow[];
  mesasVipDetalle: IngresoDetalleRow[];
  mediosDetalle: IngresoDetalleRow[];
  productoDetalle: IngresoDetalleRow[];
  /** Parte del pase de temporada que cubre este evento (venta y cargo ÷ fechas). */
  pase?: PaseCuota | null;
  /** El evento es anterior a la carga en ONEPAGER (temporada 25-26): una
   *  fuente sin filas es "sin carga", no $0. */
  onepagerSinCarga?: boolean;
  /** El usuario tiene acceso a /onepager: solo entonces se ofrece "Editar en ONEPAGER". */
  puedeEditarOnepager?: boolean;
  /** Venta FF&BB de OnFire separada en comida y bebidas (bruto). */
  ffbbSplit?: FfbbSplit | null;
  /** Facturas de canje del negocio (solo eventos habilitados en lib/unabase/canje.ts). */
  canje?: Canje | null;
}

// Los inputs externos se muestran NETOS como número principal, con el IVA y el
// total c/IVA debajo. Tickets, cargo y FF&BB vienen brutos (IVA incluido) →
// neto = bruto/(1+IVA). Producción de eventos propios = Chile (19%).
const IVA_PCT = 0.19;
const netoDe = (bruto: number): number => bruto / (1 + IVA_PCT);

// Switch Total/Percápita: divide todos los montos de Inputs Externos por los
// asistentes del evento. Se aplica ANTES de derivar neto/IVA/total, así que
// esa derivación (netoDe, rebateFrom) queda igual — solo cambia la escala de
// los montos de entrada.
type ValorMode = "total" | "percapita";

const VALOR_MODE_OPTIONS: { value: ValorMode; label: string }[] = [
  { value: "total", label: "Total" },
  { value: "percapita", label: "Percápita" },
];

interface Metric {
  label: string;
  /** Monto neto — número principal de la tarjeta. */
  neto: string;
  /** El mismo neto al peso, bajo el número grande. */
  netoExacto?: string;
  /** IVA del monto (debajo, junto al total). */
  iva?: string;
  /** Total con IVA (debajo, junto al IVA). */
  total?: string;
  source: string;
  /** Contenido extra entre el monto y la fuente (ej: editor de % del rebate). */
  extra?: React.ReactNode;
  /** Detalle por cliente (neto) — muestra una nube en hover si tiene filas. */
  detalle?: IngresoDetalleRow[];
  /** Sin dato cargado: el valor se pinta atenuado. */
  sinCarga?: boolean;
  /** El dato se edita en ONEPAGER: la nube de detalle ofrece el link. */
  editableEnOnepager?: boolean;
}

const SIN_CARGA = "Sin carga";

// Métrica a partir de un monto BRUTO (tickets, FF&BB): el neto se deriva
// ÷(1+IVA) y el IVA es la diferencia.
function brutoMetric(label: string, bruto: number | null, source: string): Metric {
  if (bruto == null) return { label, neto: "—", source };
  const neto = netoDe(bruto);
  return {
    label,
    neto: compactCurrency(neto),
    netoExacto: formatCurrency(neto),
    iva: compactCurrency(bruto - neto),
    total: compactCurrency(bruto),
    source,
  };
}

// Métrica desde ONEPAGER (marcas, mesas VIP, medios): neto y bruto vienen
// guardados, así que el IVA es exacto (bruto − neto), no derivado. Si neto ==
// bruto no hay IVA (venta exenta, ej. mesas VIP) → se muestra un monto único
// sin las líneas de IVA/total.
function onepagerMetric(
  label: string,
  neto: number | null,
  bruto: number | null,
  source: string,
  detalle?: IngresoDetalleRow[],
  sinCarga = false,
): Metric {
  if (sinCarga) {
    return { label, neto: SIN_CARGA, source: "Temporada sin cargar en ONEPAGER", sinCarga: true };
  }
  const hasIva =
    bruto != null && neto != null && Math.round(bruto) !== Math.round(neto);
  return {
    label,
    neto: neto != null ? compactCurrency(neto) : "—",
    netoExacto: neto != null ? formatCurrency(neto) : undefined,
    iva: hasIva ? compactCurrency(bruto - neto) : undefined,
    total: hasIva ? compactCurrency(bruto) : undefined,
    source,
    detalle,
    editableEnOnepager: true,
  };
}

/** Nombre de cada fuente del ONEPAGER dentro de una frase. */
const NOMBRE_FUENTE: Record<string, string> = {
  Fee: "fee de marcas",
  "Mesas VIP": "mesas VIP",
  Medios: "medios",
  Producto: "producto",
};

/** "a", "a y b", "a, b y c". */
function listaY(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`;
}

const DETALLE_MAX_ROWS = 12;

function DetalleTooltip({
  detalle,
  puedeEditarOnepager,
}: {
  detalle: IngresoDetalleRow[];
  puedeEditarOnepager: boolean;
}) {
  const visibles = detalle.slice(0, DETALLE_MAX_ROWS);
  const resto = detalle.length - visibles.length;
  return (
    <div
      role="tooltip"
      data-no-print="true"
      // OCULTA = pointer-events-none: su caja invisible cuelga bajo la card (top-full),
      // y si captara el mouse aparecería al pasar por ese espacio "vacío" de abajo.
      // En hover se vuelve pointer-events-auto (el link queda clickeable). Sin `mt`:
      // pegada a la card, así moverse card→nube es continuo (no hay hueco muerto).
      className="pointer-events-none absolute left-0 right-0 top-full z-30 rounded-lg border border-[#E5E5E5] bg-white p-3 opacity-0 shadow-md transition-opacity duration-150 group-hover:pointer-events-auto group-hover:opacity-100"
    >
      <p className="mb-1.5 font-sans text-xs font-medium text-[#666666]">
        Detalle por cliente
      </p>
      <ul className="flex flex-col gap-1">
        {visibles.map((d) => (
          <li key={d.cliente} className="flex items-center justify-between gap-3">
            <span className="truncate font-sans text-xs text-[#333333]">{d.cliente}</span>
            <span className="shrink-0 font-sans text-xs tabular-nums text-[#333333]">
              {formatCurrency(d.monto)}
            </span>
          </li>
        ))}
      </ul>
      {resto > 0 && (
        <p className="mt-1.5 font-sans text-xs text-[#999999]">
          + {resto} cliente{resto === 1 ? "" : "s"} más
        </p>
      )}
      {puedeEditarOnepager && (
        <Link
          href="/onepager"
          target="_blank"
          rel="noopener noreferrer"
          className="mt-2 flex items-center gap-1.5 border-t border-[#E5E5E5] pt-2 font-sans text-xs font-medium text-[#9F99F8] transition-colors hover:text-[#8780F0]"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          Editar en ONEPAGER
        </Link>
      )}
    </div>
  );
}

function MetricCard({
  m,
  puedeEditarOnepager,
}: {
  m: Metric;
  puedeEditarOnepager: boolean;
}) {
  const hasDetalle = !!m.detalle && m.detalle.length > 0;
  return (
    <article
      className={`relative flex h-full flex-col self-stretch rounded-lg border border-[#E5E5E5] bg-[#F0EFFE] p-6 ${
        hasDetalle ? "group cursor-help" : ""
      }`}
    >
      <p className="font-sans text-xs text-[#666666]">{m.label}</p>
      <p
        className={`mt-2 font-display font-bold leading-none tracking-tight ${
          m.sinCarga ? "text-2xl text-[#999999]" : "text-4xl text-[#333333]"
        }`}
      >
        {m.neto}
      </p>
      {m.netoExacto && !m.sinCarga && (
        <p className="mt-1.5 font-sans text-sm tabular-nums text-[#666666]">
          {m.netoExacto}
        </p>
      )}
      {(m.iva || m.total) && (
        <p className="mt-3 font-sans text-xs text-[#666666]">
          {m.iva && (
            <>
              <span className="text-[#999999]">IVA</span> {m.iva}
            </>
          )}
          {m.iva && m.total && <span className="text-[#999999]">{"  ·  "}</span>}
          {m.total && (
            <>
              <span className="text-[#999999]">Con IVA</span> {m.total}
            </>
          )}
        </p>
      )}
      {m.extra && <div className="mt-3">{m.extra}</div>}
      {/* mt-auto: el source siempre queda al pie, así todas las cards se leen
          alineadas abajo aunque su contenido intermedio (ej. Rebate) sea más largo. */}
      <p className="mt-auto pt-3 font-sans text-xs text-[#999999]">{m.source}</p>
      {hasDetalle && (
        <DetalleTooltip
          detalle={m.detalle!}
          puedeEditarOnepager={puedeEditarOnepager && !!m.editableEnOnepager}
        />
      )}
    </article>
  );
}

const pctDe = (parte: number, total: number): string =>
  total > 0 ? `${((parte / total) * 100).toFixed(1)}%` : "—";

/** Encabezado de un grupo de ingresos: nombre y % del total a la izquierda,
 *  subtotal neto (compacto y exacto) a la derecha. */
function GrupoHeader({
  nombre,
  detalle,
  neto,
  totalNeto,
}: {
  nombre: string;
  detalle: string;
  neto: number;
  totalNeto: number;
}) {
  return (
    <header className="flex items-end justify-between gap-3 border-b border-[#E5E5E5] pb-2.5">
      <div className="min-w-0">
        <p className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-[#333333]">
          <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#9F99F8]" />
          {nombre}
          <span className="font-sans text-xs font-normal text-[#999999]">
            {pctDe(neto, totalNeto)} del total
          </span>
        </p>
        <p className="mt-0.5 truncate pl-4 font-sans text-xs text-[#999999]">{detalle}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className="font-display text-lg font-bold leading-tight tracking-tight text-[#333333]">
          {compactCurrency(neto)}
        </p>
        <p className="font-sans text-xs tabular-nums text-[#666666]">{formatCurrency(neto)}</p>
      </div>
    </header>
  );
}

/** Venta FF&BB repartida entre bebidas y comida: barra de 2 tramos + filas. */
function FfbbSplitDetalle({ bebidasNeto, comidaNeto }: { bebidasNeto: number; comidaNeto: number }) {
  const total = bebidasNeto + comidaNeto;
  if (total <= 0) return null;
  const filas = [
    { label: "Bebidas", neto: bebidasNeto, color: "#9F99F8" },
    { label: "Comida", neto: comidaNeto, color: "#87DACD" },
  ];
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-white">
        {filas.map((f) => (
          <span
            key={f.label}
            style={{ width: `${(f.neto / total) * 100}%`, backgroundColor: f.color }}
          />
        ))}
      </div>
      <ul className="flex flex-col gap-1">
        {filas.map((f) => (
          <li key={f.label} className="flex items-center justify-between gap-2 font-sans text-xs">
            <span className="flex items-center gap-1.5 text-[#666666]">
              <span
                className="inline-block h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: f.color }}
              />
              {f.label}
            </span>
            <span className="tabular-nums text-[#333333]">
              {compactCurrency(f.neto)}
              <span className="text-[#999999]"> · {pctDe(f.neto, total)}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** FF&BB a todo el ancho (cuando Marcas ocupa su propia fila): el monto a la
 *  izquierda y la división bebidas/comida a la derecha, alineada con las
 *  columnas 3-4 de la grilla de arriba. */
function FfbbWideCard({ m, split }: { m: Metric; split: React.ReactNode }) {
  return (
    <article className="grid grid-cols-1 gap-6 rounded-lg border border-[#E5E5E5] bg-[#F0EFFE] p-6 lg:grid-cols-2 lg:items-center">
      <div>
        <p className="font-sans text-xs text-[#666666]">{m.label}</p>
        <p className="mt-2 font-display text-4xl font-bold leading-none tracking-tight text-[#333333]">
          {m.neto}
        </p>
        {m.netoExacto && (
          <p className="mt-1.5 font-sans text-sm tabular-nums text-[#666666]">{m.netoExacto}</p>
        )}
        {m.iva && m.total && (
          <p className="mt-3 font-sans text-xs text-[#666666]">
            <span className="text-[#999999]">IVA</span> {m.iva}
            <span className="text-[#999999]">{"  ·  "}</span>
            <span className="text-[#999999]">Con IVA</span> {m.total}
          </p>
        )}
        <p className="mt-3 font-sans text-xs text-[#999999]">{m.source}</p>
      </div>
      {split}
    </article>
  );
}

export default function EventoResumen({
  evento,
  eventoId,
  marcaIngresoNeto,
  marcaIngresoBruto,
  mesasVipNeto,
  mesasVipBruto,
  mediosNeto,
  mediosBruto,
  productoNeto,
  productoBruto,
  rebatePorcentaje,
  marcaDetalle,
  mesasVipDetalle,
  mediosDetalle,
  productoDetalle,
  pase = null,
  onepagerSinCarga = false,
  puedeEditarOnepager = false,
  ffbbSplit = null,
  canje = null,
}: Props) {
  const [valorMode, setValorMode] = useState<ValorMode>("total");
  const asistentes = evento.totalAsistentes;
  const hasAsistentes = asistentes != null && asistentes > 0;

  // Divide por asistentes ANTES de derivar neto/IVA/rebate — matemáticamente
  // equivalente a calcular todo en total y dividir al final (misma proporción
  // neto/bruto/IVA), pero así el resto del código no necesita distinguir modo.
  function scale(value: number | null): number | null {
    if (value == null) return null;
    if (valorMode === "total") return value;
    if (!hasAsistentes) return null;
    return value / asistentes!;
  }

  const tBruto = scale(evento.totalVentaTickets);
  const fBruto = scale(evento.totalVentaFfbb);
  const cargoEventoBruto = scale(evento.totalCargoServicio);
  // Pase de temporada: su venta de tickets y su cargo por servicio se reparten
  // entre las fechas que cubre; la parte del cargo entra al rebate del evento.
  const paseBruto = scale(pase?.ventaBruta ?? null);
  const paseCargoBruto = scale(pase?.cargoBruto ?? null);
  const cargoBruto =
    cargoEventoBruto == null && paseCargoBruto == null
      ? null
      : (cargoEventoBruto ?? 0) + (paseCargoBruto ?? 0);
  const marcaNeto = scale(marcaIngresoNeto);
  const marcaBruto = scale(marcaIngresoBruto);
  const mesasVipNetoEsc = scale(mesasVipNeto);
  const mesasVipBrutoEsc = scale(mesasVipBruto);
  const mediosNetoEsc = scale(mediosNeto);
  const mediosBrutoEsc = scale(mediosBruto);
  const productoNetoEsc = scale(productoNeto);
  const productoBrutoEsc = scale(productoBruto);
  const canjeNeto = scale(canje?.neto ?? null);
  const canjeBruto = scale(canje?.bruto ?? null);
  const pct = rebatePorcentaje ?? REBATE_PCT_DEFAULT;

  // Rebate: solo el pct% del cargo por servicio es ingreso Glovox. Se aplica
  // sobre bruto y neto por igual (la proporción es lineal respecto del IVA).
  const rebateBruto = cargoBruto != null ? rebateFrom(cargoBruto, pct) : null;
  const rebateNeto = rebateBruto != null ? netoDe(rebateBruto) : null;

  // Total ingresos = las 7 fuentes de la izquierda (el cargo entra solo como rebate).
  const totalNeto =
    (tBruto != null ? netoDe(tBruto) : 0) +
    (paseBruto != null ? netoDe(paseBruto) : 0) +
    (rebateNeto ?? 0) +
    (fBruto != null ? netoDe(fBruto) : 0) +
    (marcaNeto ?? 0) +
    (mesasVipNetoEsc ?? 0) +
    (mediosNetoEsc ?? 0) +
    (productoNetoEsc ?? 0) +
    (canjeNeto ?? 0);
  const totalBruto =
    (tBruto ?? 0) +
    (paseBruto ?? 0) +
    (rebateBruto ?? 0) +
    (fBruto ?? 0) +
    (marcaBruto ?? 0) +
    (mesasVipBrutoEsc ?? 0) +
    (mediosBrutoEsc ?? 0) +
    (productoBrutoEsc ?? 0) +
    (canjeBruto ?? 0);

  // Tres grupos: lo que entra por la ticketera (tickets, pase, mesas VIP, rebate),
  // lo que pagan las marcas (fee, medios, producto) y la venta de barra (FF&BB).
  const ticketsGrupoNeto =
    (tBruto != null ? netoDe(tBruto) : 0) +
    (paseBruto != null ? netoDe(paseBruto) : 0) +
    (mesasVipNetoEsc ?? 0) +
    (rebateNeto ?? 0);
  const marcasGrupoNeto =
    (marcaNeto ?? 0) + (mediosNetoEsc ?? 0) + (productoNetoEsc ?? 0) + (canjeNeto ?? 0);
  const ffbbGrupoNeto = fBruto != null ? netoDe(fBruto) : 0;

  const donutSlices = [
    { label: "Tickets", value: ticketsGrupoNeto },
    { label: "Marcas", value: marcasGrupoNeto },
    { label: "FF&BB", value: ffbbGrupoNeto },
  ];

  // FF&BB: comida desde OnFire; bebidas = el resto del total del cierre, así
  // las dos partes siempre suman la tarjeta.
  const comidaBrutaEsc = scale(ffbbSplit?.comidaBruta ?? null);
  const comidaNeto =
    comidaBrutaEsc != null && fBruto != null ? netoDe(Math.min(comidaBrutaEsc, fBruto)) : null;

  const rebateMetric: Metric = {
    label: "Rebate",
    neto: rebateNeto != null ? compactCurrency(rebateNeto) : "—",
    netoExacto: rebateNeto != null ? formatCurrency(rebateNeto) : undefined,
    iva: rebateBruto != null && rebateNeto != null
      ? compactCurrency(rebateBruto - rebateNeto)
      : undefined,
    total: rebateBruto != null ? compactCurrency(rebateBruto) : undefined,
    source: "desde Punto Ticket",
    extra: (
      // Compacto a propósito: es la tarjeta más alta y fija el alto de su fila.
      // El cargo con IVA queda en el title (hover) para no sumar otra línea.
      <div className="flex flex-col gap-0.5">
        {eventoId ? (
          <RebatePctEditor eventoId={eventoId} porcentaje={pct} />
        ) : (
          <span className="font-sans text-xs font-medium text-[#333333]">
            {pct}% del cargo por servicio
          </span>
        )}
        {cargoBruto != null && (
          <span
            className="font-sans text-xs text-[#999999]"
            title={`Cargo por servicio ${formatCurrency(netoDe(cargoBruto))} neto · ${formatCurrency(cargoBruto)} con IVA`}
          >
            de {compactCurrency(netoDe(cargoBruto))} neto
            {paseCargoBruto != null && paseCargoBruto > 0
              ? ` · ${compactCurrency(netoDe(paseCargoBruto))} del pase`
              : ""}
          </span>
        )}
      </div>
    ),
  };

  const paseMetric: Metric | null = pase
    ? {
        ...brutoMetric(
          "Pase de temporada",
          paseBruto,
          `desde Punto Ticket · ${pase.pases.map((p) => p.paseId).join(" + ")}`,
        ),
        extra: (
          <div className="flex flex-col gap-1">
            {pase.pases.map((p) => (
              <span key={p.paseId} className="font-sans text-xs text-[#999999]">
                1/{p.fechas} de {compactCurrency(p.ventaBrutaTotal)} con IVA
                {p.pasesVendidos != null
                  ? ` · ${formatNumber(p.pasesVendidos)} pases`
                  : ""}
              </span>
            ))}
          </div>
        ),
      }
    : null;

  // En un evento anterior a la carga del ONEPAGER, una fuente sin filas es
  // "Sin carga" (no sabemos si fue $0).
  const sinFilas = (detalle: IngresoDetalleRow[]) => onepagerSinCarga && detalle.length === 0;
  const mesasVipMetric = onepagerMetric("Mesas VIP", mesasVipNetoEsc, mesasVipBrutoEsc, "desde ONEPAGER", mesasVipDetalle, sinFilas(mesasVipDetalle));

  // Grupo Tickets: el pase de temporada aparece solo en los eventos que cubre.
  const grupoTickets: Metric[] = [
    brutoMetric("Venta tickets", tBruto, "desde Punto Ticket"),
    ...(paseMetric ? [paseMetric] : []),
    mesasVipMetric,
    rebateMetric,
  ];
  const grupoMarcas: Metric[] = [
    onepagerMetric("Fee", marcaNeto, marcaBruto, "desde ONEPAGER", marcaDetalle, sinFilas(marcaDetalle)),
    onepagerMetric("Medios", mediosNetoEsc, mediosBrutoEsc, "desde ONEPAGER", mediosDetalle, sinFilas(mediosDetalle)),
    onepagerMetric("Producto", productoNetoEsc, productoBrutoEsc, "desde ONEPAGER", productoDetalle, sinFilas(productoDetalle)),
    // Canje: facturas de Unabase con ítem CANJE (neto y bruto exactos del documento).
    ...(canje && canjeNeto != null && canjeBruto != null
      ? [
          {
            label: "Canje",
            neto: compactCurrency(canjeNeto),
            netoExacto: formatCurrency(canjeNeto),
            iva: compactCurrency(canjeBruto - canjeNeto),
            total: compactCurrency(canjeBruto),
            source: `desde Unabase · ${canje.docs.length === 1 ? "factura" : "facturas"} ${canje.docs.map((d) => d.folio).join(", ")}`,
            detalle: canje.docs.map((d) => ({
              cliente: `${d.cliente} · F ${d.folio}`,
              monto: scale(d.neto) ?? 0,
            })),
          } satisfies Metric,
        ]
      : []),
  ];
  const marcasDetalle = canje ? "Fee, medios, producto y canje" : "Fee, medios y producto";
  // Con canje, Marcas ocupa su propia fila de 4 y FF&BB baja a una fila completa.
  const marcasFilaCompleta = grupoMarcas.length === 4;
  const ffbbMetric: Metric = {
    ...brutoMetric("Venta FF&BB", fBruto, "desde OnFire"),
    extra:
      comidaNeto != null && fBruto != null ? (
        <FfbbSplitDetalle bebidasNeto={netoDe(fBruto) - comidaNeto} comidaNeto={comidaNeto} />
      ) : undefined,
  };

  const fuentesSinCarga = [mesasVipMetric, ...grupoMarcas]
    .filter((m) => m.sinCarga)
    .map((m) => NOMBRE_FUENTE[m.label] ?? m.label);
  const formula =
    fuentesSinCarga.length > 0
      ? `Sin ${listaY(fuentesSinCarga)}: la temporada no está cargada en ONEPAGER`
      : "Tickets + Marcas + FF&BB";
  const ticketsDetalle = `Venta${pase ? ", pase" : ""}, mesas VIP y rebate`;

  return (
    <section data-pdf-section className="flex flex-col gap-4">
      <header className="flex flex-col gap-3">
        <span className="inline-flex w-fit self-center items-center gap-2 rounded-full bg-[#9F99F8] px-4 py-1.5 font-sans text-sm font-semibold uppercase tracking-wide text-white">
          <span className="inline-block h-2 w-2 rounded-full bg-white" />
          Inputs externos
        </span>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="font-display text-xl font-bold tracking-tight text-[#333333]">
              {evento.nombreGlovox?.trim() || "Evento"}
            </h2>
            {evento.totalAsistentes != null && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-2.5 py-1 font-sans text-xs font-medium text-[#333333]">
                <Users className="h-3.5 w-3.5 text-[#9F99F8]" />
                {formatNumber(evento.totalAsistentes)} asistentes
              </span>
            )}
            {evento.categoriaEvento?.trim() && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-2.5 py-1 font-sans text-xs font-medium text-[#333333]">
                <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#9F99F8]" />
                {evento.categoriaEvento}
              </span>
            )}
            <span className="font-sans text-xs text-[#666666]">
              Cifras grandes netas (sin IVA); debajo, su IVA y el total con IVA
            </span>
          </div>
          {hasAsistentes && (
            <label className="flex flex-col gap-1" data-no-print="true">
              <span className="font-sans text-xs text-[#666666]">Valores</span>
              <div
                role="group"
                aria-label="Total o percápita"
                className="inline-flex rounded-lg border border-[#E5E5E5] bg-white p-0.5"
              >
                {VALOR_MODE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={valorMode === opt.value}
                    onClick={() => setValorMode(opt.value)}
                    className={`rounded-md px-3 py-1.5 font-sans text-xs font-medium transition-colors ${
                      valorMode === opt.value
                        ? "bg-[#F0EFFE] text-[#9F99F8]"
                        : "text-[#666666] hover:text-[#333333]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </label>
          )}
        </div>
      </header>

      {/* Ingresos en 3 grupos a la izquierda → confluyen al total, a la derecha.
          Arriba Tickets (4 columnas con pase, 3 sin él); abajo Marcas (3) + FF&BB (1),
          sobre la misma grilla de 4 columnas para que las tarjetas queden alineadas. */}
      <div
        data-pdf-grid="side-by-side"
        className="grid grid-cols-1 gap-6 lg:grid-cols-4"
      >
        <div className="flex flex-col gap-8 lg:col-span-3">
          <div className="flex flex-col gap-4">
            <GrupoHeader
              nombre="Tickets"
              detalle={ticketsDetalle}
              neto={ticketsGrupoNeto}
              totalNeto={totalNeto}
            />
            <div
              data-pdf-grid={grupoTickets.length === 4 ? "kpis-4" : "kpis-3"}
              className={`grid grid-cols-1 gap-6 sm:grid-cols-2 ${
                grupoTickets.length === 4 ? "lg:grid-cols-4" : "lg:grid-cols-3"
              }`}
            >
              {grupoTickets.map((m) => (
                <MetricCard key={m.label} m={m} puedeEditarOnepager={puedeEditarOnepager} />
              ))}
            </div>
          </div>
          {marcasFilaCompleta ? (
            <>
              <div className="flex flex-col gap-4">
                <GrupoHeader
                  nombre="Marcas"
                  detalle={marcasDetalle}
                  neto={marcasGrupoNeto}
                  totalNeto={totalNeto}
                />
                <div
                  data-pdf-grid="kpis-4"
                  className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
                >
                  {grupoMarcas.map((m) => (
                    <MetricCard key={m.label} m={m} puedeEditarOnepager={puedeEditarOnepager} />
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-4">
                <GrupoHeader
                  nombre="FF&BB"
                  detalle="Bebidas y comida"
                  neto={ffbbGrupoNeto}
                  totalNeto={totalNeto}
                />
                <FfbbWideCard
                  m={ffbbMetric}
                  split={
                    comidaNeto != null && fBruto != null ? (
                      <FfbbSplitDetalle
                        bebidasNeto={netoDe(fBruto) - comidaNeto}
                        comidaNeto={comidaNeto}
                      />
                    ) : null
                  }
                />
              </div>
            </>
          ) : (
            <div data-pdf-grid="grupos-3-1" className="grid grid-cols-1 gap-6 lg:grid-cols-4">
              <div className="flex flex-col gap-4 lg:col-span-3">
                <GrupoHeader
                  nombre="Marcas"
                  detalle={marcasDetalle}
                  neto={marcasGrupoNeto}
                  totalNeto={totalNeto}
                />
                <div data-pdf-grid="kpis-3" className="grid flex-1 grid-cols-1 gap-6 sm:grid-cols-3">
                  {grupoMarcas.map((m) => (
                    <MetricCard key={m.label} m={m} puedeEditarOnepager={puedeEditarOnepager} />
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-4">
                <GrupoHeader
                  nombre="FF&BB"
                  detalle="Bebidas y comida"
                  neto={ffbbGrupoNeto}
                  totalNeto={totalNeto}
                />
                <div className="flex flex-1 flex-col">
                  <MetricCard m={ffbbMetric} puedeEditarOnepager={puedeEditarOnepager} />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Spotlight KPI (docs/STYLE_DASHBOARD.md): única card con relleno de
            marca sólido en esta vista, para que el total destaque del resto. */}
        <article className="flex h-full flex-col justify-center rounded-xl bg-[#9F99F8] p-8 lg:col-span-1">
          <p className="font-sans text-xs text-white/80">Total ingresos netos</p>
          <p className="mt-2 font-display text-5xl font-bold leading-none tracking-tight text-white">
            {compactCurrency(totalNeto)}
          </p>
          <p className="mt-2 font-sans text-base tabular-nums text-white/90">
            {formatCurrency(totalNeto)}
          </p>
          <p className="mt-4 font-sans text-sm text-white/80">
            IVA {compactCurrency(totalBruto - totalNeto)}
            {"  ·  "}
            Con IVA {compactCurrency(totalBruto)}
          </p>
          <p className="mt-4 font-sans text-xs text-white/80">{formula}</p>
          {totalNeto > 0 && (
            <div className="mt-6 border-t border-white/20 pt-6">
              <p className="mb-3 font-sans text-xs text-white/80">
                Distribución por grupo
              </p>
              <TotalIngresosDonut slices={donutSlices} />
            </div>
          )}
        </article>
      </div>
    </section>
  );
}
