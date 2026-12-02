"use client";

import { useEffect, useMemo, useState } from "react";
import {
  aggregateBusinesses,
  normalizeExpenseRows,
} from "@/lib/unabase/normalization";
import type { CategoriaViewMode } from "@/lib/unabase/cierreNegocio";
import type { BusinessRow, ExpenseRow, RawRow } from "@/lib/unabase/types";

interface DashboardDataResult {
  businessRows: BusinessRow[];
  expenseRows: ExpenseRow[];
  loading: boolean;
  error: string | null;
}

// Montos siempre netos (sin IVA).
async function fetchRaw(): Promise<RawRow[]> {
  const res = await fetch("/api/cierre-mensual/data", { cache: "no-store" });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(body.error || `Request failed with ${res.status}`);
  }
  return (await res.json()) as RawRow[];
}

export function useDashboardData(
  catalogo: CategoriaViewMode = "original",
): DashboardDataResult {
  // Se retiene el RAW y la agrupación se deriva por modo (Oficial/Original):
  // cambiar el toggle re-agrupa en memoria, sin refetch.
  const [rawRows, setRawRows] = useState<RawRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setError(null);
        const raw = await fetchRaw();
        if (cancelled) return;
        setRawRows(raw);
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Error cargando datos");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const businessRows = useMemo(
    () => aggregateBusinesses(rawRows, catalogo),
    [rawRows, catalogo],
  );
  const expenseRows = useMemo(
    () => normalizeExpenseRows(rawRows, catalogo),
    [rawRows, catalogo],
  );

  return { businessRows, expenseRows, loading, error };
}
