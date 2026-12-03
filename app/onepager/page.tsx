import { Suspense, cache } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  getOnepagerKpis,
  getOnepagerByIngreso,
  getOnepagerTicketsByTipo,
  getOnepagerFfbbByCategoriaProducto,
  getOnepagerFfbbByPuntoVenta,
  getOnepagerFfbbEvolucion,
  getOnepagerTicketsAsistencia,
  getOnepagerEventList,
  getOnepagerRecentEvents,
  getOnepagerListadoKpis,
  getOnepagerFfbbConsumo,
  getOnepagerLlegadas,
  type OnepagerEventOption,
  type OnepagerIngresoRow,
} from "@/lib/queries/onepager";
import { getCierreEvento, getCierreEventos } from "@/lib/queries/cierreEventos";
import { getRebatePorcentaje, getRebatePorcentajesMap } from "@/lib/queries/rebate";
import { REBATE_PCT_DEFAULT, rebateFrom } from "@/lib/constants/rebate";
import { brutoToNeto } from "@/lib/constants/tax";
import {
  getMarcaClientes,
  getMarcaIngresosByEvento,
  getMarcaIngresosAggByEvento,
  getMarcaIngresosDetalleByEvento,
  getMarcaIngresosAggMap,
  getMarcaIngresosMatrix,
} from "@/lib/queries/marca";
import {
  getMesasVipClientes,
  getMesasVipMatrix,
  getMesasVipAggByEvento,
  getMesasVipAggMap,
  getMesasVipDetalleByEvento,
} from "@/lib/queries/mesasVip";
import {
  getMarcaClientesConTag,
  getMediosMatrix,
  getMediosAggByEvento,
  getMediosAggMap,
  getMediosDetalleByEvento,
} from "@/lib/queries/medios";
import {
  getMarcaClientesConTagProducto,
  getProductoMatrix,
  getProductoAggByEvento,
  getProductoDetalleByEvento,
} from "@/lib/queries/producto";
import { getPaseCuotaByEvento } from "@/lib/queries/paseTemporada";
import { getFfbbSplitByEvento } from "@/lib/queries/ffbbSplit";
import { canjeDeDocumentos } from "@/lib/unabase/canje";
import { calcularInputsExternos, netoDeBruto } from "@/lib/unabase/inputsExternos";
import { onepagerSinCargaDe } from "@/lib/unabase/edicionAnterior";
import type { CierreEventoRow as CierreEventoResumenRow } from "@/lib/unabase/types";
import {
  getOnepagerCostosMap,
  getOnepagerFacturacionMap,
  getOnepagerCostosByEvento,
  getOnepagerFacturasByEvento,
  getOnepagerVentaUnabaseMap,
} from "@/lib/queries/onepagerCostos";
import EventSelector from "@/components/onepager/EventSelector";
import BrutalChartPanel from "@/components/onepager/BrutalChartPanel";
import IngresoChart from "@/components/onepager/IngresoChart";
import IngresosResumen from "@/components/onepager/IngresosResumen";
import EventoResumen from "@/components/cierre-negocio/EventoResumen";
import DetalleTabs from "@/components/onepager/DetalleTabs";
import OnepagerListadoTable, {
  type OnepagerListadoTableRow,
} from "@/components/onepager/OnepagerListadoTable";

function Skeleton() {
  return (
    <div className="bg-white border border-[#E5E5E5] rounded-lg p-6 animate-pulse">
      <div className="h-5 bg-[#F0F0F0] rounded w-1/3 mb-4" />
      <div className="h-40 bg-[#F0F0F0] rounded-lg" />
    </div>
  );
}

// Misma grilla que "Inputs externos" (EventoResumen): Tickets arriba, Marcas
// (3) + FF&BB (1) abajo, y el total a la derecha.
function CardsSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-4 animate-pulse">
      <div className="flex flex-col gap-8 lg:col-span-3">
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton /><Skeleton /><Skeleton /><Skeleton />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
          <Skeleton /><Skeleton /><Skeleton /><Skeleton />
        </div>
      </div>
      <div className="rounded-xl bg-[#F0EFFE] lg:col-span-1 min-h-[220px]" />
    </div>
  );
}

export const dynamic = "force-dynamic";

export default async function OnepagerPage({
  searchParams,
}: {
  searchParams: Promise<{ event?: string }>;
}) {
  const params = await searchParams;
  const eventoId = params.event;

  // Sin ?event=  → vista índice (matriz de todos los eventos).
  if (!eventoId) {
    return (
      <div className="text-[#333333] min-h-full p-6 space-y-6">
        <Link
          href="/"
          aria-label="Volver al menú principal"
          className="inline-flex items-center justify-center border border-[#E5E5E5] rounded-lg bg-white p-1.5 shadow-sm transition-colors hover:bg-[#FAFAFA]"
        >
          <Image
            src="/glovox_logo_gvx_black.svg"
            alt="Glovox"
            width={24}
            height={24}
            priority
          />
        </Link>
        <h1 className="font-display font-bold text-3xl leading-none text-[#333333] tracking-tight">
          Eventos
        </h1>
        <Suspense fallback={<Skeleton />}>
          <ListadoSection />
        </Suspense>
      </div>
    );
  }

  // Con ?event=  → vista detalle (one-pager por evento).
  const [events, recentEvents] = await Promise.all([
    getOnepagerEventList(),
    getOnepagerRecentEvents(),
  ]);

  if (events.length === 0) {
    return (
      <div className="text-[#333333] min-h-full p-6">
        <p className="font-sans text-sm text-[#666666]">
          No hay eventos disponibles.
        </p>
      </div>
    );
  }

  return (
    <div className="text-[#333333] min-h-full">
      <EventSelector
        events={events}
        selected={eventoId}
        recentEvents={recentEvents}
      />

      <div className="p-6 space-y-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            aria-label="Volver al menú principal"
            className="inline-flex items-center justify-center border border-[#E5E5E5] rounded-lg bg-white p-1.5 shadow-sm transition-colors hover:bg-[#FAFAFA]"
          >
            <Image
              src="/glovox_logo_gvx_black.svg"
              alt="Glovox"
              width={24}
              height={24}
              priority
            />
          </Link>
          <Link
            href="/onepager"
            className="rounded-lg border border-[#333333] bg-white px-4 py-2 font-sans text-sm font-medium text-[#333333] hover:bg-[#FAFAFA] transition-colors"
          >
            ← Volver al listado
          </Link>
        </div>

        <Suspense fallback={<CardsSkeleton />}>
          <ResumenSection
            eventoId={eventoId}
            evento={events.find((e) => e.eventoId === eventoId) ?? null}
          />
        </Suspense>

        <Suspense fallback={<Skeleton />}>
          <IngresoSection eventoId={eventoId} />
        </Suspense>

        <Suspense fallback={<Skeleton />}>
          <DetalleSection eventoId={eventoId} />
        </Suspense>
      </div>
    </div>
  );
}

// ---------- Listado section ----------

async function ListadoSection() {
  const [
    listado,
    cierres,
    marcaMap,
    marcaClientes,
    marcaMatrix,
    ffbbConsumo,
    mesasVipClientes,
    mesasVipMatrix,
    mediosMarcas,
    mediosMatrix,
    productoMarcas,
    productoMatrix,
    costosMap,
    facturacionMap,
    ventaUnabaseMap,
    rebatePctMap,
    mesasVipMap,
    mediosMap,
  ] = await Promise.all([
    getOnepagerListadoKpis(),
    getCierreEventos(),
    getMarcaIngresosAggMap(),
    getMarcaClientes(),
    getMarcaIngresosMatrix(),
    getOnepagerFfbbConsumo(),
    getMesasVipClientes(),
    getMesasVipMatrix(),
    getMarcaClientesConTag(),
    getMediosMatrix(),
    getMarcaClientesConTagProducto(),
    getProductoMatrix(),
    getOnepagerCostosMap(),
    getOnepagerFacturacionMap(),
    getOnepagerVentaUnabaseMap(),
    getRebatePorcentajesMap(),
    getMesasVipAggMap(),
    getMediosAggMap(),
  ]);

  const asistMap = new Map<string, number | null>();
  const cat2Map = new Map<string, string>();
  const cargoMap = new Map<string, number>();
  for (const c of cierres) {
    asistMap.set(c.eventoId, c.totalAsistentes);
    if (c.categoriaEvento2) cat2Map.set(c.eventoId, c.categoriaEvento2);
    if (c.totalCargoServicio != null) cargoMap.set(c.eventoId, c.totalCargoServicio);
  }

  // Producto neto por evento: el precio afecto trae IVA (÷1,19); el exento ya
  // es neto. Mismo criterio que getProductoAggByEvento.
  const productoMap = new Map<string, number>();
  for (const c of productoMatrix) {
    const neto = c.exento ? Math.round(c.precio) : brutoToNeto(c.precio);
    productoMap.set(c.eventoId, (productoMap.get(c.eventoId) ?? 0) + neto);
  }

  // Ingresos NETOS del evento según las fuentes del onepager — las mismas 7 y
  // la misma aritmética que las cards de la vista por evento (IngresosResumen):
  // tickets y FF&BB brutos ÷1,19; rebate = % imputado (rebate_config) × cargo
  // por servicio de cierreEventos, ÷1,19; imputaciones ya netas.
  function ingresosNetoDe(eventoId: string, ventaTickets: number, ventaFfBb: number): number {
    const cargo = cargoMap.get(eventoId);
    const rebateBruto =
      cargo != null ? rebateFrom(cargo, rebatePctMap.get(eventoId) ?? REBATE_PCT_DEFAULT) : 0;
    return (
      brutoToNeto(ventaTickets) +
      brutoToNeto(rebateBruto) +
      brutoToNeto(ventaFfBb) +
      (marcaMap.get(eventoId) ?? 0) +
      (mesasVipMap.get(eventoId) ?? 0) +
      (mediosMap.get(eventoId) ?? 0) +
      (productoMap.get(eventoId) ?? 0)
    );
  }

  const rows: OnepagerListadoTableRow[] = listado.map((r) => ({
    eventoId:         r.eventoId,
    nombre:           r.nombre,
    categoriaEvento:  r.categoriaEvento,
    categoriaEvento2: cat2Map.get(r.eventoId) ?? "",
    fechaEvento:      r.fechaEvento,
    ventaTickets:     r.ventaTickets,
    ticketsComprados: r.ticketsComprados,
    ventaFfBb:        r.ventaFfBb,
    ventaMarcas:      marcaMap.get(r.eventoId) ?? 0,
    asistentes:       asistMap.has(r.eventoId) ? asistMap.get(r.eventoId)! : null,
    // Unabase (neto). null = el evento no tiene negocio vigente con datos.
    costos:           costosMap.get(r.eventoId)?.gastoNeto ?? null,
    facturado:        facturacionMap.get(r.eventoId)?.ventaNeta ?? null,
    ingresosNeto:     ingresosNetoDe(r.eventoId, r.ventaTickets, r.ventaFfBb),
    ventaUnabase:     ventaUnabaseMap.get(r.eventoId)?.ventaNeta ?? null,
  }));

  return (
    <OnepagerListadoTable
      rows={rows}
      marcaClientes={marcaClientes}
      marcaMatrix={marcaMatrix}
      ffbbConsumo={ffbbConsumo}
      mesasVipClientes={mesasVipClientes}
      mesasVipMatrix={mesasVipMatrix}
      mediosMarcas={mediosMarcas}
      mediosMatrix={mediosMatrix}
      productoMarcas={productoMarcas}
      productoMatrix={productoMatrix}
    />
  );
}

// ---------- Datos compartidos del detalle ----------

/**
 * Todo lo que necesitan ResumenSection e IngresoSection. `cache()` dedupea
 * entre ambas dentro del mismo render (cada Suspense lo pide por su lado).
 *
 * Inputs externos — MISMA aritmética que /cierre-negocio
 * (lib/unabase/inputsExternos.ts, compartida con EventoResumen):
 *  - Venta tickets, FF&BB y cargo por servicio desde ticketsAndAABB.cierreEventos
 *    (bruto ÷ 1,19). Si el evento aún no está en cierreEventos (se recalcula los
 *    lunes), tickets y FF&BB caen a glovox.tickets / onfire.soldItems.
 *  - Pase de temporada: venta y cargo del pase ÷ fechas (getPaseCuotaByEvento);
 *    su parte del cargo entra al rebate.
 *  - Rebate: % imputado por evento (`rebate_config`, default 55%, editable desde
 *    ambos dashboards) sobre el cargo del evento + la parte del pase.
 *  - Canje: facturas CANJE de Unabase del evento, solo en EVENTOS_CON_CANJE.
 */
const loadEventoResumen = cache(async function loadEventoResumen(eventoId: string) {
  const [
    kpis,
    byIngreso,
    cierre,
    rebatePct,
    marcaAgg,
    mesasVipAgg,
    mediosAgg,
    productoAgg,
    costos,
    facturas,
    pase,
    ffbbSplit,
  ] = await Promise.all([
    getOnepagerKpis(eventoId),
    getOnepagerByIngreso(eventoId),
    getCierreEvento(eventoId),
    getRebatePorcentaje(eventoId),
    getMarcaIngresosAggByEvento(eventoId),
    getMesasVipAggByEvento(eventoId),
    getMediosAggByEvento(eventoId),
    getProductoAggByEvento(eventoId),
    getOnepagerCostosByEvento(eventoId),
    getOnepagerFacturasByEvento(eventoId),
    getPaseCuotaByEvento(eventoId),
    getFfbbSplitByEvento(eventoId).catch(() => null),
  ]);
  const ticketsBruto = cierre ? cierre.totalVentaTickets : kpis.ventaTickets;
  const ffbbBruto = cierre ? cierre.totalVentaFfbb : kpis.ventaFfBb;
  const cargoEventoBruto = cierre?.totalCargoServicio ?? null;
  const canje = canjeDeDocumentos(
    eventoId,
    facturas.map((f) => ({
      folio: f.folio,
      cliente: f.cliente.trim(),
      items: f.itemsDescripciones,
      neto: f.ventaNeta,
      bruto: f.ventaBruta,
    })),
  );
  const totales = calcularInputsExternos({
    ticketsBruto,
    ffbbBruto,
    cargoEventoBruto,
    paseBruto: pase?.ventaBruta ?? null,
    paseCargoBruto: pase?.cargoBruto ?? null,
    marcaNeto: marcaAgg.ventaNeto,
    marcaBruto: marcaAgg.ventaBruto,
    mesasVipNeto: mesasVipAgg.ventaNeto,
    mesasVipBruto: mesasVipAgg.ventaBruto,
    mediosNeto: mediosAgg.ventaNeto,
    mediosBruto: mediosAgg.ventaBruto,
    productoNeto: productoAgg.ventaNeto,
    productoBruto: productoAgg.ventaBruto,
    canjeNeto: canje?.neto ?? null,
    canjeBruto: canje?.bruto ?? null,
    rebatePct,
  });
  return {
    kpis,
    byIngreso,
    cierre,
    rebatePct,
    ticketsBruto,
    ffbbBruto,
    cargoEventoBruto,
    pase,
    ffbbSplit,
    canje,
    totales,
    marcaAgg,
    mesasVipAgg,
    mediosAgg,
    productoAgg,
    costos,
    facturas,
  };
});

// ---------- Sections ----------

async function ResumenSection({
  eventoId,
  evento,
}: {
  eventoId: string;
  evento: OnepagerEventOption | null;
}) {
  const [d, marcaDetalle, mesasVipDetalle, mediosDetalle, productoDetalle] = await Promise.all([
    loadEventoResumen(eventoId),
    getMarcaIngresosDetalleByEvento(eventoId),
    getMesasVipDetalleByEvento(eventoId),
    getMediosDetalleByEvento(eventoId),
    getProductoDetalleByEvento(eventoId),
  ]);
  const facturadoNeto = d.facturas.reduce((a, f) => a + f.ventaNeta, 0);
  const facturadoBruto = d.facturas.reduce((a, f) => a + f.ventaBruta, 0);
  // Fila con la forma que espera EventoResumen (la de /cierre-negocio).
  const eventoResumen: CierreEventoResumenRow = {
    EventoID: eventoId,
    nombreGlovox: evento?.nombre || eventoId,
    categoriaEvento: evento?.categoriaEvento ?? "",
    totalVentaTickets: d.ticketsBruto,
    totalCargoServicio: d.cargoEventoBruto,
    totalVentaFfbb: d.ffbbBruto,
    totalAsistentes: d.cierre?.totalAsistentes ?? null,
  };
  return (
    <div className="flex flex-col gap-6">
      {/* Mismo bloque "Inputs externos" que /cierre-negocio. Sin "Editar en
          ONEPAGER" en la nube de detalle: ya se está en el ONEPAGER. */}
      <EventoResumen
        evento={eventoResumen}
        eventoId={eventoId}
        marcaIngresoNeto={d.marcaAgg.ventaNeto}
        marcaIngresoBruto={d.marcaAgg.ventaBruto}
        mesasVipNeto={d.mesasVipAgg.ventaNeto}
        mesasVipBruto={d.mesasVipAgg.ventaBruto}
        mediosNeto={d.mediosAgg.ventaNeto}
        mediosBruto={d.mediosAgg.ventaBruto}
        productoNeto={d.productoAgg.ventaNeto}
        productoBruto={d.productoAgg.ventaBruto}
        rebatePorcentaje={d.rebatePct}
        marcaDetalle={marcaDetalle}
        mesasVipDetalle={mesasVipDetalle}
        mediosDetalle={mediosDetalle}
        productoDetalle={productoDetalle}
        pase={d.pase}
        ffbbSplit={d.ffbbSplit}
        canje={d.canje}
        onepagerSinCarga={onepagerSinCargaDe(evento?.fechaEvento)}
        puedeEditarOnepager={false}
      />
      <IngresosResumen
        ingresosNeto={d.totales.totalNeto}
        costos={{
          neto: d.costos.resumen.gastoNeto,
          bruto: d.costos.resumen.gastoBruto,
          lineas: d.costos.resumen.lineas,
          negocios: d.costos.negocios.length,
        }}
        facturado={{ neto: facturadoNeto, bruto: facturadoBruto, docs: d.facturas.length }}
      />
    </div>
  );
}

async function DetalleSection({ eventoId }: { eventoId: string }) {
  const [
    ticketsByTipo,
    ffbbByCatProd,
    ffbbByPuntoVenta,
    ffbbEvolucion,
    marcaClientes,
    marcaIngresos,
    costos,
    facturas,
    asistencia,
    llegadas,
  ] = await Promise.all([
    getOnepagerTicketsByTipo(eventoId),
    getOnepagerFfbbByCategoriaProducto(eventoId),
    getOnepagerFfbbByPuntoVenta(eventoId),
    getOnepagerFfbbEvolucion(eventoId),
    getMarcaClientes(),
    getMarcaIngresosByEvento(eventoId),
    getOnepagerCostosByEvento(eventoId),
    getOnepagerFacturasByEvento(eventoId),
    getOnepagerTicketsAsistencia(eventoId),
    getOnepagerLlegadas(eventoId),
  ]);
  return (
    <DetalleTabs
      eventoId={eventoId}
      ticketsByTipo={ticketsByTipo}
      ffbbByCatProd={ffbbByCatProd}
      ffbbByPuntoVenta={ffbbByPuntoVenta}
      ffbbEvolucion={ffbbEvolucion}
      marcaClientes={marcaClientes}
      marcaIngresos={marcaIngresos}
      costos={costos}
      facturas={facturas}
      asistencia={asistencia}
      llegadas={llegadas}
    />
  );
}

function fmtClp(value: number) {
  return value.toLocaleString("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  });
}

function labelIngreso(ingreso: string): string {
  if (ingreso === "FFBB") return "FF&BB";
  if (ingreso === "TICKETS") return "Tickets";
  if (ingreso === "REBATE") return "Rebate";
  if (ingreso === "PASE") return "Pase de temporada";
  if (ingreso === "MARCAS") return "Fee";
  if (ingreso === "MESAS VIP") return "Mesas VIP";
  if (ingreso === "MEDIOS") return "Medios";
  if (ingreso === "PRODUCTO") return "Producto";
  if (ingreso === "CANJE") return "Canje";
  return ingreso;
}

type IngresoFila = {
  ingreso: string;
  neto: number;
  iva: number;
  bruto: number;
  /** null = no aplica (rebate no tiene unidades). */
  qtty: number | null;
};

async function IngresoSection({ eventoId }: { eventoId: string }) {
  const d = await loadEventoResumen(eventoId);
  const totalAsistentes = d.cierre?.totalAsistentes ?? null;
  const hasAttendees = totalAsistentes != null && totalAsistentes > 0;

  // Todo en NETO y con los mismos montos que "Inputs externos" (arriba) y
  // /cierre-negocio: tickets, pase, rebate y FF&BB vienen brutos → neto = ÷1,19
  // sin redondear (así el total cuadra al peso con el de arriba); las
  // imputaciones manuales (Neon) y el canje ya traen neto y bruto.
  const desdeBruto = (ingreso: string, bruto: number, qtty: number | null): IngresoFila => {
    const neto = netoDeBruto(bruto);
    return { ingreso, neto, iva: bruto - neto, bruto, qtty };
  };
  const manual = (
    ingreso: string,
    agg: { ventaNeto: number; ventaBruto: number; qtty: number },
  ): IngresoFila => ({
    ingreso,
    neto: agg.ventaNeto,
    iva: agg.ventaBruto - agg.ventaNeto,
    bruto: agg.ventaBruto,
    qtty: agg.qtty,
  });

  // Montos de tickets y FF&BB = los de las cards (cierreEventos, o la ticketera
  // y OnFire si el evento aún no está ahí); la cantidad sale de la ticketera y OnFire.
  const qttyDe = (ingreso: string) =>
    d.byIngreso.find((r) => r.ingreso === ingreso)?.qtty ?? null;
  const data: IngresoFila[] = [
    ...(d.ticketsBruto != null ? [desdeBruto("TICKETS", d.ticketsBruto, qttyDe("TICKETS"))] : []),
    ...(d.pase ? [desdeBruto("PASE", d.pase.ventaBruta, null)] : []),
    ...(d.totales.rebateBruto != null ? [desdeBruto("REBATE", d.totales.rebateBruto, null)] : []),
    ...(d.ffbbBruto != null ? [desdeBruto("FFBB", d.ffbbBruto, qttyDe("FFBB"))] : []),
    manual("MARCAS", d.marcaAgg),
    manual("MESAS VIP", d.mesasVipAgg),
    manual("MEDIOS", d.mediosAgg),
    manual("PRODUCTO", d.productoAgg),
    ...(d.canje
      ? [
          {
            ingreso: "CANJE",
            neto: d.canje.neto,
            iva: d.canje.bruto - d.canje.neto,
            bruto: d.canje.bruto,
            qtty: null,
          },
        ]
      : []),
  ].sort((a, b) => b.neto - a.neto);

  const totalNeto = data.reduce((a, r) => a + r.neto, 0);
  const totalIva = data.reduce((a, r) => a + r.iva, 0);
  const totalBruto = data.reduce((a, r) => a + r.bruto, 0);

  // El donut reparte el NETO.
  const chartData: OnepagerIngresoRow[] = data.map((r) => ({
    ingreso: r.ingreso,
    venta: r.neto,
    qtty: r.qtty ?? 0,
  }));

  const TH =
    "font-sans text-xs font-medium uppercase tracking-wide text-[#666666] px-4 py-3";

  return (
    <BrutalChartPanel title="Ingresos por fuente">
      <p className="font-sans text-xs text-[#666666] -mt-2 mb-4">
        Montos netos (sin IVA), los mismos de Inputs externos. Rebate = {d.rebatePct}% del
        cargo por servicio{d.pase ? " (incluye la parte del pase)" : ""}.
        Percápita = neto / asistentes
        {hasAttendees ? ` (${totalAsistentes!.toLocaleString("es-CL")})` : " (sin asistentes en cierreEventos)"}.
      </p>
      <div className="flex items-start gap-8">
        {/* Tabla */}
        <div className="overflow-x-auto flex-1">
          <div className="border border-[#E5E5E5] rounded-lg overflow-hidden">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-[#E5E5E5]">
                  <th className={`${TH} text-left`}>Ingreso</th>
                  <th className={`${TH} text-right`}>Neto</th>
                  <th className={`${TH} text-right`}>IVA</th>
                  <th className={`${TH} text-right`}>Total</th>
                  <th className={`${TH} text-right`}>Qtty</th>
                  <th className={`${TH} text-right`}>Percápita</th>
                </tr>
              </thead>
              <tbody>
                {data.map((row) => (
                  <tr
                    key={row.ingreso}
                    className="border-b border-[#E5E5E5] hover:bg-[#FAFAFA] transition-colors duration-150"
                  >
                    <td className="font-sans text-sm font-medium text-[#333333] px-4 py-3">
                      {labelIngreso(row.ingreso)}
                    </td>
                    <td className="font-sans text-sm text-[#333333] px-4 py-3 text-right tabular-nums">
                      {fmtClp(row.neto)}
                    </td>
                    <td className="font-sans text-sm text-[#666666] px-4 py-3 text-right tabular-nums">
                      {fmtClp(row.iva)}
                    </td>
                    <td className="font-sans text-sm text-[#333333] px-4 py-3 text-right tabular-nums">
                      {fmtClp(row.bruto)}
                    </td>
                    <td className="font-sans text-sm text-[#333333] px-4 py-3 text-right tabular-nums">
                      {row.qtty != null ? row.qtty.toLocaleString("es-CL") : "—"}
                    </td>
                    <td className="font-sans text-sm text-[#666666] px-4 py-3 text-right tabular-nums">
                      {hasAttendees ? fmtClp(row.neto / totalAsistentes!) : "—"}
                    </td>
                  </tr>
                ))}
                <tr className="bg-[#FAFAFA]">
                  <td className="font-sans text-sm font-semibold text-[#333333] px-4 py-3">
                    Total
                  </td>
                  <td className="font-sans text-sm font-semibold text-[#333333] px-4 py-3 text-right tabular-nums">
                    {fmtClp(totalNeto)}
                  </td>
                  <td className="font-sans text-sm font-semibold text-[#666666] px-4 py-3 text-right tabular-nums">
                    {fmtClp(totalIva)}
                  </td>
                  <td className="font-sans text-sm font-semibold text-[#333333] px-4 py-3 text-right tabular-nums">
                    {fmtClp(totalBruto)}
                  </td>
                  <td className="px-4 py-3" />
                  <td className="font-sans text-sm font-semibold text-[#666666] px-4 py-3 text-right tabular-nums">
                    {hasAttendees ? fmtClp(totalNeto / totalAsistentes!) : "—"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Donut al lado derecho */}
        <div className="flex-shrink-0 w-[144px]">
          <IngresoChart data={chartData} />
        </div>
      </div>
    </BrutalChartPanel>
  );
}
