/**
 * OC contra presupuesto de un negocio, por categoría oficial: la lámina
 * «Compras» de los cierres (/cierres/*), pero en vivo desde los marts.
 *
 *  - Presupuesto: marts.finanzas_presupuesto_items (gasto_presupuestado, neto).
 *  - OC emitidas: marts.finanzas_gastos con incluir_en_totales (gasto_neto).
 *  - Con respaldo: las mismas, con factura, boleta o rendición (justificado).
 *  - Antes del evento: OC con fecha ≤ fecha_evento (meta de los cierres: 95%).
 *
 * Sin filtro de internos GLOVOX: solo se usa desde /admin/negocios
 * (superadmin), que lista el universo completo.
 */
import { query } from "@/lib/bigquery";

const P = process.env.BIGQUERY_PROJECT_ID;
const PRESUPUESTO_ITEMS = `\`${P}.marts.finanzas_presupuesto_items\``;
const GASTOS = `\`${P}.marts.finanzas_gastos\``;

export interface OcCategoria {
  /** categoria_oficial tal cual viene del catálogo (MAYÚSCULAS). */
  categoria: string;
  presupuesto: number;
  emitido: number;
  conRespaldo: number;
  antesEvento: number;
  nOc: number;
}

export interface OcPresupuesto {
  negocioId: string;
  evento: string | null;
  idHoja: string | null;
  /** yyyy-mm-dd o null si el negocio no tiene evento asociado. */
  fechaEvento: string | null;
  /** ISO de la última carga de Unabase a BigQuery. */
  cargadoAt: string | null;
  categorias: OcCategoria[];
  total: Omit<OcCategoria, "categoria">;
}

const CATEGORIAS_SQL = `
  WITH p AS (
    SELECT IFNULL(categoria_oficial, 'SIN CLASIFICAR') AS categoria,
           SUM(IFNULL(gasto_presupuestado, 0)) AS presupuesto
    FROM ${PRESUPUESTO_ITEMS}
    WHERE CAST(negocio_id AS STRING) = @id
    GROUP BY 1
  ),
  g AS (
    SELECT IFNULL(categoria_oficial, 'SIN CLASIFICAR') AS categoria,
           SUM(IFNULL(gasto_neto, 0)) AS emitido,
           SUM(IF(justificado, IFNULL(gasto_neto, 0), 0)) AS conRespaldo,
           SUM(IF(fecha_evento IS NOT NULL AND fecha <= fecha_evento, IFNULL(gasto_neto, 0), 0)) AS antesEvento,
           COUNT(DISTINCT gasto_id) AS nOc
    FROM ${GASTOS}
    WHERE CAST(negocio_id AS STRING) = @id
      AND incluir_en_totales
    GROUP BY 1
  )
  SELECT categoria,
         IFNULL(p.presupuesto, 0) AS presupuesto,
         IFNULL(g.emitido, 0) AS emitido,
         IFNULL(g.conRespaldo, 0) AS conRespaldo,
         IFNULL(g.antesEvento, 0) AS antesEvento,
         IFNULL(g.nOc, 0) AS nOc
  FROM p FULL OUTER JOIN g USING (categoria)
`;

const META_SQL = `
  SELECT
    (SELECT ANY_VALUE(evento_nombre) FROM ${GASTOS} WHERE CAST(negocio_id AS STRING) = @id) AS evento,
    (SELECT ANY_VALUE(id_hoja) FROM ${GASTOS} WHERE CAST(negocio_id AS STRING) = @id) AS idHoja,
    (SELECT CAST(MAX(fecha_evento) AS STRING) FROM ${GASTOS} WHERE CAST(negocio_id AS STRING) = @id) AS fechaEvento,
    (SELECT COUNT(DISTINCT gasto_id) FROM ${GASTOS} WHERE CAST(negocio_id AS STRING) = @id AND incluir_en_totales) AS nOc,
    (SELECT FORMAT_TIMESTAMP('%Y-%m-%dT%H:%M:%SZ', MAX(loaded_at)) FROM ${PRESUPUESTO_ITEMS} WHERE CAST(negocio_id AS STRING) = @id) AS cargadoAt
`;

function num(v: unknown): number {
  if (v == null) return 0;
  if (typeof v === "object" && "value" in (v as object)) return Number((v as { value: unknown }).value);
  return Number(v) || 0;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const cache = new Map<string, { data: OcPresupuesto; at: number }>();

export async function getOcPresupuesto(negocioId: string): Promise<OcPresupuesto> {
  const hit = cache.get(negocioId);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.data;

  const [rows, metaRows] = await Promise.all([
    query<Record<string, unknown>>(CATEGORIAS_SQL, { id: negocioId }),
    query<Record<string, unknown>>(META_SQL, { id: negocioId }),
  ]);

  const categorias: OcCategoria[] = rows
    .map((r) => ({
      categoria: String(r.categoria ?? "SIN CLASIFICAR"),
      presupuesto: num(r.presupuesto),
      emitido: num(r.emitido),
      conRespaldo: num(r.conRespaldo),
      antesEvento: num(r.antesEvento),
      nOc: num(r.nOc),
    }))
    // Fuera las categorías vacías (p. ej. MARCAS & PATROCINIOS con $0 y sin OC).
    .filter((c) => Math.abs(c.presupuesto) >= 1 || Math.abs(c.emitido) >= 1)
    .sort((a, b) => b.presupuesto - a.presupuesto || b.emitido - a.emitido);

  const m = metaRows[0] ?? {};
  const sum = (k: keyof Omit<OcCategoria, "categoria" | "nOc">) =>
    categorias.reduce((acc, c) => acc + c[k], 0);

  const data: OcPresupuesto = {
    negocioId,
    evento: (m.evento as string | null) ?? null,
    idHoja: (m.idHoja as string | null) ?? null,
    fechaEvento: (m.fechaEvento as string | null) ?? null,
    cargadoAt: (m.cargadoAt as string | null) ?? null,
    categorias,
    total: {
      presupuesto: sum("presupuesto"),
      emitido: sum("emitido"),
      conRespaldo: sum("conRespaldo"),
      antesEvento: sum("antesEvento"),
      // Distintas a nivel negocio: una OC puede repartirse en varias categorías.
      nOc: num(m.nOc),
    },
  };
  cache.set(negocioId, { data, at: Date.now() });
  return data;
}
