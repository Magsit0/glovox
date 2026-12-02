"use client";

import { useMemo, useState } from "react";
import StandardMultiFilter from "@/components/filters/StandardMultiFilter";
import type { VentaNegocioRow } from "@/lib/unabase/types";
import { formatCurrency, formatNumber } from "@/lib/unabase/formatting";
import { SortableTh, useSortable } from "@/components/cierre-negocio/sortable";

interface Props {
  ventas: VentaNegocioRow[];
}

const INITIAL_LIMIT = 50;

const netoDe = (v: VentaNegocioRow) =>
  Number(v.monto_neto_atribuible ?? 0) + Number(v.monto_exento_atribuible ?? 0);

type SortKey = "folio" | "tipo" | "fecha" | "cliente" | "items" | "neto" | "iva" | "total" | "estado";

const SORT_GETTERS: Record<SortKey, (v: VentaNegocioRow) => string | number | null> = {
  folio: (v) => v.folio || null,
  tipo: (v) => v.tipo_documento_abrev || null,
  fecha: (v) => v.fecha_emision ?? null,
  cliente: (v) => v.cliente || null,
  items: (v) => (Array.isArray(v.items_descripciones) ? v.items_descripciones.join(", ") : null),
  neto: netoDe,
  iva: (v) => Number(v.monto_iva_atribuible ?? 0),
  total: (v) => Number(v.monto_total_atribuible ?? 0),
  estado: (v) => v.estado || null,
};

const TH = "sticky top-0 z-10 bg-[#FAFAFA] px-4 py-3 font-medium";

function formatFecha(fecha: string | null | undefined): string {
  if (!fecha) return "—";
  const m = String(fecha).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(fecha);
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export default function VentasDocumentsTable({ ventas }: Props) {
  const [showAll, setShowAll] = useState(false);
  const [clienteFilter, setClienteFilter] = useState<Set<string>>(new Set());
  const [descFilter, setDescFilter] = useState<Set<string>>(new Set());

  const sorted = useMemo(() => {
    return [...ventas].sort((a, b) => {
      const da = String(a.fecha_emision ?? "");
      const db = String(b.fecha_emision ?? "");
      if (da !== db) return db.localeCompare(da);
      return String(b.folio ?? "").localeCompare(String(a.folio ?? ""));
    });
  }, [ventas]);

  const clientes = useMemo(() => {
    const set = new Set<string>();
    for (const v of ventas) {
      const c = (v.cliente ?? "").trim();
      if (c) set.add(c);
    }
    return Array.from(set).sort();
  }, [ventas]);

  const descripciones = useMemo(() => {
    const set = new Set<string>();
    for (const v of ventas) {
      const ds = Array.isArray(v.items_descripciones) ? v.items_descripciones : [];
      for (const d of ds) {
        const t = String(d).trim();
        if (t) set.add(t);
      }
    }
    return Array.from(set).sort();
  }, [ventas]);

  const filtered = useMemo(() => {
    return sorted.filter((v) => {
      if (clienteFilter.size > 0 && !clienteFilter.has((v.cliente ?? "").trim())) {
        return false;
      }
      if (descFilter.size > 0) {
        const ds = Array.isArray(v.items_descripciones)
          ? v.items_descripciones.map((d) => String(d).trim())
          : [];
        if (!ds.some((d) => descFilter.has(d))) return false;
      }
      return true;
    });
  }, [sorted, clienteFilter, descFilter]);

  const { sorted: visibles, sort, toggle } = useSortable(filtered, SORT_GETTERS);

  // Totales sobre TODOS los documentos filtrados (no solo la página visible):
  // la paginación ("Mostrar N más") es solo de despliegue, no debe achicar el total.
  // Neto = afecto + exento (ver nota en el render de cada fila) — así Neto + IVA = Total.
  // Va antes del early return: los hooks deben correr en el mismo orden siempre.
  const totales = useMemo(() => {
    let neto = 0;
    let iva = 0;
    let total = 0;
    for (const v of filtered) {
      neto += Number(v.monto_neto_atribuible ?? 0) + Number(v.monto_exento_atribuible ?? 0);
      iva += Number(v.monto_iva_atribuible ?? 0);
      total += Number(v.monto_total_atribuible ?? 0);
    }
    return { neto, iva, total };
  }, [filtered]);

  if (sorted.length === 0) {
    return (
      <article className="rounded-lg border border-[#E5E5E5] bg-white p-6">
        <h3 className="font-display text-base font-bold tracking-tight text-[#333333]">
          Documentos facturados
        </h3>
        <p className="mt-2 font-sans text-sm text-[#999999]">
          Este negocio aún no tiene documentos de venta atribuidos.
        </p>
      </article>
    );
  }

  const hiddenCount = showAll ? 0 : Math.max(0, filtered.length - INITIAL_LIMIT);
  const isFiltered = clienteFilter.size > 0 || descFilter.size > 0;

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-[#E5E5E5] bg-white p-6">
      <header className="flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-bold tracking-tight text-[#333333]">
          Documentos facturados
        </h3>
        <span className="font-sans text-xs text-[#666666]">
          {isFiltered
            ? `${formatNumber(filtered.length)} de ${formatNumber(sorted.length)} documentos`
            : `${formatNumber(sorted.length)} documento${sorted.length === 1 ? "" : "s"}`}
        </span>
      </header>

      <div className="flex flex-wrap items-center gap-4" data-no-print="true">
        <StandardMultiFilter
          label="Cliente"
          selected={clienteFilter}
          onChange={setClienteFilter}
          options={clientes.map((c) => ({ value: c, label: c }))}
          allLabel="Todos"
          searchPlaceholder="Buscar cliente..."
        />
        <StandardMultiFilter
          label="Ítem"
          selected={descFilter}
          onChange={setDescFilter}
          options={descripciones.map((d) => ({ value: d, label: d }))}
          allLabel="Todos"
          searchPlaceholder="Buscar ítem..."
        />
        {isFiltered && (
          <button
            type="button"
            onClick={() => {
              setClienteFilter(new Set());
              setDescFilter(new Set());
            }}
            className="font-sans text-xs text-[#666666] transition-colors hover:text-[#333333]"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      <div
        className="max-h-[480px] overflow-auto print:max-h-none print:overflow-visible"
        data-pdf-table-wrap
      >
        <table className="w-full min-w-[960px] border-collapse">
          <thead>
            <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA] text-left font-sans text-xs uppercase tracking-wide text-[#666666]">
              <SortableTh label="Folio" sortKey="folio" sort={sort} onSort={toggle} className={TH} />
              <SortableTh label="Tipo" sortKey="tipo" sort={sort} onSort={toggle} className={TH} />
              <SortableTh label="Fecha" sortKey="fecha" sort={sort} onSort={toggle} className={TH} />
              <SortableTh label="Cliente" sortKey="cliente" sort={sort} onSort={toggle} className={TH} />
              <SortableTh label="Ítems" sortKey="items" sort={sort} onSort={toggle} className={TH} />
              <SortableTh label="Neto" sortKey="neto" sort={sort} onSort={toggle} align="right" className={TH} />
              <SortableTh label="IVA" sortKey="iva" sort={sort} onSort={toggle} align="right" className={TH} />
              <SortableTh label="Total con IVA" sortKey="total" sort={sort} onSort={toggle} align="right" className={TH} />
              <SortableTh label="Estado" sortKey="estado" sort={sort} onSort={toggle} className={TH} />
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center font-sans text-sm text-[#999999]">
                  Sin documentos para los filtros seleccionados.
                </td>
              </tr>
            )}
            {visibles.map((v, idx) => {
              const isOverflow = !showAll && idx >= INITIAL_LIMIT;
              const docDescripciones = Array.isArray(v.items_descripciones)
                ? v.items_descripciones
                : [];
              // Neto = afecto + exento (igual que aggregateVentas/venta_neta_documentada).
              // Documentos 100% exentos (ej. COMPROBANTE) tienen monto_neto_atribuible=0
              // pero sí venta — sin sumar el exento, Neto+IVA no calza contra el Total.
              const neto = netoDe(v);
              return (
                <tr
                  key={`${v.id_documento}-${v.folio}-${idx}`}
                  {...(isOverflow ? { "data-pdf-overflow-row": "true" } : {})}
                  className={`border-b border-[#F0F0F0] transition-colors hover:bg-[#FAFAFA] ${
                    isOverflow ? "hidden print:table-row" : ""
                  }`}
                >
                  <Td className="font-medium text-[#333333]">{v.folio || "—"}</Td>
                  <Td className="text-[#666666]">{v.tipo_documento_abrev || "—"}</Td>
                  <Td className="text-[#666666]">{formatFecha(v.fecha_emision)}</Td>
                  <Td className="text-[#333333]">
                    <span className="block max-w-[240px] truncate" title={v.cliente}>
                      {v.cliente || "Sin cliente"}
                    </span>
                  </Td>
                  <Td>
                    {docDescripciones.length > 0 ? (
                      <span className="flex flex-wrap gap-1">
                        {docDescripciones.map((d, i) => (
                          <span
                            key={`${d}-${i}`}
                            className="inline-flex items-center rounded-full border border-[#E5E5E5] bg-white px-2 py-0.5 font-sans text-xs text-[#666666]"
                          >
                            {d}
                          </span>
                        ))}
                      </span>
                    ) : (
                      <span className="text-[#999999]">—</span>
                    )}
                  </Td>
                  <TdRight className="tabular-nums text-[#333333]">
                    {formatCurrency(neto)}
                  </TdRight>
                  <TdRight className="tabular-nums text-[#666666]">
                    {formatCurrency(v.monto_iva_atribuible)}
                  </TdRight>
                  <TdRight className="tabular-nums text-[#333333]">
                    {formatCurrency(v.monto_total_atribuible)}
                  </TdRight>
                  <Td className="text-[#666666]">{v.estado || "—"}</Td>
                </tr>
              );
            })}
          </tbody>
          {filtered.length > 0 && (
            <tfoot>
              <tr className="font-sans text-sm">
                <TdFoot colSpan={5} className="font-medium text-[#333333]">
                  Total {isFiltered ? "filtrado" : ""}
                </TdFoot>
                <TdFootRight className="font-medium tabular-nums text-[#333333]">
                  {formatCurrency(totales.neto)}
                </TdFootRight>
                <TdFootRight className="font-medium tabular-nums text-[#666666]">
                  {formatCurrency(totales.iva)}
                </TdFootRight>
                <TdFootRight className="font-medium tabular-nums text-[#333333]">
                  {formatCurrency(totales.total)}
                </TdFootRight>
                <TdFoot />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          data-no-print="true"
          className="self-start rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 font-sans text-xs font-medium text-[#333333] transition-colors hover:bg-[#FAFAFA]"
        >
          Mostrar {formatNumber(hiddenCount)} más
        </button>
      )}
    </article>
  );
}

function TdFoot({
  children,
  className = "",
  colSpan,
}: {
  children?: React.ReactNode;
  className?: string;
  colSpan?: number;
}) {
  return (
    <td
      colSpan={colSpan}
      className={`sticky bottom-0 z-10 border-t border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 font-sans text-sm ${className}`}
    >
      {children}
    </td>
  );
}

function TdFootRight({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td
      className={`sticky bottom-0 z-10 border-t border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 text-right font-sans text-sm ${className}`}
    >
      {children}
    </td>
  );
}

function Td({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <td className={`px-4 py-3 font-sans text-sm ${className}`}>{children}</td>;
}

function TdRight({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td className={`px-4 py-3 text-right font-sans text-sm ${className}`}>{children}</td>
  );
}
