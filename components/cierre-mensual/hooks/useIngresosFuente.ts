"use client";

import { useEffect, useRef, useState } from "react";
import type { IngresosFuenteEvento } from "@/lib/queries/ingresosFuente";

interface IngresosFuenteResult {
  porEvento: Map<string, IngresosFuenteEvento>;
  loading: boolean;
  error: string | null;
}

/**
 * Recaudación por fuente por EventoID (clave en mayúsculas). Se pide recién la
 * primera vez que `enabled` es true (al desplegar el Ingreso) y no se repite.
 */
export function useIngresosFuente(enabled: boolean): IngresosFuenteResult {
  const [porEvento, setPorEvento] = useState<Map<string, IngresosFuenteEvento>>(() => new Map());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pedido = useRef(false);

  useEffect(() => {
    if (!enabled || pedido.current) return;
    pedido.current = true;
    let terminado = false;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch("/api/cierre-mensual/ingresos-fuente", { cache: "no-store" });
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(body.error || `Request failed with ${res.status}`);
        }
        const rows = (await res.json()) as IngresosFuenteEvento[];
        if (!cancelled) {
          setPorEvento(new Map(rows.map((r) => [r.eventoId.trim().toUpperCase(), r])));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Error cargando ingresos por fuente");
        }
      } finally {
        terminado = true;
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      // Desmontado antes de terminar (o doble efecto de desarrollo): permitir
      // que el próximo montaje vuelva a pedir.
      if (!terminado) pedido.current = false;
    };
  }, [enabled]);

  return { porEvento, loading, error };
}
