import Link from "next/link";
import type { DonationBucket, DonationEvent } from "@/lib/donations/report";
import type { DonationDashboard } from "@/lib/queries/donations";

const clp = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
const count = new Intl.NumberFormat("es-CL");
const day = new Intl.DateTimeFormat("es-CL", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Santiago" });
const dateTime = new Intl.DateTimeFormat("es-CL", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" });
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

function unclassified({ total, yoga, cortesias }: Pick<DonationEvent, "total" | "yoga" | "cortesias">): DonationBucket {
  return { count: total.count - yoga.count - cortesias.count, amount: total.amount - yoga.amount - cortesias.amount };
}
const hasUnclassified = (bucket: DonationBucket) => bucket.count > 0 || bucket.amount !== 0;
const paymentLabel = (value: number) => `${count.format(value)} ${value === 1 ? "pago" : "pagos"}`;

function Kpi({ label, description, bucket, accent, review }: { label: string; description: string; bucket: DonationBucket; accent: string; review?: DonationBucket }) {
  return <div className="min-w-0 rounded-lg border border-[#E5E5E5] bg-white p-4 sm:p-6">
    <p className="flex items-center gap-2 text-xs text-[#666666]"><span aria-hidden="true" className={`h-2 w-2 rounded-full ${accent}`} />{label}</p>
    <p className="mt-3 font-display text-2xl font-bold leading-none tracking-tight tabular-nums sm:text-3xl xl:text-4xl">{clp.format(bucket.amount)}</p>
    <p className="mt-3 text-sm text-[#666666]">{paymentLabel(bucket.count)} {bucket.count === 1 ? "aprobado" : "aprobados"}</p>
    <p className="mt-2 text-xs leading-relaxed text-[#666666]">{description}</p>
    {review && hasUnclassified(review) && <p className="mt-2 text-xs">Tipo por revisar: {clp.format(review.amount)} · {paymentLabel(review.count)}</p>}
  </div>;
}

function BucketValue({ bucket }: { bucket: DonationBucket }) {
  return <><span className="block font-semibold tabular-nums">{clp.format(bucket.amount)}</span><span className="mt-1 block text-xs font-normal tabular-nums text-[#666666]">{count.format(bucket.count)} {bucket.count === 1 ? "pago" : "pagos"}</span></>;
}

function BucketCell({ bucket, total = false, review }: { bucket: DonationBucket; total?: boolean; review?: DonationBucket }) {
  return <td className={`${cell} ${total ? "bg-[#F5F4FF]" : ""}`}><BucketValue bucket={bucket} />{review && hasUnclassified(review) && <span className="mt-2 block whitespace-normal text-xs font-normal">Tipo por revisar: {clp.format(review.amount)} · {paymentLabel(review.count)}</span>}</td>;
}

export default function DonationReport({ data }: { data: DonationDashboard }) {
  const { totals, pagination } = data;
  const mappedEvents = data.events.filter((event) => event.mappingStatus === "mapped").length;
  const review = unclassified(totals);
  const uncertainType = hasUnclassified(review);
  if (data.paymentCount === 0) return <div className="space-y-3 rounded-lg border border-[#E5E5E5] bg-white p-6 text-sm">
    <p>Todavía no hay donaciones en CLP cargadas en BigQuery.</p>
    <p className="text-[#666666]">{data.collectedAt ? `Datos consultados en origen: ${dateTime.format(new Date(data.collectedAt))} · Hora de Santiago` : "Sin carga registrada."}</p>
  </div>;
  return <div className="space-y-8">
    <div className="flex flex-wrap items-start justify-between gap-3 text-sm text-[#666666]">
      <div>
        <p>{data.firstPaymentAt && data.lastPaymentAt ? `Histórico recuperado: ${date(data.firstPaymentAt)} al ${date(data.lastPaymentAt)}` : "Aún no hay pagos en el histórico recuperado."}</p>
        <p className="mt-1">Datos consultados en origen: {data.collectedAt ? dateTime.format(new Date(data.collectedAt)) : "Sin carga registrada"} · Hora de Santiago</p>
      </div>
    </div>
    <section aria-label="Totales de donaciones" className="grid gap-6 lg:grid-cols-3">
      <Kpi label="Donaciones de Yoga" description="Aportes asociados a inscripciones de Yoga, Pilates y HIIT." bucket={totals.yoga} accent="bg-[#87DACD]" />
      <Kpi label="Donaciones de cortesías" description="Aportes asociados a invitaciones de FF y Amigos de Club." bucket={totals.cortesias} accent="bg-[#B1D750]" />
      <Kpi label="Total recaudado" description={uncertainType ? "Yoga + cortesías + tipo por revisar. Incluye los pagos sin evento." : "Yoga + cortesías. Incluye los pagos sin evento."} bucket={totals.total} accent="bg-[#9F99F8]" review={review} />
    </section>
    <div className="space-y-2 text-sm text-[#666666]">
      <p>Todos los montos están en CLP y corresponden a pagos aprobados, antes de comisiones. Contamos pagos, no personas ni entradas.</p>
      <p>Reembolsos registrados: {clp.format(data.refundedAmount)} · {count.format(data.refundedCount)} {data.refundedCount === 1 ? "pago totalmente reembolsado, excluido" : "pagos totalmente reembolsados, excluidos"} del total aprobado.</p>
      {data.chargedBackCount > 0 && <p>Contracargos excluidos: {paymentLabel(data.chargedBackCount)} · {clp.format(data.chargedBackAmount)}.</p>}
      {uncertainType && <p>Tipo por revisar: {clp.format(review.amount)} en {paymentLabel(review.count)}. Están dentro del total y aún no se distribuyen entre Yoga y cortesías.</p>}
    </div>

    <>
      <section aria-labelledby="events-title" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
          <h2 id="events-title" className="font-display text-xl font-bold">Donaciones por evento</h2>
          <p className="mt-1 text-sm text-[#666666]">{count.format(mappedEvents)} {mappedEvents === 1 ? "evento asociado" : "eventos asociados"} · Monto recaudado y cantidad de pagos aprobados</p>
          </div>
          {pagination.total > 0 && <a data-unmapped-shortcut href="#sin-evento" className="inline-flex min-h-11 items-center rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-sm underline underline-offset-4 hover:bg-[#F5F4FF] focus-visible:outline-2">Ver pagos sin evento · {count.format(pagination.total)} registros</a>}
        </div>
        <div role="region" aria-label="Tabla de donaciones por evento" tabIndex={0} className="hidden max-h-[min(640px,70dvh)] overflow-auto md:block rounded-lg border border-[#E5E5E5] bg-white focus-visible:outline-2 focus-visible:-outline-offset-2">
          <table className="w-full min-w-[720px] text-sm">
            <caption className="sr-only">Cantidad de pagos aprobados y monto bruto en CLP por evento, incluidos los pagos sin evento.</caption>
            <thead className="sticky top-0 z-10 bg-[#FAFAFA] text-xs font-medium text-[#666666]">
              <tr className="border-b border-[#E5E5E5]">
                <th scope="col" className="px-4 py-3 text-left">Evento</th>
                <th scope="col" className={cell}>Donaciones de Yoga</th>
                <th scope="col" className={cell}>Donaciones de cortesías</th>
                <th scope="col" className={`${cell} bg-[#F5F4FF]`}>Total recaudado<span className="mt-1 block font-normal">{uncertainType ? "Incluye tipos por revisar" : "Yoga + cortesías"}</span></th>
              </tr>
            </thead>
            <tbody>{data.events.map((event) => <tr key={`${event.mappingStatus}:${event.id}`} className="border-b border-[#E5E5E5] hover:bg-[#FAFAFA]">
              <th scope="row" className="max-w-80 px-4 py-3 text-left font-medium">
                {event.mappingStatus === "mapped" ? event.name : <a href="#sin-evento" className="rounded underline underline-offset-4 focus-visible:outline-2">Sin evento{event.mappingStatus === "conflict" ? " · asociación en conflicto" : ""}</a>}
                <span data-event-meta={event.mappingStatus === "mapped" ? "identity" : "pending"} className="mt-1 block text-xs font-normal text-[#666666]">{event.mappingStatus === "mapped" ? `${event.id} · ${date(event.date)}` : "Incluidos en el total · Pendientes de asociación"}</span>
              </th>
              <BucketCell bucket={event.yoga} /><BucketCell bucket={event.cortesias} /><BucketCell bucket={event.total} total review={unclassified(event)} />
            </tr>)}</tbody>
            <tfoot className="sticky bottom-0 bg-[#FAFAFA] font-semibold"><tr><th scope="row" className="px-4 py-4 text-left">Total, incluidos sin evento</th><BucketCell bucket={totals.yoga} /><BucketCell bucket={totals.cortesias} /><BucketCell bucket={totals.total} total review={review} /></tr></tfoot>
          </table>
        </div>
        <div className="space-y-3 md:hidden">
          {[...data.events, { id: "grand-total", name: "Total, incluidos sin evento", date: null, mappingStatus: "summary", ...totals }].map((event) => <article key={`${event.mappingStatus}:${event.id}`} className="rounded-lg border border-[#E5E5E5] bg-white p-4">
            <h3 className="font-semibold">{event.mappingStatus === "mapped" || event.mappingStatus === "summary" ? event.name : <a href="#sin-evento" className="underline underline-offset-4">Sin evento{event.mappingStatus === "conflict" ? " · asociación en conflicto" : ""}</a>}</h3>
            {event.mappingStatus === "mapped" ? <p data-event-meta="identity" className="mt-1 text-xs text-[#666666]">{event.id} · {date(event.date)}</p> : event.mappingStatus !== "summary" && <p className="mt-1 text-xs text-[#666666]">Incluidos en el total · Pendientes de asociación</p>}
            <dl className="mt-3 space-y-3 text-sm">
              {[["Yoga", event.yoga], ["Cortesías", event.cortesias], ...(hasUnclassified(unclassified(event)) ? [["Tipo por revisar", unclassified(event)]] : []), ["Total recaudado", event.total]].map(([label, bucket]) => <div key={label as string} className={`flex items-center justify-between gap-3 ${label === "Total recaudado" ? "border-t border-[#E5E5E5] pt-3" : ""}`}><dt>{label as string}</dt><dd className="text-right"><BucketValue bucket={bucket as DonationBucket} /></dd></div>)}
            </dl>
          </article>)}
        </div>
      </section>

      <section id="sin-evento" aria-labelledby="unmapped-title" className="scroll-mt-6 space-y-4">
        <div>
          <h2 id="unmapped-title" className="font-display text-xl font-bold">Pagos sin evento</h2>
          <p className="mt-2 text-sm"><strong className="font-semibold">{paymentLabel(totals.unmapped.count)} {totals.unmapped.count === 1 ? "aprobado" : "aprobados"} · {clp.format(totals.unmapped.amount)}</strong> ya incluidos en el total.</p>
          <p className="mt-1 text-sm text-[#666666]">El detalle incluye todos los estados: {count.format(pagination.total)} registros. Los pagos rechazados, cancelados o reembolsados no suman al total aprobado.</p>
        </div>
        {pagination.total === 0 ? <p className="rounded-lg border border-[#E5E5E5] bg-white p-6 text-sm">Todos los pagos tienen un evento asociado.</p> : <div className="overflow-hidden rounded-lg border border-[#E5E5E5] bg-white">
          <div key={pagination.page} role="region" aria-label="Detalle de pagos sin evento" tabIndex={0} className="hidden max-h-[min(560px,70dvh)] overflow-auto md:block focus-visible:outline-2 focus-visible:-outline-offset-2">
            <table className="w-full min-w-[1100px] text-left text-sm">
              <caption className="sr-only">Pagos sin evento, todos los estados. Página {pagination.page} de {pagination.pages}.</caption>
              <thead className="sticky top-0 bg-[#FAFAFA] text-xs text-[#666666]"><tr className="border-b border-[#E5E5E5]">
                {["Pago / referencia", "Fecha", "Tipo / origen", "Monto CLP", "Estado", "Motivo pendiente"].map((label) => <th key={label} scope="col" className={`px-4 py-3 font-medium ${label === "Monto CLP" ? "text-right" : ""}`}>{label}</th>)}
              </tr></thead>
              <tbody>{data.unmapped.map((payment) => <tr key={`${payment.collectorId}:${payment.id}`} className="border-b border-[#E5E5E5] last:border-0 hover:bg-[#FAFAFA]">
                <th scope="row" className="max-w-64 break-words px-4 py-3 font-normal"><span className="tabular-nums">{payment.id}</span><span className="mt-1 block text-xs text-[#666666]">{payment.reference ?? "Sin referencia"}</span></th>
                <td className="whitespace-nowrap px-4 py-3">{date(payment.date)}</td>
                <td className="px-4 py-3">{kinds[payment.kind] ?? payment.kind}<span className="mt-1 block text-xs text-[#666666]">{payment.source === "club" ? "Club" : payment.source === "ff" ? "FF" : "Origen por revisar"}</span></td>
                <td className={`${cell} ${payment.status === "approved" ? "" : "text-[#666666]"}`}>{clp.format(payment.amount)}</td>
                <td className="px-4 py-3"><span data-payment-status={payment.status} className="inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-[#E5E5E5] px-2.5 py-1 text-xs"><span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${payment.status === "approved" ? "bg-[#B1D750]" : "bg-[#F6C544]"}`} />{statuses[payment.status] ?? payment.status}</span></td>
                <td className="max-w-72 px-4 py-3 text-[#666666]">{reasons[payment.reason] ?? payment.reason}</td>
              </tr>)}</tbody>
            </table>
          </div>
          <div className="divide-y divide-[#E5E5E5] md:hidden">{data.unmapped.map((payment) => <article key={`${payment.collectorId}:${payment.id}`} className="space-y-2 p-4 text-sm">
            <div className="flex justify-between gap-3"><h3 className="font-semibold">{kinds[payment.kind] ?? payment.kind} · {date(payment.date)}</h3><p className={`tabular-nums ${payment.status === "approved" ? "font-semibold" : "text-[#666666]"}`}>{clp.format(payment.amount)}</p></div>
            <p><span data-payment-status={payment.status} className="inline-flex items-center gap-2 rounded-full border border-[#E5E5E5] px-2.5 py-1 text-xs"><span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${payment.status === "approved" ? "bg-[#B1D750]" : "bg-[#F6C544]"}`} />{statuses[payment.status] ?? payment.status}</span> · {payment.source === "club" ? "Club" : payment.source === "ff" ? "FF" : "Origen por revisar"}</p>
            <p className="break-all text-xs text-[#666666]">Pago {payment.id} · {payment.reference ?? "Sin referencia"}</p>
            <p className="text-[#666666]">{reasons[payment.reason] ?? payment.reason}</p>
          </article>)}</div>
          <nav aria-label="Páginas de pagos sin evento" className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E5E5] px-4 py-3 text-sm">
            <p className="text-[#666666]">{count.format(pagination.offset + 1)}–{count.format(pagination.offset + data.unmapped.length)} de {count.format(pagination.total)}</p>
            <div className="flex items-center gap-3">
              {pagination.page > 1 && <Link href={`/donations?page=${pagination.page - 1}#sin-evento`} prefetch={false} className="inline-flex min-h-11 items-center rounded-lg border border-[#E5E5E5] px-3 py-2 hover:bg-[#FAFAFA] focus-visible:outline-2">Anterior</Link>}
              <span aria-current="page">Página {pagination.page} de {pagination.pages}</span>
              {pagination.page < pagination.pages && <Link href={`/donations?page=${pagination.page + 1}#sin-evento`} prefetch={false} className="inline-flex min-h-11 items-center rounded-lg border border-[#E5E5E5] px-3 py-2 hover:bg-[#FAFAFA] focus-visible:outline-2">Siguiente</Link>}
            </div>
          </nav>
        </div>}
      </section>
    </>
    <p className="text-xs leading-relaxed text-[#666666]">Fuente: BigQuery, con pagos de Mercado Pago cruzados con FF y Club. El histórico muestra los registros recuperados; no confirma la ausencia de donaciones anteriores. Abrir esta vista no ejecuta una nueva carga.</p>
  </div>;
}
