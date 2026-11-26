/**
 * Vistas rápidas de `/marketing/curvas`: atajos de un clic sobre el filtro
 * Categoría de evento, uno por marca de Glovox.
 *
 * Cada vista escribe SOLO el param `categorias` (regla única de filtros,
 * README › "Estándar de filtros"): no toca Evento, Temporada ni los toggles.
 * Una vista está encendida cuando Categoría coincide EXACTAMENTE con lo que
 * escribe; volver a presionarla deja Categoría en "Todas".
 *
 * Las marcas por temporada (Piknic, Sundeck, GRID) tienen una categoría por
 * temporada en `glovox.categoriaEvento` ("Piknic 26-27") dentro de una familia
 * (`CategoriaEvento2` = "Piknic"). "Actual" y "anterior" se resuelven desde los
 * datos —las dos categorías de la familia con evento más reciente—, así en
 * septiembre "actual" pasa sola a la temporada nueva. Para un usuario con país
 * Perú la familia es la variante PE ("Piknic PE") si existe.
 *
 * Los colores son la excepción deliberada a la paleta Glovox (como
 * components/lacava/theme.ts): un acento por marca, tomado de su gráfica
 * pública, usado solo como acento (punto, borde y tinte del botón encendido).
 *
 * Puro y sin React: `npm run test:vistas-rapidas`.
 */
import chroma from "chroma-js";
import type { Country } from "@/lib/queries/comunidad";

/** Lo mínimo que necesita la resolución (CurvaEventOption lo cumple). */
export type EventoCategoria = {
  categoriaEvento: string;
  categoriaEvento2: string;
  fechaEvento: string; // YYYY-MM-DD
};

type MarcaBase = {
  key: string;
  nombre: string;
  /** Acento de la marca (hex): borde del grupo encendido y, por defecto, el punto. */
  color: string;
  /** Relleno del punto si no es el acento (el borde del punto sigue siendo el acento). */
  punto?: string;
  /**
   * Fondo y texto del botón encendido cuando la marca tiene una combinación
   * propia (ej. rojo sobre amarillo). Sin esto, se calcula un tinte del acento.
   */
  encendido?: { fondo: string; tinta: string };
};

export type MarcaDef =
  | (MarcaBase & {
      tipo: "temporadas";
      /** Familia (`CategoriaEvento2`) en Chile y, si existe, en Perú. */
      familia: { chile: string; peru?: string };
    })
  | (MarcaBase & {
      tipo: "fija";
      /** Categoría (`CategoriaEvento`) que escribe el botón. */
      categoria: string;
    });

/**
 * Marcas con vista rápida, en el orden en que se muestran. Para agregar una,
 * suma una entrada acá (y su caso en vistasRapidas.checks.ts si es especial).
 *
 * Colores tomados de la gráfica pública de cada marca (2026-11-26: CSS de las
 * landings de Puntoticket y de los sitios oficiales, logos):
 * - Piknic: verde #007531 de la temporada 26-27 (cambia por temporada; en
 *   2025 era ámbar).
 * - Feria del Sánguche: rojo #FE1300 sobre amarillo #FFED00 (logo 2026).
 * - Bocas Moradas: morado ciruela #83266C (logo y sitio).
 * - Sundeck: negro y blanco (sitio y logo); encendido se invierte.
 * - GRID: rojo #FF0000 (texto del sitio y logo de the-grid.club).
 */
export const MARCAS: MarcaDef[] = [
  {
    key: "piknic",
    nombre: "Piknic",
    color: "#007531",
    tipo: "temporadas",
    familia: { chile: "Piknic", peru: "Piknic PE" },
  },
  {
    key: "fds",
    nombre: "Feria del Sánguche",
    color: "#FE1300",
    punto: "#FFED00",
    encendido: { fondo: "#FFF6A6", tinta: "#B30D00" },
    tipo: "fija",
    categoria: "FDS",
  },
  { key: "fbm", nombre: "Bocas Moradas", color: "#83266C", tipo: "fija", categoria: "FBM" },
  {
    key: "sundeck",
    nombre: "Sundeck",
    color: "#1A1A1A",
    encendido: { fondo: "#1A1A1A", tinta: "#FFFFFF" },
    tipo: "temporadas",
    familia: { chile: "Sundeck", peru: "Sundeck PE" },
  },
  {
    key: "grid",
    nombre: "GRID",
    color: "#FF0000",
    tipo: "temporadas",
    familia: { chile: "GRID", peru: "GRID PE" },
  },
];

/** Un botón: lo que escribe en Categoría y cómo se rotula. */
export type OpcionVista = {
  key: string;
  /** Rótulo corto del botón ("26-27", "Ambas", o el nombre de la marca). */
  label: string;
  /** Texto completo para el tooltip y lectores de pantalla. */
  titulo: string;
  categorias: string[];
  eventos: number;
};

export type VistaMarca = {
  marca: MarcaDef;
  /** Familia efectiva (marcas por temporada) o null. */
  familia: string | null;
  opciones: OpcionVista[];
};

/** Temporada corta de una categoría por temporada: "Piknic 26-27" → "26-27". */
export function temporadaCorta(categoria: string): string {
  const m = categoria.match(/(\d{2}-\d{2})\s*$/);
  return m ? m[1] : categoria;
}

/**
 * Resuelve las vistas contra el catálogo de eventos visible (ya acotado al
 * país por el servidor). Una marca sin eventos no aparece; una marca por
 * temporada con una sola temporada muestra solo "actual".
 */
export function resolverVistas(
  events: readonly EventoCategoria[],
  country: Country,
  marcas: readonly MarcaDef[] = MARCAS,
): VistaMarca[] {
  const familias = new Set(events.map((e) => e.categoriaEvento2).filter(Boolean));
  const out: VistaMarca[] = [];

  for (const marca of marcas) {
    if (marca.tipo === "fija") {
      const n = events.filter((e) => e.categoriaEvento === marca.categoria).length;
      if (n === 0) continue;
      out.push({
        marca,
        familia: null,
        opciones: [
          {
            key: `${marca.key}:fija`,
            label: marca.nombre,
            titulo: `${marca.nombre} · ${n} ${n === 1 ? "evento" : "eventos"}`,
            categorias: [marca.categoria],
            eventos: n,
          },
        ],
      });
      continue;
    }

    const familia =
      country === "peru" && marca.familia.peru && familias.has(marca.familia.peru)
        ? marca.familia.peru
        : marca.familia.chile;

    // Categorías de la familia, de la más reciente a la más antigua (por la
    // fecha de su último evento).
    const porCategoria = new Map<string, { max: string; n: number }>();
    for (const e of events) {
      if (e.categoriaEvento2 !== familia || !e.categoriaEvento) continue;
      const r = porCategoria.get(e.categoriaEvento) ?? { max: "", n: 0 };
      r.n++;
      if (e.fechaEvento > r.max) r.max = e.fechaEvento;
      porCategoria.set(e.categoriaEvento, r);
    }
    const orden = [...porCategoria.entries()].sort(
      (a, b) => b[1].max.localeCompare(a[1].max) || b[0].localeCompare(a[0]),
    );
    if (orden.length === 0) continue;

    const [actual, anterior] = orden;
    const opciones: OpcionVista[] = [opcion(marca, "actual", [actual])];
    if (anterior) {
      opciones.push(opcion(marca, "anterior", [anterior]));
      opciones.push(opcion(marca, "ambas", [actual, anterior]));
    }
    out.push({ marca, familia, opciones });
  }
  return out;
}

function opcion(
  marca: MarcaDef,
  cual: "actual" | "anterior" | "ambas",
  cats: [string, { n: number }][],
): OpcionVista {
  const categorias = cats.map(([c]) => c);
  const eventos = cats.reduce((s, [, r]) => s + r.n, 0);
  const temporadas = categorias.map(temporadaCorta);
  const que =
    cual === "actual"
      ? `temporada actual (${temporadas[0]})`
      : cual === "anterior"
        ? `temporada anterior (${temporadas[0]})`
        : `${temporadas[0]} y ${temporadas[1]}`;
  return {
    key: `${marca.key}:${cual}`,
    label: cual === "ambas" ? "Ambas" : temporadas[0],
    titulo: `${marca.nombre} · ${que} · ${eventos} ${eventos === 1 ? "evento" : "eventos"}`,
    categorias,
    eventos,
  };
}

/** ¿La selección de Categoría es exactamente la de esta opción? */
export function opcionActiva(
  opcion: OpcionVista,
  seleccion: ReadonlySet<string>,
): boolean {
  return (
    seleccion.size === opcion.categorias.length &&
    opcion.categorias.every((c) => seleccion.has(c))
  );
}

/** Colores de una marca para el botón. */
export type TonosMarca = {
  /** Acento: borde del grupo encendido y borde del punto. */
  acento: string;
  /** Relleno del punto. */
  punto: string;
  /** Fondo del botón encendido. */
  tinte: string;
  /** Fondo del hover (más tenue que el encendido). */
  tenue: string;
  /** Texto del botón encendido, con contraste ≥ 4.5:1 sobre `tinte`. */
  tinta: string;
  /**
   * Texto de la marca sobre fondo claro (nombre del grupo encendido, hover),
   * con contraste ≥ 4.5:1 sobre `tenue`. Difiere de `tinta` cuando el
   * encendido es oscuro (Sundeck: tinta blanca, esta casi negra).
   */
  tintaClara: string;
};

/**
 * Tonos de una marca calculados con chroma-js (la guía pide tints computados,
 * no opacidad sobre el color de marca). Sin combinación propia, el encendido es
 * un tinte claro del acento. La tinta se oscurece (o se aclara, sobre un fondo
 * oscuro) hasta cumplir contraste AA, así una marca clara sigue legible.
 */
export function tonosMarca(
  marca: Pick<MarcaBase, "color" | "punto" | "encendido">,
): TonosMarca {
  const acento = chroma(marca.color);
  const tinte = marca.encendido
    ? chroma(marca.encendido.fondo)
    : chroma.mix(acento, "#ffffff", 0.86, "rgb");
  const oscuro = tinte.luminance() < 0.2;
  let tinta = chroma(marca.encendido?.tinta ?? marca.color);
  for (let i = 0; i < 14 && chroma.contrast(tinta, tinte) < 4.5; i++) {
    tinta = oscuro ? tinta.brighten(0.35) : tinta.darken(0.35);
  }
  // El hover nunca es oscuro: un tinte muy suave del acento (o gris si el
  // acento es casi negro, como Sundeck).
  const tenue = chroma.mix(acento, "#ffffff", 0.93, "rgb");
  let tintaClara = acento;
  for (let i = 0; i < 14 && chroma.contrast(tintaClara, tenue) < 4.5; i++) {
    tintaClara = tintaClara.darken(0.35);
  }
  return {
    acento: acento.hex(),
    punto: chroma(marca.punto ?? marca.color).hex(),
    tinte: tinte.hex(),
    tenue: tenue.hex(),
    tinta: tinta.hex(),
    tintaClara: tintaClara.hex(),
  };
}
