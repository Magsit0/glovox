import styles from "./donations.module.css";
import { donationDataIsStale } from "@/lib/donations/report";
import type { DonationBucket, DonationEvent } from "@/lib/donations/report";
import type { DonationDashboard } from "@/lib/queries/donations";

const clp = new Intl.NumberFormat("es-CL", { style: "currency", currency: "CLP", maximumFractionDigits: 0 });
const count = new Intl.NumberFormat("es-CL");
const day = new Intl.DateTimeFormat("es-CL", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Santiago" });
const date = (value: string | null) => value ? day.format(new Date(value)) : "—";
const cell = "px-4 py-3 text-right tabular-nums whitespace-nowrap";

function unclassified({ total, yoga, cortesias }: Pick<DonationEvent, "total" | "yoga" | "cortesias">): DonationBucket {
  return { count: total.count - yoga.count - cortesias.count, amount: total.amount - yoga.amount - cortesias.amount };
}
const hasUnclassified = (bucket: DonationBucket) => bucket.count > 0 || bucket.amount !== 0;
const paymentLabel = (value: number) => `${count.format(value)} ${value === 1 ? "pago" : "pagos"}`;

function Kpi({ label, description, bucket, total = false, review }: { label: string; description: string; bucket: DonationBucket; total?: boolean; review?: DonationBucket }) {
  return <div className={`${styles.kpi} ${total ? styles.kpiTotal : ""}`}>
    <p className="text-xs text-[var(--color-text-secondary)]">{label}</p>
    <p className={`mt-3 ${styles.figure}`}>{clp.format(bucket.amount)}</p>
    <p className="mt-1 text-[13px] text-[var(--color-text-secondary)]">{paymentLabel(bucket.count)} {bucket.count === 1 ? "aprobado" : "aprobados"}</p>
    <p className="mt-2 text-xs leading-relaxed text-[var(--color-text-secondary)]">{description}</p>
    {review && hasUnclassified(review) && <p className="mt-2 text-xs">Tipo por revisar: {clp.format(review.amount)} · {paymentLabel(review.count)}</p>}
  </div>;
}

function BucketValue({ bucket }: { bucket: DonationBucket }) {
  return <><span className="block font-bold tabular-nums">{clp.format(bucket.amount)}</span><span className="mt-1 block text-xs font-normal tabular-nums text-[var(--color-text-secondary)]">{count.format(bucket.count)} {bucket.count === 1 ? "pago" : "pagos"}</span></>;
}

function BucketCell({ bucket, total = false, review }: { bucket: DonationBucket; total?: boolean; review?: DonationBucket }) {
  return <td className={`${cell} ${total ? "bg-[var(--color-surface-muted)]" : ""}`}><BucketValue bucket={bucket} />{review && hasUnclassified(review) && <span className="mt-2 block whitespace-normal text-xs font-normal">Tipo por revisar: {clp.format(review.amount)} · {paymentLabel(review.count)}</span>}</td>;
}

export default function DonationReport({ data }: { data: DonationDashboard }) {
  const { totals } = data;
  const mappedEvents = data.events.filter((event) => event.mappingStatus === "mapped");
  const review = unclassified(totals);
  const uncertainType = hasUnclassified(review);
  if (data.paymentCount === 0) return <div className="space-y-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-6 text-sm">
    <p>Todavía no hay donaciones en CLP cargadas en BigQuery.</p>
  </div>;
  return <div className="space-y-8">
    {donationDataIsStale(data.collectedAt) && <p role="status" className="text-sm font-bold">La última carga tiene más de 36 horas o no está registrada. Los totales pueden estar desactualizados.</p>}
    <section aria-label="Totales de donaciones" className="grid gap-4 lg:grid-cols-3">
      <Kpi label="Donaciones de Yoga" description="Aportes asociados a inscripciones de Yoga, Pilates y HIIT." bucket={totals.yoga} />
      <Kpi label="Donaciones de cortesías" description="Aportes asociados a invitaciones de FF y Amigos de Club." bucket={totals.cortesias} />
      <Kpi label="Total recaudado" description={uncertainType ? "Yoga + cortesías + tipo por revisar. Incluye los pagos legacy." : "Yoga + cortesías. Incluye los pagos legacy."} bucket={totals.total} total review={review} />
    </section>
    <div className="space-y-2 text-sm text-[var(--color-text-secondary)]">
      <p>Todos los montos están en CLP y corresponden a pagos aprobados, antes de comisiones. Contamos pagos, no personas ni entradas.</p>
      {data.chargedBackCount > 0 && <p>Contracargos excluidos: {paymentLabel(data.chargedBackCount)} · {clp.format(data.chargedBackAmount)}.</p>}
      {uncertainType && <p>Tipo por revisar: {clp.format(review.amount)} en {paymentLabel(review.count)}. Están dentro del total y aún no se distribuyen entre Yoga y cortesías.</p>}
    </div>

    <section aria-labelledby="events-title" className="space-y-4">
      <div>
        <h2 id="events-title" className="text-base font-bold leading-5">Donaciones por evento</h2>
        <p className="mt-1 text-[13px] text-[var(--color-text-secondary)]">{count.format(mappedEvents.length)} {mappedEvents.length === 1 ? "evento asociado" : "eventos asociados"} · Monto recaudado y cantidad de pagos aprobados</p>
      </div>
      <div role="region" aria-label="Tabla de donaciones por evento" tabIndex={0} className="hidden max-h-[min(640px,70dvh)] overflow-auto md:block rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] focus-visible:outline-2 focus-visible:-outline-offset-2">
        <table className={`${styles.table} min-w-[720px]`}>
          <caption className="sr-only">Cantidad de pagos aprobados y monto bruto en CLP por evento. El total incluye pagos legacy.</caption>
          <thead className="sticky top-0 z-10 bg-[var(--color-surface-muted)] text-xs font-bold text-[var(--color-text-secondary)]">
            <tr className="border-b border-[var(--color-border-subtle)]">
              <th scope="col" className="px-4 py-3 text-left">Evento</th>
              <th scope="col" className={cell}>Donaciones de Yoga</th>
              <th scope="col" className={cell}>Donaciones de cortesías</th>
              <th scope="col" className={`${cell} bg-[var(--color-surface-muted)]`}>Total recaudado<span className="mt-1 block font-normal">{uncertainType ? "Incluye tipos por revisar" : "Yoga + cortesías"}</span></th>
            </tr>
          </thead>
          <tbody>{mappedEvents.map((event) => <tr key={`${event.mappingStatus}:${event.id}`} className="border-b border-[var(--color-border-subtle)] hover:bg-[var(--color-surface-tint)]">
            <th scope="row" className="max-w-80 px-4 py-3 text-left font-bold">
              {event.name}
              <span data-event-meta="identity" className="mt-1 block text-xs font-normal text-[var(--color-text-secondary)]">{event.id} · {date(event.date)}</span>
            </th>
            <BucketCell bucket={event.yoga} /><BucketCell bucket={event.cortesias} /><BucketCell bucket={event.total} total review={unclassified(event)} />
          </tr>)}</tbody>
          <tfoot className="sticky bottom-0 bg-[var(--color-surface-muted)] font-bold"><tr><th scope="row" className="px-4 py-4 text-left">Total, incluidos legacy</th><BucketCell bucket={totals.yoga} /><BucketCell bucket={totals.cortesias} /><BucketCell bucket={totals.total} total review={review} /></tr></tfoot>
        </table>
      </div>
      <div className="space-y-3 md:hidden">
        {[...mappedEvents, { id: "grand-total", name: "Total, incluidos legacy", date: null, mappingStatus: "summary", ...totals }].map((event) => <article key={`${event.mappingStatus}:${event.id}`} className="rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] bg-[var(--color-surface-card)] p-4">
          <h3 className="font-bold">{event.name}</h3>
          {event.mappingStatus === "mapped" ? <p data-event-meta="identity" className="mt-1 text-xs text-[var(--color-text-secondary)]">{event.id} · {date(event.date)}</p> : null}
          <dl className="mt-3 space-y-3 text-[13px]">
            {[["Yoga", event.yoga], ["Cortesías", event.cortesias], ...(hasUnclassified(unclassified(event)) ? [["Tipo por revisar", unclassified(event)]] : []), ["Total recaudado", event.total]].map(([label, bucket]) => <div key={label as string} className={`flex items-center justify-between gap-3 ${label === "Total recaudado" ? "border-t border-[var(--color-border-subtle)] pt-3" : ""}`}><dt>{label as string}</dt><dd className="text-right"><BucketValue bucket={bucket as DonationBucket} /></dd></div>)}
          </dl>
        </article>)}
      </div>
    </section>

    <section aria-labelledby="legacy-title" className={`${styles.kpi} flex flex-wrap items-center justify-between gap-4`}>
      <div>
        <h2 id="legacy-title" className="text-base font-bold leading-5">Pagos legacy</h2>
        <p className="mt-1 text-[13px] text-[var(--color-text-secondary)]">Incluidos en el total recaudado.</p>
      </div>
      <p className={styles.figure}>{clp.format(totals.unmapped.amount)}</p>
    </section>
    <p className="text-xs leading-relaxed text-[var(--color-text-secondary)]">Fuente: BigQuery, con pagos de Mercado Pago cruzados con FF y Club. El histórico muestra los registros recuperados; no confirma la ausencia de donaciones anteriores. Abrir esta vista no ejecuta una nueva carga.</p>
  </div>;
}
