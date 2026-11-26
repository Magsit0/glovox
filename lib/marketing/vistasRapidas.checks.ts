/**
 * Chequeos de lib/marketing/vistasRapidas.ts con casos cerrados.
 *   tsx lib/marketing/vistasRapidas.checks.ts  (o `npm run test:vistas-rapidas`)
 */
import assert from "node:assert/strict";
import chroma from "chroma-js";
import {
  MARCAS,
  opcionActiva,
  resolverVistas,
  temporadaCorta,
  tonosMarca,
  type EventoCategoria,
} from "./vistasRapidas";

const ev = (categoriaEvento: string, categoriaEvento2: string, fechaEvento: string): EventoCategoria => ({
  categoriaEvento,
  categoriaEvento2,
  fechaEvento,
});

const eventos: EventoCategoria[] = [
  ev("Piknic 24-25", "Piknic", "2025-04-12"),
  ev("Piknic 25-26", "Piknic", "2025-09-06"),
  ev("Piknic 25-26", "Piknic", "2026-04-18"),
  ev("Piknic 26-27", "Piknic", "2026-09-12"),
  ev("Piknic 26-27", "Piknic", "2026-12-06"),
  ev("Piknic PE 26-27", "Piknic PE", "2026-09-19"),
  ev("Pase Temporada Piknic", "Pase Temporada", "2026-01-10"),
  ev("FDS", "Feria", "2025-11-16"),
  ev("FDS", "Feria", "2026-11-15"),
  ev("FBM", "Feria", "2026-09-06"),
  ev("GRID 26-27", "GRID", "2026-12-05"),
];

const porKey = (v: ReturnType<typeof resolverVistas>) =>
  Object.fromEntries(v.map((m) => [m.marca.key, m]));

// 1. Piknic: actual = la temporada con evento más reciente; anterior; ambas.
//    Ni "Pase Temporada Piknic" ni la variante PE se cuelan en Chile.
{
  const v = porKey(resolverVistas(eventos, "chile"));
  const pk = v.piknic.opciones;
  assert.deepEqual(pk.map((o) => o.label), ["26-27", "25-26", "Ambas"]);
  assert.deepEqual(pk[0].categorias, ["Piknic 26-27"]);
  assert.deepEqual(pk[1].categorias, ["Piknic 25-26"]);
  assert.deepEqual(pk[2].categorias, ["Piknic 26-27", "Piknic 25-26"]);
  assert.equal(pk[2].eventos, 4);
  assert.match(pk[0].titulo, /temporada actual \(26-27\) · 2 eventos/);
}

// 2. Fijas: FDS y Bocas Moradas escriben su categoría; marca sin eventos no aparece.
{
  const v = porKey(resolverVistas(eventos, "chile"));
  assert.deepEqual(v.fds.opciones.map((o) => o.categorias), [["FDS"]]);
  assert.equal(v.fds.opciones[0].eventos, 2);
  assert.deepEqual(v.fbm.opciones[0].categorias, ["FBM"]);
  assert.equal(v.sundeck, undefined);
}

// 3. Una sola temporada: solo "actual", sin "anterior" ni "Ambas".
{
  const v = porKey(resolverVistas(eventos, "chile"));
  assert.deepEqual(v.grid.opciones.map((o) => o.label), ["26-27"]);
}

// 4. Perú: la familia pasa a la variante PE si existe; si no, queda la de Chile.
{
  const v = porKey(resolverVistas(eventos, "peru"));
  assert.equal(v.piknic.familia, "Piknic PE");
  assert.deepEqual(v.piknic.opciones.map((o) => o.categorias), [["Piknic PE 26-27"]]);
  assert.equal(v.grid.familia, "GRID");
}

// 5. Encendido = coincidencia exacta de Categoría.
{
  const [actual, , ambas] = porKey(resolverVistas(eventos, "chile")).piknic.opciones;
  assert.ok(opcionActiva(actual, new Set(["Piknic 26-27"])));
  assert.ok(!opcionActiva(actual, new Set(["Piknic 26-27", "FDS"])));
  assert.ok(!opcionActiva(actual, new Set()));
  assert.ok(opcionActiva(ambas, new Set(["Piknic 25-26", "Piknic 26-27"])));
}

// 6. Temporada corta.
{
  assert.equal(temporadaCorta("Piknic 26-27"), "26-27");
  assert.equal(temporadaCorta("Sundeck PE 24-25"), "24-25");
  assert.equal(temporadaCorta("FDS"), "FDS");
}

// 7. Tonos: la tinta cumple contraste AA sobre el tinte en todas las marcas.
{
  for (const m of MARCAS) {
    const t = tonosMarca(m);
    assert.ok(chroma.contrast(t.tinta, t.tinte) >= 4.5, `${m.key}: contraste ${chroma.contrast(t.tinta, t.tinte)}`);
    assert.ok(chroma.contrast(t.tintaClara, t.tenue) >= 4.5, `${m.key}: contraste claro`);
    assert.ok(chroma.contrast(t.tintaClara, "#ffffff") >= 4.5, `${m.key}: contraste sobre blanco`);
  }
}

// 8. Combinación propia: FDS enciende en amarillo con tinta roja; Sundeck se invierte.
{
  const fds = tonosMarca(MARCAS.find((m) => m.key === "fds")!);
  assert.equal(fds.tinte, "#fff6a6");
  assert.equal(fds.punto, "#ffed00");
  assert.equal(fds.acento, "#fe1300");
  const sd = tonosMarca(MARCAS.find((m) => m.key === "sundeck")!);
  assert.equal(sd.tinte, "#1a1a1a");
  assert.equal(sd.tinta, "#ffffff");
  assert.ok(chroma(sd.tenue).luminance() > 0.8, "el hover de Sundeck es claro");
}

console.log("lib/marketing/vistasRapidas: 8 grupos de chequeos OK");
