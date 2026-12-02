"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";

export type SortDir = "asc" | "desc";
export interface SortState<K extends string> {
  key: K;
  dir: SortDir;
}

type SortValue = string | number | null | undefined;

function asNumber(v: SortValue): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string" && v.trim() !== "" && /^-?\d+(\.\d+)?$/.test(v.trim())) return Number(v);
  return null;
}

function isEmpty(v: SortValue): boolean {
  return v === null || v === undefined || (typeof v === "string" && v.trim() === "");
}

/** Vacíos siempre al final, en cualquier dirección. Texto con orden natural ("S/N", "3436"). */
export function compareSortValues(a: SortValue, b: SortValue, dir: SortDir): number {
  const ea = isEmpty(a);
  const eb = isEmpty(b);
  if (ea || eb) return ea === eb ? 0 : ea ? 1 : -1;
  const na = asNumber(a);
  const nb = asNumber(b);
  const base =
    na !== null && nb !== null
      ? na - nb
      : String(a).trim().localeCompare(String(b).trim(), "es", { numeric: true, sensitivity: "base" });
  return dir === "asc" ? base : -base;
}

/**
 * Orden por columna elegido por el usuario. Mientras no haga clic, las filas
 * quedan en el orden en que llegan (el orden por defecto de cada tabla).
 * Primer clic: números y fechas de mayor a menor, texto A→Z; segundo clic invierte.
 */
export function useSortable<T, K extends string>(
  rows: T[],
  getters: Record<K, (row: T) => SortValue>,
) {
  const [sort, setSort] = useState<SortState<K> | null>(null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const get = getters[sort.key];
    // Orden estable: ante empate conserva el orden por defecto.
    return rows
      .map((row, i) => ({ row, i }))
      .sort((x, y) => compareSortValues(get(x.row), get(y.row), sort.dir) || x.i - y.i)
      .map((x) => x.row);
    // `getters` se declara en cada render; el orden solo depende de rows y sort.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, sort]);

  function toggle(key: K) {
    setSort((prev) => {
      if (prev?.key === key) return { key, dir: prev.dir === "asc" ? "desc" : "asc" };
      const muestra = rows.map((r) => getters[key](r)).find((v) => !isEmpty(v));
      const numerica = asNumber(muestra) !== null || /^\d{4}-\d{2}-\d{2}/.test(String(muestra ?? ""));
      return { key, dir: numerica ? "desc" : "asc" };
    });
  }

  return { sorted, sort, toggle };
}

/** Encabezado clickeable. `className` lleva el sticky/fondo de cada tabla. */
export function SortableTh<K extends string>({
  label,
  sortKey,
  sort,
  onSort,
  align = "left",
  className = "",
}: {
  label: React.ReactNode;
  sortKey: K;
  sort: SortState<K> | null;
  onSort: (key: K) => void;
  align?: "left" | "right";
  className?: string;
}) {
  const active = sort?.key === sortKey;
  const Icon = !active ? ArrowUpDown : sort!.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : "none"}
      className={`${align === "right" ? "text-right" : "text-left"} ${className}`}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={`inline-flex cursor-pointer items-center gap-1 transition-colors hover:text-[#333333] ${
          align === "right" ? "flex-row-reverse" : ""
        } ${active ? "text-[#333333]" : ""}`}
      >
        <span>{label}</span>
        <Icon
          aria-hidden="true"
          className={`h-3 w-3 shrink-0 print:hidden ${active ? "text-[#333333]" : "text-[#999999]"}`}
        />
      </button>
    </th>
  );
}
