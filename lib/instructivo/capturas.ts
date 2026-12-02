/**
 * Guías de lectura. Se habilitan como cualquier dashboard (entradas en
 * `lib/dashboards-catalog.ts`, grant por usuario desde el admin), pero no son
 * cards: cada una es un botón que despliega la guía en un panel lateral.
 *  - Guía rápida (`instructivo`): recorrido por todos los dashboards; botón en
 *    la portada y página /instructivo.
 *  - Instructivo de Finanzas (`finanzas.instructivo`): Cierre mensual y Cierre
 *    de negocio con capturas anotadas; botón en el hub /finanzas y página
 *    /finanzas/instructivo.
 *
 * Las capturas son PNG con cifras de Glovox: viven en `content/instructivo/`
 * (fuera de `public/`) y las entrega `/api/instructivo/capturas/[nombre]`, que
 * exige sesión + grant del instructivo de Finanzas. Solo se sirven los nombres
 * de esta lista: nunca se arma una ruta de archivo con texto libre. Para
 * regenerar una captura, reemplaza el PNG manteniendo el nombre y actualiza su
 * ancho y alto (píxeles reales; se tomaron a escala 2).
 */
export const GUIA_RAPIDA_PATH = "/instructivo";
export const INSTRUCTIVO_FINANZAS_PATH = "/finanzas/instructivo";
/** Rutas de las guías: la portada no las muestra como cards. */
export const GUIAS_PATHS: readonly string[] = [GUIA_RAPIDA_PATH, INSTRUCTIVO_FINANZAS_PATH];

export interface Captura {
  nombre: string;
  ancho: number;
  alto: number;
  alt: string;
}

export const CAPTURAS = {
  filtros: { nombre: "01-filtros", ancho: 2848, alto: 740, alt: "Filtros de Cierre mensual: Eventos, Áreas, Año y Montos" },
  periodo: { nombre: "02-periodo", ancho: 2848, alto: 268, alt: "Selectores Período y Comparar del Análisis financiero" },
  eerr: { nombre: "03-eerr-tabla", ancho: 2800, alto: 1510, alt: "Estado de resultados por temporada, de 21-22 a 26-27" },
  evolucion: { nombre: "04-evolucion-temporada", ancho: 2800, alto: 896, alt: "Evolución de ingresos por área, por temporada" },
  metas: { nombre: "05-metas", ancho: 2832, alto: 1102, alt: "Metas 2026 de Producción de eventos propios y Corporativos" },
  diferencia: { nombre: "06-diferencia", ancho: 2748, alto: 1237, alt: "Qué explica la diferencia: 25-26 contra 24-25 por categoría de evento" },
  estadoCierre: { nombre: "07-estado-cierre", ancho: 2800, alto: 512, alt: "Estado de cierre de 2026: facturado, compras cerradas, gasto justificado y cerrados en Unabase" },
  categoria: { nombre: "08-resultado-categoria", ancho: 2800, alto: 1272, alt: "Resultado por categoría de evento en 2025" },
  vertical: { nombre: "09-analisis-vertical", ancho: 2800, alto: 1722, alt: "Análisis vertical: cada categoría de gasto como porcentaje del ingreso" },
  tarjetas: { nombre: "10-tarjetas", ancho: 2832, alto: 406, alt: "Tarjetas del Resumen ejecutivo de 2026, con el top cliente externo" },
  encabezado: { nombre: "11-negocio-encabezado", ancho: 2832, alto: 738, alt: "Encabezado del cierre de Piknic 4 25-26 con su estado de cierre" },
  inputs: { nombre: "12-inputs-externos", ancho: 2832, alto: 1446, alt: "Inputs externos de Piknic 4 25-26: ingresos por fuente" },
  resultado: { nombre: "13-resultado-negocio", ancho: 2832, alto: 1246, alt: "Resultado del negocio: esperado y real" },
  comparacion: { nombre: "14-comparacion", ancho: 2832, alto: 1897, alt: "Comparación de Piknic 4 25-26 con Piknic 4 24-25" },
} as const satisfies Record<string, Captura>;

const NOMBRES = new Set<string>(Object.values(CAPTURAS).map((c) => c.nombre));

export function esCapturaValida(nombre: string): boolean {
  return NOMBRES.has(nombre);
}

export function capturaSrc(c: Captura): string {
  return `/api/instructivo/capturas/${c.nombre}`;
}
