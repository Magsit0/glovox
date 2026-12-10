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
  CANALES_CLAVE,
  CMP_RESULTADO,
  EQUILIBRIO,
  EQUILIBRIO_CMP,
  EQUILIBRIO_K1_REAL,
  INGRESO_HORA,
  INGRESO_RESUMEN,
  MAPA_ALT,
  MESAS,
  META,
  OC,
  OC_ANTES,
  OC_ESTADOS,
  OC_PAGO_CALENDARIO,
  OC_TOTAL,
  PORTADA_FACTS,
  PROXIMOS,
  PUBLICO,
  PUBLICO_RECLAMOS,
  PUNTOS_CONTROL,
  SIN_CODIGO,
  TRAMOS_VENTA,
  ZONAS,
  ZONAS_CON_UPGRADES,
  ZONAS_TOTAL,
  UPGRADES_VIP,
  type EstadoProximo,
} from "@/lib/cierres/grid-kiki-2";
import { aplicarFechaClave, type ConfigFechaClave } from "@/lib/cierres/hitos";
import type { FechaClaveAnotable, FechaClaveEvento } from "@/lib/produccion/fechas-clave";
import mapaVentas from "./mapa-ventas.jpg";

const TOTAL = 12;

const fmtN = (v: number) => new Intl.NumberFormat("es-CL").format(v);

const TRAMOS = [
  { key: "mas90", label: "Más de 90 días", color: "#9F99F8" },
  { key: "d30a89", label: "30 a 89 días", color: "#87DACD" },
  { key: "d8a29", label: "8 a 29 días", color: "#B1D750" },
  { key: "ultimaSemana", label: "Última semana", color: "#F6C544" },
  { key: "dia", label: "Día del evento", color: "#EF8C34" },
] as const;

/** Cómo se lee cada fecha clave en la lámina 2 y cómo se llama su campo. */
const FECHAS_CLAVE: Record<FechaClaveAnotable, ConfigFechaClave & { label: string; min?: string; max?: string }> = {
  lineup_confirmado: {
    verbo: "Se confirmó",
    prefijoPlazo: "ideal ",
    base: META.fechaEvento,
    label: "Fecha en que se confirmó el line up del Grid Kiki 2",
    max: META.fechaEvento,
  },
  informe_marcas: {
    verbo: "Se entregó",
    base: META.fechaEvento,
    label: "Fecha en que se entregó el informe a las marcas del Grid Kiki 2",
    min: META.fechaEvento,
  },
};

/** Una tarea de la Gantt marcada pero no completada trae solo la fecha planificada. */
const soloSiSeDio = (fc: FechaClaveEvento | null): FechaClaveEvento | null =>
  fc && fc.completada === false ? { ...fc, fecha: null } : fc;

/** Estado de un hito de un evento próximo: píldora + detalle. */
function EstadoCelda({ e }: { e: EstadoProximo }) {
  return (
    <>
      <Pill tone={e.tone}>{e.texto}</Pill>
      {e.detalle && <CellSub>{e.detalle}</CellSub>}
    </>
  );
}

/** Escaneos en el acceso por tramo de 30 minutos: Kiki 2 contra Kiki 1. */
function IngresoHora() {
  const max = Math.max(...INGRESO_HORA.map((s) => Math.max(s.k2, s.k1)));
  const h = (v: number) => `${(v / max) * 100}%`;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm bg-[#9F99F8]" />
          Kiki 2 ({INGRESO_RESUMEN.total} escaneos, abrió a las 21:00)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--ink-subtle)]" />
          Kiki 1 ({INGRESO_RESUMEN.totalK1}, abrió a las 16:30)
        </span>
      </div>
      <div
        className="flex h-[calc(var(--spacing)*44)] items-end gap-1 border-b border-[var(--divider)] pt-5"
        role="img"
        aria-label={`Escaneos en el acceso cada 30 minutos. Kiki 2: ${INGRESO_HORA.filter((s) => s.k2 > 0)
          .map((s) => `${s.hora} ${s.k2}`)
          .join(", ")}.`}
      >
        {INGRESO_HORA.map((s) => (
          <div key={s.hora} className="flex h-full min-w-0 flex-1 items-end justify-center gap-px">
            <div className="relative w-3/5 rounded-t-sm bg-[#9F99F8]" style={{ height: h(s.k2) }}>
              {s.k2 >= 1000 && (
                <span className="absolute bottom-full left-1/2 hidden -translate-x-1/2 pb-0.5 text-xs font-semibold tabular-nums text-[var(--ink)] deck:block">
                  {fmtN(s.k2)}
                </span>
              )}
            </div>
            <div className="w-1/4 rounded-t-sm bg-[var(--ink-subtle)]" style={{ height: h(s.k1) }} />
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

/** Personas que entraron contra el equilibrio (solo público), en % de lo necesario. */
function EquilibrioComparado() {
  const max = 160;
  const x = (pct: number) => `${(Math.min(pct, max) / max) * 100}%`;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[var(--ink-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm bg-[#9F99F8]" />
          Entraron, como % de las personas necesarias
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-block h-3 w-0.5 bg-[var(--ink)]" />
          Equilibrio (100%)
        </span>
      </div>
      {EQUILIBRIO_CMP.map((e) => {
        const pct = Math.round((e.entraron / e.necesarias) * 100);
        return (
          <div key={e.evento} className="grid grid-cols-[calc(var(--spacing)*16)_minmax(0,1fr)] items-center gap-x-3">
            <span className={`text-sm text-[var(--ink)] ${e.actual ? "font-semibold" : ""}`}>{e.evento}</span>
            <div
              className="relative h-6"
              role="img"
              aria-label={`${e.evento}: entraron ${fmtN(e.entraron)} de ${fmtN(e.necesarias)} necesarias (${pct}%).`}
            >
              <div aria-hidden="true" className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-[var(--divider)]" />
              <div aria-hidden="true" className="absolute left-0 top-1/2 h-3 -translate-y-1/2 rounded-full bg-[#9F99F8]" style={{ width: x(pct) }} />
              <div aria-hidden="true" className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-[var(--ink)]" style={{ left: x(100) }} />
            </div>
            <span />
            <span className="text-xs tabular-nums text-[var(--ink-muted)]">
              <b className="font-semibold text-[var(--ink)]">
                {fmtN(e.entraron)} de {fmtN(e.necesarias)} · {pct}%
              </b>{" "}
              · presupuesto {e.presupuesto} · {e.porPersona} por persona
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Presentación de cierre del Grid Kiki 2 (The Grid: KI/KI 5 hours, GLO203):
 * 12 láminas, con el mismo sistema y los mismos criterios que las del Piknic 4
 * y la FDS 26, contra el Kiki 1 (GLO198) y el Klang 2 (GLO200). Actos: tablero
 * (1-2), llegamos antes (3-4), la noche (5-8, con lo que dijo el público en
 * redes), la cuenta (9-11) y lo que viene (12). Adaptado al formato Grid: evento nocturno (21:00 a 02:45), zonas
 * General · On Stage · Mesa VIP, y punto de equilibrio solo con público (los
 * montos de marcas no se exponen). Datos en lib/cierres/grid-kiki-2.ts (foto al
 * 9-dic, D+4). El control de acceso lo hace la page.
 */
export default function CierreGridKiki2Deck({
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
  const OC_K2 = OC_ESTADOS.find((e) => e.actual) ?? OC_ESTADOS[OC_ESTADOS.length - 1];
  const puntos = PUNTOS_CONTROL.map((p) =>
    p.fechaClave
      ? aplicarFechaClave(p, soloSiSeDio(fechasClave[p.fechaClave]), FECHAS_CLAVE[p.fechaClave])
      : p,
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
            Cierre Grid Kiki 2
          </h1>
          <p className="max-w-[62ch] text-lg leading-relaxed text-[var(--ink-muted)]">
            The Grid: KI/KI 5 hours · sábado 5-dic, de 21:00 a 02:45 · Espacio
            Riesco. Qué pasó con el evento, medido con los mismos puntos de
            control de los Piknic y comparado con el Kiki 1 y el Klang 2.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-6 border-t border-[var(--divider)] pt-6 sm:grid-cols-2 deck:grid-cols-4">
          {PORTADA_FACTS.map((f) => (
            <Kpi key={f.value} value={f.value} caption={f.caption} />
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
        detail="en orden de plazo · plazos del Grid en la carta Gantt"
      >
        <SlideTitle>Grid Kiki 2 contra los puntos de control</SlideTitle>
        <Table className="text-sm">
          <thead>
            <tr>
              <Th>Punto de control</Th>
              <Th>Plazo propuesto</Th>
              <Th>Qué pasó en el Kiki 2</Th>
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
                      slug="grid-kiki-2"
                      fechaClaveId={p.fechaClave}
                      fecha={soloSiSeDio(fechasClave[p.fechaClave])?.fecha ?? null}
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
          Verde = a tiempo · amarillo = por confirmar · rojo = pasó el plazo · gris =
          sin dato · «vencida» = nadie la marcó como cerrada en la Gantt. Line up e
          informe de marcas todavía no tienen plazo para el Grid.
        </Source>
      </Slide>

      {/* 3 · Comparación con el Kiki 1 y el Klang 2 */}
      <Slide
        id="comparacion"
        n={3}
        total={TOTAL}
        areas={["Marketing"]}
        label="Comparación"
        detail="Kiki 1 · sáb 9-may y Klang 2 · sáb 5-sep"
      >
        <SlideTitle>
          El Kiki 2 vendió más del doble que el Kiki 1, y más de la mitad la
          vendió con más de 90 días de anticipación
        </SlideTitle>
        <div className="grid grid-cols-1 items-start gap-8 deck:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <SubTitle>Resultado</SubTitle>
            <Table className="text-xs">
              <thead>
                <tr>
                  <Th>Indicador</Th>
                  <Th right>Kiki 1</Th>
                  <Th right>Klang 2</Th>
                  <Th right>Kiki 2</Th>
                  <Th right>2 contra 1</Th>
                </tr>
              </thead>
              <tbody>
                {CMP_RESULTADO.map((r, i, arr) => (
                  <Fragment key={r.indicador}>
                    {r.grupo !== arr[i - 1]?.grupo && (
                      <tr>
                        <td
                          colSpan={5}
                          className="border-b border-[var(--divider)] bg-[var(--surface-sunken)] px-3 pt-2 pb-1 text-xs font-semibold text-[var(--ink-muted)]"
                        >
                          {r.grupo}
                        </td>
                      </tr>
                    )}
                    <tr>
                      <Td>{r.indicador}</Td>
                      <Td right>{r.k1}</Td>
                      <Td right className="text-[var(--ink-muted)]">{r.kl}</Td>
                      <Td right className="font-semibold">{r.k2}</Td>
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
              El Kiki 2 abrió el <b>16-jun</b> y en junio ya llevaba <b>3.841</b>{" "}
              entradas. El Kiki 1 abrió el 19-mar, 51 días antes; sus 244 de «más
              de 90 días» son la preventa del DGTL de 2025.
            </Note>
            <Note>
              <b>La última semana pesó igual:</b> 1.185 entradas en el Kiki 2 y 870
              en el Kiki 1. El día del evento la entrada costó <b>$84.064</b> en
              promedio (Kiki 1: $40.174), pero se vendieron solo 211.
            </Note>
            <Note>
              <b>Klang 2:</b> 84% de sus entradas se vendieron con más de 90 días y
              se agotó; su pauta en Meta fue mínima (US$1.730).
            </Note>
          </div>
        </div>
        <Source>
          Mismas fuentes en los tres eventos. Venta de tickets bruta = con cargo por
          servicio. Personas del Kiki 1 = sin los 217 upgrades. CPA Meta = gasto en
          Meta ÷ personas que entraron o que compraron (reparte el gasto entre todos,
          no es atribución; sin Google). Barras por persona, en la lámina 7. Kiki 2:
          compras y asistentes del backoffice de PuntoTicket (a la base le faltan 23
          entradas, pedidas el 9-dic); «Cuándo se vendió», con la base (8.401).
        </Source>
      </Slide>

      {/* 4 · Venta: por qué link llegó cada compra */}
      <Slide
        id="venta"
        n={4}
        total={TOTAL}
        areas={["Marketing", "Ticketing y Comunidad"]}
        label="Venta"
        detail="por qué link llegó cada compra"
      >
        <SlideTitle>
          Cómo llegó la gente a comprar: Google pasa de casi nada a 9%, igual que
          Club Glovox, y Linktree desaparece
        </SlideTitle>
        <Table className="text-sm">
          <thead>
            <tr>
              <Th>Cómo llegó</Th>
              <Th right>Kiki 1</Th>
              <Th right>Klang 2</Th>
              <Th right>Kiki 2</Th>
              <Th right>% de las entradas · Kiki 1 → Klang 2 → Kiki 2</Th>
            </tr>
          </thead>
          <tbody>
            {CANALES_CLAVE.map((c) => (
              <tr key={c.canal}>
                <Td className="py-3 font-semibold">
                  {c.canal}
                  <CellSub>{c.que}</CellSub>
                </Td>
                <Td right className="py-3 text-[var(--ink-muted)]">{c.k1}</Td>
                <Td right className="py-3 text-[var(--ink-muted)]">{c.kl}</Td>
                <Td right className="py-3 font-display text-2xl font-bold">{c.k2}</Td>
                <Td right className="py-3 whitespace-nowrap">
                  <span className="text-[var(--ink-muted)]">
                    {c.pctK1} → {c.pctKl} →
                  </span>{" "}
                  <b className="font-semibold">{c.pctK2}</b>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
        <Note>
          <b>Google con muy poco gasto:</b> 771 entradas ($40,5 M) llegaron por
          Performance Max, 574 de ellas en noviembre, con US$1.022 de gasto
          registrado. <b>Para revisar con Marketing:</b> si el gasto de Google está
          completo y por qué no hay compras con el link de Linktree.
        </Note>
        <Note>
          <b>La mayoría sigue sin código:</b> {SIN_CODIGO.k2} en el Kiki 2 (Kiki 1:{" "}
          {SIN_CODIGO.k1}; Klang 2: {SIN_CODIGO.kl}). /marketing/weekly cruza esas
          compras con GA4 y atribuye más.
        </Note>
        <Source>
          Entradas pagadas de la ticketera según el código del link de compra, sin
          upgrades (8.401 en el Kiki 2, sin las 23 que faltan en la base; 4.713 en el
          Kiki 1 y 20.244 en el Klang 2).
          Toda la compra ocurre en PuntoTicket: el «canal» es el link por el que
          llegó la persona. Además, 926 entradas fueron del convenio Entel.
        </Source>
      </Slide>

      {/* 5 · Ingreso por hora */}
      <Slide
        id="ingreso"
        n={5}
        total={TOTAL}
        areas={["Seguridad", "Producción"]}
        label="Seguridad · ingreso por hora"
        detail="escaneos en el acceso cada 30 minutos"
      >
        <SlideTitle>
          En una hora, de {INGRESO_RESUMEN.horaPunta}, entró el{" "}
          {INGRESO_RESUMEN.horaPuntaPct} del público: más del doble que en la hora
          punta del Kiki 1
        </SlideTitle>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <Kpi
            value={INGRESO_RESUMEN.horaPuntaPersonas}
            caption={`escaneos en la hora punta. Kiki 1: ${INGRESO_RESUMEN.horaPuntaK1}`}
          />
          <Kpi
            value={`${INGRESO_RESUMEN.pico15PorMinuto} por minuto`}
            caption={`en el cuarto de hora más cargado, de ${INGRESO_RESUMEN.pico15} (${INGRESO_RESUMEN.pico15Personas} escaneos)`}
          />
          <Kpi
            value={INGRESO_RESUMEN.mitad}
            caption={`hora en que ya había entrado la mitad. El 90%, a las ${INGRESO_RESUMEN.noventa} (Kiki 1: ${INGRESO_RESUMEN.noventaK1})`}
          />
        </div>
        <IngresoHora />
        <Note>
          <b>Para preguntarle a Seguridad:</b> con 5 horas de evento, la llegada se
          concentró en dos horas; ¿cuánta fila hubo entre las 22:30 y las 23:30?
          Al abrir, a las {INGRESO_RESUMEN.primerMinuto}, entraron{" "}
          {INGRESO_RESUMEN.primerMinutoPersonas} en un minuto. Antes de las 22:00
          entró el {INGRESO_RESUMEN.antes22Pct} ({INGRESO_RESUMEN.antes22}). El Kiki
          1 abrió a las 16:30 con talento local y repartió la llegada en dos olas.
        </Note>
        <Source>
          Hora de escaneo de cada ticket en el acceso (ticketera), todas las clases.
          Mide el flujo en la puerta, no el largo de la fila. Hora punta = los 60
          minutos seguidos con más ingresos. La salida no se mide. El reporte de
          PuntoTicket salió a las 00:49 con 8.358 ingresados; con los escaneos
          posteriores son 8.546. La curva usa la base, que trae 15 menos a esa hora.
        </Source>
      </Slide>

      {/* 6 · Mapa de ventas */}
      <Slide
        id="mapa"
        n={6}
        total={TOTAL}
        areas={["Operaciones", "Producción"]}
        label="Operaciones · mapa de ventas"
        detail="Onfire sobre el layout v7 (1-dic)"
      >
        <SlideTitle>Dónde se vendió: barras, comida y asistentes sobre el layout</SlideTitle>
        <figure className="m-0 grid min-h-0 flex-1 grid-cols-1 gap-6 deck:grid-cols-[minmax(0,7fr)_minmax(0,3fr)]">
          <div className="relative aspect-[2200/1432] min-h-0 deck:aspect-auto">
            <Image
              src={mapaVentas}
              alt={MAPA_ALT}
              fill
              loading="eager"
              sizes="(min-width: 1024px) 70vw, 100vw"
              className="object-contain object-left-top"
            />
          </div>
          <figcaption className="flex flex-col gap-3">
            <Note>
              Globos morados = bebidas · naranja = comida · verde punteado =
              asistentes por zona. El área del globo es proporcional al monto.
            </Note>
            <Note>
              <b>El Tótem Glovox y la Barra General Glovox suman $35,0 M, el 35% de
              la venta.</b> Pepsi, Red Bull, Heineken y Entel suman $39,6 M. Los
              ambulantes de agua vendieron $7,6 M sin punto fijo.
            </Note>
            <Note>
              <b>43% de la venta fue en promos</b> ($43,0 M; Kiki 1: 17%, Klang 2:
              21%). Entel entregó 3.000 vasos y 400 guardarropías sin costo para el
              público. El mapa interactivo trae el detalle por punto y el ticket
              promedio.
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
          Mapa armado el 9-dic sobre el layout v7 (1-dic), que Producción confirmó
          como final el 9-dic. Ubicación inferida (por confirmar): Tótem Glovox
          («Punto Glovox»), Diageo, One Way («Sbarros») y Barra VIP Mesa (barra
          oculta norte). Sin puerta, guardarropía ni merch ($1,9 M). Asistentes =
          PuntoTicket a las 00:49 + escaneos posteriores, por tipo de ticket.
        </Source>
      </Slide>

      {/* 7 · On Stage y general */}
      <Slide
        id="zonas"
        n={7}
        total={TOTAL}
        areas={["Operaciones", "Producción"]}
        label="Operaciones · On Stage y general"
        detail="consumo por zona · al 9-dic"
      >
        <Alternar inicial="entrada">
        <SlideTitle>
          Cada persona consumió 23% menos que en el Kiki 1, y en On Stage se
          consumió menos que en general
        </SlideTitle>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <Kpi value="$100,3 M" caption="vendido en barras y comida (bruto). Kiki 1: $83,3 M · Klang 2: $232,1 M" />
          <Kpi value="$11.739" caption="por persona. Kiki 1: $15.327 · Klang 2: $11.655" />
          <Kpi
            value={`${MESAS.entraronK2} de ${MESAS.emitidasK2}`}
            caption={`entradas de mesa VIP se escanearon (34%). Kiki 1: ${MESAS.entraronK1} de ${MESAS.emitidasK1}`}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <SubTitle>Personas y consumo por zona</SubTitle>
            <div data-no-print="true" className="print:hidden">
              <ControlAlternar
                etiqueta={`${UPGRADES_VIP.club} upgrades a On Stage`}
                opciones={[
                  { vista: "entrada", label: "En General (por su entrada)" },
                  { vista: "upgrades", label: "En On Stage" },
                ]}
              />
            </div>
          </div>
          <SoloEn vista="entrada">
            <TablaZonas filas={ZONAS} />
          </SoloEn>
          <SoloEn vista="upgrades">
            <TablaZonas filas={ZONAS_CON_UPGRADES} />
          </SoloEn>
          <Note>
            <b>Evento más corto:</b> el Kiki 2 duró 5 horas desde las 21:00; el Kiki
            1 abrió a las 16:30. <b>On Stage consumió menos que general</b> en su
            barra (Barra VIP JW); en el Kiki 1, Grid Experience consumió 29% más.
            Una persona de On Stage también puede comprar en las barras generales.
          </Note>
          <SoloEn vista="entrada">
            <Note>
              <b>Además, {UPGRADES_VIP.club} personas pasaron de General a On Stage</b>{" "}
              con un canje del Club Glovox (admin.glovox.io; canjes, no validados en
              puerta): Upgrade VIP (x2) PRIME 148, para mí 2, Meet &amp; Greet 2 y para un
              amig@ 2. La tabla las cuenta en General, por su entrada.
            </Note>
          </SoloEn>
          <SoloEn vista="upgrades">
            <Note>
              <b>{UPGRADES_VIP.club} personas pasan de General a On Stage</b> con un
              canje del Club Glovox (admin.glovox.io; canjes, no validados en puerta):
              Upgrade VIP (x2) PRIME 148, para mí 2, Meet &amp; Greet 2 y para un amig@
              2. El consumo de cada zona no cambia: General sube a{" "}
              {ZONAS_CON_UPGRADES[0].porPersona} por persona y On Stage baja a{" "}
              {ZONAS_CON_UPGRADES[1].porPersona}, 25% menos que general. El Kiki 1
              sigue por entrada: sus upgrades del Club no están calculados.
            </Note>
          </SoloEn>
          <Note>
            <b>Mesa VIP es parcial:</b> lo incluido en la mesa no pasó por Onfire
            (en el Kiki 1 sí: «Mesa VIP incluido», $3,3 M). En el onepager hay un
            solo cliente de mesa cargado para 240 entradas de mesa.
          </Note>
        </div>
        <Source>
          Personas = ingresados por tipo según PuntoTicket (00:49) + escaneos
          posteriores, por su entrada; el switch deja los {UPGRADES_VIP.club}{" "}
          upgrades del Club en General o los pasa a On Stage (1 persona por canje).
          General = General, General Entel
          y cortesías generales; On Stage = On Stage y sus cortesías; en el Kiki 1,
          Grid Experience. Consumo por zona = todo Onfire en las barras de esa zona.
          Consumo total $100,3 M = todo Onfire ($101.455.580) menos «Puerta»
          ($1.138.500): 22 entradas que Onfire vendió en la puerta, que van como
          venta de entradas y no como consumo.
        </Source>
        </Alternar>
      </Slide>

      {/* 8 · Qué dijo el público */}
      <Slide
        id="publico"
        n={8}
        total={TOTAL}
        areas={["Marketing", "Producción", "Operaciones"]}
        label="Qué dijo el público"
        detail={`comentarios en Instagram · ${PUBLICO.posts} posts sobre KI/KI`}
      >
        <SlideTitle>Amaron a KI/KI; los reclamos fueron de producción</SlideTitle>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          <Kpi
            value={`${PUBLICO.tono.positivo}% positivo`}
            caption={`de ${PUBLICO.tono.base} comentarios con opinión del día después: ${PUBLICO.tono.mixto}% mixto y ${PUBLICO.tono.negativo}% negativo. Ninguno critica a la artista.`}
          />
          <Kpi
            value="«5 minutos»"
            caption="«5 horas que fueron 5 minutos», lo más repetido. Los mixtos dicen «KI/KI maravillosa, pero…»; piden que vuelva y con más horas."
          />
          <Kpi
            value={`${PUBLICO.respuestasDespues} respuestas`}
            valueClass="text-[var(--amber-ink)]"
            caption={`de la marca después del evento, incluido el post que pedía «queremos leer cómo viviste esta experiencia» (${PUBLICO.postFeedback} comentarios).`}
          />
        </div>
        <div className="grid grid-cols-1 items-start gap-8 deck:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]">
          <div className="flex min-w-0 flex-col gap-3">
            <SubTitle>Lo que no gustó · menciones</SubTitle>
            <ul className="flex flex-col gap-2">
              {PUBLICO_RECLAMOS.map((r) => (
                <li key={r.tema} className="grid grid-cols-[minmax(0,13fr)_minmax(0,7fr)] items-center gap-3 text-sm">
                  <span className="min-w-0 text-[var(--ink)]">
                    {r.tema}
                    {r.dicen && <span className="text-xs text-[var(--ink-muted)]"> · {r.dicen}</span>}
                  </span>
                  <span className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="h-2.5 rounded-full bg-[#ED75A0]"
                      style={{ width: `${(r.menciones / 14) * 80}%` }}
                    />
                    <span className="text-xs font-semibold tabular-nums text-[var(--ink)]">{r.menciones}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <SubTitle>Lo que dicen nuestros datos</SubTitle>
            <Note>
              <b>Agua sin tapa:</b> Onfire vendió 5.252 aguas «sin tapa» y 2.240
              promos de 2 ($26,8 M, el 27% de la venta). Si vuelve a hacer falta,
              avisarlo antes y entregar <i>sport caps</i>.
            </Note>
            <Note>
              <b>Sobreventa:</b> entraron 8.546 personas con 9.260 entradas emitidas;
              el layout v7 da 7.542 personas en la pista y 1.160 en la zona VIP.
              La salida no se mide: no sabemos cuántas había a la vez.
            </Note>
            <Note>
              <b>Antes del evento</b>, de {PUBLICO.antes.total} comentarios,{" "}
              {PUBLICO.antes.reventa} eran reventa y {PUBLICO.antes.sorteo} etiquetas
              del sorteo On Stage. Hay spam de «descuento Club Glovox» que parece
              estafa: moderarlo.
            </Note>
            <Note>
              <b>Por hacer:</b> responder el post de feedback (calor y tapas) y
              resolver la ventilación, que falló dos Grid seguidos.
            </Note>
          </div>
        </div>
        <Source>
          Instagram de The GRID Santiago vía Metricool: {PUBLICO.comentarios}{" "}
          comentarios del 6-jul al 6-dic. Tono y temas del día después leídos uno
          por uno; un comentario puede tocar varios temas (base: 31 negativos o
          mixtos). Quien comenta es el público más entusiasta o el más molesto:
          sirve para ver temas, no para medir la satisfacción de todos.
        </Source>
      </Slide>

      {/* 9 · Punto de equilibrio */}
      <Slide
        id="equilibrio"
        n={9}
        total={TOTAL}
        areas={["Dirección", "Finanzas", "Programación Artística"]}
        label="Punto de equilibrio"
        detail="solo con público · estimación al 9-dic"
      >
        <SlideTitle>
          Solo con público, el Kiki 2 pasó su punto de equilibrio: necesitaba unas{" "}
          {fmtN(Math.round(EQUILIBRIO.necesarias / 100) * 100)} personas y entraron{" "}
          {fmtN(EQUILIBRIO.entraron)}
        </SlideTitle>
        <div className="grid grid-cols-1 items-start gap-10 deck:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-3">
            <SubTitle>Cómo se calcula (Kiki 2)</SubTitle>
            <ul className="flex flex-col text-sm text-[var(--ink)]">
              {[
                ["Presupuesto de gasto", EQUILIBRIO.presupuesto, `incluye artística por ${EQUILIBRIO.artistica}`],
                ["÷ Ingreso neto por persona", EQUILIBRIO.porPersona, `tickets ${EQUILIBRIO.porPersonaTickets} + barras ${EQUILIBRIO.porPersonaBarras}`],
                ["= Personas necesarias", fmtN(EQUILIBRIO.necesarias), `entraron ${fmtN(EQUILIBRIO.entraron)}`],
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
              <b>Las marcas suman encima:</b> esta cuenta no las incluye, ni el
              producto de marcas ni las mesas VIP. Cada <b>$1 M</b> más de gasto son
              unas {EQUILIBRIO.personasPorMillon} personas más.
            </Note>
          </div>
          <div className="flex min-w-0 flex-col gap-4">
            <SubTitle>Los tres Grid, con su presupuesto</SubTitle>
            <EquilibrioComparado />
            <Note>
              <b>Ojo con el gasto final:</b> el Kiki 1 terminó con OC por{" "}
              {EQUILIBRIO_K1_REAL.gasto}, {EQUILIBRIO_K1_REAL.sobre} sobre su
              presupuesto (la artística se emitió después del evento y sueldos y
              venue no estaban presupuestados). Con ese gasto necesitaba unas{" "}
              <b>{fmtN(Math.round(EQUILIBRIO_K1_REAL.necesarias / 100) * 100)}</b>{" "}
              personas y llegó al {EQUILIBRIO_K1_REAL.pct}%.
            </Note>
            <Note>
              El Kiki 2 tiene <b>$134,4 M</b> del presupuesto todavía sin OC, casi
              todo artística: si cierra sobre presupuesto como el Kiki 1, el margen
              se achica.
            </Note>
          </div>
        </div>
        <Source>
          Estimación con la mezcla de público de cada evento y el gasto fijo. Gasto =
          presupuesto de hoy en Unabase, no gasto real. Tickets = venta + 55% del
          cargo por servicio; barras = todo Onfire; ambos sin IVA. No incluye marcas,
          producto de marcas, mesas VIP, canje ni negocios BTL, que en Unabase van
          aparte.
        </Source>
      </Slide>

      {/* 10 · OC contra presupuesto */}
      <Slide
        id="oc"
        n={10}
        total={TOTAL}
        areas={["Finanzas", "cada área con presupuesto"]}
        label="Compras"
        detail="OC y facturas en Unabase · al 9-dic"
      >
        <SlideTitle>
          Antes del evento había OC por el {OC_ANTES.pct}% del presupuesto; la meta es{" "}
          {OC_ANTES.meta}%
        </SlideTitle>
        <Table className="text-xs">
          <thead>
            <tr>
              <Th>Categoría</Th>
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
                  <Td>{r.categoria}</Td>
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
          <b>Artística:</b> $70,1 M de presupuesto y $0,9 M en OC. En el Kiki 1 pasó
          lo mismo: la OC de artística ($90,2 M) se emitió después del evento.{" "}
          <b>Producción técnica</b> va 33% sobre su presupuesto. Kiki 1 antes del
          evento: {OC_ANTES.kiki1}% de su presupuesto, pero solo el{" "}
          {OC_ANTES.kiki1Final}% de lo que terminó gastando; Klang 2: {OC_ANTES.klang2}%.
          Con respaldo registrado: <b>$18,5 M</b> (12%). Lo pagado, en la lámina
          siguiente.
        </Note>
        <Source>
          Millones de pesos netos, GLO203 en Unabase (negocio 8942, {OC_TOTAL.nOc} OC).
          Con respaldo = con factura, boleta o rendición registrada.
        </Source>
      </Slide>

      {/* 11 · Pagos según el estado de la OC */}
      <Slide
        id="pagos"
        n={11}
        total={TOTAL}
        areas={["Finanzas"]}
        label="Pagos"
        detail="estado de cada OC en Unabase · al 9-dic"
      >
        <SlideTitle>
          De {OC_K2.total.monto} en OC del Kiki 2, Unabase registra pagados{" "}
          {OC_K2.pagado}: casi todo vence entre el 23-dic y el 5-ene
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
                    {e[k].n} OC · {e[k].monto}
                    {e[k].abonado && <CellSub>abonado {e[k].abonado}</CellSub>}
                  </Td>
                ))}
              </tr>
            ))}
            <tr>
              <Td>Total, sin anuladas</Td>
              {OC_ESTADOS.map((e) => (
                <Td key={e.evento} right>
                  {e.total.n} OC · {e.total.monto}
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
          {OC_PAGO_CALENDARIO.map((c, i, arr) => (
            <span key={c.cuando}>
              <b>{c.monto}</b> {c.cuando}
              {i < arr.length - 2 ? ", " : i === arr.length - 2 ? " y " : "."}
            </span>
          ))}{" "}
          39 de las 46 OC son a 30 días.
        </Note>
        <Source>
          Estado de cada OC en Unabase (carga del 9-dic, 09:15). Montos con IVA, que
          es lo que se paga. Pagado = OC cerradas y pagadas más los abonos a OC
          emitidas. El calendario es una estimación (fecha de la OC más su plazo de
          pago): Unabase no guarda la fecha de pago.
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
          Bocas Moradas 11 está a 10 días, sin negocio en Unabase y sin carta Gantt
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
          <b>No hay otro Grid en la planilla de eventos hasta marzo.</b> El Kiki 2 salió a
          la venta 172 días antes: para repetirlo, el siguiente tendría que abrir
          unos 6 meses antes de su fecha.
        </Note>
        <Source>
          Eventos propios de la planilla de eventos hasta el Piknic 7 (sin
          corporativos, La Cava Jumbo ni pases). Venta = primer día con 10 o más
          entradas pagadas. Negocio = asignación en Unabase (al 9-dic). Verde = a
          tiempo; amarillo = vence pronto o hay algo que revisar; rojo = ya pasó;
          gris = aún no vence. En la carta Gantt nadie ha marcado tareas como
          cerradas: no significa que no se hicieron.
        </Source>
      </Slide>
    </Deck>
  );
}

/** Tabla de la lámina 7: personas y consumo por zona, con el Kiki 1. */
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
          <Th right>Kiki 1</Th>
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
            <Td right className="text-[var(--ink-muted)]">{z.porPersonaK1}</Td>
          </tr>
        ))}
        <tr className="font-semibold">
          <Td>Total</Td>
          <Td right>{ZONAS_TOTAL.personas}</Td>
          <Td right>100%</Td>
          <Td right>{ZONAS_TOTAL.consumo}</Td>
          <Td right>{ZONAS_TOTAL.porPersona}</Td>
          <Td right className="font-normal text-[var(--ink-muted)]">{ZONAS_TOTAL.porPersonaK1}</Td>
        </tr>
      </tbody>
    </Table>
  );
}
