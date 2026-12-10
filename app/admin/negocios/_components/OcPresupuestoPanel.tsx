"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import type { NegocioRow } from "@/lib/unabase/types";
import type { OcCategoria, OcPresupuesto } from "@/lib/queries/ocPresupuesto";
import { getOcPresupuestoAction } from "../actions";

/** Meta de OC emitidas antes del evento, como % del presupuesto (cierres desde el Piknic 3). */
const META_ANTES = 95;

const LABELS: Record<string, string> = {
  ADMINISTRACION: "Administración",
  ARTISTICA: "Artística",
  BOTILLERIA: "Botillería",
  "CONTENIDOS & EXPERIENCIAS": "Contenidos y experiencias",
  FINIQUITOS: "Finiquitos",
  "LOGISTICA & BODEGA": "Logística y bodega",
  "MARCAS & PATROCINIOS": "Marcas y patrocinios",
  MARKETING: "Marketing",
  OPERACIONES: "Operaciones",
  "PERMISOS & AUTORIDADES": "Permisos y autoridades",
  "PRODUCCION SITE": "Producción site",
  "PRODUCCION TECNICA": "Producción técnica",
  RENTAL: "Rental",
  SEGURIDAD: "Seguridad",
  "SIN CLASIFICAR": "Sin clasificar",
  SOSTENIBILIDAD: "Sostenibilidad",
  SUELDOS: "Sueldos",
  VENUE: "Venue",
};

function label(cat: string): string {
  if (LABELS[cat]) return LABELS[cat];
  const s = cat.toLowerCase().replace(/ & /g, " y ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const fmtM = new Intl.NumberFormat("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
/** Millones de pesos con un decimal, como en la lámina; "—" si no hay monto. */
const millones = (v: number) => (Math.abs(v) < 50_000 ? "—" : fmtM.format(v / 1e6));
const pctDe = (parte: number, base: number) => (base >= 1 ? Math.round((parte / base) * 100) : null);

function fechaCorta(iso: string | null, conHora = false): string {
  if (!iso) return "—";
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  // yyyy-mm-dd en hora local (el parse UTC mostraría el día anterior en Chile).
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(iso);
  if (isNaN(d.getTime())) return "—";
  const dia = d.toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" });
  return conHora
    ? `${dia}, ${d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" })}`
    : dia;
}

/** Estado de la fila: % normal, o una alerta (sobre presupuesto, sin OC, sin presupuesto). */
function estado(c: Pick<OcCategoria, "presupuesto" | "emitido">): {
  pct: number | null;
  texto: string;
  alerta: boolean;
} {
  const pct = pctDe(c.emitido, c.presupuesto);
  if (pct == null) return { pct: c.emitido >= 1 ? 100 : null, texto: c.emitido >= 1 ? "sin presupuesto" : "—", alerta: c.emitido >= 1 };
  if (c.emitido < 1) return { pct: null, texto: "sin OC", alerta: true };
  return { pct, texto: `${pct}%`, alerta: pct > 100 };
}

/** Carril = presupuesto (100%), relleno = OC emitidas; pasado de presupuesto → rosa. */
function Barra({ pct, alerta }: { pct: number | null; alerta: boolean }) {
  return (
    <div aria-hidden="true" className="relative h-2 rounded-sm bg-[#E5E5E5]">
      {pct != null && pct > 0 && (
        <div
          className={`absolute inset-y-0 left-0 rounded-sm ${alerta ? "bg-[#ED75A0]" : "bg-[#9F99F8]"}`}
          style={{ width: `${Math.max(1, Math.min(100, pct))}%` }}
        />
      )}
    </div>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-lg border border-[#E5E5E5] bg-white p-4">
      <p className="font-sans text-xs text-[#666666]">{label}</p>
      <p className="mt-2 font-display text-2xl font-bold leading-none text-[#333333] tabular-nums">{value}</p>
      {hint && <p className="mt-2 font-sans text-xs text-[#999999]">{hint}</p>}
    </div>
  );
}

type Carga = { status: "loading" } | { status: "error"; error: string } | { status: "ok"; data: OcPresupuesto };

/* ── Caché del cliente: lo ya visto se muestra al instante y los vecinos se
 * piden por adelantado, así las flechas no esperan a BigQuery. ── */
const vistos = new Map<string, OcPresupuesto>();
const enCurso = new Map<string, Promise<OcPresupuesto>>();

function cargar(id: string): Promise<OcPresupuesto> {
  const hecho = vistos.get(id);
  if (hecho) return Promise.resolve(hecho);
  let p = enCurso.get(id);
  if (!p) {
    p = getOcPresupuestoAction(id)
      .then((res) => {
        if (!res.ok || !res.data) throw new Error(res.ok ? "Sin datos" : res.error);
        vistos.set(id, res.data);
        return res.data;
      })
      .finally(() => enCurso.delete(id));
    enCurso.set(id, p);
  }
  return p;
}

const esCampo = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

export default function OcPresupuestoPanel({
  negocio,
  eventos,
  onNavigate,
  onClose,
}: {
  negocio: NegocioRow | null;
  /** Negocios con evento, de más antiguo a más reciente: las flechas y el buscador. */
  eventos: readonly NegocioRow[];
  onNavigate: (n: NegocioRow) => void;
  onClose: () => void;
}) {
  const i = negocio ? eventos.findIndex((e) => e.id === negocio.id) : -1;
  const anterior = i > 0 ? eventos[i - 1] : null;
  const siguiente = i >= 0 && i < eventos.length - 1 ? eventos[i + 1] : null;

  useEffect(() => {
    if (!negocio) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (esCampo(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "ArrowLeft" && anterior) onNavigate(anterior);
      if (e.key === "ArrowRight" && siguiente) onNavigate(siguiente);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [negocio, anterior, siguiente, onNavigate, onClose]);

  return (
    <AnimatePresence>
      {negocio && (
        <>
          <motion.button
            type="button"
            aria-label="Cerrar"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-[#333333]/40"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-labelledby="oc-panel-title"
            initial={{ x: 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 24, opacity: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-5xl flex-col border-l border-[#E5E5E5] bg-white shadow-md"
          >
            {/* key: al cambiar de negocio el estado de carga parte de cero. */}
            <Panel
              key={negocio.id}
              negocio={negocio}
              eventos={eventos}
              anterior={anterior}
              siguiente={siguiente}
              onNavigate={onNavigate}
              onClose={onClose}
            />
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function Panel({
  negocio,
  eventos,
  anterior,
  siguiente,
  onNavigate,
  onClose,
}: {
  negocio: NegocioRow;
  eventos: readonly NegocioRow[];
  anterior: NegocioRow | null;
  siguiente: NegocioRow | null;
  onNavigate: (n: NegocioRow) => void;
  onClose: () => void;
}) {
  const [carga, setCarga] = useState<Carga>(() => {
    const hecho = vistos.get(negocio.id);
    return hecho ? { status: "ok", data: hecho } : { status: "loading" };
  });

  useEffect(() => {
    let vivo = true;
    cargar(negocio.id).then(
      (data) => {
        if (!vivo) return;
        setCarga((prev) => (prev.status === "ok" && prev.data === data ? prev : { status: "ok", data }));
        // Vecinos por adelantado (errores se ignoran: se reintentan al llegar).
        for (const v of [anterior, siguiente]) if (v) cargar(v.id).catch(() => {});
      },
      (err: unknown) => {
        if (vivo) setCarga({ status: "error", error: err instanceof Error ? err.message : "Error de red" });
      },
    );
    return () => {
      vivo = false;
    };
  }, [negocio.id, anterior, siguiente]);

  return (
    <>
      <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#E5E5E5] px-6 py-4">
        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E5E5] px-2.5 py-1 font-sans text-xs font-medium text-[#333333]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#9F99F8]" />
            Compras · en vivo
          </p>
          <BuscadorEvento negocio={negocio} eventos={eventos} onNavigate={onNavigate} />
          <p className="mt-1 font-sans text-xs text-[#999999]">
            Negocio {negocio.id}
            {carga.status === "ok" && carga.data.idHoja ? ` · ${carga.data.idHoja}` : ""}
            {carga.status === "ok" && carga.data.fechaEvento ? ` · evento el ${fechaCorta(carga.data.fechaEvento)}` : ""}
            {carga.status === "ok" && carga.data.cargadoAt
              ? ` · Unabase cargado el ${fechaCorta(carga.data.cargadoAt, true)}`
              : ""}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <BotonVecino dir="anterior" vecino={anterior} onNavigate={onNavigate} />
          <BotonVecino dir="siguiente" vecino={siguiente} onNavigate={onNavigate} />
          <span aria-hidden="true" className="mx-1 h-5 w-px bg-[#E5E5E5]" />
          <a
            href={`/cierre-negocio?id=${negocio.id}`}
            target="_blank"
            rel="noopener noreferrer"
            title="Ir al cierre"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#666666] transition-colors hover:bg-[#F5F5F5] hover:text-[#333333]"
          >
            <ArrowUpRight className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#333333] transition-colors hover:bg-[#F5F5F5]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-5">
        {carga.status === "loading" && <Esqueleto />}
        {carga.status === "error" && (
          <p className="py-12 text-center font-sans text-sm text-[#999999]">No se pudo cargar: {carga.error}</p>
        )}
        {carga.status === "ok" && <Contenido data={carga.data} />}
      </div>
    </>
  );
}

function BotonVecino({
  dir,
  vecino,
  onNavigate,
}: {
  dir: "anterior" | "siguiente";
  vecino: NegocioRow | null;
  onNavigate: (n: NegocioRow) => void;
}) {
  const Icono = dir === "anterior" ? ChevronLeft : ChevronRight;
  const tecla = dir === "anterior" ? "←" : "→";
  return (
    <button
      type="button"
      disabled={!vecino}
      onClick={() => vecino && onNavigate(vecino)}
      title={
        vecino
          ? `Evento ${dir} (${tecla}): ${vecino.referencia} · ${fechaCorta(vecino.fecha_evento)}`
          : `No hay evento ${dir}`
      }
      aria-label={vecino ? `Evento ${dir}: ${vecino.referencia}` : `No hay evento ${dir}`}
      className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-[#666666] transition-colors hover:bg-[#F5F5F5] hover:text-[#333333] disabled:cursor-default disabled:text-[#CCCCCC] disabled:hover:bg-transparent"
    >
      <Icono className="h-4 w-4" />
    </button>
  );
}

const normalizar = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** El título es un botón: abre un buscador de eventos (por nombre, GLO o ID de negocio). */
function BuscadorEvento({
  negocio,
  eventos,
  onNavigate,
}: {
  negocio: NegocioRow;
  eventos: readonly NegocioRow[];
  onNavigate: (n: NegocioRow) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const [activo, setActivo] = useState(0);
  const listaRef = useRef<HTMLUListElement>(null);

  // Lo más reciente primero: lo que se suele buscar.
  const resultados = useMemo(() => {
    const t = normalizar(q.trim());
    const base = [...eventos].reverse();
    if (!t) return base;
    const partes = t.split(/\s+/);
    return base.filter((e) => {
      const texto = normalizar(`${e.referencia} ${e.id}`);
      return partes.every((p) => texto.includes(p));
    });
  }, [eventos, q]);

  function cerrar() {
    setAbierto(false);
    setQ("");
    setActivo(0);
  }

  function elegir(e: NegocioRow) {
    cerrar();
    if (e.id !== negocio.id) onNavigate(e);
  }

  useEffect(() => {
    listaRef.current?.querySelector<HTMLElement>(`[data-i="${activo}"]`)?.scrollIntoView({ block: "nearest" });
  }, [activo]);

  const titulo = `OC contra presupuesto · ${negocio.referencia || `Negocio ${negocio.id}`}`;

  return (
    <div className="relative mt-2">
      {abierto ? (
        <div className="flex items-center gap-2 rounded-lg border border-[#9F99F8] bg-white px-3 py-1.5 ring-1 ring-[#9F99F8]">
          <Search className="h-4 w-4 shrink-0 text-[#999999]" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActivo(0);
            }}
            onBlur={() => setTimeout(cerrar, 120)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                // Solo cierra el buscador, no el panel.
                e.stopPropagation();
                e.nativeEvent.stopImmediatePropagation();
                cerrar();
              } else if (e.key === "ArrowDown") {
                e.preventDefault();
                setActivo((a) => Math.min(a + 1, resultados.length - 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setActivo((a) => Math.max(a - 1, 0));
              } else if (e.key === "Enter" && resultados[activo]) {
                e.preventDefault();
                elegir(resultados[activo]);
              }
            }}
            placeholder="Buscar evento: nombre, GLO o ID de negocio…"
            aria-label="Buscar evento"
            aria-controls="oc-buscador-lista"
            aria-activedescendant={resultados[activo] ? `oc-ev-${resultados[activo].id}` : undefined}
            role="combobox"
            aria-expanded="true"
            className="w-full bg-transparent font-sans text-sm text-[#333333] placeholder:text-[#999999] focus:outline-none"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          title="Cambiar de evento"
          className="group flex max-w-full cursor-pointer items-center gap-1.5 rounded-lg text-left"
        >
          <h2 id="oc-panel-title" className="truncate font-display text-lg font-bold leading-tight text-[#333333]">
            {titulo}
          </h2>
          <ChevronDown className="h-4 w-4 shrink-0 text-[#999999] transition-colors group-hover:text-[#333333]" />
        </button>
      )}

      {abierto && (
        <ul
          ref={listaRef}
          id="oc-buscador-lista"
          role="listbox"
          className="absolute left-0 right-0 top-full z-10 mt-1 max-h-80 overflow-y-auto rounded-lg border border-[#E5E5E5] bg-white py-1 shadow-md"
        >
          {resultados.length === 0 ? (
            <li className="px-3 py-2 font-sans text-sm text-[#999999]">Sin eventos que coincidan.</li>
          ) : (
            resultados.map((e, idx) => (
              <li
                key={e.id}
                id={`oc-ev-${e.id}`}
                data-i={idx}
                role="option"
                aria-selected={idx === activo}
                // mousedown: antes del blur del input, que cerraría la lista.
                onMouseDown={(ev) => {
                  ev.preventDefault();
                  elegir(e);
                }}
                onMouseEnter={() => setActivo(idx)}
                className={`flex cursor-pointer items-baseline justify-between gap-4 px-3 py-2 font-sans text-sm ${
                  idx === activo ? "bg-[#F0EFFE]" : ""
                } ${e.id === negocio.id ? "font-medium text-[#9F99F8]" : "text-[#333333]"}`}
              >
                <span className="truncate">{e.referencia || `Negocio ${e.id}`}</span>
                <span className="shrink-0 text-xs tabular-nums text-[#999999]">{fechaCorta(e.fecha_evento)}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

function Contenido({ data }: { data: OcPresupuesto }) {
  const { total, categorias, fechaEvento } = data;
  if (categorias.length === 0) {
    return (
      <p className="py-12 text-center font-sans text-sm text-[#999999]">
        Este negocio no tiene presupuesto de gasto ni OC en Unabase.
      </p>
    );
  }
  const pctTotal = pctDe(total.emitido, total.presupuesto);
  const pctAntes = pctDe(total.antesEvento, total.presupuesto);
  const pctRespaldo = pctDe(total.conRespaldo, total.emitido);
  const hoy = new Date();
  const hoyIso = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, "0")}-${String(hoy.getDate()).padStart(2, "0")}`;
  const eventoPasado = fechaEvento != null && fechaEvento < hoyIso;

  const titulo =
    pctAntes != null && eventoPasado
      ? `Antes del evento había OC por el ${pctAntes}% del presupuesto; la meta es ${META_ANTES}%`
      : pctTotal != null && fechaEvento
        ? `A la fecha hay OC por el ${pctTotal}% del presupuesto; la meta antes del evento es ${META_ANTES}%`
        : pctTotal != null
          ? `Hay OC por el ${pctTotal}% del presupuesto`
          : "El negocio tiene OC pero no presupuesto de gasto";

  const total$ = estado(total);

  return (
    <div className="flex flex-col gap-5">
      <h3 className="font-display text-xl font-bold leading-snug text-[#333333]">{titulo}</h3>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Presupuesto de gasto" value={`$${millones(total.presupuesto)} M`} />
        <Kpi
          label="OC emitidas"
          value={`$${millones(total.emitido)} M`}
          hint={`${total.nOc} OC${pctTotal != null ? ` · ${pctTotal}% del presupuesto` : ""}`}
        />
        <Kpi
          label="OC hasta el día del evento"
          value={pctAntes != null && fechaEvento ? `${pctAntes}%` : "—"}
          hint={fechaEvento ? `$${millones(total.antesEvento)} M · meta ${META_ANTES}%` : "sin fecha de evento"}
        />
        <Kpi
          label="Con respaldo"
          value={`$${millones(total.conRespaldo)} M`}
          hint={pctRespaldo != null ? `${pctRespaldo}% de lo emitido` : undefined}
        />
      </div>

      <div className="overflow-hidden rounded-lg border border-[#E5E5E5] bg-white">
        <table className="w-full font-sans text-sm">
          <thead>
            <tr className="border-b border-[#E5E5E5] bg-[#FAFAFA] text-xs font-medium text-[#666666]">
              <th className="px-4 py-3 text-left font-medium">Categoría</th>
              <th className="px-4 py-3 text-right font-medium">Presupuesto</th>
              <th className="px-4 py-3 text-right font-medium">OC emitidas</th>
              <th className="px-4 py-3 text-right font-medium">Con respaldo</th>
              <th className="w-[30%] px-4 py-3 text-left font-medium">OC contra presupuesto</th>
              <th className="px-4 py-3 text-right font-medium">
                <span className="sr-only">% del presupuesto con OC</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {categorias.map((c) => {
              const e = estado(c);
              return (
                <tr key={c.categoria} className="border-b border-[#E5E5E5] transition-colors duration-150 hover:bg-[#FAFAFA]">
                  <td className="px-4 py-2.5 text-[#333333]">{label(c.categoria)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#333333]">{millones(c.presupuesto)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#333333]">{millones(c.emitido)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-[#666666]">{millones(c.conRespaldo)}</td>
                  <td className="px-4 py-2.5">
                    <Barra pct={e.pct} alerta={e.alerta} />
                  </td>
                  <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-[#333333]">
                    {e.alerta ? (
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#ED75A0]" />
                        {e.texto}
                      </span>
                    ) : (
                      e.texto
                    )}
                  </td>
                </tr>
              );
            })}
            <tr className="font-semibold">
              <td className="px-4 py-2.5 text-[#333333]">Total</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-[#333333]">{millones(total.presupuesto)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-[#333333]">{millones(total.emitido)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums text-[#333333]">{millones(total.conRespaldo)}</td>
              <td className="px-4 py-2.5">
                <Barra pct={total$.pct} alerta={total$.alerta} />
              </td>
              <td className="px-4 py-2.5 text-right tabular-nums text-[#333333]">{total$.texto}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="font-sans text-xs text-[#999999]">
        Millones de pesos netos. Presupuesto = gasto presupuestado del negocio en Unabase;
        OC emitidas = gastos documentados que cuentan en los totales; con respaldo = con
        factura, boleta o rendición registrada. Categorías del catálogo oficial. La misma
        cuenta que la lámina «Compras» de los cierres, recalculada con la última carga.
      </p>
    </div>
  );
}

function Esqueleto() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true">
      <div className="h-6 w-2/3 rounded bg-[#F0F0F0]" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-[84px] rounded-lg bg-[#F0F0F0]" />
        ))}
      </div>
      <div className="flex flex-col gap-3 rounded-lg border border-[#E5E5E5] p-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-4 rounded bg-[#F0F0F0]" />
        ))}
      </div>
    </div>
  );
}
