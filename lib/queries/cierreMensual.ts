import { query } from "@/lib/bigquery";
import type { EstructuraMensualRow, NegocioRow, RawRow } from "@/lib/unabase/types";

const P = process.env.BIGQUERY_PROJECT_ID;

// Migrado 3-jul-2026 a las vistas curadas marts.finanzas_* (antes: tablas raw
// finanzas.unabase_*). Las columnas se alias-an a los nombres antiguos que
// consume lib/unabase/normalization.ts.
const PRESUPUESTO_ITEMS = `\`${P}.marts.finanzas_presupuesto_items\``;
const NEGOCIOS = `\`${P}.marts.finanzas_negocios\``;
const CATEGORIA_EVENTO = `\`${P}.glovox.categoriaEvento\``;
const CIERRE_EVENTOS = `\`${P}.ticketsAndAABB.cierreEventos\``;
const GASTOS = `\`${P}.marts.finanzas_gastos\``;

// Todo el dashboard va en NETO (sin IVA) desde el 2-dic-2026: venta neta,
// facturado, gasto real y presupuestado. Antes había un switch neto/bruto
// que solo cambiaba el ingreso y dejaba el gasto en neto (márgenes mezclados).

/**
 * Negocios que Unabase usa para movimientos fuera del estado de resultados: IVA,
 * créditos, retiros de socios y préstamos. No son ingreso ni gasto operativo.
 * Hasta 2022 van en el área "PRESUPUESTOS NO INCLUIDOS EN EERR"; desde 2023
 * vienen sin área, por eso también se reconocen por el nombre.
 */
const fueraDeEerr = (alias: string) => `(
    IFNULL(${alias}area_negocio, '') = 'PRESUPUESTOS NO INCLUIDOS EN EERR'
    OR REGEXP_CONTAINS(
      UPPER(TRIM(IFNULL(${alias}referencia, ''))),
      r'^(IVA|CREDITOS GLOVOX|RETIROS GLOVOX|PRESTAMOS)( 20[0-9]{2})?$'
    )
  )`;

/**
 * Venta ficticia (2-dic-2026): las bolsas anuales "GASTOS OFICINA 20XX"
 * (2018–2025) traen $139,1 M de venta neta cada año, sin cliente y sin una
 * sola factura. No es ingreso: se lleva a 0 en este dashboard. Su gasto sí
 * cuenta. Recibe las columnas ya calificadas (referencia y venta facturada).
 */
const ventaFicticia = (referencia: string, facturado: string) => `(
    REGEXP_CONTAINS(UPPER(TRIM(IFNULL(${referencia}, ''))), r'^GASTOS OFICINA 20[0-9]{2}$')
    AND IFNULL(${facturado}, 0) = 0
  )`;
const FICTICIA_N = ventaFicticia("n.referencia", "n.venta_facturada");

export const CIERRE_MENSUAL_SQL = `
  WITH cat AS (
    SELECT
      EventoID,
      ANY_VALUE(CategoriaEvento) AS CategoriaEvento,
      ANY_VALUE(CategoriaEvento2) AS CategoriaEvento2,
      ANY_VALUE(NombreGlovox) AS NombreGlovox
    FROM ${CATEGORIA_EVENTO}
    GROUP BY EventoID
  ),
  ev AS (
    SELECT
      EventoID,
      ANY_VALUE(NombreID) AS NombreID,
      ANY_VALUE(TotalPersonasAsistentes) AS totalAsistentes
    FROM ${CIERRE_EVENTOS}
    GROUP BY EventoID
  )
  SELECT
    CAST(i.negocio_id AS STRING) AS external_id,
    i.categoria,
    IFNULL(i.subcategoria, '') AS subcategoria,
    i.item,
    -- Tripleta oficial del catálogo (seed finanzas.unabase_item_map, resuelta
    -- por la vista). Alimenta el modo "Catálogo oficial" del dashboard.
    IFNULL(i.categoria_oficial, 'SIN CLASIFICAR') AS categoria_oficial,
    IFNULL(i.subcategoria_oficial, '') AS subcategoria_oficial,
    IFNULL(i.item_oficial, '') AS item_oficial,
    i.descripcion,
    i.gasto_presupuestado AS subtotal_gasto_pre,
    i.gasto_real_item AS gasto_real,
    n.referencia AS nombre_negocio,
    n.area_negocio,
    n.estado,
    n.estadonv,
    n.cliente AS clientePrincipal,
    IF(${FICTICIA_N}, 0, n.venta_neta) AS ingreso_total_neto,
    n.venta_facturada AS ingreso,
    n.venta_facturada AS ingresoAPI,
    -- Estado de cierre (maestro, por negocio): alimenta la franja "Estado de cierre".
    n.compras_cerradas AS comprasCerradas,
    n.gasto_real AS gastoRealMaestro,
    n.gasto_por_justificar AS gastoPorJustificar,
    -- Venta neta y facturada del maestro (netas), para el avance de facturación.
    IF(${FICTICIA_N}, 0, n.venta_neta) AS ventaNetaMaestro,
    n.venta_facturada AS facturadoMaestro,
    n.fecha_realizacion AS fechaNegocio,
    n.fecha_asignacion AS fechaAsignacion,
    -- Fecha real del evento (= glovox.categoriaEvento.Fecha). Manda sobre las
    -- otras dos en la "fecha del negocio" (lib/unabase/dates.ts).
    n.fecha_evento AS fechaEvento,
    cat.EventoID AS EventoID,
    cat.CategoriaEvento AS CategoriaEvento,
    cat.CategoriaEvento2 AS CategoriaEvento2,
    cat.NombreGlovox AS NombreGlovox,
    ev.NombreID AS NombreID,
    ev.totalAsistentes AS totalAsistentes
  FROM ${PRESUPUESTO_ITEMS} i
  JOIN ${NEGOCIOS} n
    ON i.negocio_id = n.negocio_id
  LEFT JOIN cat
    ON cat.EventoID = n.evento_id
  LEFT JOIN ev
    ON ev.EventoID = n.evento_id
  WHERE LOWER(n.estadonv) <> 'nulo'
    AND LOWER(n.estado) <> 'cotizacion'
    AND NOT n.es_interno_glovox
    AND NOT ${fueraDeEerr("n.")}
`;

const CACHE_TTL_MS = 5 * 60 * 1000;
let cache: { data: RawRow[]; timestamp: number } | null = null;
let enVuelo: Promise<RawRow[]> | null = null;

function serializeRow(row: Record<string, unknown>): RawRow {
  const obj: RawRow = {};
  for (const [key, val] of Object.entries(row)) {
    if (val === null || val === undefined) {
      obj[key] = null;
    } else if (typeof val === "object" && val !== null) {
      const anyVal = val as { value?: unknown; constructor?: { name?: string }; toString(): string };
      if (typeof anyVal.value === "string") {
        obj[key] = anyVal.value;
      } else if (anyVal.constructor?.name === "Big") {
        obj[key] = parseFloat(anyVal.toString());
      } else {
        obj[key] = val;
      }
    } else {
      obj[key] = val;
    }
  }
  return obj;
}

export interface CierreMensualResult {
  rows: RawRow[];
  cached: boolean;
  cacheAgeSeconds: number;
}

export async function getCierreMensualRows(
  { timeoutMs = 22_000 }: { timeoutMs?: number } = {},
): Promise<CierreMensualResult> {
  const now = Date.now();
  const cached = cache;
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    return {
      rows: cached.data,
      cached: true,
      cacheAgeSeconds: Math.floor((now - cached.timestamp) / 1000),
    };
  }

  // La consulta ronda los 17 s (dic-2026). Si pasa el timeout la respuesta
  // falla, pero la consulta sigue y su resultado queda en caché: el
  // "Reintentar" siguiente ya no espera a BigQuery. Una sola consulta en vuelo,
  // para que los reintentos no la dupliquen.
  let queryPromise = enVuelo;
  if (!queryPromise) {
    queryPromise = query<Record<string, unknown>>(CIERRE_MENSUAL_SQL)
      .then((rawRows) => {
        const clean = rawRows.map(serializeRow);
        cache = { data: clean, timestamp: Date.now() };
        return clean;
      })
      .finally(() => {
        enVuelo = null;
      });
    enVuelo = queryPromise;
    // Si nadie la espera (ganó el timeout) y falla, que no quede sin capturar.
    queryPromise.catch(() => {});
  }
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`BigQuery tardó demasiado (>${Math.floor(timeoutMs / 1000)}s). Intenta de nuevo.`)),
      timeoutMs,
    );
  });

  try {
    const clean = await Promise.race([queryPromise, timeoutPromise]);
    return { rows: clean, cached: false, cacheAgeSeconds: 0 };
  } finally {
    clearTimeout(timer);
  }
}

export function invalidateCierreMensualCache(): void {
  cache = null;
}

// Columnas de la vista alias-adas al shape legacy NegocioRow (nombres del
// maestro crudo). estadocierre se deriva de compras_cerradas.
const NEGOCIOS_SELECT = `
  SELECT
    CAST(negocio_id AS STRING) AS id,
    folio,
    referencia,
    area_negocio,
    ejecutivo,
    user_name,
    estado,
    estadonv,
    LOWER(compras_cerradas) AS estadocierre,
    cliente AS razon_cliente,
    cliente_rut AS rut_cliente,
    nro_oc_cliente,
    total_oc_cliente,
    CAST(fecha_emision_oc_cliente AS STRING) AS fecha_emision_oc_cliente,
    CAST(fecha_asignacion AS STRING) AS fecha_asignacion,
    CAST(fecha_realizacion AS STRING) AS fecha_realizacion,
    IFNULL(CAST(fecha_evento AS STRING), '') AS fecha_evento,
    CAST(fecha_cierre_negocio AS STRING) AS fecha_cierre_negocio,
    CAST(updated_at AS STRING) AS updated_at,
    venta_contratada AS total_venta,
    venta_neta AS total_neto,
    venta_bruta AS total_nv,
    venta_facturada AS total_facturado,
    venta_por_facturar AS total_por_facturar,
    venta_cobrada AS total_cobrado,
    venta_por_cobrar AS total_por_cobrar,
    gasto_presupuestado AS costo_presupuestado,
    gasto_real AS costo_real,
    gasto_justificado AS costo_total_justificado
  FROM ${NEGOCIOS}`;

// La venta ficticia se anula sobre las columnas ya alias-adas: NEGOCIOS_SELECT
// lo comparten /cierre-negocio y /admin/negocios, que muestran el maestro tal cual.
const FICTICIA_NEG = ventaFicticia("referencia", "total_facturado");

export const NEGOCIOS_SQL = `
  SELECT * REPLACE (
    IF(${FICTICIA_NEG}, 0, total_venta) AS total_venta,
    IF(${FICTICIA_NEG}, 0, total_neto) AS total_neto,
    IF(${FICTICIA_NEG}, 0, total_nv) AS total_nv,
    IF(${FICTICIA_NEG}, 0, total_por_facturar) AS total_por_facturar
  )
  FROM (
    ${NEGOCIOS_SELECT}
    WHERE LOWER(estado) <> 'cotizacion'
      AND LOWER(estadonv) <> 'nulo'
      AND LOWER(area_negocio) <> 'glovox'
      AND NOT ${fueraDeEerr("")}
  )
`;

const NEGOCIOS_CACHE_TTL_MS = 5 * 60 * 1000;
let negociosCache: { data: NegocioRow[]; timestamp: number } | null = null;

export interface NegociosResult {
  rows: NegocioRow[];
  cached: boolean;
  cacheAgeSeconds: number;
}

export async function getNegociosRows(
  { timeoutMs = 22_000 }: { timeoutMs?: number } = {},
): Promise<NegociosResult> {
  const now = Date.now();
  if (negociosCache && now - negociosCache.timestamp < NEGOCIOS_CACHE_TTL_MS) {
    return {
      rows: negociosCache.data,
      cached: true,
      cacheAgeSeconds: Math.floor((now - negociosCache.timestamp) / 1000),
    };
  }

  const queryPromise = query<Record<string, unknown>>(NEGOCIOS_SQL);
  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error(`BigQuery tardó demasiado (>${Math.floor(timeoutMs / 1000)}s). Intenta de nuevo.`)),
      timeoutMs,
    ),
  );

  const rawRows = await Promise.race([queryPromise, timeoutPromise]);
  const clean = rawRows.map((row) => serializeRow(row) as unknown as NegocioRow);

  negociosCache = { data: clean, timestamp: Date.now() };
  return { rows: clean, cached: false, cacheAgeSeconds: 0 };
}

// ---------------------------------------------------------------------------
// Gasto de estructura GLOVOX (pestaña "Análisis financiero").
//
// Total mensual del gasto interno — sueldos, oficina, administración… — con el
// MISMO scope base que /interno (`es_interno_glovox AND incluir_en_totales`
// sobre marts.finanzas_gastos), pero SOLO el agregado por mes: sin categorías,
// proveedores ni detalle, porque el dato fino es sensible (sueldos) y esta
// ruta no exige el grant de /interno. Monto siempre neto (igual que el gasto
// de eventos del presupuesto; el switch neto/bruto solo afecta el ingreso).
// ---------------------------------------------------------------------------

export const ESTRUCTURA_SQL = `
  SELECT
    FORMAT_DATE('%Y-%m', fecha) AS mes,
    IFNULL(categoria_oficial, 'SIN CLASIFICAR') AS categoria,
    SUM(IFNULL(gasto_neto, 0)) AS gasto
  FROM ${GASTOS}
  WHERE es_interno_glovox
    AND incluir_en_totales
    AND fecha IS NOT NULL
  GROUP BY mes, categoria
  ORDER BY mes
`;

let estructuraCache: { data: EstructuraMensualRow[]; timestamp: number } | null = null;

export interface EstructuraResult {
  rows: EstructuraMensualRow[];
  cached: boolean;
  cacheAgeSeconds: number;
}

export async function getEstructuraMensual(
  { timeoutMs = 22_000 }: { timeoutMs?: number } = {},
): Promise<EstructuraResult> {
  const now = Date.now();
  if (estructuraCache && now - estructuraCache.timestamp < CACHE_TTL_MS) {
    return {
      rows: estructuraCache.data,
      cached: true,
      cacheAgeSeconds: Math.floor((now - estructuraCache.timestamp) / 1000),
    };
  }

  const queryPromise = query<Record<string, unknown>>(ESTRUCTURA_SQL);
  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error(`BigQuery tardó demasiado (>${Math.floor(timeoutMs / 1000)}s). Intenta de nuevo.`)),
      timeoutMs,
    ),
  );

  const rawRows = await Promise.race([queryPromise, timeoutPromise]);
  // Una fila por mes con su total y el desglose por categoría. El desglose se
  // cachea completo; el endpoint lo quita a quien no tiene acceso a /interno.
  const porMes = new Map<string, EstructuraMensualRow>();
  for (const row of rawRows) {
    const r = serializeRow(row);
    const mes = String(r.mes ?? "");
    const gasto = Number(r.gasto) || 0;
    const m = porMes.get(mes) ?? { mes, gasto: 0, categorias: {} };
    m.gasto += gasto;
    const cat = String(r.categoria ?? "SIN CLASIFICAR");
    m.categorias![cat] = (m.categorias![cat] ?? 0) + gasto;
    porMes.set(mes, m);
  }
  const clean = [...porMes.values()].sort((a, b) => a.mes.localeCompare(b.mes));

  estructuraCache = { data: clean, timestamp: Date.now() };
  return { rows: clean, cached: false, cacheAgeSeconds: 0 };
}

// Cache de proceso (mismo TTL que getNegociosRows). El listado ya llamaba esto
// fresco en cada request; ahora también lo consume el detalle para calcular el
// negocio anterior/siguiente dentro de la categoría, así que cachear evita un
// full-scan por cada informe abierto.
// A diferencia de NEGOCIOS_SQL conserva cotizaciones y NV nulas (las filtra el
// consumidor). Los negocios internos area 'GLOVOX' quedan fuera por defecto
// (regla de consumo del mart: solo rutas restringidas pueden mostrarlos);
// `incluirInternos: true` los trae y SOLO puede usarse desde rutas gateadas a
// superadmin — hoy únicamente /admin/negocios, que no expone montos.
const allNegociosCache = new Map<string, { data: NegocioRow[]; timestamp: number }>();

export async function getAllNegociosAdmin(
  {
    timeoutMs = 30_000,
    incluirInternos = false,
  }: { timeoutMs?: number; incluirInternos?: boolean } = {},
): Promise<NegocioRow[]> {
  const cacheKey = incluirInternos ? "con-internos" : "sin-internos";
  const now = Date.now();
  const cached = allNegociosCache.get(cacheKey);
  if (cached && now - cached.timestamp < NEGOCIOS_CACHE_TTL_MS) {
    return cached.data;
  }
  const sql = `${NEGOCIOS_SELECT}
  ${incluirInternos ? "" : "WHERE NOT es_interno_glovox"}
  ORDER BY negocio_id DESC`;
  const queryPromise = query<Record<string, unknown>>(sql);
  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(
      () => reject(new Error(`BigQuery tardó demasiado (>${Math.floor(timeoutMs / 1000)}s).`)),
      timeoutMs,
    ),
  );
  const rawRows = await Promise.race([queryPromise, timeoutPromise]);
  const clean = rawRows.map((row) => serializeRow(row) as unknown as NegocioRow);
  allNegociosCache.set(cacheKey, { data: clean, timestamp: Date.now() });
  return clean;
}
