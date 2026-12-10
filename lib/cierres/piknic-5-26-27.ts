/**
 * Contenido de la presentación de cierre del Piknic 5 · temporada 26-27
 * (GLO217, domingo 6-dic-2026, Parque Ciudad Empresarial; Dawn Patrol —Maz b2b
 * Antdot— y Rossi). Borrador armado el 9-dic (D+3).
 *
 * Datos ESTÁTICOS: foto al 9-dic, con los mismos criterios que el cierre del
 * Piknic 4 para que se puedan comparar (P1, P3 y P4 = cifras publicadas en sus
 * cierres, salvo pagos e ingreso por hora, que se recalcularon al 9-dic):
 * - Asistentes: reporte de validación de PuntoTicket del 6-dic 22:21 (4.922
 *   emitidos, 4.364 ingresados). glovox.tickets llegó incompleto para GLO217:
 *   faltan 28 entradas pagadas según ese reporte (29 según el informe de ventas) y
 *   251 de los 252 pases de temporada; 4.208 escaneos de 4.364. La recarga se le
 *   pidió a PuntoTicket el 9-dic. Personas distintas = ingresados − 88 upgrades.
 * - Venta (9-dic): backoffice de PuntoTicket, «2. Informe Ventas» e «6. Informe
 *   Descuentos» de GLO217, cruzados con glovox.tickets (sesión «Discrepancia de
 *   ventas Punto Ticket»): neto $90.734.100 en 2.978 entradas pagadas + 252
 *   abonos a $0. A la base le faltan 29 pagadas ($671.100 netos, casi todas de
 *   la preventa del 14-oct). PT no informa el cargo: el de las 29 se estimó en
 *   15% del precio lista, como en todas las de la base. Bruta con cargo =
 *   $106.307.250. Canales e ingreso por hora siguen con la base.
 * - Barras: onfire.soldItems (SubTotal bruto, todo Onfire).
 * - Unabase: negocio 8985 (folio 1509), marts.finanzas_* y
 *   finanzas.unabase_gasto_dtc (carga del 9-dic), montos netos salvo pagos.
 * - Pauta: getPaidMediaSummary (la misma función de /marketing/weekly).
 * - Carta Gantt: glovox-produccion, plan 1246-CL-PKN.
 */

import type { Tone } from "@/components/cierres/deck/primitives";
import type { FechaClaveAnotable } from "@/lib/produccion/fechas-clave";

export const META = {
  evento: "Piknic 5 · 26-27",
  eventoId: "GLO217",
  fechaEvento: "2026-12-06",
  /** Plan en glovox-produccion (1246-CL-PKN): `tareas.evento_id`. */
  planGantt: "1246",
  corte: "datos al 9-dic · 3 días después del evento",
  pdfFilename: "Cierre Piknic 5 · 26-27 (datos al 9-dic-2026)",
} as const;

/* ── 1 · Portada ── */
export const PORTADA_FACTS: { value: string; caption: string; tone?: "warn" }[] = [
  { value: "4.276", caption: "personas entraron (Piknic 4: 4.142)" },
  {
    value: "2.886",
    caption: "personas pagaron su entrada del Piknic 5, sin contar pases de temporada",
  },
  { value: "$95,4 M", caption: "vendido en barras · $22.321 por persona" },
  {
    value: "115%",
    caption: "del punto de equilibrio: hacían falta unas 3.700 personas y entraron 4.276",
  },
];

/* ── 2 · Puntos de control ──
 * «Line up confirmado» e «Informe de marcas» se leen en vivo de la carta Gantt
 * (plan 1246). Al 9-dic el line up está completado el 7-sep y el informe está
 * planificado para el 11-dic, sin completar: `quePaso` y `estado` de esas filas
 * son lo que se muestra si la Gantt no responde. */
export const PUNTOS_CONTROL: {
  punto: string;
  area: string;
  plazo: string;
  quePaso: string;
  estado: string;
  tone: Tone;
  fechaClave?: FechaClaveAnotable;
}[] = [
  {
    punto: "Line up confirmado",
    area: "Booking",
    plazo: "ideal 90 días antes · 7-sep",
    quePaso: "Sin registro en la carta Gantt del Piknic 5.",
    estado: "sin dato",
    tone: "neutral",
    fechaClave: "lineup_confirmado",
  },
  {
    punto: "Permisos ingresados",
    area: "Permisos y Legal",
    plazo: "3 meses antes · 6-sep",
    quePaso:
      "No hay registro de cuándo se ingresaron: el expediente de permisos de la carta Gantt no tiene el Piknic 5.",
    estado: "sin dato",
    tone: "neutral",
  },
  {
    punto: "Salida a la venta",
    area: "Marketing",
    plazo: "ideal 60 días antes · mínimo 30",
    quePaso: "Abrió el 14-oct, 53 días antes.",
    estado: "bueno",
    tone: "success",
  },
  {
    punto: "Negocio en Unabase",
    area: "Producción y Finanzas",
    plazo: "30 días antes · 6-nov",
    quePaso: "Se asignó el 24-nov, 12 días antes (Piknic 4: 11 días antes).",
    estado: "tarde",
    tone: "error",
  },
  {
    punto: "Layout",
    area: "Producción Site",
    plazo: "80% 7 días antes · 29-nov",
    quePaso:
      "La primera versión se subió el 25-sep, 72 días antes. La siguiente (v4, ploteada el 1-dic) se subió el 3-dic, 3 días antes. El layout final todavía no se sube.",
    estado: "tarde",
    tone: "error",
  },
  {
    punto: "Carta Gantt al día",
    area: "Producción",
    plazo: "3 días después · 9-dic",
    quePaso:
      "Al 9-dic, 116 de 128 tareas siguen vencidas sin cerrar. Nadie la edita desde el 27-nov.",
    estado: "abierto",
    tone: "error",
  },
  {
    punto: "Cierre de datos",
    area: "Finanzas y Datos",
    plazo: "3 días después · 9-dic",
    quePaso:
      "Falta que PuntoTicket recargue la venta (29 entradas y 251 pases), marcar el pago de las 10 mesas VIP cargadas y confirmar el rebate (55% por defecto).",
    estado: "incompleto",
    tone: "error",
  },
  {
    punto: "Informe de marcas",
    area: "Comercial y Marcas",
    plazo: "5 días después · 11-dic",
    quePaso: "Sin registro en la carta Gantt del Piknic 5.",
    estado: "sin dato",
    tone: "neutral",
    fechaClave: "informe_marcas",
  },
];

/* ── 3 · Comparación con el Piknic 1, el 3 y el 4 ──
 * P1, P3 y P4 = cifras publicadas en el cierre del Piknic 4 (P1 y P3 vienen del
 * cierre del Piknic 3). P5: entraron = reporte de validación (4.364 ingresados −
 * 88 upgrades); compraron y venta = backoffice de PuntoTicket al 9-dic (2.978
 * entradas pagadas − 92 upgrades = 2.886; bruta $106,3 M con el cargo de 29
 * entradas estimado).
 * CPA Meta = gasto en Meta de getPaidMediaSummary (P5: US$4.829; Google aparte,
 * US$493 contra US$1.017 del P4) ÷ personas que entraron o que compraron. */
type Cambio = { texto: string; tone: "good" | "bad" | "eq" };
export const CMP_RESULTADO: {
  grupo: string;
  indicador: string;
  p1: string;
  p3: string;
  p4: string;
  p5: string;
  cambio: Cambio;
}[] = [
  { grupo: "Público", indicador: "Personas que entraron", p1: "3.113", p3: "3.037", p4: "4.142", p5: "4.276", cambio: { texto: "+3%", tone: "good" } },
  { grupo: "Público", indicador: "Personas que compraron", p1: "1.983", p3: "1.808", p4: "2.641", p5: "2.886", cambio: { texto: "+9%", tone: "good" } },
  { grupo: "Venta de tickets", indicador: "Venta de tickets (bruta)", p1: "$67,0 M", p3: "$61,3 M", p4: "$98,0 M", p5: "$106,3 M", cambio: { texto: "+8%", tone: "good" } },
  { grupo: "Venta de tickets", indicador: "Venta por persona que compró", p1: "$33.774", p3: "$33.914", p4: "$37.090", p5: "$36.836", cambio: { texto: "−0,7%", tone: "eq" } },
  { grupo: "Pauta en Meta", indicador: "CPA Meta por asistente", p1: "US$1,45", p3: "US$1,50", p4: "US$1,00", p5: "US$1,13", cambio: { texto: "+13%", tone: "bad" } },
  { grupo: "Pauta en Meta", indicador: "CPA Meta por comprador", p1: "US$2,27", p3: "US$2,51", p4: "US$1,57", p5: "US$1,67", cambio: { texto: "+6%", tone: "bad" } },
  { grupo: "Anticipación", indicador: "Salida a la venta (días antes)", p1: "52", p3: "18", p4: "32", p5: "53", cambio: { texto: "+21", tone: "good" } },
];

/** Entradas pagadas (con upgrades, sin devueltas) según cuántos días antes se
 *  compraron. P1, P3 y P4 = publicadas; P5 = base al 9-dic más las 29 que faltan,
 *  según la hora de compra del backoffice: 26 del 14-oct y 2 del 12-nov (antes de
 *  3 semanas) y 1 del 29-nov (última semana). */
export const TRAMOS_VENTA: {
  evento: string;
  tramos: { antes: number; semanas1a3: number; ultimaSemana: number; dia: number };
  total: string;
}[] = [
  { evento: "Piknic 1", tramos: { antes: 849, semanas1a3: 316, ultimaSemana: 454, dia: 416 }, total: "2.035" },
  { evento: "Piknic 3", tramos: { antes: 0, semanas1a3: 692, ultimaSemana: 734, dia: 427 }, total: "1.853" },
  { evento: "Piknic 4", tramos: { antes: 970, semanas1a3: 394, ultimaSemana: 788, dia: 624 }, total: "2.776" },
  { evento: "Piknic 5", tramos: { antes: 915, semanas1a3: 654, ultimaSemana: 816, dia: 593 }, total: "2.978" },
];

/* ── 4 · Venta: cómo llegó la gente a comprar ──
 * Código Referido de la entrada pagada: FF… = Club Glovox, ORG_LT… = Linktree,
 * PM_GG… = Google. % sobre las entradas pagadas de la base (P5: 2.949). */
export const CANALES_CLAVE: {
  canal: string;
  que: string;
  p1: string;
  p3: string;
  p4: string;
  p5: string;
  pctP1: string;
  pctP3: string;
  pctP4: string;
  pctP5: string;
}[] = [
  {
    canal: "Club Glovox",
    que: "Cada miembro comparte su link personal y suma puntos por cada entrada que vende.",
    p1: "218", p3: "196", p4: "363", p5: "402",
    pctP1: "11%", pctP3: "11%", pctP4: "13%", pctP5: "14%",
  },
  {
    canal: "Linktree",
    que: "El link de la bio de Instagram.",
    p1: "257", p3: "351", p4: "296", p5: "483",
    pctP1: "13%", pctP3: "19%", pctP4: "11%", pctP5: "16%",
  },
  {
    canal: "Google Ads",
    que: "Anuncios pagados de Google con link rastreado (código PM_GG). El Piknic 1 no tuvo Google.",
    p1: "0", p3: "68", p4: "123", p5: "19",
    pctP1: "0%", pctP3: "4%", pctP4: "4%", pctP5: "1%",
  },
];

/* ── 5 · Ingreso por hora (escaneos en el acceso, tramos de 30 minutos) ──
 * glovox.tickets, HoraQuemado (hora local), mismo criterio que el cierre del
 * Piknic 4. Son escaneos: incluyen upgrades (88 en el P5). Las dos curvas se
 * recalcularon el 9-dic: la base del Piknic 4 ya trae 4.187 escaneos (en su
 * cierre traía 3.491); la del Piknic 5 trae 4.208 de 4.364 (faltan casi todos
 * los pases, sin hora). */
export const INGRESO_HORA: { hora: string; p5: number; p4: number }[] = [
  { hora: "12:30", p5: 0, p4: 4 },
  { hora: "13:00", p5: 0, p4: 7 },
  { hora: "13:30", p5: 29, p4: 74 },
  { hora: "14:00", p5: 63, p4: 196 },
  { hora: "14:30", p5: 518, p4: 217 },
  { hora: "15:00", p5: 211, p4: 113 },
  { hora: "15:30", p5: 50, p4: 91 },
  { hora: "16:00", p5: 75, p4: 92 },
  { hora: "16:30", p5: 80, p4: 139 },
  { hora: "17:00", p5: 143, p4: 341 },
  { hora: "17:30", p5: 334, p4: 675 },
  { hora: "18:00", p5: 612, p4: 380 },
  { hora: "18:30", p5: 798, p4: 507 },
  { hora: "19:00", p5: 672, p4: 777 },
  { hora: "19:30", p5: 342, p4: 334 },
  { hora: "20:00", p5: 152, p4: 162 },
  { hora: "20:30", p5: 61, p4: 39 },
  { hora: "21:00", p5: 30, p4: 20 },
  { hora: "21:30", p5: 27, p4: 19 },
  { hora: "22:00", p5: 10, p4: 0 },
  { hora: "22:30", p5: 1, p4: 0 },
];
export const INGRESO_RESUMEN = {
  total: "4.208",
  totalP4: "4.187",
  horaPunta: "18:25 a 19:25",
  horaPuntaPersonas: "1.549",
  horaPuntaPct: "37%",
  horaPuntaP4: "1.429",
  pico15: "18:45 a 19:00",
  pico15Personas: "401",
  pico15PorMinuto: 27,
  pico15PorMinutoP4: 30,
  mitad: "18:29",
  mitadP4: "18:09",
  noventa: "19:43",
  noventaP4: "19:41",
  antes15: "610",
  antes15Pct: "14%",
  happyDespues15: "245",
  happyTotal: "748",
  mesaMitad: "18:53",
} as const;

/* ── 6 · Mapa de ventas ──
 * Imagen: components/cierres/piknic-5-26-27/mapa-ventas.jpg (2200×2000), del
 * mapa de GLOVOX/mapas-ventas/Piknic 5 26-27 sobre «2026-12-03 · PIKNIC 5 layout
 * v4 1 DIC.pdf» (ploteado el 1-dic; no hay layout posterior al evento). VIP Mesa,
 * One Way y Barra Diageo VIP están ubicados por inferencia. El interactivo está
 * en /cierres/mapas/piknic-5-26-27. */
export const MAPA_ALT =
  "Mapa del Parque Ciudad Empresarial con un globo por punto de venta: Barra JW $22,8 M, Barra VIP $22,3 M, Barra Glovox $12,6 M, Barra 360 Canada Dry $9,8 M, Barra Entel $7,5 M, Heineken $4,7 M, Mistral $4,7 M, Mesas VIP $3,4 M, One Way $2,5 M, Red Bull $1,5 M, Épica $1,1 M, Carpano $0,7 M, Casa Entel $0,5 M y Diageo VIP $0,4 M; asistentes por zona: General 3.182, VIP 589 y VIP mesa 505, en total 4.276; una flecha indica aparte las 322 personas que entraron con General y pasaron a VIP con un upgrade.";

/* ── 7 · VIP contra general ──
 * Personas = ingresados del reporte de PuntoTicket menos upgrades (VIP =
 * Backstage VIP + pase backstage; mesa = VIP MESA; general = el resto), por
 * la entrada de cada persona. Los upgrades a VIP se muestran aparte, sin
 * moverlos de zona (Maximiliano, 10-dic: «deja los numeros originales y los
 * upgrades como están»; mismo criterio que Grid Kiki 2): 322 personas que
 * entraron con General y pasaron a VIP = 311 canjes de upgrade VIP del Club
 * Glovox en admin.glovox.io, 1 persona por canje (para dos personas 14, x2
 * PRIME 274, para mí 11, para un amig@ 8, Meet & Greet Dawn Patrol 2 y Rossi
 * 2; canjes, no validados en puerta) + 11 «UPGRADE A HOSPITALITY VIP» de
 * PuntoTicket. Consumo
 * = todo Onfire en las barras de cada zona según el layout: VIP = Barra VIP +
 * Diageo VIP; mesa = «VIP Mesa» (la barra de 9,9 m del sector de mesas, sobre
 * todo botellas); general = el resto, con la Barra JW de 33 m. P1, P3 y P4 =
 * publicados. */
export const ZONAS: {
  zona: string;
  personas: string;
  pct: string;
  consumo: string;
  porPersona: string;
  parcial?: boolean;
  porPersonaP1: string;
  porPersonaP3: string;
  porPersonaP4: string;
}[] = [
  { zona: "General", personas: "3.182", pct: "74%", consumo: "$69,4 M", porPersona: "$21.824", porPersonaP1: "$19.455", porPersonaP3: "$21.472", porPersonaP4: "$19.054" },
  { zona: "VIP", personas: "589", pct: "14%", consumo: "$22,6 M", porPersona: "$38.429", porPersonaP1: "$19.553", porPersonaP3: "$25.031", porPersonaP4: "$20.826" },
  { zona: "Mesa VIP", personas: "505", pct: "12%", consumo: "$3,4 M", porPersona: "$6.665", parcial: true, porPersonaP1: "sin barra", porPersonaP3: "sin barra", porPersonaP4: "$16.333" },
];
export const ZONAS_TOTAL = {
  personas: "4.276",
  consumo: "$95,4 M",
  porPersona: "$22.321",
  porPersonaP1: "$17.098",
  porPersonaP3: "$18.941",
  porPersonaP4: "$18.981",
};
/** VIP y mesa juntos: el sector de mesas queda pegado a la Zona VIP. */
export const VIP_MAS_MESA = { personas: "1.094", consumo: "$26,0 M", porPersona: "$23.766" } as const;
/** Personas que entraron con General y pasaron a VIP con un upgrade (ver arriba).
 *  Se cuentan en General, por su entrada. */
export const UPGRADES_VIP = {
  total: 322,
  club: 311,
  puntoticket: 11,
  desglose: "Upgrade VIP (x2) 274, para dos personas 14, para mí 11, para un amig@ 8 y Meet & Greet 4",
} as const;
/** Misma tabla moviendo los upgrades a VIP (switch de la lámina 7, pedido de
 *  Maximiliano el 10-dic): las 322 personas salen de General y entran a VIP; el
 *  consumo de cada zona no cambia. Onfire GLO217: General $69.442.760 (todo lo
 *  que no es VIP ni mesa), VIP $22.634.540 (Barra VIP + Diageo VIP, presencial y
 *  app), mesa $3.365.900; total $95.443.200. Piknic 1, 3 y 4 quedan por
 *  entrada: sus upgrades del Club no se calcularon. */
export const ZONAS_CON_UPGRADES: typeof ZONAS = [
  { ...ZONAS[0], personas: "2.860", pct: "67%", porPersona: "$24.281" },
  { ...ZONAS[1], personas: "911", pct: "21%", porPersona: "$24.846" },
  ZONAS[2],
];
export const VIP_MAS_MESA_CON_UPGRADES = { personas: "1.416", consumo: "$26,0 M", porPersona: "$18.362" } as const;
/** Promos 2x = productos que empiezan con «2 » (2 Tropical Gin, 2 Mistral…). */
export const BARRAS_KPI = { promoPct: "29%", promo: "$27,3 M", promoP4: "25%" } as const;

/* ── 8 · Punto de equilibrio (al 9-dic) ──
 * Costo = presupuesto de gasto del negocio 8985 (neto, $182,5 M; sin radio:
 * el Piknic 5 no tiene radio ni en presupuesto ni en OC). Ingreso por persona
 * que entró, sin IVA: tickets = (precio − descuento + 55% del cargo) / 1,19 =
 * $83,4 M (montos del backoffice de PuntoTicket); barras = Onfire / 1,19 =
 * $80,2 M; entre 4.276 personas. Marcas =
 * SUPUESTO de $40 M (el monto real no se expone). No incluye producto de
 * marcas, mesas VIP ni pases. Supone gasto fijo y la misma mezcla de público. */
export const EQUILIBRIO = {
  presupuesto: "$182,5 M",
  artistica: "$26,4 M",
  marcas: "$40 M",
  porCubrir: "$142,5 M",
  porPersona: "$38.272",
  porPersonaTickets: "$19.515",
  porPersonaBarras: "$18.757",
  conMarcas: 3723,
  sinMarcas: 4768,
  entraron: 4276,
  personasPorMillon: 26,
} as const;

/** P1, P3 y P4 = publicados en el cierre del Piknic 4 (sin radio, marcas $40 M). */
export const EQUILIBRIO_CMP: {
  evento: string;
  presupuesto: string;
  porPersona: string;
  necesarias: number;
  sinMarcas: number;
  entraron: number;
  actual?: boolean;
}[] = [
  { evento: "Piknic 1", presupuesto: "$170,4 M", porPersona: "$31.268", necesarias: 4170, sinMarcas: 5449, entraron: 3113 },
  { evento: "Piknic 3", presupuesto: "$174,3 M", porPersona: "$31.779", necesarias: 4226, sinMarcas: 5486, entraron: 3037 },
  { evento: "Piknic 4", presupuesto: "$184,4 M", porPersona: "$34.573", necesarias: 4177, sinMarcas: 5335, entraron: 4142 },
  { evento: "Piknic 5", presupuesto: "$182,5 M", porPersona: "$38.272", necesarias: 3723, sinMarcas: 4768, entraron: 4276, actual: true },
];

/* ── 9 · OC contra presupuesto (millones de pesos netos, al 9-dic) ──
 * marts.finanzas_gastos (incluir_en_totales) contra
 * marts.finanzas_presupuesto_items del negocio 8985. Con respaldo = justificado.
 * responsable = el confirmado en el cierre del Piknic 4. */
export const OC: {
  categoria: string;
  responsable?: string;
  presupuesto: string;
  emitido: string | null;
  conFactura: string | null;
  pct: number | null;
}[] = [
  { categoria: "Operaciones", presupuesto: "52,0", emitido: "6,7", conFactura: "0,6", pct: 13 },
  { categoria: "Producción site", responsable: "Rodrigo Saavedra", presupuesto: "29,3", emitido: "24,1", conFactura: null, pct: 82 },
  { categoria: "Producción técnica", responsable: "Rodrigo Saavedra", presupuesto: "28,8", emitido: "10,2", conFactura: null, pct: 35 },
  { categoria: "Artística", presupuesto: "26,4", emitido: "4,0", conFactura: "0,3", pct: 15 },
  { categoria: "Logística y bodega", responsable: "Rodrigo Saavedra", presupuesto: "12,9", emitido: "10,9", conFactura: "0,3", pct: 84 },
  { categoria: "Seguridad", responsable: "Rodrigo Saavedra", presupuesto: "11,3", emitido: "14,4", conFactura: null, pct: 128 },
  { categoria: "Marketing", presupuesto: "7,7", emitido: null, conFactura: null, pct: null },
  { categoria: "Permisos y autoridades", presupuesto: "5,8", emitido: "0,6", conFactura: null, pct: 10 },
  { categoria: "Venue", presupuesto: "4,6", emitido: null, conFactura: null, pct: null },
  { categoria: "Sueldos", presupuesto: "3,0", emitido: null, conFactura: null, pct: null },
  { categoria: "Contenidos y experiencias", presupuesto: "0,6", emitido: "0,6", conFactura: "0,2", pct: 100 },
  { categoria: "Sostenibilidad", presupuesto: "0,1", emitido: null, conFactura: null, pct: null },
];
export const OC_TOTAL = { presupuesto: "182,5", emitido: "71,4", conFactura: "1,5", nOc: 41, pct: 39 };

/** Todas las OC del Piknic 5 tienen fecha hasta el día del evento: 39% del
 *  presupuesto (meta acordada en el Piknic 3: 95%). P4 y P3 = publicados (sin
 *  radio). sinOc = presupuesto menos OC, sumando solo categorías bajo lo
 *  presupuestado. */
export const OC_ANTES = { pct: 39, piknic4: 43, piknic3: 49, meta: 95, sinOc: "$114,2 M" } as const;

export const OC_PAGO = {
  conFactura: "$1,5 M",
  pctFactura: 2,
  sinFactura: "$70,0 M",
  ocSinFactura: 36,
  /** Fecha de la OC + plazo de su forma de pago (a 30 o 60 días, al día), montos netos. */
  calendario: [
    { cuando: "ya exigibles", monto: "$3,9 M" },
    { cuando: "del 25 al 31-dic", monto: "$57,1 M" },
    { cuando: "del 2 al 5-ene", monto: "$7,4 M" },
    { cuando: "el 29-ene", monto: "$2,8 M" },
  ],
} as const;

/* ── 10 · Pagos según el estado de la OC en Unabase ──
 * finanzas.unabase_gasto_dtc, carga del 9-dic; los cuatro Piknic recalculados
 * ese día con la misma regla del cierre del Piknic 4: montos con IVA (total del
 * documento), sin anulados. Cerrada = pagada completa; Pagada = rendiciones;
 * Emitida = por pagar, puede tener abonos («pago»). Pagado = cerradas + pagadas
 * + abonos. Desde fines de noviembre el P1 y el P3 suman 162 y 182 boletas de
 * honorarios del personal ($12,5 M y $14,6 M, emitidas); el P5 tiene 3. */
export type OcEstadoCelda = { n: number; monto: string; abonado?: string };
export const OC_ESTADOS: {
  evento: string;
  dias: number;
  cerrada: OcEstadoCelda;
  pagada: OcEstadoCelda;
  emitida: OcEstadoCelda;
  total: OcEstadoCelda;
  pagado: string;
  pct: string;
  actual?: boolean;
}[] = [
  {
    evento: "Piknic 1",
    dias: 88,
    cerrada: { n: 18, monto: "$79,7 M" },
    pagada: { n: 2, monto: "$0,4 M" },
    emitida: { n: 200, monto: "$112,1 M", abonado: "$5,0 M" },
    total: { n: 220, monto: "$192,2 M" },
    pagado: "$85,1 M",
    pct: "44%",
  },
  {
    evento: "Piknic 3",
    dias: 67,
    cerrada: { n: 17, monto: "$37,2 M" },
    pagada: { n: 2, monto: "$0,2 M" },
    emitida: { n: 227, monto: "$115,2 M", abonado: "$10,2 M" },
    total: { n: 246, monto: "$152,6 M" },
    pagado: "$47,6 M",
    pct: "31%",
  },
  {
    evento: "Piknic 4",
    dias: 32,
    cerrada: { n: 10, monto: "$18,9 M" },
    pagada: { n: 2, monto: "$0,6 M" },
    emitida: { n: 58, monto: "$132,6 M", abonado: "$17,6 M" },
    total: { n: 70, monto: "$152,1 M" },
    pagado: "$37,1 M",
    pct: "24%",
  },
  {
    evento: "Piknic 5",
    dias: 3,
    cerrada: { n: 0, monto: "—" },
    pagada: { n: 1, monto: "$0,3 M" },
    emitida: { n: 38, monto: "$84,1 M" },
    total: { n: 39, monto: "$84,4 M" },
    pagado: "$0,3 M",
    pct: "0,4%",
    actual: true,
  },
];

/* ── 11 · Lo que viene: próximos eventos contra los mismos plazos (al 9-dic) ──
 * glovox.categoriaEvento con fecha futura (sin corporativos, eventos de marca
 * ni La Cava Jumbo), hasta el Piknic 7. Venta = primer día con 10 o más
 * entradas pagadas; negocio = fecha de asignación en Unabase (mart del 9-dic);
 * Gantt = tareas en glovox-produccion por ID de hoja. */
export type EstadoProximo = { texto: string; tone: Tone; detalle?: string };
export const PROXIMOS: {
  evento: string;
  fecha: string;
  faltan: number;
  venta: EstadoProximo;
  negocio: EstadoProximo;
  gantt: EstadoProximo;
}[] = [
  {
    evento: "Bocas Moradas 11",
    fecha: "sáb 19-dic",
    faltan: 10,
    venta: { texto: "24 días antes", tone: "error", detalle: "desde el 25-nov · 94 pagadas" },
    negocio: { texto: "sin negocio", tone: "error", detalle: "el plazo venció el 19-nov" },
    gantt: { texto: "sin tareas", tone: "error" },
  },
  {
    evento: "TKM Fest",
    fecha: "sáb 9-ene",
    faltan: 31,
    venta: { texto: "sin salir", tone: "error", detalle: "63 pagadas, ningún día con 10; el mínimo vence el 10-dic" },
    negocio: { texto: "44 días antes", tone: "success", detalle: "asignado el 26-nov" },
    gantt: { texto: "sin tareas", tone: "pending" },
  },
  {
    evento: "Piknic 6",
    fecha: "dom 10-ene",
    faltan: 32,
    venta: { texto: "47 días antes", tone: "success", detalle: "desde el 24-nov · 384 pagadas" },
    negocio: { texto: "47 días antes", tone: "success", detalle: "asignado el 24-nov" },
    gantt: { texto: "sin tareas", tone: "pending" },
  },
  {
    evento: "Sundeck Mathame",
    fecha: "sáb 23-ene",
    faltan: 45,
    venta: { texto: "130 días antes", tone: "success", detalle: "2.276 pagadas" },
    negocio: { texto: "71 días antes", tone: "success", detalle: "asignado el 13-nov" },
    gantt: { texto: "106 tareas", tone: "pending", detalle: "sin cambios desde el 5-nov" },
  },
  {
    evento: "Piknic 7",
    fecha: "sáb 13-feb",
    faltan: 66,
    venta: { texto: "sin salir", tone: "pending", detalle: "el ideal vence el 15-dic" },
    negocio: { texto: "sin negocio", tone: "neutral", detalle: "plazo: 14-ene" },
    gantt: { texto: "sin tareas", tone: "neutral" },
  },
];

/** Qué dijo el público en redes. Informe del 9-dic de la sesión «Pipeline
 *  Metricool» (data-governance/docs/informes/2026-12-09_percepcion_rrss_piknic5.md):
 *  Instagram y Facebook de Piknic Électronik Santiago vía Metricool
 *  (metricool.post_comments). 123 comentarios posteriores al evento, 75
 *  evaluativos codificados a mano. Solo hay datos del después. Frases cortas
 *  del público, sin nombres de usuario. */
export const PUBLICO = {
  comentarios: 123,
  evaluativos: 75,
  tono: { positivo: "52%", mixto: "8%", negativo: "40%" },
  baseNegativos: 36,
  respuestasMarca: 0,
  gusto: [
    { que: "Rossi, el gran favorito", detalle: "«Rossi tenía que cerrar»; piden que hubiera tocado más" },
    { que: "Haus of Wonder y la apertura con yoga", detalle: "«debieron tocar más tarde»" },
    { que: "La experiencia general", detalle: "«qué bien lo pasamos», «increíble»" },
  ],
  noGusto: [
    {
      tema: "El lugar: Parque Ciudad Empresarial",
      menciones: 11,
      dicen: "Tierra que se levanta («peladero»), sin pasto, poca sombra para tantas entradas, calor y sonido que rebota atrás. Piden volver a Padre Hurtado o al Intercomunal.",
    },
    {
      tema: "El público",
      menciones: 11,
      dicen: "«Cuicos», gente que conversa en vez de bailar, menores ebrios y empujones.",
    },
    {
      tema: "Line up y horarios",
      menciones: 9,
      dicen: "A Dawn Patrol le reclaman que no tocó afro house (5); Rossi debió cerrar (2); críticas a las mezclas de Vivanco, con defensores (2).",
    },
    {
      tema: "Barras",
      menciones: 5,
      dicen: "«Carísimo para lo que ofrecen», lentas, piden propina; a las 15:00 casi nada abierto.",
    },
  ],
} as const;
