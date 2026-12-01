import Link from "next/link";
import type { DonationBucket } from "@/lib/donations/report";
import type { DonationDashboard } from "@/lib/queries/donations";

const clp = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
const count = new Intl.NumberFormat("es-CL");
const day = new Intl.DateTimeFormat("es-CL", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Santiago" });
const dateTime = new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Santiago" });
const date = (value: string | null) => value ? day.format(new Date(value)) : "—";
const reasons: Record<string, string> = {
  source_entity_not_found: "No se encontró la inscripción o invitación de origen",
  source_entity_created_after_payment: "La inscripción o invitación es posterior al pago",
  missing_event_external_id: "El evento de origen no tiene un código externo",
  conflicting_source_evidence: "Las fuentes indican eventos o tipos de donación distintos",
  unparseable_reference: "La referencia no permite identificar el origen",
};
const statuses: Record<string, string> = {
  approved: "Aprobado", rejected: "Rechazado", cancelled: "Cancelado", refunded: "Reembolsado",
  charged_back: "Contracargo", pending: "Pendiente", in_process: "En proceso", in_mediation: "En mediación", authorized: "Autorizado",
};
const kinds: Record<string, string> = { yoga: "Yoga", courtesy: "Cortesía", conflict: "Tipo por revisar" };
const cell = "px-4 py-3 text-right tabular-nums whitespace-nowrap";

function Kpi({ label, bucket, accent }: { label: string; bucket: DonationBucket; accent: string }) {
  return <div className="min-w-0 rounded-lg border border-[#E5E5E5] bg-white p-6">
    <p className="flex items-center gap-2 text-xs text-[#666666]"><span aria-hidden="true" className={`h-2 w-2 rounded-full ${accent}`} />{label}</p>
    <p className="mt-3 font-display text-3xl font-bold leading-none tracking-tight tabular-nums xl:text-4xl">{clp.format(bucket.amount)}</p>
    <p className="mt-3 text-sm text-[#666666]">{count.format(bucket.count)} pagos aprobados</p>
  </div>;
}

function BucketCells({ bucket }: { bucket: DonationBucket }) {
  return <><td className={cell}>{count.format(bucket.count)}</td><td className={cell}>{clp.format(bucket.amount)}</td></>;
}

export default function DonationReport({ data }: { data: DonationDashboard }) {
  const { totals, pagination } = data;
  const mappedEvents = data.events.filter((event) => event.mappingStatus === "mapped").length;
  const uncertainType = totals.total.count - totals.yoga.count - totals.cortesias.count;
  return <div className="space-y-8">
    <div className="flex flex-wrap items-start justify-between gap-3 text-sm text-[#666666]">
      <div>
        <p>Histórico recuperado: {date(data.firstPaymentAt)} al {date(data.lastPaymentAt)}</p>
        <p className="mt-1">Datos consultados en origen: {data.collectedAt ? dateTime.format(new Date(data.collectedAt)) : "Sin carga registrada"} · Hora de Santiago</p>
      </div>
      <span className="inline-flex items-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-3 py-1 text-xs text-[#333333]">
        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#F6C544]" />Actualización manual
      </span>
    </div>
    <section aria-label="Totales de donaciones" className="grid gap-6 lg:grid-cols-3">
      <Kpi label="Total donaciones" bucket={totals.total} accent="bg-[#9F99F8]" />
      <Kpi label="Yoga" bucket={totals.yoga} accent="bg-[#87DACD]" />
      <Kpi label="Cortesías" bucket={totals.cortesias} accent="bg-[#B1D750]" />
    </section>
    <div className="space-y-2 text-sm text-[#666666]">
      <p>Montos brutos de pagos aprobados, antes de comisiones. La cantidad corresponde a pagos, no a entradas. Los pagos sin evento están incluidos.</p>
      <p>Reembolsos registrados: {clp.format(data.refundedAmount)} · {count.format(data.refundedCount)} pagos totalmente reembolsados, excluidos del total aprobado.</p>
      {data.chargedBackCount > 0 && <p>Contracargos excluidos: {count.format(data.chargedBackCount)} pagos · {clp.format(data.chargedBackAmount)}.</p>}
      {uncertainType > 0 && <p>{count.format(uncertainType)} pagos del total tienen un tipo por revisar y aún no se distribuyen entre Yoga y cortesías.</p>}
    </div>

    {data.paymentCount === 0 ? <p className="rounded-lg border border-[#E5E5E5] bg-white p-6 text-sm">Todavía no hay donaciones en CLP cargadas en BigQuery.</p> : <>
      <section aria-labelledby="events-title" className="space-y-4">
        <div>
          <h2 id="events-title" className="font-display text-xl font-bold">Donaciones por evento</h2>
          <p className="mt-1 text-sm text-[#666666]">{count.format(mappedEvents)} eventos asociados · Pagos aprobados</p>
        </div>
        <div role="region" aria-label="Tabla de donaciones por evento" tabIndex={0} className="max-h-[640px] overflow-auto rounded-lg border border-[#E5E5E5] bg-white focus-visible:outline-2">
          <table className="w-full min-w-[960px] text-sm">
            <caption className="sr-only">Cantidad de pagos aprobados y monto bruto en CLP por evento, incluidos los pagos sin evento.</caption>
            <thead className="sticky top-0 z-10 bg-[#FAFAFA] text-xs font-medium text-[#666666]">
              <tr className="border-b border-[#E5E5E5]">
                <th scope="col" rowSpan={2} className="px-4 py-3 text-left">Evento</th>
                {["Yoga", "Cortesías", "Total"].map((label) => <th key={label} scope="colgroup" colSpan={2} className="px-4 py-3 text-right">{label}</th>)}
              </tr>
              <tr className="border-b border-[#E5E5E5]">{["Yoga", "Cortesías", "Total"].map((label) => [
                <th key={`${label}-count`} scope="col" className={cell}><span className="sr-only">{label}: </span>Pagos</th>,
                <th key={`${label}-amount`} scope="col" className={cell}><span className="sr-only">{label}: </span>Monto CLP</th>,
              ])}</tr>
            </thead>
            <tbody>{data.events.map((event) => <tr key={`${event.mappingStatus}:${event.id}`} className="border-b border-[#E5E5E5] hover:bg-[#FAFAFA]">
              <th scope="row" className="max-w-80 px-4 py-3 text-left font-medium">
                {event.mappingStatus === "mapped" ? event.name : <a href="#sin-evento" className="rounded underline underline-offset-4 focus-visible:outline-2">Sin evento{event.mappingStatus === "conflict" ? " · asociación en conflicto" : ""}</a>}
                <span className="mt-1 block text-xs font-normal text-[#666666]">{event.mappingStatus === "mapped" ? `${event.id} · ${date(event.date)}` : "Incluidos en el total · Pendientes de asociación"}</span>
              </th>
              <BucketCells bucket={event.yoga} /><BucketCells bucket={event.cortesias} /><BucketCells bucket={event.total} />
            </tr>)}</tbody>
            <tfoot className="bg-[#FAFAFA] font-semibold"><tr><th scope="row" className="px-4 py-4 text-left">Total, incluidos sin evento</th><BucketCells bucket={totals.yoga} /><BucketCells bucket={totals.cortesias} /><BucketCells bucket={totals.total} /></tr></tfoot>
          </table>
        </div>
      </section>

      <section id="sin-evento" aria-labelledby="unmapped-title" className="scroll-mt-6 space-y-4">
        <div>
          <h2 id="unmapped-title" className="font-display text-xl font-bold">Pagos sin evento</h2>
          <p className="mt-2 text-sm"><strong className="font-semibold">{count.format(totals.unmapped.count)} aprobados · {clp.format(totals.unmapped.amount)}</strong> ya incluidos en el total.</p>
          <p className="mt-1 text-sm text-[#666666]">El detalle incluye todos los estados: {count.format(pagination.total)} registros. Los pagos rechazados, cancelados o reembolsados no suman al total aprobado.</p>
        </div>
        {pagination.total === 0 ? <p className="rounded-lg border border-[#E5E5E5] bg-white p-6 text-sm">Todos los pagos tienen un evento asociado.</p> : <div className="overflow-hidden rounded-lg border border-[#E5E5E5] bg-white">
          <div role="region" aria-label="Detalle de pagos sin evento" tabIndex={0} className="max-h-[560px] overflow-auto focus-visible:outline-2">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <caption className="sr-only">Pagos sin evento, todos los estados. Página {pagination.page} de {pagination.pages}.</caption>
              <thead className="sticky top-0 bg-[#FAFAFA] text-xs text-[#666666]"><tr className="border-b border-[#E5E5E5]">
                {["Pago / referencia", "Fecha", "Tipo / origen", "Monto CLP", "Estado", "Motivo pendiente"].map((label) => <th key={label} scope="col" className={`px-4 py-3 font-medium ${label === "Monto CLP" ? "text-right" : ""}`}>{label}</th>)}
              </tr></thead>
              <tbody>{data.unmapped.map((payment) => <tr key={`${payment.collectorId}:${payment.id}`} className="border-b border-[#E5E5E5] last:border-0 hover:bg-[#FAFAFA]">
                <th scope="row" className="max-w-64 break-words px-4 py-3 font-normal"><span className="tabular-nums">{payment.id}</span><span className="mt-1 block text-xs text-[#666666]">{payment.reference ?? "Sin referencia"}</span></th>
                <td className="whitespace-nowrap px-4 py-3">{date(payment.date)}</td>
                <td className="px-4 py-3">{kinds[payment.kind] ?? payment.kind}<span className="mt-1 block text-xs text-[#666666]">{payment.source === "club" ? "Club" : payment.source === "ff" ? "FF" : "Origen por revisar"}</span></td>
                <td className={cell}>{clp.format(payment.amount)}</td>
                <td className="px-4 py-3"><span className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#E5E5E5] px-2.5 py-1 text-xs"><span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${payment.status === "approved" ? "bg-[#B1D750]" : "bg-[#F6C544]"}`} />{statuses[payment.status] ?? payment.status}</span></td>
                <td className="max-w-72 px-4 py-3 text-[#666666]">{reasons[payment.reason] ?? payment.reason}</td>
              </tr>)}</tbody>
            </table>
          </div>
          <nav aria-label="Páginas de pagos sin evento" className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E5E5] px-4 py-3 text-sm">
            <p className="text-[#666666]">{count.format(pagination.offset + 1)}–{count.format(pagination.offset + data.unmapped.length)} de {count.format(pagination.total)}</p>
            <div className="flex items-center gap-3">
              {pagination.page > 1 && <Link href={`/donations?page=${pagination.page - 1}#sin-evento`} prefetch={false} scroll={false} className="rounded-lg border border-[#E5E5E5] px-3 py-2 hover:bg-[#FAFAFA] focus-visible:outline-2">Anterior</Link>}
              <span aria-current="page">{pagination.page} / {pagination.pages}</span>
              {pagination.page < pagination.pages && <Link href={`/donations?page=${pagination.page + 1}#sin-evento`} prefetch={false} scroll={false} className="rounded-lg border border-[#E5E5E5] px-3 py-2 hover:bg-[#FAFAFA] focus-visible:outline-2">Siguiente</Link>}
            </div>
          </nav>
        </div>}
      </section>
    </>}
    <p className="text-xs leading-relaxed text-[#666666]">Fuente: BigQuery, con pagos de Mercado Pago cruzados con FF y Club. El histórico muestra los registros recuperados; no confirma la ausencia de donaciones anteriores. Abrir esta vista no ejecuta una nueva carga.</p>
  </div>;
}
