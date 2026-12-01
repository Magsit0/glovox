import { query } from "@/lib/bigquery";
import { buildDonationTotals, buildJardinBoskoProject, donationPage, type DonationEvent, type DonationProject } from "@/lib/donations/report";

export type { DonationProject } from "@/lib/donations/report";

// This collector's historical report is denominated in CLP. Never add currencies.
const DATASET = "root-emissary-313321.comunidadGlovox";
export const UNMAPPED_PAGE_SIZE = 50;
type Numeric = number | string;
type Timestamp = { value: string } | string | null;

function timestamp(value: Timestamp): string | null {
  return value === null ? null : new Date(typeof value === "string" ? value : value.value).toISOString();
}

function numeric(value: Numeric): number {
  const result = Number(value);
  if (!Number.isFinite(result) || Math.abs(result) > Number.MAX_SAFE_INTEGER) {
    throw new Error("Invalid donation numeric value");
  }
  return result;
}

type EventRow = {
  event_external_id: string | null; event_name: string; event_date: Timestamp; mapping_status: string;
  yoga_payment_count: Numeric; yoga_gross_amount: Numeric;
  courtesy_payment_count: Numeric; courtesy_gross_amount: Numeric;
  approved_payment_count: Numeric; approved_gross_amount: Numeric;
};
type SummaryRow = {
  events: EventRow[];
  coverage: {
    payment_count: Numeric; first_payment_at: Timestamp; last_payment_at: Timestamp;
    unmapped_count: Numeric; refunded_count: Numeric; refunded_amount: Numeric;
    pending_review_count: Numeric; pending_review_amount: Numeric;
    charged_back_count: Numeric; charged_back_amount: Numeric;
  };
  collected_at: Timestamp;
};
type UnmappedRow = {
  collector_id: string; payment_id: string; payment_date: Timestamp;
  donation_type: string; source_app: string | null; gross_amount: Numeric;
  status: string; mapping_status: string; mapping_reason: string; external_reference: string | null;
};
export type UnmappedPayment = {
  collectorId: string; id: string; date: string | null; kind: string; source: string | null;
  amount: number; status: string; mappingStatus: string; reason: string; reference: string | null;
};

export async function getDonationDashboard(requestedPage?: string | string[]) {
  // One query gives the event totals and coverage a consistent BigQuery snapshot.
  const [summary] = await query<SummaryRow>(`
    SELECT
      ARRAY(
        SELECT AS STRUCT event_external_id, event_name, event_date, mapping_status,
          yoga_payment_count, CAST(yoga_gross_amount AS STRING) yoga_gross_amount,
          courtesy_payment_count, CAST(courtesy_gross_amount AS STRING) courtesy_gross_amount,
          approved_payment_count, CAST(approved_gross_amount AS STRING) approved_gross_amount
        FROM \`${DATASET}.donations_by_event\`
        WHERE currency = @currency
        ORDER BY IF(mapping_status = 'mapped', 0, 1), event_date DESC, event_external_id, mapping_status
      ) AS events,
      (
        SELECT AS STRUCT COUNT(*) payment_count,
          MIN(created_at) first_payment_at, MAX(created_at) last_payment_at,
          COUNTIF(mapping_status != 'mapped') unmapped_count,
          COUNTIF(status = 'approved' AND mapping_reason = 'historical_candidate_pending_review') pending_review_count,
          CAST(COALESCE(SUM(IF(status = 'approved' AND mapping_reason = 'historical_candidate_pending_review', gross_amount, 0)), 0) AS STRING) pending_review_amount,
          COUNTIF(status = 'refunded') refunded_count,
          CAST(COALESCE(SUM(refunded_amount), 0) AS STRING) refunded_amount,
          COUNTIF(status = 'charged_back') charged_back_count,
          CAST(COALESCE(SUM(IF(status = 'charged_back', gross_amount, 0)), 0) AS STRING) charged_back_amount
        FROM \`${DATASET}.donation_payments\`
        WHERE live_mode IS TRUE AND currency = @currency
      ) AS coverage,
      (SELECT MAX(collected_at) FROM \`${DATASET}.donation_ingestion_runs\`) AS collected_at
  `, { currency: "CLP" });
  if (!summary) throw new Error("Donation summary is unavailable");

  const events: DonationEvent[] = summary.events.map((row) => ({
    id: row.event_external_id,
    name: row.mapping_status === "mapped" ? row.event_name : "Sin evento",
    date: timestamp(row.event_date), mappingStatus: row.mapping_status,
    yoga: { count: numeric(row.yoga_payment_count), amount: numeric(row.yoga_gross_amount) },
    cortesias: { count: numeric(row.courtesy_payment_count), amount: numeric(row.courtesy_gross_amount) },
    total: { count: numeric(row.approved_payment_count), amount: numeric(row.approved_gross_amount) },
  }));
  const unmappedCount = numeric(summary.coverage.unmapped_count);
  const pagination = donationPage(requestedPage, unmappedCount, UNMAPPED_PAGE_SIZE);
  const unmapped = unmappedCount === 0 ? [] : await query<UnmappedRow>(`
    SELECT collector_id, payment_id, COALESCE(approved_at, created_at) payment_date,
      donation_type, source_app, CAST(gross_amount AS STRING) gross_amount,
      status, mapping_status, mapping_reason, external_reference
    FROM \`${DATASET}.donation_unmapped_payments\`
    WHERE live_mode IS TRUE AND currency = @currency
    ORDER BY payment_date DESC, collector_id, payment_id
    LIMIT @limit OFFSET @offset
  `, { currency: "CLP", limit: UNMAPPED_PAGE_SIZE, offset: pagination.offset });

  return {
    events, totals: buildDonationTotals(events), collectedAt: timestamp(summary.collected_at),
    firstPaymentAt: timestamp(summary.coverage.first_payment_at),
    lastPaymentAt: timestamp(summary.coverage.last_payment_at),
    paymentCount: numeric(summary.coverage.payment_count),
    pendingReview: { count: numeric(summary.coverage.pending_review_count), amount: numeric(summary.coverage.pending_review_amount) },
    refundedCount: numeric(summary.coverage.refunded_count),
    refundedAmount: numeric(summary.coverage.refunded_amount),
    chargedBackCount: numeric(summary.coverage.charged_back_count),
    chargedBackAmount: numeric(summary.coverage.charged_back_amount),
    pagination: { ...pagination, total: unmappedCount },
    unmapped: unmapped.map((row): UnmappedPayment => ({
      collectorId: row.collector_id, id: row.payment_id, date: timestamp(row.payment_date),
      kind: row.donation_type, source: row.source_app, amount: numeric(row.gross_amount),
      status: row.status, mappingStatus: row.mapping_status, reason: row.mapping_reason,
      reference: row.external_reference,
    })),
  };
}

export type DonationDashboard = Awaited<ReturnType<typeof getDonationDashboard>>;

export async function getJardinBoskoProject(): Promise<DonationProject> {
  const rows = await query<{ payment_id: string; payment_date: Timestamp; gross_amount: Numeric }>(`
    SELECT payment_id, COALESCE(approved_at, created_at) payment_date,
      CAST(gross_amount AS STRING) gross_amount
    FROM \`${DATASET}.donation_payments\`
    WHERE live_mode IS TRUE AND currency = @currency AND status = 'approved'
      AND donation_type = 'courtesy' AND external_reference = 'DONATION' AND gross_amount >= 2000
    ORDER BY payment_date, collector_id, payment_id
  `, { currency: "CLP" });
  return buildJardinBoskoProject(rows.map((row) => ({
    id: row.payment_id, date: timestamp(row.payment_date)!, gross: numeric(row.gross_amount),
  })));
}
