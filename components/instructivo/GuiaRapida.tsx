import type { ReactNode } from "react";
import { canAccessPath, type DashboardPermissions } from "@/lib/permissions";
import { INSTRUCTIVO_FINANZAS_PATH } from "@/lib/instructivo/capturas";
import { Articulo, Seccion, enlazador } from "./partes";

/**
 * Guía rápida: una pasada por los dashboards (Server Component). La despliega
 * el botón de la portada y tiene página propia en /instructivo. Permiso: grant
 * de `instructivo`.
 *
 * Cada usuario ve solo los dashboards que tiene habilitados (superadmin, todos).
 * Para sumar uno, agrega su ficha en FICHAS (orden = el de la portada). Texto al
 * 2 de diciembre de 2026.
 */

interface Ficha {
  grupo?: string;
  nombre: string;
  href: string;
  responde: string;
  mirar: ReactNode;
  ojo: ReactNode;
}

const FICHAS: Ficha[] = [
  {
    nombre: "Club Glovox",
    href: "/club",
    responde: "Cuánto vende la red de vendedores del Club, quiénes venden y en qué eventos.",
    mirar: (
      <>
        Pestaña <strong>Resumen</strong> y, en <strong>Eventos</strong>, la participación del Club en
        cada evento.
      </>
    ),
    ojo: "«Ventas generadas» es lo que pagaron los clientes con códigos del Club, no ingreso del Club. Pesos y soles no se suman.",
  },
  {
    nombre: "Cortesías",
    href: "/frees",
    responde: "Cuántas invitaciones se emiten, se asignan y se usan por evento.",
    mirar: (
      <>
        Elige un evento y lee las tarjetas de arriba: emitidas, asignadas y <strong>canjeadas</strong>.
      </>
    ),
    ojo: "No tiene montos. La tasa de canje se calcula sobre las asignadas.",
  },
  {
    nombre: "Donaciones",
    href: "/donations",
    responde: "Cuánto se ha recaudado en donaciones (Yoga y cortesías) y en qué eventos.",
    mirar: (
      <>
        Los totales de arriba y la tabla <strong>Donaciones por evento</strong>.
      </>
    ),
    ojo: "Montos brutos, antes de comisiones, con el histórico completo. Por ahora solo Chile.",
  },
  {
    grupo: "Finanzas",
    nombre: "Cierre mensual",
    href: "/cierre-mensual",
    responde: "Cuánto vende y gana Glovox por período, área y formato de evento.",
    mirar: (
      <>
        <strong>Análisis financiero</strong> › Estado de resultados, por temporada.
      </>
    ),
    ojo: "La temporada en curso tiene gasto por registrar: su margen todavía va a bajar.",
  },
  {
    grupo: "Finanzas",
    nombre: "Cierre de negocio",
    href: "/cierre-negocio",
    responde: "Cómo le fue a un evento: ingresos, resultado y comparación con su edición anterior.",
    mirar: (
      <>
        Elige el negocio arriba; <strong>Ver comparación</strong> abre la edición anterior.
      </>
    ),
    ojo: "Si el negocio está en cierre preliminar, sus cifras pueden cambiar.",
  },
  {
    grupo: "Marketing",
    nombre: "Curvas de venta",
    href: "/marketing/curvas",
    responde: "Con cuánta anticipación compra la gente, comparando ediciones y temporadas.",
    mirar: (
      <>
        Las <strong>Vistas rápidas</strong> por formato y la curva de compra acumulada.
      </>
    ),
    ojo: "Un evento todavía en venta tiene la curva incompleta.",
  },
  {
    grupo: "Marketing",
    nombre: "Venta diaria",
    href: "/marketing/weekly",
    responde: "Cómo va la venta de un evento contra su meta y qué campañas la generan.",
    mirar: (
      <>
        Elige el evento y mira <strong>Personas</strong> contra la meta y la Venta Acumulada.
      </>
    ),
    ojo: "Personas no es lo mismo que tickets: un pack cuenta como varias personas.",
  },
  {
    nombre: "Proveedor",
    href: "/proveedor",
    responde: "A quién le paga Glovox, cuánto y en qué negocios.",
    mirar: (
      <>
        El <strong>Ranking de proveedores</strong>; al elegir uno, su gasto por negocio.
      </>
    ),
    ojo: "Montos netos (sin IVA) por defecto. No incluye los negocios internos de Glovox.",
  },
];

export default function GuiaRapida({ permisos }: { permisos: DashboardPermissions }) {
  const ir = enlazador(permisos);
  const fichas = FICHAS.filter((f) => canAccessPath(permisos, f.href));
  const verInstructivoFinanzas = canAccessPath(permisos, INSTRUCTIVO_FINANZAS_PATH);

  return (
    <Articulo titulo="Guía rápida de los dashboards">
      <p className="mt-3">
        Una pasada por cada dashboard que tienes habilitado: qué responde, qué mirar primero y una
        cosa a tener en cuenta.
      </p>

      <Seccion id="antes" titulo="Antes de empezar">
        <ul className="list-disc space-y-2 pl-5">
          <li>
            Finanzas y Marketing agrupan varios dashboards: su tarjeta de la portada abre un menú con
            cada uno.
          </li>
          <li>
            Montos en pesos chilenos (CLP), salvo que el dashboard diga otra cosa. M son millones y
            B, miles de millones.
          </li>
          <li>
            Cierre mensual y Cierre de negocio van en neto (sin IVA). Lo poco que lleva IVA dice
            «con IVA».
          </li>
          <li>Temporada va de julio a junio: 25-26 es de julio de 2025 a junio de 2026.</li>
          <li>Los datos se actualizan solos, en general una vez al día; la venta de tickets, cada hora.</li>
        </ul>
      </Seccion>

      <Seccion id="dashboards" titulo="Dashboards">
        {fichas.length === 0 && <p>Todavía no tienes dashboards habilitados.</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          {fichas.map((f) => (
            <div
              key={f.href}
              className="space-y-2 rounded-lg border border-[var(--divider)] bg-[var(--surface)] p-5 text-sm"
            >
              {f.grupo && (
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--ink-subtle)]">
                  {f.grupo}
                </p>
              )}
              <h3 className="font-display text-lg font-bold tracking-tight text-[var(--ink)]">
                {ir(f.href, f.nombre)}
              </h3>
              <p className="text-[var(--ink)]">{f.responde}</p>
              <p>
                <strong>Mira primero:</strong> {f.mirar}
              </p>
              <p>
                <strong>Ojo con:</strong> {f.ojo}
              </p>
            </div>
          ))}
        </div>
        {verInstructivoFinanzas && (
          <p className="rounded-lg bg-[var(--purple-tint)] px-4 py-3 text-sm">
            Para Cierre mensual y Cierre de negocio hay una guía detallada con capturas:{" "}
            {ir(INSTRUCTIVO_FINANZAS_PATH, "Cómo leer Cierre mensual y Cierre de negocio")}, también
            como botón en el menú de Finanzas.
          </p>
        )}
      </Seccion>
    </Articulo>
  );
}
