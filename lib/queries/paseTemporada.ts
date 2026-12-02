import { query } from "@/lib/bigquery";

/**
 * Pase de temporada → parte que le toca a cada evento que cubre.
 *
 * El pase se vende como un evento propio en la ticketera (ej. GLO205 "Pase
 * Piknic 26-27 1"): su venta y su cargo por servicio viven en
 * ticketsAndAABB.cierreEventos con el EventoID del pase. En cada Piknic que
 * cubre, quien entra con pase tiene un ticket de $0 (clase PASE TEMPORADA), así
 * que la venta de tickets del Piknic NO incluye el pase. Esta función reparte la
 * venta del pase en partes iguales entre sus fechas, desde los datos de Punto
 * Ticket (independiente de cómo se facture en Unabase).
 *
 * Qué fechas cubre cada pase lo dice glovox.categoriaEvento: `PaseEventos`
 * (lista de IDs de hoja, ej. "1225-CL-PKN, 1235-CL-PKN") y `PaseFechas` (en
 * cuántas partes se divide).
 */

const P = process.env.BIGQUERY_PROJECT_ID;
const CATEGORIA_EVENTO = `\`${P}.glovox.categoriaEvento\``;
const CIERRE_EVENTOS = `\`${P}.ticketsAndAABB.cierreEventos\``;
const CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * Pases cuyas fechas reales difieren del registro. Manda sobre `PaseEventos`.
 * GLO205: se vendió para 4 fechas; el Piknic 2 (GLO208) se canceló y su fecha la
 * cubrió el Piknic 5 → Piknic 1, 3, 4 y 5 (el registro lista GLO206, GLO208 y
 * GLO211, sin el 4 ni el 5).
 */
const PASE_FECHAS_EXCEPCIONES: Record<string, string[]> = {
  GLO205: ["GLO206", "GLO211", "GLO216", "GLO217"],
};

export interface PaseParte {
  paseId: string;
  paseNombre: string;
  /** En cuántas fechas se divide el pase. */
  fechas: number;
  /** Venta total del pase (bruto, IVA incluido) y su cargo por servicio. */
  ventaBrutaTotal: number;
  cargoBrutoTotal: number;
  pasesVendidos: number | null;
}

export interface PaseCuota {
  /** Parte de este evento: venta de tickets del pase ÷ fechas (bruto). */
  ventaBruta: number;
  /** Parte de este evento del cargo por servicio del pase (bruto). */
  cargoBruto: number;
  pases: PaseParte[];
}

interface PaseDef extends PaseParte {
  eventos: string[];
}

const SQL = `
  WITH cat AS (
    SELECT CAST(EventoID AS STRING) AS evento_id, CAST(ID AS STRING) AS id_hoja,
           CAST(NombreGlovox AS STRING) AS nombre,
           CAST(PaseEventos AS STRING) AS pase_eventos,
           SAFE_CAST(PaseFechas AS INT64) AS pase_fechas
    FROM ${CATEGORIA_EVENTO}
    WHERE EventoID IS NOT NULL
  )
  SELECT c.*,
         SAFE_CAST(ce.TotalVentaTICKETS AS FLOAT64) AS venta,
         SAFE_CAST(ce.TotalCargoServicio AS FLOAT64) AS cargo,
         SAFE_CAST(ce.TotalTicketsVendidos AS FLOAT64) AS vendidos
  FROM cat c
  LEFT JOIN ${CIERRE_EVENTOS} ce ON CAST(ce.EventoID AS STRING) = c.evento_id
`;

let cache: { data: PaseDef[]; timestamp: number } | null = null;

async function getPases(): Promise<PaseDef[]> {
  const now = Date.now();
  if (cache && now - cache.timestamp < CACHE_TTL_MS) return cache.data;

  const rows = await query<Record<string, unknown>>(SQL);
  const idHojaAEvento = new Map<string, string>();
  for (const r of rows) {
    const id = String(r.id_hoja ?? "").trim();
    if (id) idHojaAEvento.set(id, String(r.evento_id));
  }

  const pases: PaseDef[] = [];
  for (const r of rows) {
    const paseId = String(r.evento_id);
    const excepcion = PASE_FECHAS_EXCEPCIONES[paseId];
    const lista = String(r.pase_eventos ?? "").trim();
    if (!excepcion && !lista) continue;
    const venta = Number(r.venta ?? 0);
    if (!(venta > 0)) continue;
    const eventos =
      excepcion ??
      lista
        .split(",")
        .map((s) => idHojaAEvento.get(s.trim()))
        .filter((e): e is string => !!e);
    if (eventos.length === 0) continue;
    const fechas = excepcion
      ? excepcion.length
      : Math.max(Number(r.pase_fechas ?? 0) || eventos.length, 1);
    pases.push({
      paseId,
      paseNombre: String(r.nombre ?? paseId),
      fechas,
      ventaBrutaTotal: venta,
      cargoBrutoTotal: Number(r.cargo ?? 0),
      pasesVendidos: r.vendidos == null ? null : Number(r.vendidos),
      eventos,
    });
  }

  cache = { data: pases, timestamp: now };
  return pases;
}

/** Parte del pase (o pases) que le corresponde al evento; null si ningún pase lo cubre. */
export async function getPaseCuotaByEvento(eventoId: string): Promise<PaseCuota | null> {
  const pases = (await getPases()).filter((p) => p.eventos.includes(eventoId));
  if (pases.length === 0) return null;
  return {
    ventaBruta: pases.reduce((s, p) => s + p.ventaBrutaTotal / p.fechas, 0),
    cargoBruto: pases.reduce((s, p) => s + p.cargoBrutoTotal / p.fechas, 0),
    pases: pases.map((p) => ({
      paseId: p.paseId,
      paseNombre: p.paseNombre,
      fechas: p.fechas,
      ventaBrutaTotal: p.ventaBrutaTotal,
      cargoBrutoTotal: p.cargoBrutoTotal,
      pasesVendidos: p.pasesVendidos,
    })),
  };
}
