"use client";

import { useMemo, useState } from "react";
import StandardMultiFilter from "@/components/filters/StandardMultiFilter";
import FilterConflictNotice from "@/components/filters/FilterConflictNotice";
import {
  disponibles,
  enConflicto,
  filtrar,
  opcionesVisibles,
  type Faceta,
} from "@/lib/filters/facetas";
import type { DetalleGastoRow } from "@/lib/unabase/types";
import { formatCurrency, formatNumber } from "@/lib/unabase/formatting";
import { SortableTh, useSortable } from "@/components/cierre-negocio/sortable";

interface Props {
  gastos: DetalleGastoRow[];
}

const INITIAL_LIMIT = 50;

type FiltroKey = "proveedor" | "categoria" | "subcategoria";

const FILTRO_LABEL: Record<FiltroKey, string> = {
  proveedor: "Proveedor",
  categoria: "Categoría",
  subcategoria: "Subcategoría",
};

// Categoría → Subcategoría es jerarquía de un solo sentido: elegir una
// subcategoría no le esconde opciones a Categoría.
const FACETAS: Faceta<DetalleGastoRow>[] = [
  { key: "proveedor", valores: (g) => (g.proveedor ?? "").trim() },
  { key: "categoria", valores: (g) => (g.item_categoria ?? "").trim(), ignora: ["subcategoria"] },
  { key: "subcategoria", valores: (g) => (g.item_sub_categoria ?? "").trim() },
];

function valoresUnicos(gastos: DetalleGastoRow[], key: FiltroKey): string[] {
  const faceta = FACETAS.find((f) => f.key === key)!;
  const set = new Set<string>();
  for (const g of gastos) {
    const v = faceta.valores(g);
    if (typeof v === "string" && v) set.add(v);
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b, "es"));
}

function formatFecha(fecha: string | null | undefined): string {
  if (!fecha) return "—";
  const m = String(fecha).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return String(fecha);
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export default function GastosDocumentsTable({ gastos }: Props) {
  const [showAll, setShowAll] = useState(false);
  const [seleccion, setSeleccion] = useState<Record<FiltroKey, Set<string>>>({
    proveedor: new Set(),
    categoria: new Set(),
    subcategoria: new Set(),
  });

  function setFiltro(key: FiltroKey, next: Set<string>) {
    setSeleccion((prev) => ({ ...prev, [key]: next }));
  }

  const sorted = useMemo(() => {
    return [...gastos].sort((a, b) => {
      const da = String(a.fecha ?? "");
      const db = String(b.fecha ?? "");
      if (da !== db) return db.localeCompare(da);
      return String(b.folio ?? "").localeCompare(String(a.folio ?? ""));
    });
  }, [gastos]);

  const todas = useMemo(
    () => ({
      proveedor: valoresUnicos(gastos, "proveedor"),
      categoria: valoresUnicos(gastos, "categoria"),
      subcategoria: valoresUnicos(gastos, "subcategoria"),
    }),
    [gastos],
  );

  const disp = useMemo(() => disponibles(gastos, FACETAS, seleccion), [gastos, seleccion]);

  const filtered = useMemo(() => filtrar(sorted, FACETAS, seleccion), [sorted, seleccion]);

  // Con categoría o subcategoría elegida, la columna muestra la subcategoría
  // (y ordena por ella).
  const categoriaSeleccionada = seleccion.categoria.size > 0 || seleccion.subcategoria.size > 0;
  const { sorted: visibles, sort, toggle } = useSortable(filtered, {
    folio: (g: DetalleGastoRow) => g.folio || null,
    doc: (g: DetalleGastoRow) => g.doc || null,
    fecha: (g: DetalleGastoRow) => g.fecha ?? null,
    proveedor: (g: DetalleGastoRow) => g.proveedor || null,
    categoria: (g: DetalleGastoRow) =>
      (categoriaSeleccionada ? g.item_sub_categoria : g.item_categoria) || null,
    item: (g: DetalleGastoRow) => g.item_nombre || null,
    monto: (g: DetalleGastoRow) => Number(g.costoempresa ?? 0),
    estado: (g: DetalleGastoRow) => g.estado || null,
  });

  const conflictos = useMemo(
    () =>
      enConflicto(gastos, FACETAS, seleccion).map((key) => ({
        key,
        label: FILTRO_LABEL[key as FiltroKey].toLowerCase(),
      })),
    [gastos, seleccion],
  );

  const totalMonto = useMemo(
    () => filtered.reduce((sum, g) => sum + Number(g.costoempresa ?? 0), 0),
    [filtered],
  );

  if (sorted.length === 0) {
    return (
      <article className="rounded-lg border border-[#E5E5E5] bg-white p-6">
        <h3 className="font-display text-base font-bold tracking-tight text-[#333333]">
          Documentos de gasto
        </h3>
        <p className="mt-2 font-sans text-sm text-[#999999]">
          Este negocio aún no tiene gastos documentados.
        </p>
      </article>
    );
  }

  const hiddenCount = showAll ? 0 : Math.max(0, filtered.length - INITIAL_LIMIT);
  const isFiltered = Object.values(seleccion).some((s) => s.size > 0);

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-[#E5E5E5] bg-white p-6">
      <header className="flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-bold tracking-tight text-[#333333]">
          Documentos de gasto
        </h3>
        <span className="font-sans text-xs text-[#666666]">
          {isFiltered
            ? `${formatNumber(filtered.length)} de ${formatNumber(sorted.length)} documentos`
            : `${formatNumber(sorted.length)} documento${sorted.length === 1 ? "" : "s"}`}
        </span>
      </header>

      <div className="flex flex-wrap items-center gap-4" data-no-print="true">
        {(["proveedor", "categoria", "subcategoria"] as const).map((key) => (
          <StandardMultiFilter
            key={key}
            label={FILTRO_LABEL[key]}
            selected={seleccion[key]}
            onChange={(next) => setFiltro(key, next)}
            options={opcionesVisibles(todas[key], disp[key], seleccion[key]).map((v) => ({
              value: v,
              label: v,
            }))}
            available={disp[key]}
            allLabel={key === "proveedor" ? "Todos" : "Todas"}
            searchPlaceholder={`Buscar ${FILTRO_LABEL[key].toLowerCase()}...`}
          />
        ))}
        {isFiltered && (
          <button
            type="button"
            onClick={() =>
              setSeleccion({ proveedor: new Set(), categoria: new Set(), subcategoria: new Set() })
            }
            className="font-sans text-xs text-[#666666] transition-colors hover:text-[#333333]"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {conflictos.length > 0 && (
        <div data-no-print="true">
          <FilterConflictNotice
            conflicts={conflictos}
            onClear={(key) => setFiltro(key as FiltroKey, new Set())}
          />
        </div>
      )}

      <div
        className="max-h-[480px] overflow-auto print:max-h-none print:overflow-visible"
        data-pdf-table-wrap
      >
        <table className="w-full min-w-[960px] border-collapse">
          <thead>
            <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA] text-left font-sans text-xs uppercase tracking-wide text-[#666666]">
              <SortableTh label="Folio" sortKey="folio" sort={sort} onSort={toggle} className={TH} />
              <SortableTh label="Doc" sortKey="doc" sort={sort} onSort={toggle} className={TH} />
              <SortableTh label="Fecha" sortKey="fecha" sort={sort} onSort={toggle} className={TH} />
              <SortableTh label="Proveedor" sortKey="proveedor" sort={sort} onSort={toggle} className={TH} />
              <SortableTh
                label={categoriaSeleccionada ? "Subcategoría" : "Categoría"}
                sortKey="categoria"
                sort={sort}
                onSort={toggle}
                className={TH}
              />
              <SortableTh label="Item" sortKey="item" sort={sort} onSort={toggle} className={TH} />
              <SortableTh label="Monto neto" sortKey="monto" sort={sort} onSort={toggle} align="right" className={TH} />
              <SortableTh label="Estado" sortKey="estado" sort={sort} onSort={toggle} className={TH} />
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center font-sans text-sm text-[#999999]">
                  Sin documentos para los filtros seleccionados.
                </td>
              </tr>
            )}
            {visibles.map((g, idx) => {
              const isOverflow = !showAll && idx >= INITIAL_LIMIT;
              return (
                <tr
                  key={`${g.id}-${g.folio}-${idx}`}
                  {...(isOverflow ? { "data-pdf-overflow-row": "true" } : {})}
                  className={`border-b border-[#F0F0F0] transition-colors hover:bg-[#FAFAFA] ${
                    isOverflow ? "hidden print:table-row" : ""
                  }`}
                >
                  <Td className="font-medium text-[#333333]">{g.folio || "—"}</Td>
                  <Td className="text-[#666666]">{g.doc || "—"}</Td>
                  <Td className="text-[#666666]">{formatFecha(g.fecha)}</Td>
                  <Td className="text-[#333333]">
                    <span className="block max-w-[220px] truncate" title={g.proveedor}>
                      {g.proveedor || "Sin proveedor"}
                    </span>
                  </Td>
                  <Td>
                    {(() => {
                      const valor = categoriaSeleccionada ? g.item_sub_categoria : g.item_categoria;
                      return valor ? (
                        <span className="inline-flex items-center rounded-full border border-[#E5E5E5] bg-white px-2 py-0.5 font-sans text-xs text-[#666666]">
                          {valor}
                        </span>
                      ) : (
                        <span className="text-[#999999]">—</span>
                      );
                    })()}
                  </Td>
                  <Td className="text-[#666666]">
                    <span className="block max-w-[200px] truncate" title={g.item_nombre}>
                      {g.item_nombre || "—"}
                    </span>
                  </Td>
                  <TdRight className="tabular-nums text-[#333333]">
                    {formatCurrency(g.costoempresa)}
                  </TdRight>
                  <Td className="text-[#666666]">{g.estado || "—"}</Td>
                </tr>
              );
            })}
          </tbody>
          {filtered.length > 0 && (
            <tfoot>
              <tr className="font-sans text-sm">
                <TdFoot colSpan={6} className="font-medium text-[#333333]">
                  Total {isFiltered ? "filtrado" : ""}
                </TdFoot>
                <TdFootRight className="font-medium tabular-nums text-[#333333]">
                  {formatCurrency(totalMonto)}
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

const TH = "sticky top-0 z-10 bg-[#FAFAFA] px-4 py-3 font-medium";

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
