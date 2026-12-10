import { Fragment } from "react";
import Image from "next/image";
import { ExternalLink } from "lucide-react";
import Deck from "@/components/cierres/deck/Deck";
import { Alternar, ControlAlternar, SoloEn } from "@/components/cierres/deck/Alternar";
import { FechaClaveInput } from "@/components/cierres/deck/FechaClaveInput";
import {
  CellSub,
  ConDiasAntes,
  Delta,
  Kpi,
  Note,
  Pill,
  Slide,
  SlideTitle,
  Source,
  SpendBar,
  SubTitle,
  Table,
  Td,
  TODAS_LAS_AREAS,
  Th,
  TramosCalor,
} from "@/components/cierres/deck/primitives";
import {
  BARRAS_KPI,
  CANALES_CLAVE,
  CMP_RESULTADO,
  EQUILIBRIO,
  EQUILIBRIO_CMP,
  INGRESO_HORA,
  INGRESO_RESUMEN,
  MAPA_ALT,
  META,
  OC,
  OC_ANTES,
  OC_ESTADOS,
  OC_PAGO,
  OC_TOTAL,
  PORTADA_FACTS,
  PROXIMOS,
  PUBLICO,
  PUNTOS_CONTROL,
  TRAMOS_VENTA,
  UPGRADES_VIP,
  VIP_MAS_MESA,
  VIP_MAS_MESA_CON_UPGRADES,
  ZONAS,
  ZONAS_CON_UPGRADES,
  ZONAS_TOTAL,
  type EstadoProximo,
} from "@/lib/cierres/piknic-5-26-27";
import { aplicarFechaClave, fechaCorta, type ConfigFechaClave } from "@/lib/cierres/hitos";
import type { FechaClaveAnotable, FechaClaveEvento } from "@/lib/produccion/fechas-clave";
import mapaVentas from "./mapa-ventas.jpg";

const TOTAL = 12;

const fmtN = (v: number) => new Intl.NumberFormat("es-CL").format(v);

const TRAMOS = [
  { key: "antes", label: "Antes de 3 semanas", color: "#9F99F8" },
  { key: "semanas1a3", label: "Entre 1 y 3 semanas", color: "#87DACD" },
  { key: "ultimaSemana", label: "Última semana", color: "#F6C544" },
  { key: "dia", label: "Día del evento", color: "#EF8C34" },
] as const;

/** Cómo se lee cada fecha clave en la lámina 2 y cómo se llama su campo. */
const FECHAS_CLAVE: Record<FechaClaveAnotable, ConfigFechaClave & { label: string; min?: string; max?: string }> = {
  lineup_confirmado: {
    verbo: "Se confirmó",
    prefijoPlazo: "ideal ",
    base: META.fechaEvento,
    label: "Fecha en que se confirmó el line up del Piknic 5",
    max: META.fechaEvento,
  },
  informe_marcas: {
    verbo: "Se entregó",
    base: META.fechaEvento,
    label: "Fecha en que se entregó el informe a las marcas del Piknic 5",
    min: META.fechaEvento,
  },
};

/**
 * Fila de un punto de control con fecha clave. Si la tarea de la Gantt existe
 * pero no está completada, su fecha es la planificada: se muestra como tal y
 * el plazo se sigue contando (vencido = tarde; si no, pendiente).
 */
function filaFechaClave<T extends (typeof PUNTOS_CONTROL)[number]>(p: T, fc: FechaClaveEvento | null): T {
  const cfg = FECHAS_CLAVE[p.fechaClave!];
  if (!fc || fc.completada !== false || !fc.fecha) return aplicarFechaClave(p, fc, cfg);
  const base = aplicarFechaClave(p, { fecha: null, plazoDias: fc.plazoDias }, cfg);
  const anio = Number(META.fechaEvento.slice(0, 4));
  return {
    ...base,
    quePaso: `Planificado en la carta Gantt para el ${fechaCorta(fc.fecha, anio)}; todavía no se marca como hecho.`,
    estado: "pendiente",
    tone: "pending",
  };
}

/** Estado de un hito de un evento próximo: píldora + detalle. */
function EstadoCelda({ e }: { e: EstadoProximo }) {
  return (
    <>
      <Pill tone={e.tone}>{e.texto}</Pill>
      {e.detalle && <CellSub>{e.detalle}</CellSub>}
    </>
  );
}

/** Escaneos en el acceso por tramo de 30 minutos: este evento contra el anterior. */
function IngresoHora() {
  const max = Math.max(...INGRESO_HORA.map((s) => Math.max(s.p5, s.p4)));
  const h = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm bg-[#9F99F8]" />
          Piknic 5 ({INGRESO_RESUMEN.total} escaneos)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--ink-subtle)]" />
          Piknic 4 ({INGRESO_RESUMEN.totalP4})
        </span>
      </div>
      <div
        className="flex h-[calc(var(--spacing)*44)] items-end gap-1 border-b border-[var(--divider)] pt-5"
        role="img"
        aria-label={`Escaneos en el acceso cada 30 minutos. Piknic 5: ${INGRESO_HORA.map((s) => `${s.hora} ${s.p5}`).join(", ")}.`}
      >
        {INGRESO_HORA.map((s) => (
          <div key={s.hora} className="flex h-full min-w-0 flex-1 items-end justify-center gap-px">
            <div className="relative w-3/5 rounded-t-sm bg-[#9F99F8]" style={{ height: h(s.p5) }}>
              {s.p5 >= 300 && (
                <span className="absolute bottom-full left-1/2 hidden -translate-x-1/2 pb-0.5 text-xs font-semibold tabular-nums text-[var(--ink)] deck:block">
                  {s.p5}
                </span>
              )}
            </div>
            <div className="w-1/4 rounded-t-sm bg-[var(--ink-subtle)]" style={{ height: h(s.p4) }} />
          </div>
        ))}
      </div>
      <div aria-hidden="true" className="flex gap-1 text-xs tabular-nums text-[var(--ink-subtle)]">
        {INGRESO_HORA.map((s) => (
          <span key={s.hora} className="min-w-0 flex-1 text-center">
            {s.hora.endsWith(":00") ? s.hora.slice(0, 2) : ""}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Personas que entraron contra el equilibrio, un evento por fila. */
function EquilibrioComparado() {
  const max = 6000;
  const x = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm bg-[#9F99F8]" />
          Entraron
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-3 w-0.5 bg-[var(--ink)]" />
          Equilibrio con marcas
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-3 w-0.5 bg-[var(--ink-subtle)]" />
          Sin marcas
        </span>
      </div>
      {EQUILIBRIO_CMP.map((e) => (
        <div key={e.evento} className="grid grid-cols-[calc(var(--spacing)*16)_minmax(0,1fr)] items-center gap-x-3">
          <span className={`text-sm text-[var(--ink)] ${e.actual ? "font-semibold" : ""}`}>{e.evento}</span>
          <div
            className="relative h-6"
            role="img"
            aria-label={`${e.evento}: entraron ${fmtN(e.entraron)}; equilibrio con marcas ${fmtN(e.necesarias)}; sin marcas ${fmtN(e.sinMarcas)}.`}
          >
            <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-[var(--divider)]" />
            <div aria-hidden="true" className="absolute left-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-[#9F99F8]" style={{ width: x(e.entraron) }} />
            <div aria-hidden="true" className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[var(--ink)]" style={{ left: x(e.necesarias) }} />
            <div aria-hidden="true" className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[var(--ink-subtle)]" style={{ left: x(e.sinMarcas) }} />
          </div>
          <span />
          <span className="text-xs tabular-nums text-[var(--ink-muted)]">
            <b className="font-semibold text-[var(--ink)]">
              {fmtN(e.entraron)} de {fmtN(e.necesarias)}
            </b>{" "}
            · {Math.round((e.entraron / e.necesarias) * 100)}% del equilibrio · {e.porPersona} por persona
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Presentación de cierre del Piknic 5 · 26-27 (GLO217): 11 láminas, misma
 * estructura y criterios que la del Piknic 4 para compararlas (tablero 1-2,
 * llegamos antes 3-4, el día 5-7, la cuenta 8-10 y lo que viene 11), con el
 * Piknic 1, el 3 y el 4 al lado. Datos en lib/cierres/piknic-5-26-27.ts (foto
 * al 9-dic, D+3). Line up e informe de marcas se leen en vivo de la Gantt. La
 * mecánica de láminas, navegación y PDF vive en components/cierres/deck. El
 * control de acceso lo hace la page.
 */
export default function CierrePiknic5Deck({
  mapaHref,
  fechasClave,
  editarFechasClave = false,
}: {
  mapaHref?: string;
  /** Fechas clave del plan en la carta Gantt (null si no se pudieron leer). */
  fechasClave: Record<FechaClaveAnotable, FechaClaveEvento | null>;
  /** Quien mira puede anotar las fechas reales desde la lámina (escribe en la Gantt). */
  editarFechasClave?: boolean;
}) {
  const OC_P5 = OC_ESTADOS.find((e) => e.actual) ?? OC_ESTADOS[OC_ESTADOS.length - 1];
  const puntos = PUNTOS_CONTROL.map((p) =>
    p.fechaClave ? filaFechaClave(p, fechasClave[p.fechaClave]) : p,
  );

  return (
    <Deck
      title={`Cierre ${META.evento}`}
      backHref="/cierres"
      backLabel="Cierres"
      pdfFilename={META.pdfFilename}
      mapaHref={mapaHref}
    >
      {/* 1 · Portada */}
      <Slide
        id="portada"
        n={1}
        total={TOTAL}
        areas={[TODAS_LAS_AREAS]}
        label="Reunión de cierre"
        detail={META.corte}
        className="justify-between"
      >
        <div className="flex flex-col gap-5">
          <h1 className="font-display text-5xl font-bold leading-none tracking-tight text-[var(--ink)] deck:text-7xl">
            Cierre Piknic 5
          </h1>
          <p className="max-w-[62ch] text-lg leading-relaxed text-[var(--ink-muted)]">
            Domingo 6-dic · Parque Ciudad Empresarial · Dawn Patrol (Maz b2b
            Antdot) y Rossi. Qué pasó con el evento, medido con los mismos puntos
            de control del Piknic 4.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-6 border-t border-[var(--divider)] pt-6 sm:grid-cols-2 deck:grid-cols-4">
          {PORTADA_FACTS.map((f) => (
            <Kpi
              key={f.value}
              value={f.value}
              caption={f.caption}
              valueClass={f.tone === "warn" ? "text-[var(--amber-ink)]" : "text-[var(--ink)]"}
            />
          ))}
        </div>
      </Slide>

      {/* 2 · Puntos de control */}
      <Slide
        id="control"
        n={2}
        total={TOTAL}
        areas={[TODAS_LAS_AREAS]}
        label="Puntos de control"
        detail="en orden de plazo · line up e informe de marcas en vivo desde la carta Gantt"
      >
        <SlideTitle>Piknic 5 contra los puntos de control</SlideTitle>
        <Table className="text-sm">
          <thead>
            <tr>
              <Th>Punto de control</Th>
              <Th>Plazo propuesto</Th>
              <Th>Qué pasó en el Piknic 5</Th>
              <Th>Estado</Th>
            </tr>
          </thead>
          <tbody>
            {puntos.map((p) => (
              <tr key={p.punto}>
                <Td className="align-top whitespace-nowrap font-semibold">
                  {p.punto}
                  <CellSub>{p.area}</CellSub>
                </Td>
                <Td className="align-top whitespace-nowrap font-semibold">{p.plazo}</Td>
                <Td className="align-top">
                  <ConDiasAntes>{p.quePaso}</ConDiasAntes>
                  {p.fechaClave && editarFechasClave && fechasClave[p.fechaClave] && (
                    <FechaClaveInput
                      slug="piknic-5-26-27"
                      fechaClaveId={p.fechaClave}
                      fecha={
                        fechasClave[p.fechaClave]?.completada === false
                          ? null
                          : (fechasClave[p.fechaClave]?.fecha ?? null)
                      }
                      min={FECHAS_CLAVE[p.fechaClave].min}
                      max={FECHAS_CLAVE[p.fechaClave].max ?? "2100-12-31"}
                      label={FECHAS_CLAVE[p.fechaClave].label}
                    />
                  )}
                </Td>
                <Td className="align-top">
                  <Pill tone={p.tone}>{p.estado}</Pill>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Source>
          Verde = a tiempo o bueno · rojo = pasó el plazo · amarillo = pendiente ·
          gris = sin dato · «vencida» = nadie la marcó como cerrada en la Gantt.
          Salida a la venta: 60 días ideal, 45 bueno, 30 mínimo.
        </Source>
      </Slide>

      {/* 3 · Comparación con Piknic 1, 3 y 4 */}
      <Slide
        id="comparacion"
        n={3}
        total={TOTAL}
        areas={["Marketing"]}
        label="Comparación"
        detail="Piknic 1 · sáb 12-sep, Piknic 3 · sáb 3-oct y Piknic 4 · sáb 7-nov"
      >
        <SlideTitle>
          El Piknic 5 vendió 7% más entradas que el 4, y la diferencia se hizo
          entre 1 y 3 semanas antes, con el Black Friday
        </SlideTitle>
        <div className="grid grid-cols-1 items-start gap-8 deck:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <SubTitle>Resultado</SubTitle>
            <Table className="text-xs">
              <thead>
                <tr>
                  <Th>Indicador</Th>
                  <Th right>Piknic 1</Th>
                  <Th right>Piknic 3</Th>
                  <Th right>Piknic 4</Th>
                  <Th right>Piknic 5</Th>
                  <Th right>5 contra 4</Th>
                </tr>
              </thead>
              <tbody>
                {CMP_RESULTADO.map((r, i, arr) => (
                  <Fragment key={r.indicador}>
                    {r.grupo !== arr[i - 1]?.grupo && (
                      <tr>
                        <td
                          colSpan={6}
                          className="border-b border-[var(--divider)] bg-[var(--surface-sunken)] px-3 pt-2 pb-1 text-xs font-semibold text-[var(--ink-muted)]"
                        >
                          {r.grupo}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <Td>{r.indicador}</Td>
                      <Td right className="text-[var(--ink-muted)]">{r.p1}</Td>
                      <Td right className="text-[var(--ink-muted)]">{r.p3}</Td>
                      <Td right>{r.p4}</Td>
                      <Td right className="font-semibold">{r.p5}</Td>
                      <Td right className="whitespace-nowrap">
                        <Delta tone={r.cambio.tone}>{r.cambio.texto}</Delta>
                      </Td>
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </Table>
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <SubTitle>Cuándo se vendió</SubTitle>
            <TramosCalor tramos={TRAMOS} filas={TRAMOS_VENTA} />
            <Note>
              A 3 semanas del evento, el Piknic 5 llevaba <b>915</b> entradas
              pagadas, menos que el 4 (970). Entre 1 y 3 semanas antes vendió{" "}
              <b>654</b> contra <b>394</b>: solo el fin de semana del Black Friday
              (27 al 30-nov) se vendieron <b>525</b> entradas.
            </Note>
            <Note>
              <b>Domingo y en Ciudad Empresarial, igual vendió más:</b> en el
              cierre del Piknic 3 se dijo que los domingos se vende menos. La
              entrada se pagó un poco menos en la última semana ($36.737 contra
              $39.593) y más el mismo día (general a $48.857).
            </Note>
            <Note>
              <b>El CPA Meta subió:</b> US$4.829 en Meta (Piknic 4: US$4.152) para
              apenas 3% más público. Google bajó a US$493 (Piknic 4: US$1.017).
            </Note>
          </div>
        </div>
        <Source>
          Mismas fuentes en los cuatro eventos. Venta de tickets bruta = con cargo
          por servicio. CPA Meta = gasto en Meta ÷ personas que entraron o que
          compraron (reparte el gasto entre todos, no es atribución; sin Google).
          «Antes de 3 semanas» = 21 días o más antes del evento. Piknic 1, 3 y 4 =
          cifras publicadas en sus cierres. Piknic 5: a nuestra base le faltan 29
          entradas pagadas y 251 pases, así que las cifras salen de PuntoTicket:
          entraron = reporte de validación (4.364 ingresados menos 88 upgrades);
          compraron, venta y tramos = backoffice al 9-dic (cargo por servicio de
          las 29 que faltan estimado en 15% del precio, como el resto).
        </Source>
      </Slide>

      {/* 4 · Venta: cómo llegó la gente a comprar */}
      <Slide
        id="venta"
        n={4}
        total={TOTAL}
        areas={["Marketing", "Ticketing y Comunidad"]}
        label="Venta"
        detail="por qué link llegó cada compra"
      >
        <SlideTitle>
          Cómo llegó la gente a comprar: Linktree vuelve a subir, Club Glovox
          llega a 14% y Google casi no vendió
        </SlideTitle>
        <Table className="text-sm">
          <thead>
            <tr>
              <Th>Cómo llegó</Th>
              <Th right>Piknic 1</Th>
              <Th right>Piknic 3</Th>
              <Th right>Piknic 4</Th>
              <Th right>Piknic 5</Th>
              <Th right>% de las entradas</Th>
            </tr>
          </thead>
          <tbody>
            {CANALES_CLAVE.map((c) => (
              <tr key={c.canal}>
                <Td className="py-3 font-semibold">
                  {c.canal}
                  <CellSub>{c.que}</CellSub>
                </Td>
                <Td right className="py-3 text-[var(--ink-muted)]">{c.p1}</Td>
                <Td right className="py-3 text-[var(--ink-muted)]">{c.p3}</Td>
                <Td right className="py-3 text-[var(--ink-muted)]">{c.p4}</Td>
                <Td right className="py-3 font-display text-2xl font-bold">{c.p5}</Td>
                <Td right className="py-3 whitespace-nowrap">
                  <span className="text-[var(--ink-muted)]">
                    {c.pctP1} → {c.pctP3} → {c.pctP4} →
                  </span>{" "}
                  <b className="font-semibold">{c.pctP5}</b>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Note>
          <b>Club Glovox</b> va en 14% de las entradas; la meta conversada es 15%.{" "}
          <b>Google:</b> 19 entradas con US$493 de gasto (Piknic 4: 123 con
          US$1.017). ¿Se bajó la campaña a propósito?
        </Note>
        <Note>
          <b>Más de la mitad sigue sin código:</b> 54% (Piknic 4: 56%). Black
          Friday trajo sus propios códigos (email y WhatsApp), pero la mayoría de
          esas compras llegó sin código.
        </Note>
        <Source>
          Entradas pagadas de la ticketera según el código del link de compra
          (2.949 en el Piknic 5, 2.776 en el 4, 1.853 en el 3 y 2.034 en el 1). El
          resto: sin código, boletería, Meta, social orgánico, email y WhatsApp.
        </Source>
      </Slide>

      {/* 5 · Ingreso por hora */}
      <Slide
        id="ingreso"
        n={5}
        total={TOTAL}
        areas={["Seguridad", "Producción", "Ticketing y Comunidad"]}
        label="Seguridad · ingreso por hora"
        detail="escaneos en el acceso cada 30 minutos"
      >
        <SlideTitle>
          En una hora, de {INGRESO_RESUMEN.horaPunta}, entró el{" "}
          {INGRESO_RESUMEN.horaPuntaPct} de los escaneos con hora
        </SlideTitle>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <Kpi
            value={INGRESO_RESUMEN.horaPuntaPersonas}
            caption={`escaneos en la hora punta. Piknic 4: ${INGRESO_RESUMEN.horaPuntaP4}`}
          />
          <Kpi
            value={`${INGRESO_RESUMEN.pico15PorMinuto} por minuto`}
            caption={`en el cuarto de hora más cargado, de ${INGRESO_RESUMEN.pico15} (${INGRESO_RESUMEN.pico15Personas} escaneos). Piknic 4: ${INGRESO_RESUMEN.pico15PorMinutoP4}`}
          />
          <Kpi
            value={INGRESO_RESUMEN.mitad}
            caption={`hora en que ya había entrado la mitad (Piknic 4: ${INGRESO_RESUMEN.mitadP4}). El 90%, a las ${INGRESO_RESUMEN.noventa} (Piknic 4: ${INGRESO_RESUMEN.noventaP4})`}
          />
        </div>
        <IngresoHora />
        <Note>
          <b>Happy Piknic movió la llegada temprana:</b> antes de las 15:00
          entraron {INGRESO_RESUMEN.antes15} ({INGRESO_RESUMEN.antes15Pct}), con un
          pico de 518 entre las 14:30 y las 15:00. <b>Para Ticketing y Seguridad:</b>{" "}
          de {INGRESO_RESUMEN.happyTotal} entradas Happy Piknic («ingreso hasta las
          15:00»), {INGRESO_RESUMEN.happyDespues15} se escanearon después de las
          15:00 (85 después de las 15:15). ¿Se dejó pasar a propósito? Mesa VIP
          llega más tarde: la mitad entró después de las {INGRESO_RESUMEN.mesaMitad}.
        </Note>
        <Source>
          Hora de escaneo de cada ticket en el acceso (ticketera). Mide el flujo en
          la puerta, no el largo de la fila. Son escaneos: incluyen 88 upgrades
          que se escanean aparte. Hora punta = los 60 minutos seguidos con más
          ingresos. Curvas recalculadas el 9-dic: la base del Piknic 4 ya trae
          4.187 escaneos (en su cierre, 3.491). Piknic 5: 4.208 de los 4.364
          escaneos que informa PuntoTicket; faltan casi todos los pases, sin hora.
        </Source>
      </Slide>

      {/* 6 · Mapa de ventas */}
      <Slide
        id="mapa"
        n={6}
        total={TOTAL}
        areas={["Operaciones", "Producción"]}
        label="Operaciones · mapa de ventas"
        detail="Onfire sobre el último layout subido"
      >
        <SlideTitle>Dónde se vendió: barras, comida y asistentes sobre el layout</SlideTitle>
        <figure className="m-0 grid min-h-0 flex-1 grid-cols-1 gap-6 deck:grid-cols-2">
          <div className="relative aspect-[2200/2000] min-h-0 deck:aspect-auto">
            <Image
              src={mapaVentas}
              alt={MAPA_ALT}
              fill
              loading="eager"
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-contain object-right-top"
            />
          </div>
          <figcaption className="flex flex-col gap-3">
            <Note>
              Globos morados = bebidas · naranja = comida · verde punteado =
              asistentes por zona. El área del globo es proporcional al monto.
            </Note>
            <Note>
              <b>La venta está en los bordes, no en la pista.</b> La franja
              poniente (Barra JW de 33 m y Entel) suma $30,2 M, el 32%. Dentro de
              la pista general solo está la 360 Canada Dry ($9,8 M).
            </Note>
            <Note>
              <b>La Barra VIP casi empata con la JW</b>{" "}($22,3 M contra $22,8 M)
              con 589 personas en VIP, más 322 que entraron con General y pasaron a
              VIP con un upgrade. La comida es marginal: solo One Way
              registra venta ($2,5 M); Carl&apos;s Jr y BigTime no pasan por
              Onfire.
            </Note>
            {mapaHref && (
              <a
                href={mapaHref}
                target="_blank"
                rel="noopener noreferrer"
                data-no-print="true"
                className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[var(--divider)] bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-[var(--ink)] transition-colors hover:border-[var(--ink)] print:hidden"
              >
                Abrir el mapa interactivo en otra pestaña
                <ExternalLink aria-hidden="true" className="h-4 w-4 text-[var(--ink-muted)]" />
              </a>
            )}
          </figcaption>
        </figure>
        <Source>
          Mapa sobre el último layout de Producción, «PIKNIC 5 layout v6 3 DIC
          Marcas v3» (subido el 9-dic): Zona VIP de 1.026 m². Mesas VIP, One Way y Diageo VIP no están rotuladas en
          el layout; su ubicación es inferida. Asistentes por zona según el
          reporte de PuntoTicket (4.276 personas), por su entrada; la flecha
          muestra aparte las {UPGRADES_VIP.total} que pasaron de General a VIP con
          un upgrade. El mapa suma
          $94,4 M: deja fuera guardarropía, Karün y servicios.
        </Source>
      </Slide>

      {/* 7 · VIP y general */}
      <Slide
        id="zonas"
        n={7}
        total={TOTAL}
        areas={["Operaciones", "Producción"]}
        label="Operaciones · VIP y general"
        detail="consumo por zona · al 9-dic"
      >
        <Alternar inicial="entrada">
        <SoloEn vista="entrada">
          <SlideTitle>
            En VIP cada persona consumió {ZONAS[1].porPersona}, casi el doble que en
            general
          </SlideTitle>
        </SoloEn>
        <SoloEn vista="upgrades">
          <SlideTitle>
            Con los upgrades en VIP, VIP y general consumen casi lo mismo por
            persona: {ZONAS_CON_UPGRADES[1].porPersona} y {ZONAS_CON_UPGRADES[0].porPersona}
          </SlideTitle>
        </SoloEn>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <Kpi value={ZONAS_TOTAL.consumo} caption="vendido en barras (bruto). Piknic 4: $78,6 M · Piknic 3: $57,5 M" />
          <Kpi value={ZONAS_TOTAL.porPersona} caption={`por persona. Piknic 4: ${ZONAS_TOTAL.porPersonaP4} · Piknic 3: ${ZONAS_TOTAL.porPersonaP3}`} />
          <Kpi value={BARRAS_KPI.promoPct} caption={`de la venta salió en promos 2x (${BARRAS_KPI.promo}). Piknic 4: ${BARRAS_KPI.promoP4}`} />
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <SubTitle>Personas y consumo por zona</SubTitle>
            <div data-no-print="true" className="print:hidden">
              <ControlAlternar
                etiqueta={`${UPGRADES_VIP.total} upgrades a VIP`}
                opciones={[
                  { vista: "entrada", label: "En General (por su entrada)" },
                  { vista: "upgrades", label: "En VIP" },
                ]}
              />
            </div>
          </div>
          <SoloEn vista="entrada">
            <TablaZonas filas={ZONAS} />
            <Note>
              <b>Además, {UPGRADES_VIP.total} personas pasaron de General a VIP</b>:{" "}
              {UPGRADES_VIP.club} con un canje del Club Glovox (admin.glovox.io;
              canjes, no validados en puerta: {UPGRADES_VIP.desglose}) y{" "}
              {UPGRADES_VIP.puntoticket} con un upgrade de PuntoTicket. La tabla las
              cuenta en General, por su entrada.
            </Note>
            <Note>
              <b>Ojo con VIP:</b> la barra de mesas vendió poco ($3,4 M, sobre todo
              botellas) y el sector de mesas queda pegado a la Zona VIP. Si la gente
              de mesa compró en la Barra VIP, VIP y mesa juntos dan{" "}
              <b>{VIP_MAS_MESA.porPersona}</b> por persona ({VIP_MAS_MESA.personas}{" "}
              personas, {VIP_MAS_MESA.consumo}), 9% más que general. Mesa VIP es
              parcial: las botellas del paquete no pasan por Onfire.
            </Note>
            <Note>
              <b>General subió:</b> {ZONAS[0].porPersona} por persona, contra $19.054
              en el Piknic 4 y $21.472 en el 3, el otro Piknic en Ciudad
              Empresarial.
            </Note>
          </SoloEn>
          <SoloEn vista="upgrades">
            <TablaZonas filas={ZONAS_CON_UPGRADES} />
            <Note>
              <b>{UPGRADES_VIP.total} personas pasan de General a VIP</b>:{" "}
              {UPGRADES_VIP.club} con un canje del Club Glovox (admin.glovox.io;
              canjes, no validados en puerta: {UPGRADES_VIP.desglose}) y{" "}
              {UPGRADES_VIP.puntoticket} con un upgrade de PuntoTicket. El consumo de
              cada zona no cambia: General queda con menos gente y sube a{" "}
              {ZONAS_CON_UPGRADES[0].porPersona} por persona; VIP baja a{" "}
              {ZONAS_CON_UPGRADES[1].porPersona}.
            </Note>
            <Note>
              <b>Ojo con VIP:</b> si la gente de mesa compró en la Barra VIP, VIP y
              mesa juntos dan <b>{VIP_MAS_MESA_CON_UPGRADES.porPersona}</b> por persona
              ({VIP_MAS_MESA_CON_UPGRADES.personas} personas,{" "}
              {VIP_MAS_MESA_CON_UPGRADES.consumo}), 24% menos que general. Mesa VIP es
              parcial: las botellas del paquete no pasan por Onfire.
            </Note>
            <Note>
              <b>Piknic 1, 3 y 4 siguen por entrada:</b> sus upgrades del Club no
              están calculados, así que la comparación por zona no es pareja en esta
              vista.
            </Note>
          </SoloEn>
        </div>
        <Source>
          Personas = ingresados del reporte de PuntoTicket menos upgrades, según
          el tipo de ticket (VIP = Backstage VIP y pase backstage). El switch deja
          los {UPGRADES_VIP.total} upgrades a VIP en General, por su entrada, o los
          pasa a VIP (1 persona por canje del Club). Consumo por zona = todo Onfire
          en las barras de esa zona según el layout; la Barra JW está en zona
          general. Piknic 1, 3 y 4 = publicados, por entrada.
        </Source>
        </Alternar>
      </Slide>

      {/* 8 · Punto de equilibrio */}
      <Slide
        id="equilibrio"
        n={8}
        total={TOTAL}
        areas={["Dirección", "Finanzas", "Programación Artística"]}
        label="Punto de equilibrio"
        detail="estimación al 9-dic"
      >
        <SlideTitle>
          Con las marcas, el Piknic 5 pasó su punto de equilibrio: necesitaba unas{" "}
          {fmtN(Math.round(EQUILIBRIO.conMarcas / 100) * 100)} personas y entraron{" "}
          {fmtN(EQUILIBRIO.entraron)}
        </SlideTitle>
        <div className="grid grid-cols-1 items-start gap-10 deck:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-3">
            <SubTitle>Cómo se calcula (Piknic 5)</SubTitle>
            <ul className="flex flex-col text-sm text-[var(--ink)]">
              {[
                ["Presupuesto de gasto", EQUILIBRIO.presupuesto, `incluye artística por ${EQUILIBRIO.artistica}`],
                ["− Marcas (supuesto)", EQUILIBRIO.marcas, "aporte supuesto de ciertas marcas"],
                ["= Por cubrir con público", EQUILIBRIO.porCubrir, ""],
                ["÷ Ingreso neto por persona", EQUILIBRIO.porPersona, `tickets ${EQUILIBRIO.porPersonaTickets} + barras ${EQUILIBRIO.porPersonaBarras}`],
                ["= Personas necesarias", fmtN(EQUILIBRIO.conMarcas), `entraron ${fmtN(EQUILIBRIO.entraron)}`],
              ].map(([concepto, valor, detalle], i, arr) => (
                <li
                  key={concepto}
                  className={`grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 border-b border-[var(--divider)] py-2 first:border-t ${i === arr.length - 1 ? "font-semibold" : ""}`}
                >
                  <span>
                    {concepto}
                    {detalle && <CellSub>{detalle}</CellSub>}
                  </span>
                  <span className="text-right font-display text-xl font-bold tabular-nums">{valor}</span>
                </li>
              ))}
            </ul>
            <Note>
              <b>Las marcas pagan la artística:</b> con un aporte supuesto de{" "}
              {EQUILIBRIO.marcas}, cubren la artística ({EQUILIBRIO.artistica}). Sin
              marcas harían falta <b>{fmtN(EQUILIBRIO.sinMarcas)}</b> personas. Cada{" "}
              <b>$1 M</b> más de artística son unas {EQUILIBRIO.personasPorMillon}{" "}
              personas más.
            </Note>
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <SubTitle>Los cuatro Piknic de la temporada</SubTitle>
            <EquilibrioComparado />
            <Note>
              El Piknic 5 es el primero que pasa el equilibrio: le sobraron unas{" "}
              <b>{fmtN(EQUILIBRIO.entraron - EQUILIBRIO.conMarcas)}</b> personas. Lo
              explican el <b>ingreso por persona</b> ({EQUILIBRIO.porPersona}, 11% más
              que el Piknic 4, sobre todo por las barras) y un presupuesto un poco
              menor.
            </Note>
            <Note>
              <b>Sin radio:</b> el Piknic 5 no tiene la radio de $18,8 M ni en el
              presupuesto ni en OC; los cuatro van sin ella. Entraron 130 personas
              con pase de temporada, que aquí no suman tickets.
            </Note>
          </div>
        </div>
        <Source>
          Estimación con la mezcla de público de cada evento y el gasto fijo
          (baños, guardias y barras en realidad suben con la gente). Gasto =
          presupuesto de hoy en Unabase, no gasto real. Marcas = supuesto de $40 M
          en los cuatro eventos. Tickets = venta + 55% del cargo por servicio
          (Piknic 5: montos del backoffice de PuntoTicket);
          barras = todo Onfire; ambos sin IVA. No incluye producto de marcas, mesas
          VIP, pases de temporada ni el negocio BTL. Piknic 1, 3 y 4 = publicados
          en el cierre del Piknic 4.
        </Source>
      </Slide>

      {/* 9 · Avance de OC */}
      <Slide
        id="oc"
        n={9}
        total={TOTAL}
        areas={["Finanzas", "cada área con presupuesto"]}
        label="Compras"
        detail="OC y facturas en Unabase · al 9-dic"
      >
        <SlideTitle>
          Antes del evento había OC por el {OC_ANTES.pct}% del presupuesto; la meta
          es {OC_ANTES.meta}%
        </SlideTitle>
        <Table className="text-xs">
          <thead>
            <tr>
              <Th>Categoría · responsable</Th>
              <Th right>Presupuesto</Th>
              <Th right>OC emitidas</Th>
              <Th right>Con respaldo</Th>
              <Th className="w-[30%]">OC contra presupuesto</Th>
              <Th right>
                <span className="sr-only">% del presupuesto con OC</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {OC.map((r) => {
              const flag = r.pct == null || r.pct > 100;
              return (
                <tr key={r.categoria}>
                  <Td>
                    {r.categoria}
                    {r.responsable && <span className="text-[var(--ink-muted)]"> · {r.responsable}</span>}
                  </Td>
                  <Td right>{r.presupuesto}</Td>
                  <Td right>{r.emitido ?? "—"}</Td>
                  <Td right className="text-[var(--ink-muted)]">{r.conFactura ?? "—"}</Td>
                  <Td>
                    <SpendBar pct={r.pct} />
                  </Td>
                  <Td right className="whitespace-nowrap">
                    {flag ? <Delta tone="bad">{r.pct == null ? "sin OC" : `${r.pct}%`}</Delta> : `${r.pct}%`}
                  </Td>
                </tr>
              );
            })}
            <tr className="font-semibold">
              <Td>Total</Td>
              <Td right>{OC_TOTAL.presupuesto}</Td>
              <Td right>{OC_TOTAL.emitido}</Td>
              <Td right>{OC_TOTAL.conFactura}</Td>
              <Td>
                <SpendBar pct={OC_TOTAL.pct} />
              </Td>
              <Td right>{OC_TOTAL.pct}%</Td>
            </tr>
          </tbody>
        </Table>
        <Note>
          <b>OC:</b> {OC_ANTES.pct}% (Piknic 4: {OC_ANTES.piknic4}%; Piknic 3:{" "}
          {OC_ANTES.piknic3}%). Todas las OC del Piknic 5 son de antes del evento.
          Quedan <b>{OC_ANTES.sinOc}</b> del presupuesto sin OC: Operaciones
          ($45,3 M), Artística ($22,4 M), Producción técnica ($18,7 M) y Marketing,
          Venue y Sueldos, sin ninguna. Con respaldo registrado:{" "}
          <b>{OC_PAGO.conFactura}</b> ({OC_PAGO.pctFactura}%); faltan los de{" "}
          {OC_PAGO.ocSinFactura} OC por {OC_PAGO.sinFactura}. Lo pagado, en la
          lámina siguiente.
        </Note>
        <Source>
          Millones de pesos netos, GLO217 en Unabase ({OC_TOTAL.nOc} OC). Con
          respaldo = con factura, boleta o rendición registrada. Piknic 4 y 3 = %
          publicados en el cierre del Piknic 4, sin la radio.
        </Source>
      </Slide>

      {/* 10 · Pagos según el estado de la OC */}
      <Slide
        id="pagos"
        n={10}
        total={TOTAL}
        areas={["Finanzas"]}
        label="Pagos"
        detail="estado de cada documento en Unabase · al 9-dic"
      >
        <SlideTitle>
          De {OC_P5.total.monto} en OC del Piknic 5, Unabase registra pagados{" "}
          {OC_P5.pagado}; el Piknic 4, a un mes, va en 24%
        </SlideTitle>
        <Table className="text-sm">
          <thead>
            <tr>
              <Th>Estado de la OC</Th>
              {OC_ESTADOS.map((e) => (
                <Th key={e.evento} right>
                  {e.evento}
                  <span className="block font-normal text-[var(--ink-subtle)]">{e.dias} días después</span>
                </Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["cerrada", "Cerrada", "pagada completa"],
                ["pagada", "Pagada", "rendiciones"],
                ["emitida", "Emitida", "por pagar; puede tener abonos"],
              ] as const
            ).map(([k, estado, que]) => (
              <tr key={k}>
                <Td className="font-semibold">
                  {estado}
                  <CellSub>{que}</CellSub>
                </Td>
                {OC_ESTADOS.map((e) => (
                  <Td key={e.evento} right className={e.actual ? "font-semibold" : ""}>
                    {e[k].n} · {e[k].monto}
                    {e[k].abonado && <CellSub>abonado {e[k].abonado}</CellSub>}
                  </Td>
                ))}
              </tr>
            ))}
            <tr>
              <Td>Total, sin anuladas</Td>
              {OC_ESTADOS.map((e) => (
                <Td key={e.evento} right>
                  {e.total.n} · {e.total.monto}
                </Td>
              ))}
            </tr>
            <tr className="font-semibold">
              <Td>Pagado</Td>
              {OC_ESTADOS.map((e) => (
                <Td key={e.evento} right>
                  <span className="font-display text-2xl font-bold">{e.pct}</span>
                  <CellSub>{e.pagado}</CellSub>
                </Td>
              ))}
            </tr>
          </tbody>
        </Table>
        <Note>
          <b>Por el plazo de cada OC</b> tocaría pagar, en montos netos,{" "}
          {OC_PAGO.calendario.map((c, i, arr) => (
            <span key={c.cuando}>
              <b>{c.monto}</b> {c.cuando}
              {i < arr.length - 2 ? ", " : i === arr.length - 2 ? " y " : "."}
            </span>
          ))}{" "}
          El grueso cae entre Navidad y Año Nuevo.
        </Note>
        <Source>
          Estado de cada documento de gasto en Unabase (carga del 9-dic), los
          cuatro Piknic recalculados ese día. Montos con IVA, que es lo que se
          paga. Pagado = cerradas y pagadas más los abonos a emitidas. El Piknic 1
          y el 3 suman desde fines de noviembre 162 y 182 boletas de honorarios del
          personal (emitidas); el Piknic 5 tiene 3. El calendario es una
          estimación (fecha de la OC más su plazo de pago): Unabase no guarda la
          fecha de pago.
        </Source>
      </Slide>

      {/* 11 · Qué dijo el público */}
      <Slide
        id="publico"
        n={11}
        total={TOTAL}
        areas={["Marketing", "Producción", "Operaciones", "Programación Artística"]}
        label="Qué dijo el público"
        detail="comentarios en Instagram y Facebook · al 9-dic"
      >
        <SlideTitle>El line up funcionó; el parque no</SlideTitle>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <Kpi
            value={PUBLICO.tono.positivo}
            caption={`de los ${PUBLICO.evaluativos} comentarios que opinan es positivo; ${PUBLICO.tono.mixto} mixto y ${PUBLICO.tono.negativo} negativo`}
          />
          <Kpi
            value={PUBLICO.noGusto[0].menciones}
            caption="reclamos por el parque: tierra, sombra y calor. Es el tema más repetido, junto con el tipo de público"
          />
          <Kpi
            value={PUBLICO.respuestasMarca}
            caption="respuestas de la marca a los comentarios"
          />
        </div>
        <div className="grid grid-cols-1 items-start gap-10 deck:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <SubTitle>Lo que gustó</SubTitle>
            <ul className="flex flex-col text-sm text-[var(--ink)]">
              {PUBLICO.gusto.map((g) => (
                <li key={g.que} className="border-b border-[var(--divider)] py-2 first:border-t">
                  <span className="font-semibold">{g.que}</span>
                  <CellSub>{g.detalle}</CellSub>
                </li>
              ))}
            </ul>
            <Note>
              <b>Ojo con el tono:</b> unos 15 de los positivos están en el post de
              Alejandro Vivanco y vienen de su círculo. Sin ellos, el tono queda
              cerca de mitad y mitad.
            </Note>
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <SubTitle>Lo que no gustó · {PUBLICO.baseNegativos} comentarios negativos o mixtos</SubTitle>
            <Table className="text-xs">
              <thead>
                <tr>
                  <Th>Tema</Th>
                  <Th right>Menciones</Th>
                  <Th>Qué dicen</Th>
                </tr>
              </thead>
              <tbody>
                {PUBLICO.noGusto.map((t) => (
                  <tr key={t.tema}>
                    <Td className="font-semibold">{t.tema}</Td>
                    <Td right>{t.menciones}</Td>
                    <Td>{t.dicen}</Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        </div>
        <Note>
          <b>Para la reunión:</b> el Piknic 6 (10-ene) es en el mismo parque, y el
          post del anuncio ya junta quejas por la tierra, la sombra y las barras.
          Propuesta: sumar sombra, cubrir el suelo de la pista y de las zonas de
          descanso, y contarlo antes; barras abiertas desde la apertura; responder
          los comentarios del post del Piknic 6; moderar el spam de «descuento
          Glovox» (parecen estafas), y abrir un canal de objetos perdidos (una
          billetera se publicó 9 veces buscando a su dueña).
        </Note>
        <Source>
          Instagram y Facebook de Piknic Électronik Santiago, vía Metricool:{" "}
          {PUBLICO.comentarios} comentarios después del evento, {PUBLICO.evaluativos}{" "}
          con opinión, codificados a mano (un comentario puede tocar varios temas).
          Quien comenta es el público más entusiasta o el más molesto: sirve para
          ver temas, no para medir la satisfacción de todos. No hay comentarios de
          antes del evento, así que no se puede comparar con los Piknic 1 a 4. No
          incluye historias ni mensajes directos.
        </Source>
      </Slide>

      {/* 12 · Lo que viene */}
      <Slide
        id="proximos"
        n={12}
        total={TOTAL}
        areas={["Dirección", "Marketing", "Producción", "Finanzas"]}
        label="Lo que viene"
        detail="próximos eventos contra los mismos plazos · al 9-dic"
      >
        <SlideTitle>
          Bocas Moradas está a 10 días sin negocio en Unabase ni carta Gantt; el
          Piknic 6, a 32 días, sin carta Gantt
        </SlideTitle>
        <Table className="text-xs">
          <thead>
            <tr>
              <Th>Evento</Th>
              <Th right>Faltan</Th>
              <Th>Salida a la venta · mínimo 30 días antes</Th>
              <Th>Negocio en Unabase · 30 días antes</Th>
              <Th>Carta Gantt</Th>
            </tr>
          </thead>
          <tbody>
            {PROXIMOS.map((p) => (
              <tr key={p.evento}>
                <Td className="font-semibold">
                  {p.evento}
                  <CellSub>{p.fecha}</CellSub>
                </Td>
                <Td right className="whitespace-nowrap">
                  {p.faltan} días
                </Td>
                <Td>
                  <EstadoCelda e={p.venta} />
                </Td>
                <Td>
                  <EstadoCelda e={p.negocio} />
                </Td>
                <Td>
                  <EstadoCelda e={p.gantt} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Note>
          <b>TKM Fest:</b> el mínimo de salida a la venta vence mañana (10-dic) y
          lleva 63 entradas pagadas sueltas. <b>Sundeck Mathame</b> se movió del
          21-nov al 23-ene. <b>Piknic 6</b> es domingo, como el 5.
        </Note>
        <Source>
          Eventos propios de la planilla de eventos hasta el Piknic 7 (sin
          corporativos, eventos de marca ni La Cava Jumbo; los Piknic 8, 9 y 10
          aún están en plazo). Venta = primer día con 10 o más entradas pagadas.
          Negocio = asignación en Unabase (al 9-dic). Verde = a tiempo; amarillo =
          vence pronto o hay algo que revisar; rojo = ya pasó; gris = aún no vence.
        </Source>
      </Slide>
    </Deck>
  );
}

/** Tabla de la lámina 7: personas y consumo por zona, con los Piknic anteriores. */
function TablaZonas({ filas }: { filas: typeof ZONAS }) {
  return (
    <Table className="text-xs">
      <thead>
        <tr>
          <Th>Zona</Th>
          <Th right>Personas</Th>
          <Th right>%</Th>
          <Th right>Consumo</Th>
          <Th right>Por persona</Th>
          <Th right>Piknic 1</Th>
          <Th right>Piknic 3</Th>
          <Th right>Piknic 4</Th>
        </tr>
      </thead>
      <tbody>
        {filas.map((z) => (
          <tr key={z.zona}>
            <Td>{z.zona}</Td>
            <Td right>{z.personas}</Td>
            <Td right>{z.pct}</Td>
            <Td right>{z.consumo}</Td>
            <Td right className={z.parcial ? "text-[var(--ink-muted)]" : "font-semibold"}>
              {z.porPersona}
              {z.parcial && " · parcial"}
            </Td>
            <Td right className="text-[var(--ink-muted)]">{z.porPersonaP1}</Td>
            <Td right className="text-[var(--ink-muted)]">{z.porPersonaP3}</Td>
            <Td right className="text-[var(--ink-muted)]">{z.porPersonaP4}</Td>
          </tr>
        ))}
        <tr className="font-semibold">
          <Td>Total</Td>
          <Td right>{ZONAS_TOTAL.personas}</Td>
          <Td right>100%</Td>
          <Td right>{ZONAS_TOTAL.consumo}</Td>
          <Td right>{ZONAS_TOTAL.porPersona}</Td>
          <Td right className="font-normal text-[var(--ink-muted)]">{ZONAS_TOTAL.porPersonaP1}</Td>
          <Td right className="font-normal text-[var(--ink-muted)]">{ZONAS_TOTAL.porPersonaP3}</Td>
          <Td right className="font-normal text-[var(--ink-muted)]">{ZONAS_TOTAL.porPersonaP4}</Td>
        </tr>
      </tbody>
    </Table>
  );
}
