import Link from "next/link";
import { MapIcon, Presentation } from "lucide-react";
import { NAV_FORWARD, type GroupMember } from "@/lib/dashboard-groups";
import { EVENTOS_CIERRE, mapaHref, MAPAS_PATH, type EventoCierre } from "@/lib/cierres/eventos";
import { OPCIONES_LINEA, ubicarLinea } from "@/lib/cierres/linea-tiempo";
import ScrollAlFinal from "@/components/cierres/ScrollAlFinal";

/**
 * Cuerpo del hub `/cierres`: una línea de tiempo con cada evento encima de su
 * fecha, con sus links a la presentación de cierre y al mapa de ventas. Un
 * evento sin presentación (o sin mapa) lo muestra apagado en vez de ocultarlo,
 * para que se vea qué falta. Solo aparecen los eventos donde el usuario ve al
 * menos una de las dos cosas.
 *
 * El eje es proporcional al tiempo, pero los tramos largos sin eventos se
 * cortan (lib/cierres/linea-tiempo.ts): el ancho crece con la cantidad de
 * cierres, no con la distancia entre ellos. Ocupa todo el ancho de la
 * ventana (sale de la columna del hub; GroupHub recorta el desborde con
 * `overflow-x-clip`), se recorre con scroll horizontal y abre mostrando los
 * últimos cierres.
 */

const ALTO_TARJETA = 132;
const ALTO_GUIA = 52;
const Y_EJE = ALTO_TARJETA + ALTO_GUIA;
const ALTO_TOTAL = Y_EJE + 44;

interface Fila {
  evento: EventoCierre;
  cierre?: GroupMember;
  mapa?: string;
}

function hoyEnChile(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Santiago" }).format(new Date());
}

export default function CierresEventos({ members }: { members: GroupMember[] }) {
  const porPath = new Map(members.map((m) => [m.path, m]));
  const mapas = porPath.get(MAPAS_PATH);

  const filas: Fila[] = EVENTOS_CIERRE.map((e) => ({
    evento: e,
    cierre: e.cierre ? porPath.get(e.cierre) : undefined,
    // El grant de mapas cubre todos los mapas (mismo prefijo).
    mapa: e.mapa && mapas ? mapaHref(e.slug) : undefined,
  })).filter((f) => f.cierre || f.mapa);

  if (filas.length === 0) return null;

  const L = ubicarLinea(filas, (f) => f.evento.fecha, hoyEnChile());
  const W = OPCIONES_LINEA.anchoTarjeta;

  return (
    <ScrollAlFinal
      etiqueta="Línea de tiempo de los cierres"
      className="relative left-1/2 w-screen -translate-x-1/2 overflow-x-auto px-6 pb-3 outline-none focus-visible:ring-1 focus-visible:ring-[#9F99F8] sm:px-8"
    >
      <div className="relative mx-auto" style={{ width: L.ancho, height: ALTO_TOTAL }}>
        <svg
          aria-hidden
          className="absolute inset-0 overflow-visible"
          width={L.ancho}
          height={ALTO_TOTAL}
        >
          {/* Guías tarjeta → fecha */}
          {L.tarjetas.map(({ item, x, centro }) => {
            const ym = ALTO_TARJETA + ALTO_GUIA / 2;
            return (
              <path
                key={item.evento.slug}
                d={`M ${centro} ${ALTO_TARJETA} C ${centro} ${ym}, ${x} ${ym}, ${x} ${Y_EJE - 6}`}
                fill="none"
                stroke="var(--ink-subtle)"
                strokeWidth={1}
              />
            );
          })}

          {/* Eje: tramos continuos y cortes */}
          {L.tramos.map((t, i) => (
            <line key={i} x1={t.x0} x2={t.x1} y1={Y_EJE} y2={Y_EJE} stroke="var(--divider)" strokeWidth={2} />
          ))}
          {L.cortes.map((c, i) => {
            const m = OPCIONES_LINEA.anchoCorte / 2;
            return (
              <g key={i}>
                <line
                  x1={c.x - m + 8}
                  x2={c.x + m - 8}
                  y1={Y_EJE}
                  y2={Y_EJE}
                  stroke="var(--divider)"
                  strokeWidth={2}
                  strokeDasharray="2 5"
                />
                {[c.x - m, c.x + m].map((cx) => (
                  <line
                    key={cx}
                    x1={cx - 3}
                    x2={cx + 3}
                    y1={Y_EJE + 6}
                    y2={Y_EJE - 6}
                    stroke="var(--ink-subtle)"
                    strokeWidth={1.5}
                  />
                ))}
                <text
                  x={c.x}
                  y={Y_EJE + 20}
                  textAnchor="middle"
                  className="font-sans"
                  fontSize={11}
                  fill="var(--ink-subtle)"
                >
                  {c.etiqueta}
                </text>
              </g>
            );
          })}

          {/* Meses */}
          {L.marcas.map((m) => (
            <g key={m.x}>
              <line x1={m.x} x2={m.x} y1={Y_EJE - 4} y2={Y_EJE + 4} stroke="var(--divider)" strokeWidth={1} />
              <text x={m.x} y={Y_EJE + 20} textAnchor="middle" className="font-sans" fontSize={12} fill="var(--ink-subtle)">
                {m.mes}
              </text>
              {m.anio ? (
                <text x={m.x} y={Y_EJE + 35} textAnchor="middle" className="font-sans" fontSize={11} fill="var(--ink-subtle)">
                  {m.anio}
                </text>
              ) : null}
            </g>
          ))}

          {/* Hoy */}
          <line x1={L.hoy} x2={L.hoy} y1={Y_EJE - 8} y2={Y_EJE + 8} stroke="#9F99F8" strokeWidth={2} />
          <text
            x={L.hoy}
            y={Y_EJE + 20}
            textAnchor="middle"
            className="font-sans"
            fontSize={12}
            fontWeight={500}
            fill="var(--ink-muted)"
          >
            hoy
          </text>
        </svg>

        {/* Punto de cada evento sobre el eje */}
        {L.tarjetas.map(({ item, x }) => (
          <span
            key={item.evento.slug}
            aria-hidden
            className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-[var(--surface-alt)] ${
              item.cierre ? item.cierre.accentClass : "bg-[var(--ink-subtle)]"
            }`}
            style={{ left: x, top: Y_EJE }}
          />
        ))}

        {/* Tarjetas, en orden cronológico */}
        <ol className="contents">
          {L.tarjetas.map(({ item, centro }) => (
            <li
              key={item.evento.slug}
              className="absolute top-0"
              style={{ left: centro - W / 2, width: W, height: ALTO_TARJETA }}
            >
              <Tarjeta fila={item} />
            </li>
          ))}
        </ol>
      </div>
    </ScrollAlFinal>
  );
}

function Tarjeta({ fila: { evento, cierre, mapa } }: { fila: Fila }) {
  return (
    <article
      aria-labelledby={`ev-${evento.slug}`}
      className="flex h-full flex-col rounded-lg border border-[var(--divider)] bg-[var(--surface)] p-3 shadow-sm"
    >
      <h2
        id={`ev-${evento.slug}`}
        className="line-clamp-2 font-display text-sm font-bold leading-tight tracking-tight text-[var(--ink)]"
      >
        {evento.nombre}
      </h2>
      <p className="mt-1 font-sans text-xs text-[var(--ink-muted)]">{evento.fechaTexto}</p>
      <p className="truncate font-sans text-xs text-[var(--ink-subtle)]" title={`${evento.lugar} · ${evento.eventoId}`}>
        {evento.lugar} · {evento.eventoId}
      </p>
      <div className="mt-auto flex gap-1.5 pt-2">
        <Enlace
          href={cierre?.path}
          icono={<Presentation size={12} strokeWidth={2.5} />}
          texto="Cierre"
          falta={evento.cierre ? "Sin acceso a la presentación" : "Sin presentación de cierre"}
        />
        <Enlace
          href={mapa}
          icono={<MapIcon size={12} strokeWidth={2.5} />}
          texto="Mapa"
          falta={evento.mapa ? "Sin acceso al mapa" : "Sin mapa de ventas"}
        />
      </div>
    </article>
  );
}

function Enlace({
  href,
  icono,
  texto,
  falta,
}: {
  href?: string;
  icono: React.ReactNode;
  texto: string;
  falta: string;
}) {
  const base = "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-sans text-xs font-medium";
  if (!href) {
    return (
      <span title={falta} className={`${base} border-[var(--divider)] text-[var(--ink-subtle)]`}>
        {icono}
        {texto}
      </span>
    );
  }
  return (
    <Link
      href={href}
      transitionTypes={[NAV_FORWARD]}
      className={`${base} border-[var(--divider)] text-[var(--ink)] transition-colors hover:border-[#9F99F8] hover:bg-[var(--purple-tint)]`}
    >
      {icono}
      {texto}
    </Link>
  );
}
