import type { BusinessRow, FilterDefinition } from "@/lib/unabase/types";

/**
 * Bolsas anuales de gasto de cada área ("MARCAS 2026", "GASTOS OFICINA 2025"):
 * negocios sin evento donde Unabase carga gasto fijo del área. Su gasto es real
 * y queda dentro del gasto directo, pero no son eventos. Con los años ese gasto
 * fue pasando a la estructura GLOVOX (bolsas $1.193 M en 2023 → $353 M en 2026).
 */
export const BOLSA_DE_AREA =
  /^(GASTOS OFICINA|COMUNICACIONES|MARKETING|EVENTOS PROPIOS|MARCAS|BTL|DE BTL|CORPORATIVOS|COORPORATIVOS|OPERACIONES|CREATIVIDAD|BOTILLERIA|RENTAL Y OFICINA|INTERNACIONAL|LICITACIONES) 20\d{2}$/;

export const esBolsaDeArea = (nombre: string): boolean =>
  BOLSA_DE_AREA.test(nombre.trim().toUpperCase());

/**
 * Negocios sin evento, separados en tres grupos que cuentan cosas distintas.
 * "Propios sin evento asignado" es un pendiente de datos: la vista asigna el
 * evento cuando el nombre del negocio en Unabase empieza con su EventoID.
 */
export const CLIENTES_EXTERNOS = "Clientes externos";
export const ESTRUCTURA_AREAS = "Estructura de áreas";
export const PROPIOS_SIN_EVENTO = "Propios sin evento asignado";

/** Categoría de evento sin la temporada ("Piknic 25-26" → "Piknic"), o el grupo del negocio sin evento. */
export function categoriaEventoDe(r: BusinessRow): string {
  const cat = r.cat1 && r.cat1 !== "Sin dato" ? r.cat1.replace(/\s+\d{2}-\d{2}$/, "").trim() : "";
  if (cat) return cat;
  if (esBolsaDeArea(r.nombre)) return ESTRUCTURA_AREAS;
  const cliente = r.principalCliente.trim().toUpperCase();
  const esPropio = !cliente || r.principalCliente === "Sin dato" || cliente.includes("GLOVOX");
  return esPropio ? PROPIOS_SIN_EVENTO : CLIENTES_EXTERNOS;
}

export const CLIENT_FIELD_CANDIDATES: string[] = [
  "clientePrincipal",
  "principal_cliente",
  "principalCliente",
  "cliente_principal",
  "ClientePrincipal",
  "cliente",
  "Cliente",
  "NombreCliente",
  "nombre_cliente",
  "RazonSocialCliente",
  "CoP",
];

export const FILTER_DEFINITIONS: FilterDefinition[] = [
  {
    name: "area",
    label: "Área de negocio",
    getValue: (row: BusinessRow) => row.area_negocio,
    getLabel: (row: BusinessRow) => row.area_negocio,
  },
  {
    name: "categoria",
    label: "Categoría Evento 2",
    getValue: (row: BusinessRow) => row.cat2,
    getLabel: (row: BusinessRow) => row.cat2,
  },
  {
    name: "categoriaEvento1",
    label: "Categoría Evento",
    getValue: (row: BusinessRow) => row.cat1,
    getLabel: (row: BusinessRow) => row.cat1,
  },
  {
    name: "estado",
    label: "Estado negocio",
    getValue: (row: BusinessRow) => row.estado,
    getLabel: (row: BusinessRow) => row.estado,
  },
  {
    name: "evento",
    label: "Evento",
    getValue: (row: BusinessRow) => row.key,
    getLabel: (row: BusinessRow) => row.nombre,
  },
];
