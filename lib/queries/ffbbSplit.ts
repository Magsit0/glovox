import { query } from "@/lib/bigquery";

/**
 * Venta FF&BB de un evento separada en comida y bebidas, desde OnFire.
 *
 * onfire.soldItems trae la categoría de cada producto. Comida = categoría
 * COMIDA; todo lo demás (tragos, promos, bebidas, cervezas, vasos, cargo
 * ON-FIRE…) cuenta como bebidas. Montos brutos (IVA incluido), igual que
 * cierreEventos.TotalVentaFFBB, que es la suma de SubTotal de esta misma tabla.
 */

const P = process.env.BIGQUERY_PROJECT_ID;
const SOLD_ITEMS = `\`${P}.onfire.soldItems\``;
const CACHE_TTL_MS = 5 * 60 * 1000;

export interface FfbbSplit {
  /** Venta de comida (bruto). */
  comidaBruta: number;
  /** Venta total en OnFire (bruto). */
  totalBruta: number;
}

const SQL = `
  SELECT
    SUM(IF(UPPER(TRIM(IFNULL(Categoria, ''))) = 'COMIDA', SubTotal, 0)) AS comida,
    SUM(SubTotal) AS total
  FROM ${SOLD_ITEMS}
  WHERE EventoID = @eventoId
`;

const cache = new Map<string, { data: FfbbSplit | null; timestamp: number }>();

/** null si OnFire no tiene ventas para el evento. */
export async function getFfbbSplitByEvento(eventoId: string): Promise<FfbbSplit | null> {
  const now = Date.now();
  const hit = cache.get(eventoId);
  if (hit && now - hit.timestamp < CACHE_TTL_MS) return hit.data;

  const [row] = await query<Record<string, unknown>>(SQL, { eventoId });
  const total = Number(row?.total ?? 0);
  const data: FfbbSplit | null =
    total > 0 ? { comidaBruta: Number(row?.comida ?? 0), totalBruta: total } : null;
  cache.set(eventoId, { data, timestamp: now });
  return data;
}
