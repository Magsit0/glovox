import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgSchema,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { EtapaCampana } from "@/lib/inversion-medios/etapas";

// Re-export para consumidores que ya importan EtapaCampana desde @/db/schema.
export type { EtapaCampana };

// Cómo se reparte Neon entre los proyectos (un mismo servidor):
//  - Base `glovox-data`:
//      · schema `data`   → tablas EXCLUSIVAS de glovox-data (las de este archivo).
//      · schema `ops`    → tablas exclusivas de glovox-operaciones.
//      · schema `public` → solo las COMPARTIDAS por ambos proyectos
//                          (compras_insumo, proveedores, insumos_catalogo).
//      · schema `drizzle`→ una tabla de control de migraciones por proyecto.
//  - Base `glovox-produccion`: aparte, con su schema `produccion`.
// Es una separación por nombre, no un aislamiento: las dos apps entran con el
// mismo rol y pueden leerse si califican el nombre. Tabla nueva propia de
// glovox-data → `dataSchema.table(...)`; `pgTable` solo para las compartidas.
export const dataSchema = pgSchema("data");

export const roleEnum = dataSchema.enum("user_role", ["superadmin", "user"]);
export const countryEnum = dataSchema.enum("country", ["CL", "PE"]);
export const pendingStatusEnum = dataSchema.enum("pending_status", ["pending", "done"]);
// Equipo interno de Glovox. Solo describe a la persona (no da ni quita
// permisos); null = sin equipo (externos, cuentas compartidas o sin clasificar).
// Etiquetas y orden de la UI en lib/teams.ts.
export const teamEnum = dataSchema.enum("team", [
  "gerencia",
  "produccion",
  "admin_finanzas",
  "marketing",
  "data_tech",
  "operaciones",
  "creatividad",
  "marcas",
]);

export const users = dataSchema.table("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  role: roleEnum("role").notNull().default("user"),
  // null = sin restricción de país (acceso global)
  country: countryEnum("country"),
  team: teamEnum("team"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  // soft delete: signIn rechaza si revokedAt is not null
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

export const dashboards = dataSchema.table("dashboards", {
  key: text("key").primaryKey(),
  pathPrefix: text("path_prefix").notNull().unique(),
  label: text("label").notNull(),
  appliesCountryScope: boolean("applies_country_scope")
    .notNull()
    .default(false),
  sortOrder: integer("sort_order").notNull().default(0),
  title: text("title").notNull().default(""),
  description: text("description").notNull().default(""),
});

// FKs a `dashboards.key` en RESTRICT (no cascade), aquí, en superadmin_pendings y en
// dashboard_access_log: borrar una fila de `dashboards` NO puede llevarse permisos ni
// historial. Un deploy viejo (preview o rollback) comparte esta base y su catálogo
// desactualizado borró en cascada los grants de lacava, compradores y cierre piknic 3
// (nov-dic 2026). Retirar un dashboard con datos exige borrar sus hijos a propósito.
export const userDashboardAccess = dataSchema.table(
  "user_dashboard_access",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    dashboardKey: text("dashboard_key")
      .notNull()
      .references(() => dashboards.key, { onDelete: "restrict" }),
    grantedAt: timestamp("granted_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    grantedBy: uuid("granted_by"),
  },
  (t) => [primaryKey({ columns: [t.userId, t.dashboardKey] })],
);

export const superadminPendings = dataSchema.table("superadmin_pendings", {
  id: uuid("id").defaultRandom().primaryKey(),
  dashboardKey: text("dashboard_key")
    .notNull()
    .references(() => dashboards.key, { onDelete: "restrict" }),
  title: text("title").notNull(),
  description: text("description"),
  status: pendingStatusEnum("status").notNull().default("pending"),
  createdBy: uuid("created_by"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  completedAt: timestamp("completed_at", { withTimezone: true }),
});

// GOVERNANCE — estado editable por activo del catálogo de datos. El catálogo
// declarativo (qué debería existir) vive en `data/governance-catalog.json`,
// generado desde el repo `data-governance`. Esta tabla guarda las anotaciones
// que el equipo edita en vivo desde `/governance`: override de estado, owner,
// notas y tags. Scaffolding para la edición (v2); en v1 `/governance` es solo
// lectura y el estado sale del manifiesto.
export const governanceAssetState = dataSchema.table("governance_asset_state", {
  // == CatalogAsset.key (FQN "dataset.tabla")
  assetKey: text("asset_key").primaryKey(),
  statusOverride: text("status_override"),
  owner: text("owner"),
  notes: text("notes"),
  tags: text("tags").array(),
  updatedBy: uuid("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const auditLog = dataSchema.table("audit_log", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorId: uuid("actor_id"),
  action: text("action").notNull(),
  targetUserId: uuid("target_user_id"),
  payload: jsonb("payload"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

export const dashboardAccessLog = dataSchema.table(
  "dashboard_access_log",
  {
    id: serial("id").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    dashboardKey: text("dashboard_key")
      .notNull()
      .references(() => dashboards.key, { onDelete: "restrict" }),
    path: text("path").notNull(),
    accessedAt: timestamp("accessed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [
    index("dash_access_user_idx").on(t.userId, t.accessedAt),
    index("dash_access_dashboard_idx").on(t.dashboardKey, t.accessedAt),
  ],
);

// FF&BB — Compras de insumos imputadas por Operaciones. La fuente de verdad
// vive acá; el dashboard cruza contra `onfire.soldItems` × `formulaTragoBQ`
// (BigQuery) por `eventoId` + `insumo` para calcular consumo vs comprado.
// COMPARTIDA con glovox-operaciones (la define también su schema.ts): se queda
// en `public`. Moverla obliga a cambiar los dos proyectos a la vez.
export const comprasInsumo = pgTable(
  "compras_insumo",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventoId: text("evento_id"), // null = stock general sin asignar a evento
    insumo: text("insumo").notNull(),
    numeroFactura: text("numero_factura"),
    proveedor: text("proveedor"),
    fechaCompra: date("fecha_compra"),
    nPallets: integer("n_pallets"),
    nDisplay: integer("n_display"),
    xDisplay: integer("x_display"),
    sueltas: integer("sueltas"),
    recibido: integer("recibido"),
    pedido: integer("pedido"),
    tipoOperacion: text("tipo_operacion").notNull().default("ingreso"),
    lugar: text("lugar"),
    obs: text("obs"),
    costoUnitario: doublePrecision("costo_unitario"),
    costoNeto: doublePrecision("costo_neto"),
    iva: doublePrecision("iva"),
    bruto: doublePrecision("bruto"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedBy: uuid("updated_by"),
    // Estandarización de insumos: liga la fila a un insumo del catálogo
    // (`insumo_id`), conserva el nombre crudo del origen (`insumo_raw`), y guarda
    // las cantidades canónicas (convertidas por `factor_aplicado` según la
    // `unidad_factura`). `estandarizado` marca si la fila ya fue normalizada.
    insumoId: uuid("insumo_id").references(() => insumosCatalogo.id),
    insumoRaw: text("insumo_raw"),
    recibidoCanonico: doublePrecision("recibido_canonico"),
    pedidoCanonico: doublePrecision("pedido_canonico"),
    unidadFactura: text("unidad_factura"),
    factorAplicado: doublePrecision("factor_aplicado"),
    estandarizado: boolean("estandarizado").notNull().default(false),
  },
  (t) => [
    index("compras_insumo_evento_idx").on(t.eventoId),
    index("compras_insumo_insumo_idx").on(t.insumo),
    index("compras_insumo_estandarizado_idx").on(t.estandarizado),
  ],
);

// FF&BB — Catálogo de proveedores. Source-of-truth para el dropdown de
// "proveedor" en el form de imputar compras. Operaciones puede agregar
// nuevos desde el combobox inline. COMPARTIDA con glovox-operaciones: `public`.
export const proveedores = pgTable("proveedores", {
  id: uuid("id").defaultRandom().primaryKey(),
  nombre: text("nombre").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdBy: uuid("created_by"),
});

// FF&BB — Catálogo de insumos. El "nombre" se usa para cruzar con
// `formulaTragoBQ` (BigQuery) por igualdad de string. Las otras columnas
// (grupo, mL, marca, porCaja) son metadata operativa. COMPARTIDA con
// glovox-operaciones (agrega columnas propias, p.ej. `tipo`): `public`.
export const insumosCatalogo = pgTable("insumos_catalogo", {
  id: uuid("id").defaultRandom().primaryKey(),
  nombre: text("nombre").notNull().unique(),
  grupo: text("grupo"),
  ml: integer("ml"),
  marca: text("marca"),
  porCaja: integer("por_caja"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdBy: uuid("created_by"),
});

// MARCAS — Facturadores (entidad legal que recibe la factura).
// UN facturador es identificado únicamente por su RUT. Un mismo facturador
// puede emitir facturas representando a varias marcas comerciales distintas
// (caso típico: agencia o holding intermediario).
export const marcaFacturadores = dataSchema.table("marca_facturadores", {
  id: uuid("id").defaultRandom().primaryKey(),
  rut: text("rut").notNull().unique(),
  razonSocial: text("razon_social").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// MARCAS — Marca commercial / sponsor. Esto es lo que se imputa al evento;
// cada fila es una marca distinta (Xtreme, Gatorlit, Entel) y apunta a SU
// facturador. Dos marcas distintas pueden compartir facturador → así "Nube"
// (intermediario) factura tanto a Xtreme como a Gatorlit, y ambas aparecen
// como filas separadas en la matriz, manteniendo el RUT del facturador en
// común. El nombre de la marca es UNIQUE → previene duplicados accidentales
// tipo "Entel" vs "Entel PCS" como marcas distintas si en realidad son lo mismo.
export const marcaClientes = dataSchema.table("marca_clientes", {
  id: uuid("id").defaultRandom().primaryKey(),
  nombre: text("nombre").notNull().unique(),
  facturadorId: uuid("facturador_id")
    .notNull()
    .references(() => marcaFacturadores.id),
  // MEDIOS — marca que además tiene "plan de medios" (ingreso que pasa por la
  // marca pero NO es un fee de auspicio; hoy sólo Heineken y Diageo). Sólo las
  // marcas con este flag aparecen en la matriz del card MEDIOS para imputar
  // ese ingreso aparte. El catálogo de marcas es uno solo (reusa este mismo).
  tienePlanMedios: boolean("tiene_plan_medios").notNull().default(false),
  // PRODUCTO — marca que además paga "producto" (ingreso que pasa por la marca,
  // aparte del fee de auspicio y del plan de medios). Flag INDEPENDIENTE de
  // `tiene_plan_medios`: una marca puede tener ambos, uno o ninguno. Sólo las
  // marcas con este flag aparecen en la matriz del card PRODUCTO. Reusa el mismo
  // catálogo de marcas.
  tienePlanProducto: boolean("tiene_plan_producto").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// MARCAS — Ingresos por cliente imputados manualmente al evento. El monto
// bruto se calcula server-side a partir del neto + IVA (19%). Persistimos
// snapshot de rut/cliente para mantener el registro estable aunque el cliente
// cambie de nombre o RUT.
export const marcaIngresos = dataSchema.table(
  "marca_ingresos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventoId: text("evento_id").notNull(),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => marcaClientes.id),
    rutCliente: text("rut_cliente").notNull(),
    cliente: text("cliente").notNull(),
    montoNeto: doublePrecision("monto_neto").notNull(),
    montoBruto: doublePrecision("monto_bruto").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("marca_ingresos_evento_idx").on(t.eventoId)],
);

// MEDIOS — Ingreso de "plan de medios" por marca imputado manualmente al
// evento (caso Heineken/Diageo). Gemelo de `marca_ingresos` pero en tabla
// aparte porque es un concepto distinto al fee de auspicio. Reusa el catálogo
// `marca_clientes` (sólo las marcas con `tiene_plan_medios = true`). El bruto
// se calcula desde el neto + IVA (19%); snapshot de rut/cliente igual que marcas.
export const mediosIngresos = dataSchema.table(
  "medios_ingresos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventoId: text("evento_id").notNull(),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => marcaClientes.id),
    rutCliente: text("rut_cliente").notNull(),
    cliente: text("cliente").notNull(),
    montoNeto: doublePrecision("monto_neto").notNull(),
    montoBruto: doublePrecision("monto_bruto").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("medios_ingresos_evento_idx").on(t.eventoId)],
);

// PRODUCTO — Ingreso de "producto" por marca imputado manualmente al evento.
// Reusa el catálogo `marca_clientes` (sólo las marcas con `tiene_plan_producto
// = true`) igual que MEDIOS, pero el tratamiento de IVA es como MESAS VIP:
// `precio` es el monto que paga la marca y `exento` decide el IVA. Por defecto
// TRUE (exento) → neto = precio, IVA = 0; si FALSE (afecto), el precio es bruto
// (IVA incluido) → neto = precio/1,19. Snapshot de rut/cliente del facturador.
export const productoIngresos = dataSchema.table(
  "producto_ingresos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventoId: text("evento_id").notNull(),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => marcaClientes.id),
    rutCliente: text("rut_cliente").notNull(),
    cliente: text("cliente").notNull(),
    precio: doublePrecision("precio").notNull(),
    exento: boolean("exento").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("producto_ingresos_evento_idx").on(t.eventoId)],
);

// MESAS VIP — Cliente que reserva/compra mesas VIP (fila de la matriz). El
// dato viene de un canal informal (planilla en Drive), por eso `rut` y
// `razon_social` son OPCIONALES: muchos clientes son personas sin RUT
// capturado. El identificador de la fila es `nombre` (UNIQUE, normalizado).
// `tipo_cliente` (empresa|natural) sólo afecta el label del formulario.
export const mesasVipClientes = dataSchema.table("mesas_vip_clientes", {
  id: uuid("id").defaultRandom().primaryKey(),
  nombre: text("nombre").notNull().unique(),
  rut: text("rut"),
  razonSocial: text("razon_social"),
  tipoCliente: text("tipo_cliente").notNull().default("empresa"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// MESAS VIP — Venta de mesa(s) por cliente imputada manualmente al evento
// (celda de la matriz). `precio` es el monto que paga el cliente (lo que imputa
// el usuario). `exento` decide el tratamiento de IVA: por defecto TRUE (mesas
// VIP suele ser exenta) → neto = precio, IVA = 0; si FALSE (afecta), el precio
// es bruto (IVA incluido) → neto = precio/1,19. El consumo asociado = 25% del
// precio (lib/constants/mesasVip.ts) es informativo — no se persiste.
// `estado_pago` (pendiente|abono|pagado) controla si el cliente está al día.
// Snapshot de rut/cliente para estabilidad histórica.
export const mesasVipIngresos = dataSchema.table(
  "mesas_vip_ingresos",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventoId: text("evento_id").notNull(),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => mesasVipClientes.id),
    rutCliente: text("rut_cliente"),
    cliente: text("cliente").notNull(),
    precio: doublePrecision("precio").notNull(),
    exento: boolean("exento").notNull().default(true),
    estadoPago: text("estado_pago").notNull().default("pendiente"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [index("mesas_vip_ingresos_evento_idx").on(t.eventoId)],
);

// CIERRE NEGOCIO — % del cargo por servicio (Punto Ticket) que constituye
// ingreso Glovox ("rebate"), editable por evento desde el cierre de negocio.
// Default 55% cuando no hay fila (lib/constants/rebate.ts). `porcentaje` se
// guarda en puntos porcentuales (55 = 55%). Keyed por EventoID (los primeros
// 6 caracteres de la referencia del negocio, ej. "GLO194").
export const rebateConfig = dataSchema.table("rebate_config", {
  eventoId: text("evento_id").primaryKey(),
  porcentaje: doublePrecision("porcentaje").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedBy: uuid("updated_by"),
});

// TICKETING — Planes de pricing (constructor del tab `/ticketing?tab=pricing`).
// Reemplaza el armado manual en Excel ("Plan Ticketing Piknic"). MVP: modelo
// DOCUMENTO — el plan completo (etapas, tipos de producto, sponsors+%, y la
// grilla tipo×etapa con precio/stock) vive en el jsonb `doc` (shape PlanDoc en
// lib/ticketing-pricing/config.ts). Las columnas de cabecera son para listar y
// filtrar; las fórmulas (CPS, ingresos, rebate) se derivan en cliente y
// servidor con lib/ticketing-pricing/formulas.ts, no se persisten.
export const ticketingPlanes = dataSchema.table(
  "ticketing_planes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    nombre: text("nombre").notNull(),
    country: countryEnum("country").notNull(),
    fechaEvento: date("fecha_evento"),
    doc: jsonb("doc").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedBy: uuid("updated_by"),
  },
  (t) => [index("ticketing_planes_country_idx").on(t.country)],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Dashboard = typeof dashboards.$inferSelect;
export type UserDashboardAccess = typeof userDashboardAccess.$inferSelect;
export type SuperadminPending = typeof superadminPendings.$inferSelect;
export type GovernanceAssetState = typeof governanceAssetState.$inferSelect;
export type NewGovernanceAssetState = typeof governanceAssetState.$inferInsert;
export type DashboardAccessLog = typeof dashboardAccessLog.$inferSelect;
export type CompraInsumo = typeof comprasInsumo.$inferSelect;
export type NewCompraInsumo = typeof comprasInsumo.$inferInsert;
export type Proveedor = typeof proveedores.$inferSelect;
export type NewProveedor = typeof proveedores.$inferInsert;
export type InsumoCatalogo = typeof insumosCatalogo.$inferSelect;
export type NewInsumoCatalogo = typeof insumosCatalogo.$inferInsert;
export type MarcaFacturador = typeof marcaFacturadores.$inferSelect;
export type NewMarcaFacturador = typeof marcaFacturadores.$inferInsert;
export type MarcaCliente = typeof marcaClientes.$inferSelect;
export type NewMarcaCliente = typeof marcaClientes.$inferInsert;
export type MarcaIngreso = typeof marcaIngresos.$inferSelect;
export type NewMarcaIngreso = typeof marcaIngresos.$inferInsert;
export type MediosIngreso = typeof mediosIngresos.$inferSelect;
export type NewMediosIngreso = typeof mediosIngresos.$inferInsert;
export type ProductoIngreso = typeof productoIngresos.$inferSelect;
export type NewProductoIngreso = typeof productoIngresos.$inferInsert;
export type MesasVipCliente = typeof mesasVipClientes.$inferSelect;
export type NewMesasVipCliente = typeof mesasVipClientes.$inferInsert;
export type MesasVipIngreso = typeof mesasVipIngresos.$inferSelect;
export type NewMesasVipIngreso = typeof mesasVipIngresos.$inferInsert;
export type RebateConfig = typeof rebateConfig.$inferSelect;
export type NewRebateConfig = typeof rebateConfig.$inferInsert;
// TICKETING — Catálogo de sponsors/marcas para el constructor de pricing.
// Estandariza el NOMBRE de la marca (evita "ENTEL + BANCO" vs "Entel+Banco"):
// el builder lo elige de acá en vez de tipearlo libre. El % de descuento y el
// cupo NO viven acá — varían por evento y se cargan en el `doc` del plan. Soft
// delete vía `activo` (desactivar no rompe planes viejos, que guardan el nombre
// denormalizado). Único por (país, nombre).
export const ticketingSponsors = dataSchema.table(
  "ticketing_sponsors",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    nombre: text("nombre").notNull(),
    country: countryEnum("country").notNull(),
    activo: boolean("activo").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedBy: uuid("updated_by"),
  },
  (t) => [uniqueIndex("ticketing_sponsors_country_nombre_idx").on(t.country, t.nombre)],
);

export type TicketingPlan = typeof ticketingPlanes.$inferSelect;
export type NewTicketingPlan = typeof ticketingPlanes.$inferInsert;
export type TicketingSponsor = typeof ticketingSponsors.$inferSelect;
export type NewTicketingSponsor = typeof ticketingSponsors.$inferInsert;

// PRESUPUESTO — Constructor de presupuesto de evento (/presupuesto). Gemelo de
// ticketingPlanes: modelo DOCUMENTO — el presupuesto completo (asistentes,
// per-cápitas de ingreso, margen objetivo y la cascada de costos por categoría)
// vive en el jsonb `doc` (shape PresupuestoDoc en lib/budget-forecast/config.ts).
// Las fórmulas (ingreso proyectado, techo, cascada) se derivan en cliente y
// servidor con lib/budget-forecast/formulas.ts, no se persisten. Las columnas de
// cabecera son para listar/filtrar.
export const presupuestosEvento = dataSchema.table(
  "presupuestos_evento",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    nombre: text("nombre").notNull(),
    country: countryEnum("country").notNull(),
    fechaEvento: date("fecha_evento"),
    doc: jsonb("doc").notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedBy: uuid("updated_by"),
  },
  (t) => [index("presupuestos_evento_country_idx").on(t.country)],
);

export type PresupuestoEvento = typeof presupuestosEvento.$inferSelect;
export type NewPresupuestoEvento = typeof presupuestosEvento.$inferInsert;

// Un ítem de la agenda: texto + id estable (para reordenar con drag & drop) +
// `done` (marcado como listo/ok). El ORDEN en el array `items` ES la prioridad
// del día.
export interface AgendaItem {
  id: string;
  texto: string;
  done?: boolean;
}

// AGENDA ADMIN — Tablero compartido de tareas por día (/admin/agenda). Herramienta
// operativa interna del panel admin: cada día tiene una lista ordenada de ítems
// (`items` jsonb), reordenables por prioridad. Visible y editable por todos los
// superadmins (no hay scope por usuario). `fecha` es la PK (YYYY-MM-DD) → upsert
// directo por día; `updatedBy` deja rastro de quién editó al final. No alimenta
// ningún dashboard ni BigQuery.
export const adminAgendaNotas = dataSchema.table("admin_agenda_notas", {
  fecha: date("fecha").primaryKey(),
  items: jsonb("items").$type<AgendaItem[]>().notNull().default([]),
  // DEPRECATED (agenda v1, texto libre). El código ya NO la lee ni escribe: se
  // migró a `items` en la migración de backfill. Se mantiene UNA release más
  // (expand/contract) para no romper instancias v1 en vuelo durante el rollout,
  // que sí la consultan. Se elimina con un `DROP COLUMN` en un release POSTERIOR,
  // una vez que el refactor esté 100% desplegado. Ver db/migrations/AGENDA_*_NOTES.md.
  contenido: text("contenido").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedBy: uuid("updated_by"),
});

export type AdminAgendaNota = typeof adminAgendaNotas.$inferSelect;
export type NewAdminAgendaNota = typeof adminAgendaNotas.$inferInsert;

// INVERSIÓN MEDIOS — Plan diario de inversión en publicidad digital por evento
// y PLATAFORMA (reemplaza la hoja de Google "mapa de gasto diario"). Una fila
// por (evento, fecha, plataforma, tipo), monto SIEMPRE en USD.
// ⚠️ `evento_id` es el ID de la HOJA (1248-CL-TKM, lib/eventos-id.ts) o el id de
// una iniciativa (INI001), NO el EventoID de la ticketera: desde 2026-11-04 se
// planifica antes de que exista el EventoID (el nombre de la columna quedó por
// compatibilidad). Lo mismo en inversion_medios_etapas. `plataforma` ∈
// {meta, google, tiktok} (por ahora sin abrir por tipo de campaña). El plan
// TOTAL del día del evento = SUMA de las 3 plataformas. `fecha` completa
// YYYY-MM-DD. El gasto REAL no se persiste acá: se lee de
// marts.paidmedia_ads_performance (gasto_usd por EventoID × fecha × plataforma).
export const inversionMediosDiario = dataSchema.table(
  "inversion_medios_diario",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventoId: text("evento_id").notNull(),
    fecha: date("fecha").notNull(),
    plataforma: text("plataforma").notNull(),
    // Tipo de campaña dentro de la plataforma (Ventas, Cobertura, Tráfico…).
    // '' = "Sin tipo": el plan histórico cargado a nivel plataforma (antes de
    // 2026-08-24 el plan no tenía tipo) queda acá hasta reasignarse a mano.
    // La lista planificable por plataforma vive en TIPOS_PLAN
    // (lib/inversion-medios/tipos.ts); el gasto real se clasifica desde
    // `objective` con OBJ_MAP en el mismo módulo.
    tipo: text("tipo").notNull().default(""),
    montoUsd: doublePrecision("monto_usd").notNull(),
    nota: text("nota"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedBy: uuid("updated_by"),
  },
  (t) => [
    // target del onConflictDoUpdate: una celda = un (evento, día, plataforma, tipo)
    uniqueIndex("inversion_medios_diario_evento_fecha_plat_tipo_idx").on(
      t.eventoId,
      t.fecha,
      t.plataforma,
      t.tipo,
    ),
    index("inversion_medios_diario_evento_idx").on(t.eventoId),
    index("inversion_medios_diario_fecha_idx").on(t.fecha),
  ],
);

// Plataformas planificables (por ahora; tipo de campaña vendrá después).
export const PLATAFORMAS_MEDIOS = ["meta", "google", "tiktok"] as const;
export type PlataformaMedios = (typeof PLATAFORMAS_MEDIOS)[number];

export type InversionMediosDiario = typeof inversionMediosDiario.$inferSelect;
export type NewInversionMediosDiario = typeof inversionMediosDiario.$inferInsert;

// INVERSIÓN MEDIOS — Etapas de campaña por evento (pre-registro, awareness, fomo,
// last call, día de evento… pueden ser más). Es una LISTA ORDENADA: el inicio de
// una etapa es el fin de la anterior; la última corre hasta el fin del calendario.
// Una fila por evento (patrón admin_agenda_notas: PK + jsonb). Pintan bandas de
// color suave arriba del calendario en el drill. El color se deriva del índice.
// El tipo EtapaCampana vive en un módulo CLIENT-SAFE (lo consume el drill cliente)
// para no arrastrar Drizzle/BigQuery al bundle del navegador.
export const inversionMediosEtapas = dataSchema.table("inversion_medios_etapas", {
  eventoId: text("evento_id").primaryKey(),
  etapas: jsonb("etapas").$type<EtapaCampana[]>().notNull().default([]),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedBy: uuid("updated_by"),
});

export type InversionMediosEtapas = typeof inversionMediosEtapas.$inferSelect;

// INVERSIÓN MEDIOS — Opciones de plan (escenarios, 2026-11-18): planes
// alternativos de un EVENTO para comparar y presentar a la jefatura ("Opción
// B" de TKM 2027). Viven en tablas APARTE a propósito: ninguna query del plan
// vigente (`inversion_medios_diario`) las ve, así que una opción nunca suma en
// el calendario, los totales, el desvío ni la holgura. Al elegir una como
// vigente (solo editores de `metas-evento` o superadmin) sus días DESDE HOY
// reemplazan a los del vigente, el vigente anterior queda guardado como otra
// opción y la elegida se borra (ver elegirOpcionPlanAction). `evento_id` = ID
// de la hoja (1248-CL-TKM). Máximo 3 por evento (MAX_OPCIONES).
export const inversionMediosEscenarios = dataSchema.table(
  "inversion_medios_escenarios",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    eventoId: text("evento_id").notNull(),
    nombre: text("nombre").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedBy: uuid("updated_by"),
  },
  (t) => [
    // Nombre único por evento, sin distinguir mayúsculas.
    uniqueIndex("inversion_medios_escenarios_evento_nombre_uq").on(t.eventoId, sql`lower(${t.nombre})`),
  ],
);
export type InversionMediosEscenario = typeof inversionMediosEscenarios.$inferSelect;

// Celdas de una opción: misma forma que `inversion_medios_diario` (una fila por
// día × plataforma × tipo), colgadas de su escenario. Se borran con él.
export const inversionMediosEscenarioDiario = dataSchema.table(
  "inversion_medios_escenario_diario",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    escenarioId: uuid("escenario_id")
      .notNull()
      .references(() => inversionMediosEscenarios.id, { onDelete: "cascade" }),
    fecha: date("fecha").notNull(),
    plataforma: text("plataforma").notNull(),
    tipo: text("tipo").notNull().default(""),
    montoUsd: doublePrecision("monto_usd").notNull(),
    nota: text("nota"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedBy: uuid("updated_by"),
  },
  (t) => [
    // target del onConflictDoUpdate: una celda = (opción, día, plataforma, tipo)
    uniqueIndex("inversion_medios_escenario_diario_celda_idx").on(t.escenarioId, t.fecha, t.plataforma, t.tipo),
  ],
);

// INVERSIÓN MEDIOS — Iniciativas: frentes de inversión SIN fecha de evento
// (Club Glovox, Now Mag…), que se activan y apagan en distintos momentos. Su
// plan vive en `inversion_medios_diario` con `evento_id` = `id` de la
// iniciativa (INI001…), así que el editor del drill sirve igual. Su techo es la
// suma de su plan (no hay budgetPm). Su gasto real NO sale del nombre de la
// campaña: son las campañas que el equipo le asigna a mano (abajo).
export const iniciativasPm = dataSchema.table(
  "iniciativas_pm",
  {
    // INI + 3 dígitos. Cumple el formato de EventoID de la ruta y no choca con
    // la extracción del mart (que solo reconoce GL… o un número Fever).
    id: text("id").primaryKey(),
    nombre: text("nombre").notNull(),
    activa: boolean("activa").notNull().default(true),
    orden: integer("orden").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  // Nombre único sin distinguir mayúsculas (también contra las archivadas). Las
  // actions lo chequean antes para dar un mensaje amable; el índice cubre la
  // carrera de dos pestañas creando o renombrando a la vez.
  (t) => [uniqueIndex("iniciativas_pm_nombre_uq").on(sql`lower(${t.nombre})`)],
);
export type IniciativaPm = typeof iniciativasPm.$inferSelect;

// Campaña de ads → iniciativa, asignada arrastrando desde "No atribuido". Una
// campaña pertenece a UNA iniciativa (PK plataforma + campaign_id: el nombre
// cambia, el id no). Solo captura gasto SIN evento: si la campaña trae un
// EventoID válido en el nombre, ese gasto sigue siendo del evento.
export const iniciativasPmCampanas = dataSchema.table(
  "iniciativas_pm_campanas",
  {
    plataforma: text("plataforma").notNull(),
    campaignId: text("campaign_id").notNull(),
    iniciativaId: text("iniciativa_id")
      .notNull()
      .references(() => iniciativasPm.id, { onDelete: "cascade" }),
    // Nombre al momento de asignar: solo para leer la lista sin ir al mart.
    campaignName: text("campaign_name"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
  },
  (t) => [
    primaryKey({ columns: [t.plataforma, t.campaignId] }),
    index("iniciativas_pm_campanas_iniciativa_idx").on(t.iniciativaId),
  ],
);
export type IniciativaPmCampana = typeof iniciativasPmCampanas.$inferSelect;

// Regla de asignación automática: las campañas SIN evento de una cuenta cuyo
// nombre empieza con `prefijo` son de la iniciativa, también las que se creen
// después (los boosts de Instagram nacen con nombre automático, "Publicación de
// Instagram: …", uno por publicación: arrastrarlos uno a uno no escala). Se
// resuelve al leer (getIniciativas), sin escribir asignaciones. Precedencia:
// evento por nombre > asignación a mano > regla > no atribuido.
export const iniciativasPmReglas = dataSchema.table(
  "iniciativas_pm_reglas",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    iniciativaId: text("iniciativa_id")
      .notNull()
      .references(() => iniciativasPm.id, { onDelete: "cascade" }),
    plataforma: text("plataforma").notNull(),
    // account_id del mart (act_… en Meta): el nombre de la cuenta puede cambiar.
    accountId: text("account_id").notNull(),
    // Nombre de la cuenta al crear la regla: solo para mostrarla.
    cuenta: text("cuenta").notNull(),
    // Comienzo del nombre de la campaña (sin distinguir mayúsculas).
    prefijo: text("prefijo").notNull(),
    // false = apagada al archivar la iniciativa: lo que capturaba quedó como
    // asignación a mano (su historial no se mueve) y no captura campañas nuevas.
    // Reactivar la iniciativa la vuelve a encender.
    activa: boolean("activa").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
  },
  (t) => [index("iniciativas_pm_reglas_iniciativa_idx").on(t.iniciativaId)],
);
export type IniciativaPmRegla = typeof iniciativasPmReglas.$inferSelect;

// Campaña de ads → EVENTO, asignada a mano arrastrándola desde "No atribuido"
// (2026-11-04). Es la salida para una campaña que salió antes de que el evento
// tuviera EventoID: sin él en el nombre el mart no la atribuye, y renombrarla
// después solo re-etiqueta los últimos 3 días. `evento_id` es el ID de la hoja
// (1248-CL-TKM, lib/eventos-id.ts), la misma llave del plan. Igual que en una
// iniciativa, captura solo el gasto SIN evento de la campaña: los días en que
// el nombre trae un EventoID válido ya son de ese evento. Una campaña tiene UNA
// asignación a mano: las actions la borran de iniciativas_pm_campanas al
// asignarla a un evento y viceversa. Sin FK: el catálogo de eventos vive en
// BigQuery (las actions validan contra él).
export const eventosPmCampanas = dataSchema.table(
  "eventos_pm_campanas",
  {
    plataforma: text("plataforma").notNull(),
    campaignId: text("campaign_id").notNull(),
    eventoId: text("evento_id").notNull(),
    // Nombre al momento de asignar: solo para leer la lista sin ir al mart.
    campaignName: text("campaign_name"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdBy: uuid("created_by"),
  },
  (t) => [
    primaryKey({ columns: [t.plataforma, t.campaignId] }),
    index("eventos_pm_campanas_evento_idx").on(t.eventoId),
  ],
);
export type EventoPmCampana = typeof eventosPmCampanas.$inferSelect;

// INVERSIÓN MEDIOS — Cargos extra (CARDDA): pagos recurrentes de plataformas/
// herramientas (DRIP, Adobe, Google Workspace, GPT, etc.) que NO son inversión
// en ads pero pesan en el presupuesto de medios. `metodo` define la frecuencia;
// el resumen normaliza cada cargo a costo mensual y semanal para presupuestar.
// `diaPago` es texto libre (ej. "15", "1 de marzo", "lunes") solo informativo.
// `metodo` ∈ METODOS_CARGO (definido en @/lib/inversion-medios/cargos, client-safe).
export const cargosExtraPm = dataSchema.table("cargos_extra_pm", {
  id: uuid("id").defaultRandom().primaryKey(),
  proveedor: text("proveedor").notNull(),
  detalle: text("detalle"),
  metodo: text("metodo").notNull(), // anual | mensual | semanal | diario
  montoUsd: doublePrecision("monto_usd").notNull(),
  diaPago: text("dia_pago"),
  activo: boolean("activo").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdBy: uuid("created_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  updatedBy: uuid("updated_by"),
});
export type CargoExtra = typeof cargosExtraPm.$inferSelect;

// ADMIN /admin/negocios — ticket "enviado como variable": marca por negocio de
// si ya fue enviado para agregarlo a la remuneración variable. Una fila por
// `negocio_id` (ID de Unabase, el mismo string que lista la tabla de admin);
// upsert al togglear, last-write-wins. El detalle de quién/cuándo queda en la
// fila y el historial de toggles en `audit_log`.
export const negocioVariableEnvio = dataSchema.table("negocio_variable_envio", {
  negocioId: text("negocio_id").primaryKey(),
  enviado: boolean("enviado").notNull().default(true),
  // Mes/año del variable al que corresponde el envío ("yyyy-mm"). Lo fija el
  // selector "Mes del variable" de la UI al marcar (permite marcado retroactivo
  // de meses anteriores); null en marcas sin período o desmarcadas.
  periodo: text("periodo"),
  marcadoPor: uuid("marcado_por"),
  marcadoAt: timestamp("marcado_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
export type NegocioVariableEnvio = typeof negocioVariableEnvio.$inferSelect;

// EDITORES POR CAPACIDAD — Lista acotada de personas que pueden ejercer una
// capacidad. Hoy una: `metas-evento` = definir goalTickets y budgetPm de un
// evento desde el drill de /inversion-medios (escribe la celda de la hoja
// CategoriaEvento y la fila de glovox.categoriaEvento), con tope de 2 editores
// (MAX_EDITORES en lib/editores-capacidad.ts, que lo hace cumplir al asignar).
// Los superadmins siempre pueden y no van en la tabla (puedeEjercer). Una fila
// por (capacidad, persona). Se asigna desde /admin/users y el historial
// queda en audit_log. Se lee en cada carga y en cada guardado: NO viaja en el
// JWT, que solo se refresca al iniciar sesión, así que quitar a alguien rige de
// inmediato. Nació como `editores_unicos` (un titular, PK = capacidad; 0035) y
// pasó a lista en la 0036.
export const editoresCapacidad = dataSchema.table(
  "editores_capacidad",
  {
    capacidad: text("capacidad").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    asignadoPor: uuid("asignado_por"),
    asignadoAt: timestamp("asignado_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.capacidad, t.userId] })],
);
export type EditorCapacidad = typeof editoresCapacidad.$inferSelect;

export type Role = (typeof roleEnum.enumValues)[number];
export type Country = (typeof countryEnum.enumValues)[number];
export type Team = (typeof teamEnum.enumValues)[number];
export type PendingStatus = (typeof pendingStatusEnum.enumValues)[number];
