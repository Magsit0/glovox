/**
 * Contenido de la presentación de cierre del Grid Kiki 2 (The Grid: KI/KI
 * 5 hours, GLO203, ID de hoja 1245-CL-GRD, sábado 5-dic-2026, Espacio Riesco ·
 * Expo Center, de 21:00 a ~02:45). Borrador armado el 9-dic (D+4).
 *
 * Datos ESTÁTICOS: foto al 9-dic, con los mismos criterios que los cierres del
 * Piknic 4 y la FDS 26, comparado contra el Grid Kiki 1 (GLO198, 9-may-2026,
 * mismo artista y recinto) y el Klang 2 (GLO200, 5-sep-2026, sold out en Ferial).
 * - Tickets: glovox.tickets, clase ventaNoventa, sin devueltos. Venta bruta =
 *   PrecioFinal (con cargo por servicio). Personas que compraron = entradas
 *   pagadas menos upgrades (el Kiki 2 y el Klang 2 no tienen upgrades).
 * - Venta y asistentes: mientras PuntoTicket no recargue soldTickets (faltan 23
 *   entradas GENERAL de venta; la base trae además 8 cortesías de más y 4
 *   devueltos), las cifras salen del backoffice de PuntoTicket (decisión del 9-dic):
 *   · Compraron = «2. Informe Ventas»: 8.424 entradas, $352.978.750 sin cargo
 *     (ON STAGE y GENERAL ENTEL calzan al peso con la base; GENERAL trae $967.500
 *     más = las 23 que faltan). Venta bruta con cargo = base $408.028.000 + esas
 *     23 con su cargo estimado al 15% del precio = $409,1 M.
 *   · Entraron = resumen de validación a las 00:49 (8.358) + los 188 escaneos que
 *     la base registra después, hasta las 02:45 = 8.546. Por zona: General 7.690
 *     (6.341+113, 874+6, 340+16), On Stage 772 (579+22, 152+19), Mesa VIP 84 (72+12).
 *   · Curva de ingreso, tramos de compra y canales: siguen saliendo de la base
 *     (8.531 escaneos, 8.401 compras), porque PuntoTicket no los desglosa así.
 * - Barras: onfire.soldItems (SubTotal bruto). «Puerta» = 22 entradas vendidas en
 *   la puerta por Onfire ($1,1 M): cuenta como ingreso, no como barra.
 * - Unabase: marts.finanzas_* del negocio 8942 (folio 1498), montos netos; pagos
 *   según el estado de la OC en finanzas.unabase_gasto_dtc (carga del 9-dic).
 * - Pauta: getPaidMediaSummary (la de /marketing/weekly).
 * - Plan de producción: glovox-produccion, plan 1245-CL-GRD (82 tareas).
 * - Marcas: el onepager las tiene cargadas, pero sus montos NO se exponen: el
 *   punto de equilibrio va solo con público (decisión del 9-dic).
 */

import type { Tone } from "@/components/cierres/deck/primitives";
import type { FechaClaveAnotable } from "@/lib/produccion/fechas-clave";

export const META = {
  evento: "Grid Kiki 2",
  eventoId: "GLO203",
  fechaEvento: "2026-12-05",
  /** Plan en glovox-produccion (1245-CL-GRD): `tareas.evento_id`. */
  planGantt: "1245",
  /** Categoría de los plazos de fechas clave en la Gantt. */
  categoriaPlazos: "GRID",
  corte: "datos al 9-dic · 4 días después del evento",
  pdfFilename: "Cierre Grid Kiki 2 (datos al 9-dic-2026)",
} as const;

/* ── 1 · Portada ── */
export const PORTADA_FACTS: { value: string; caption: string }[] = [
  { value: "8.546", caption: "personas entraron (Kiki 1: 5.435)" },
  { value: "8.424", caption: "personas compraron su entrada, por $409,1 M (Kiki 1: 4.713)" },
  { value: "$100,3 M", caption: "vendido en barras y comida · $11.739 por persona" },
  {
    value: "139%",
    caption: "del punto de equilibrio solo con público: hacían falta unas 6.200 personas",
  },
];

/* ── 2 · Puntos de control ──
 * Plazos del Grid en la carta Gantt: salida a la venta 90 días antes y negocio
 * 30 días antes. «Line up confirmado» e «Informe de marcas» se leen en vivo de la
 * Gantt (fechas clave); para el Grid todavía no tienen plazo. */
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
    plazo: "por definir",
    quePaso: "Sin registro en la carta Gantt. KI/KI 5 hours se anunció con la venta, el 16-jun.",
    estado: "sin dato",
    tone: "neutral",
    fechaClave: "lineup_confirmado",
  },
  {
    punto: "Permisos ingresados",
    area: "Permisos y Legal",
    plazo: "3 meses antes · 5-sep",
    quePaso: "No hay registro de cuándo se ingresaron. Unabase tiene 3 OC de permisos por $0,4 M.",
    estado: "sin dato",
    tone: "neutral",
  },
  {
    punto: "Salida a la venta",
    area: "Marketing",
    plazo: "90 días antes · 6-sep",
    quePaso: "Abrió el 16-jun, 172 días antes. En junio ya iban 3.841 entradas.",
    estado: "a tiempo",
    tone: "success",
  },
  {
    punto: "Negocio en Unabase",
    area: "Producción y Finanzas",
    plazo: "30 días antes · 5-nov",
    quePaso: "Se asignó el 4-nov, 31 días antes. Las primeras OC son del 5-nov.",
    estado: "a tiempo, justo",
    tone: "success",
  },
  {
    punto: "Layout",
    area: "Producción Site",
    plazo: "80% 7 días antes · 28-nov",
    quePaso:
      "La primera versión se subió el 28-sep, 68 días antes; la v7, el 1-dic, 4 días antes. El 9-dic Producción la volvió a subir como la final (mismo archivo).",
    estado: "v7 final",
    tone: "success",
  },
  {
    punto: "Carta Gantt al día",
    area: "Producción",
    plazo: "3 días después · 8-dic",
    quePaso: "Al 9-dic, 64 de 82 tareas siguen vencidas sin cerrar.",
    estado: "abierto",
    tone: "error",
  },
  {
    punto: "Cierre de datos",
    area: "Finanzas y Datos",
    plazo: "3 días después · 8-dic",
    quePaso:
      "Faltan 23 entradas en nuestra base (pedidas a PuntoTicket el 9-dic), la venta sin facturar en Unabase y las mesas VIP en el onepager.",
    estado: "incompleto",
    tone: "error",
  },
  {
    punto: "Informe de marcas",
    area: "Comercial y Marcas",
    plazo: "por definir",
    quePaso: "Sin registro en la carta Gantt del Grid Kiki 2.",
    estado: "sin dato",
    tone: "neutral",
    fechaClave: "informe_marcas",
  },
];

/* ── 3 · Comparación con el Kiki 1 y el Klang 2 ──
 * Kiki 1: personas que entraron = 5.651 escaneos − 216 upgrades; compraron =
 * 4.930 entradas pagadas − 217 upgrades. CPA Meta = gasto en Meta de
 * getPaidMediaSummary (Kiki 1 US$10.223, Kiki 2 US$12.149, Klang 2 US$1.730) ÷
 * personas que entraron o que compraron. No es atribución. Google va aparte
 * (Kiki 2: US$1.022; Kiki 1: US$1.124). */
type Cambio = { texto: string; tone: "good" | "bad" | "eq" };

export const CMP_RESULTADO: {
  grupo: string;
  indicador: string;
  k1: string;
  kl: string;
  k2: string;
  cambio: Cambio;
}[] = [
  { grupo: "Público", indicador: "Personas que entraron", k1: "5.435", kl: "19.914", k2: "8.546", cambio: { texto: "+57%", tone: "good" } },
  { grupo: "Público", indicador: "Personas que compraron", k1: "4.713", kl: "20.244", k2: "8.424", cambio: { texto: "+79%", tone: "good" } },
  { grupo: "Venta de tickets", indicador: "Venta de tickets (bruta)", k1: "$188,6 M", kl: "$1.242,4 M", k2: "$409,1 M", cambio: { texto: "+117%", tone: "good" } },
  { grupo: "Venta de tickets", indicador: "Venta por persona que compró", k1: "$40.013", kl: "$61.373", k2: "$48.569", cambio: { texto: "+21%", tone: "good" } },
  { grupo: "Pauta en Meta", indicador: "CPA Meta por asistente", k1: "US$1,88", kl: "US$0,09", k2: "US$1,42", cambio: { texto: "−24%", tone: "good" } },
  { grupo: "Pauta en Meta", indicador: "CPA Meta por comprador", k1: "US$2,17", kl: "US$0,09", k2: "US$1,44", cambio: { texto: "−34%", tone: "good" } },
  { grupo: "Anticipación", indicador: "Salida a la venta (días antes)", k1: "51", kl: "100", k2: "172", cambio: { texto: "+121", tone: "good" } },
];

/** Entradas pagadas (sin devueltas, con upgrades) según cuántos días antes se compraron.
 * Kiki 1: las 244 de «más de 90 días» son la preventa en el DGTL de may-2025;
 * su venta abrió el 19-mar-2026. Klang 2 (aparte, en la nota): 84% más de 90 días antes. */
export const TRAMOS_VENTA: {
  evento: string;
  tramos: { mas90: number; d30a89: number; d8a29: number; ultimaSemana: number; dia: number };
  total: string;
  actual?: boolean;
}[] = [
  { evento: "Kiki 1", tramos: { mas90: 244, d30a89: 2340, d8a29: 811, ultimaSemana: 870, dia: 665 }, total: "4.930" },
  { evento: "Kiki 2", tramos: { mas90: 4541, d30a89: 1394, d8a29: 1070, ultimaSemana: 1185, dia: 211 }, total: "8.401", actual: true },
];

/* ── 4 · Venta: por qué link llegó cada compra ──
 * Referido de la entrada pagada, sin upgrades: FF = Club Glovox, PM_GG = Google
 * (en el Kiki 2, todo PM_GG_PMAX_MIX, Performance Max; 574 en noviembre),
 * ORG_LT = Linktree. Kiki 2 sobre 8.401, Kiki 1 sobre 4.713, Klang 2 sobre 20.244. */
export const CANALES_CLAVE: {
  canal: string;
  que: string;
  k1: string;
  kl: string;
  k2: string;
  pctK1: string;
  pctKl: string;
  pctK2: string;
}[] = [
  {
    canal: "Club Glovox",
    que: "Cada miembro comparte su link personal y suma puntos por cada entrada que vende.",
    k1: "450",
    kl: "2.146",
    k2: "771",
    pctK1: "10%",
    pctKl: "11%",
    pctK2: "9%",
  },
  {
    canal: "Google Ads",
    que: "Anuncios pagados de Google con link rastreado (PM_GG). En el Kiki 2, Performance Max.",
    k1: "37",
    kl: "0",
    k2: "771",
    pctK1: "1%",
    pctKl: "0%",
    pctK2: "9%",
  },
  {
    canal: "Linktree",
    que: "El link de la bio de Instagram. En el Kiki 2 no aparece ninguna compra con este código.",
    k1: "321",
    kl: "267",
    k2: "0",
    pctK1: "7%",
    pctKl: "1%",
    pctK2: "0%",
  },
];
export const SIN_CODIGO = { k1: "73%", kl: "85%", k2: "79%" } as const;

/* ── 5 · Ingreso por hora (escaneos en el acceso, tramos de 30 minutos) ──
 * glovox.tickets, HoraQuemado (hora local). El Kiki 1 abrió a las 16:30 con
 * talento local; el Kiki 2, a las 21:00. Kiki 1: 2 escaneos sueltos a las 11:00
 * del día siguiente quedan fuera del gráfico. */
export const INGRESO_HORA: { hora: string; k2: number; k1: number }[] = [
  { hora: "16:30", k2: 0, k1: 13 },
  { hora: "17:00", k2: 0, k1: 23 },
  { hora: "17:30", k2: 0, k1: 114 },
  { hora: "18:00", k2: 0, k1: 375 },
  { hora: "18:30", k2: 0, k1: 986 },
  { hora: "19:00", k2: 0, k1: 524 },
  { hora: "19:30", k2: 0, k1: 182 },
  { hora: "20:00", k2: 0, k1: 142 },
  { hora: "20:30", k2: 0, k1: 237 },
  { hora: "21:00", k2: 429, k1: 260 },
  { hora: "21:30", k2: 658, k1: 383 },
  { hora: "22:00", k2: 1055, k1: 431 },
  { hora: "22:30", k2: 1827, k1: 544 },
  { hora: "23:00", k2: 1991, k1: 476 },
  { hora: "23:30", k2: 1451, k1: 422 },
  { hora: "00:00", k2: 777, k1: 237 },
  { hora: "00:30", k2: 219, k1: 136 },
  { hora: "01:00", k2: 76, k1: 83 },
  { hora: "01:30", k2: 27, k1: 54 },
  { hora: "02:00", k2: 16, k1: 16 },
  { hora: "02:30", k2: 5, k1: 7 },
  { hora: "03:00", k2: 0, k1: 4 },
];
export const INGRESO_RESUMEN = {
  total: "8.531",
  totalK1: "5.651",
  horaPunta: "22:31 a 23:31",
  horaPuntaPersonas: "3.828",
  horaPuntaPct: "45%",
  horaPuntaK1: "1.681",
  pico15: "22:56 a 23:11",
  pico15Personas: "1.102",
  pico15PorMinuto: 73,
  primerMinuto: "21:19",
  primerMinutoPersonas: 96,
  mitad: "23:04",
  noventa: "00:07",
  noventaK1: "23:57",
  antes22: "1.087",
  antes22Pct: "13%",
} as const;

/* ── 6 · Mapa de ventas ──
 * Imagen: components/cierres/grid-kiki-2/mapa-ventas.jpg, del mapa de
 * GLOVOX/mapas-ventas/Grid Kiki 2 26-27, sobre el layout v7 (1-dic) que
 * Producción subió a la carta Gantt. Interactivo en /cierres/mapas/grid-kiki-2. */
export const MAPA_ALT =
  "Plano de Espacio Riesco con globos de venta de Onfire por punto: Tótem Glovox $19,3 M junto al acceso, Barra General Glovox $15,7 M, Barra Pepsi $13,2 M y Heineken $9,0 M en el borde sur, Red Bull $9,3 M en el sector oriente, Barra VIP JW $8,4 M en la zona VIP y Barra Entel $8,1 M; 7.690 asistentes en General, 772 en On Stage y 84 en Mesa VIP; una flecha de General a On Stage marca 154 upgrades a VIP del Club";

/* ── 7 · On Stage y general ──
 * Personas = ingresados por tipo según PuntoTicket a las 00:49 + escaneos
 * posteriores de la base (hasta las 02:45), por su entrada. Upgrades a VIP
 * (10-dic): 154 personas entraron con General y pasaron a On Stage con un canje
 * del Club Glovox en admin.glovox.io (Upgrade VIP (x2) PRIME 148, para mí 2,
 * Meet & Greet 2, para un amig@ 2; cada canje = 1 persona; canjes, no validados
 * en puerta). Sin upgrades de PuntoTicket. NO se mueven de zona: el usuario
 * prefiere mostrar las cifras por entrada y explicar los upgrades aparte.
 * General = GENERAL, GENERAL ENTEL y GENERAL. (cortesía); On Stage = ON STAGE y
 * ON STAGE. (zona VIP, su barra es la Barra VIP JW); Mesa VIP = VIP MESA (Barra
 * VIP MESA). Consumo = todo Onfire en las barras de esa zona, sin «Puerta».
 * Kiki 1, misma regla: Grid Experience (509 personas, Barra VIP $9,5 M), Mesa
 * VIP (153, Mesa VIP + Mesa VIP incluido $4,6 M), general el resto sin upgrades
 * (4.773, $69,2 M). */
export const ZONAS: {
  zona: string;
  personas: string;
  pct: string;
  consumo: string;
  porPersona: string;
  parcial?: boolean;
  porPersonaK1: string;
}[] = [
  { zona: "General", personas: "7.690", pct: "90%", consumo: "$91,5 M", porPersona: "$11.898", porPersonaK1: "$14.494" },
  { zona: "On Stage", personas: "772", pct: "9%", consumo: "$8,4 M", porPersona: "$10.922", porPersonaK1: "$18.665" },
  { zona: "Mesa VIP", personas: "84", pct: "1%", consumo: "$0,4 M", porPersona: "$4.595", parcial: true, porPersonaK1: "$30.196" },
];
/** Upgrades a VIP del Club Glovox (admin.glovox.io): se muestran aparte, sin moverlos de zona. */
export const UPGRADES_VIP = { club: 154, puntoticket: 0 } as const;
/** Misma tabla moviendo los upgrades a On Stage (switch de la lámina 7, como en
 *  el Piknic 5; pedido de Maximiliano el 10-dic): las 154 personas salen de
 *  General y entran a On Stage; el consumo de cada zona no cambia. Onfire GLO203
 *  sin «Puerta»: General $91.499.100, On Stage $8.431.980 (Barra VIP JW,
 *  presencial y app), mesa $386.000; total $100.317.080. Kiki 1 queda por
 *  entrada: sus upgrades del Club no se calcularon. */
export const ZONAS_CON_UPGRADES: typeof ZONAS = [
  { ...ZONAS[0], personas: "7.536", pct: "88%", porPersona: "$12.142" },
  { ...ZONAS[1], personas: "926", pct: "11%", porPersona: "$9.106" },
  ZONAS[2],
];
export const ZONAS_TOTAL = { personas: "8.546", consumo: "$100,3 M", porPersona: "$11.739", porPersonaK1: "$15.327" };

/** Mesas VIP: entradas emitidas y escaneadas. */
export const MESAS = { emitidasK2: 240, entraronK2: 84, emitidasK1: 266, entraronK1: 153 } as const;

/* ── 8 · Qué dijo el público (pedido del 9-dic) ──
 * Informe «Percepción del público en redes» (data-governance,
 * docs/informes/2026-12-09_percepcion_rrss_kiki2.md): Instagram de The GRID
 * Santiago vía Metricool, 31 posts sobre KI/KI con 2.239 comentarios. Tono y
 * temas del día después codificados a mano (68 comentarios evaluativos; temas
 * sobre los 31 negativos o mixtos, un comentario puede tocar varios). Sin
 * nombres de usuario. Agua sin tapa: Onfire vendió 5.252 «Agua mineral
 * Cachantun sin Tapa» y 2.240 promos de 2 ($26,8 M en total). */
export const PUBLICO = {
  comentarios: "2.239",
  posts: 31,
  tono: { positivo: 54, mixto: 15, negativo: 31, base: 68 },
  respuestasDespues: 0,
  postFeedback: 73,
  antes: { total: "2.100", reventa: "29%", sorteo: "22%" },
} as const;

export const PUBLICO_RECLAMOS: { tema: string; menciones: number; dicen: string }[] = [
  { tema: "Botellas de agua sin tapa", menciones: 14, dicen: "se derrama al bailar, piso mojado, inseguro" },
  { tema: "Calor y ventilación", menciones: 12, dicen: "«un sauna», «un horno»; también en el Klang 2" },
  { tema: "Sobreventa o recinto chico", menciones: 7, dicen: "«el Expocenter quedó chico»" },
  { tema: "Barra Entel lenta", menciones: 2, dicen: "comparada con la de Heineken" },
  { tema: "Seguridad agresiva", menciones: 2, dicen: "" },
  { tema: "Valor de On Stage y VIP", menciones: 2, dicen: "" },
];

/* ── 8 · Punto de equilibrio (al 9-dic), solo con público ──
 * Costo = presupuesto de gasto del negocio (neto). Ingreso por persona que
 * entró, sin IVA: tickets = (precio − descuento + 55% del cargo por servicio) /
 * 1,19 = $322,6 M (base + las 23 que faltan, según PuntoTicket); Onfire / 1,19 =
 * $85,3 M (incluye las 22 entradas de puerta); entre 8.546 personas. Sin marcas, producto de marcas, mesas VIP ni canje
 * (decisión del 9-dic: los montos de marcas no se exponen). Supone gasto fijo. */
export const EQUILIBRIO = {
  presupuesto: "$294,2 M",
  artistica: "$70,1 M",
  porPersona: "$47.722",
  porPersonaTickets: "$37.746",
  porPersonaBarras: "$9.976",
  necesarias: 6165,
  entraron: 8546,
  personasPorMillon: 21,
} as const;

/**
 * La misma cuenta para los tres Grid, con el presupuesto de gasto de cada
 * negocio en Unabase (Kiki 1 8540: $220,7 M; Klang 2 8764: $944,1 M). Ojo con el
 * Kiki 1: sus OC terminaron en $364,8 M, 65% sobre el presupuesto (artística
 * $90,2 M contra $69,4 M; sueldos y venue sin presupuesto cargado); con ese
 * gasto necesitaba unas 9.100 personas (60%). El Klang 2 gastó $868,7 M.
 */
export const EQUILIBRIO_CMP: {
  evento: string;
  presupuesto: string;
  porPersona: string;
  necesarias: number;
  entraron: number;
  actual?: boolean;
}[] = [
  { evento: "Kiki 1", presupuesto: "$220,7 M", porPersona: "$40.098", necesarias: 5504, entraron: 5435 },
  { evento: "Klang 2", presupuesto: "$944,1 M", porPersona: "$59.109", necesarias: 15973, entraron: 19914 },
  { evento: "Kiki 2", presupuesto: "$294,2 M", porPersona: "$47.722", necesarias: 6165, entraron: 8546, actual: true },
];
export const EQUILIBRIO_K1_REAL = { gasto: "$364,8 M", sobre: "65%", necesarias: 9097, pct: 60 } as const;

/* ── 9 · OC contra presupuesto (millones de pesos netos, al 9-dic) ──
 * marts.finanzas_presupuesto_items y finanzas_gastos (incluir_en_totales) del
 * negocio 8942. Con respaldo = con factura, boleta o rendición registrada. */
export const OC: {
  categoria: string;
  presupuesto: string;
  emitido: string | null;
  conFactura: string | null;
  pct: number | null;
}[] = [
  { categoria: "Artística", presupuesto: "70,1", emitido: "0,9", conFactura: "0,8", pct: 1 },
  { categoria: "Producción técnica", presupuesto: "56,3", emitido: "74,6", conFactura: "16,1", pct: 133 },
  { categoria: "Operaciones", presupuesto: "54,8", emitido: "8,6", conFactura: "0,7", pct: 16 },
  { categoria: "Producción site", presupuesto: "32,5", emitido: "25,8", conFactura: null, pct: 79 },
  { categoria: "Venue", presupuesto: "32,2", emitido: "31,5", conFactura: null, pct: 98 },
  { categoria: "Seguridad", presupuesto: "16,8", emitido: "16,8", conFactura: null, pct: 100 },
  { categoria: "Marketing", presupuesto: "16,3", emitido: "0,8", conFactura: "0,8", pct: 5 },
  { categoria: "Permisos y autoridades", presupuesto: "8,3", emitido: "0,4", conFactura: "0,1", pct: 5 },
  { categoria: "Sueldos", presupuesto: "4,1", emitido: null, conFactura: null, pct: null },
  { categoria: "Logística y bodega", presupuesto: "2,5", emitido: "0,4", conFactura: null, pct: 18 },
  { categoria: "Sostenibilidad", presupuesto: "0,4", emitido: null, conFactura: null, pct: null },
];
export const OC_TOTAL = { presupuesto: "294,2", emitido: "159,8", conFactura: "18,5", nOc: 46, pct: 54 };

/** OC con fecha hasta el día del evento, como % del presupuesto (meta del Piknic 3: 95%).
 * Kiki 2 = $159,4 M de $294,2 M. Kiki 1 = $161,3 M de $220,7 M (73%), pero
 * terminó gastando $364,8 M: lo emitido antes fue el 44% del gasto final.
 * Klang 2 = $574,9 M de $944,1 M. */
export const OC_ANTES = { pct: 54, kiki1: 73, kiki1Final: 44, klang2: 61, meta: 95, sinOc: "$134,4 M" } as const;

/* ── 10 · Pagos según el estado de la OC ──
 * finanzas.unabase_gasto_dtc (carga del 9-dic, 09:15), montos con IVA, sin
 * anuladas. Pagado = OC cerradas y pagadas + abonos a OC emitidas. Días = desde
 * el evento hasta el 9-dic. */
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
    evento: "Kiki 1",
    dias: 214,
    cerrada: { n: 234, monto: "$311,1 M" },
    pagada: { n: 2, monto: "$0,2 M" },
    emitida: { n: 27, monto: "$59,7 M", abonado: "$5,0 M" },
    total: { n: 263, monto: "$371,1 M" },
    pagado: "$316,6 M",
    pct: "85%",
  },
  {
    evento: "Klang 2",
    dias: 95,
    cerrada: { n: 42, monto: "$425,2 M" },
    pagada: { n: 1, monto: "$0,2 M" },
    emitida: { n: 404, monto: "$543,2 M", abonado: "$89,9 M" },
    total: { n: 447, monto: "$968,6 M" },
    pagado: "$515,4 M",
    pct: "53%",
  },
  {
    evento: "Kiki 2",
    dias: 4,
    cerrada: { n: 1, monto: "$0,1 M" },
    pagada: { n: 1, monto: "$0,3 M" },
    emitida: { n: 44, monto: "$188,7 M", abonado: "$0" },
    total: { n: 46, monto: "$189,1 M" },
    pagado: "$0,4 M",
    pct: "0,2%",
    actual: true,
  },
];

/** Calendario estimado (fecha de la OC + plazo de su forma de pago), montos netos.
 * 39 de 46 OC son «a 30 días». Unabase no guarda la fecha de pago. */
export const OC_PAGO_CALENDARIO: { cuando: string; monto: string }[] = [
  { cuando: "ya exigibles", monto: "$36,9 M" },
  { cuando: "del 12 al 19-dic", monto: "$11,0 M" },
  { cuando: "del 23-dic al 5-ene", monto: "$105,2 M" },
  { cuando: "del 19 al 22-ene", monto: "$4,7 M" },
];

/* ── 11 · Lo que viene: próximos eventos contra los mismos plazos (al 9-dic) ──
 * glovox.categoriaEvento con fecha futura (sin corporativos, La Cava Jumbo ni
 * pases). Venta = primer día con 10 o más entradas pagadas; negocio = fecha de
 * asignación en Unabase (mart del 9-dic); Gantt = tareas en glovox-produccion. */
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
    venta: { texto: "24 días antes", tone: "error", detalle: "94 pagadas" },
    negocio: { texto: "sin negocio", tone: "error", detalle: "el plazo venció el 19-nov" },
    gantt: { texto: "sin tareas", tone: "error" },
  },
  {
    evento: "TKM Fest",
    fecha: "sáb 9-ene",
    faltan: 31,
    venta: { texto: "63 pagadas", tone: "pending", detalle: "ningún día con 10; el mínimo vence el 10-dic" },
    negocio: { texto: "44 días antes", tone: "success", detalle: "asignado el 26-nov" },
    gantt: { texto: "sin tareas", tone: "error" },
  },
  {
    evento: "Piknic 6",
    fecha: "dom 10-ene",
    faltan: 32,
    venta: { texto: "47 días antes", tone: "success", detalle: "384 pagadas" },
    negocio: { texto: "47 días antes", tone: "success", detalle: "asignado el 24-nov" },
    gantt: { texto: "sin tareas", tone: "error" },
  },
  {
    evento: "Sundeck Mathame",
    fecha: "sáb 23-ene",
    faltan: 45,
    venta: { texto: "130 días antes", tone: "success", detalle: "1.825 pagadas" },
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
