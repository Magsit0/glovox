/**
 * Geometría de la línea de tiempo del hub `/cierres`: dónde cae cada fecha en
 * el eje y dónde va la tarjeta de cada evento, encima de su fecha.
 *
 * El eje es proporcional al tiempo (mismos px por día), salvo los tramos
 * largos sin eventos (más de `corteDias`), que se dibujan cortados con un
 * ancho fijo y su duración escrita. Así dos cierres separados por un año no
 * obligan a recorrer un año de eje. La escala es fija (no se encoge para que
 * todo quepa): el hub la muestra con scroll horizontal, abierto en lo último.
 *
 * Las tarjetas se ubican lo más cerca posible de su fecha sin taparse
 * (mínimos cuadrados con orden y separación mínima, resuelto por
 * "pool adjacent violators"); una línea une cada tarjeta con su punto.
 */

const DIA_MS = 86_400_000;
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Días desde epoch de una fecha ISO `YYYY-MM-DD` (sin zona horaria). */
export function diaDe(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DIA_MS);
}

function fechaDe(dia: number): Date {
  return new Date(dia * DIA_MS);
}

export interface OpcionesLinea {
  /** Ancho de cada tarjeta, px. */
  anchoTarjeta: number;
  /** Espacio mínimo entre tarjetas, px. */
  separacion: number;
  /** Un tramo sin eventos más largo que esto se corta. */
  corteDias: number;
  /** Ancho con que se dibuja un tramo cortado, px. */
  anchoCorte: number;
  /** Días de eje antes del primer punto y después del último. */
  margenDias: number;
  /** Escala fija del eje, px por día. No se ajusta para que todo quepa: la
   *  línea puede ser más ancha que la pantalla y se recorre con scroll. */
  pxDia: number;
}

export const OPCIONES_LINEA: OpcionesLinea = {
  anchoTarjeta: 184,
  separacion: 16,
  corteDias: 60,
  anchoCorte: 88,
  margenDias: 5,
  pxDia: 16,
};

export interface TarjetaUbicada<T> {
  item: T;
  /** Punto de la fecha en el eje. */
  x: number;
  /** Centro de la tarjeta. */
  centro: number;
}

export interface MarcaMes {
  x: number;
  mes: string;
  /** Año, solo en enero y en la primera marca tras el inicio o un corte. */
  anio?: string;
}

export interface CorteEje {
  /** Centro del corte. */
  x: number;
  etiqueta: string;
}

export interface LayoutLinea<T> {
  ancho: number;
  /** Inicio y fin del eje. */
  eje: { x0: number; x1: number };
  /** Tramos dibujados como línea continua (los cortes quedan entre ellos). */
  tramos: { x0: number; x1: number }[];
  cortes: CorteEje[];
  marcas: MarcaMes[];
  tarjetas: TarjetaUbicada<T>[];
  /** Posición de hoy en el eje. */
  hoy: number;
}

function duracion(dias: number): string {
  if (dias < 60) return `${dias} días`;
  const meses = Math.round(dias / 30.44);
  if (meses < 12) return `${meses} meses`;
  const anios = Math.floor(meses / 12);
  const resto = meses % 12;
  const a = anios === 1 ? "1 año" : `${anios} años`;
  return resto ? `${a} y ${resto} ${resto === 1 ? "mes" : "meses"}` : a;
}

/**
 * Centros lo más cerca posible de `deseados` (ordenados) con
 * `centro[i+1] - centro[i] >= paso`. Regresión isotónica sobre
 * `deseado[i] - i·paso`.
 */
function separar(deseados: number[], paso: number): number[] {
  const bloques: { suma: number; n: number }[] = [];
  deseados.forEach((d, i) => {
    bloques.push({ suma: d - i * paso, n: 1 });
    while (bloques.length > 1) {
      const b = bloques[bloques.length - 1];
      const a = bloques[bloques.length - 2];
      if (a.suma / a.n <= b.suma / b.n) break;
      bloques.splice(bloques.length - 2, 2, { suma: a.suma + b.suma, n: a.n + b.n });
    }
  });
  const out: number[] = [];
  for (const b of bloques) for (let k = 0; k < b.n; k++) out.push(b.suma / b.n);
  return out.map((v, i) => v + i * paso);
}

export function ubicarLinea<T>(
  items: readonly T[],
  fechaDeItem: (item: T) => string,
  hoyIso: string,
  op: OpcionesLinea = OPCIONES_LINEA,
): LayoutLinea<T> {
  const ordenados = items
    .map((item) => ({ item, dia: diaDe(fechaDeItem(item)) }))
    .sort((a, b) => a.dia - b.dia);
  const hoy = diaDe(hoyIso);

  // Bordes del eje: inicio, cada fecha distinta (eventos y hoy), fin.
  const puntos = [...new Set([...ordenados.map((o) => o.dia), hoy])].sort((a, b) => a - b);
  const bordes = [puntos[0] - op.margenDias, ...puntos, puntos[puntos.length - 1] + op.margenDias];

  const segmentos = bordes.slice(1).map((hasta, i) => {
    const desde = bordes[i];
    return { desde, hasta, corte: hasta - desde > op.corteDias };
  });

  const paso = op.anchoTarjeta + op.separacion;
  const { pxDia } = op;

  // Posición de cada borde.
  const xBorde = new Map<number, number>();
  let x = 0;
  xBorde.set(bordes[0], 0);
  const tramos: { x0: number; x1: number }[] = [];
  const cortes: CorteEje[] = [];
  const marcas: MarcaMes[] = [];
  let tramoAbierto = 0;
  let pedirAnio = true;
  for (const s of segmentos) {
    if (s.corte) {
      tramos.push({ x0: tramoAbierto, x1: x });
      cortes.push({ x: x + op.anchoCorte / 2, etiqueta: duracion(s.hasta - s.desde) });
      x += op.anchoCorte;
      tramoAbierto = x;
      pedirAnio = true;
    } else {
      // Marcas de mes (día 1) dentro del tramo.
      const f = fechaDe(s.desde);
      let mes = Date.UTC(f.getUTCFullYear(), f.getUTCMonth() + (f.getUTCDate() === 1 ? 0 : 1), 1);
      for (; mes / DIA_MS <= s.hasta; ) {
        const dia = mes / DIA_MS;
        if (dia > s.desde || (dia === s.desde && marcas.length === 0)) {
          const fm = fechaDe(dia);
          const enero = fm.getUTCMonth() === 0;
          marcas.push({
            x: x + (dia - s.desde) * pxDia,
            mes: MESES[fm.getUTCMonth()],
            anio: enero || pedirAnio ? String(fm.getUTCFullYear()) : undefined,
          });
          pedirAnio = false;
        }
        const fm = fechaDe(dia);
        mes = Date.UTC(fm.getUTCFullYear(), fm.getUTCMonth() + 1, 1);
      }
      x += (s.hasta - s.desde) * pxDia;
    }
    xBorde.set(s.hasta, x);
  }
  tramos.push({ x0: tramoAbierto, x1: x });
  const finEje = x;

  // Tarjetas: lo más cerca de su punto sin taparse.
  const xs = ordenados.map((o) => xBorde.get(o.dia)!);
  const centros = separar(xs, paso);

  const izquierda = Math.min(0, (centros[0] ?? 0) - op.anchoTarjeta / 2);
  const derecha = Math.max(finEje, (centros[centros.length - 1] ?? 0) + op.anchoTarjeta / 2);
  const d = -izquierda;

  return {
    ancho: Math.ceil(derecha - izquierda),
    eje: { x0: d, x1: finEje + d },
    tramos: tramos.filter((t) => t.x1 > t.x0).map((t) => ({ x0: t.x0 + d, x1: t.x1 + d })),
    cortes: cortes.map((c) => ({ ...c, x: c.x + d })),
    marcas: marcas.map((m) => ({ ...m, x: m.x + d })),
    tarjetas: ordenados.map((o, i) => ({ item: o.item, x: xs[i] + d, centro: centros[i] + d })),
    hoy: xBorde.get(hoy)! + d,
  };
}
