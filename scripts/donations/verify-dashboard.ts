// Read-only integration check using the application's BigQuery reader credential.
import assert from "node:assert/strict";
import { query } from "../../lib/bigquery";
import { getDonationDashboard, getJardinBoskoProject } from "../../lib/queries/donations";

async function main() {
  const [dashboard, second, last, project, truth] = await Promise.all([
    getDonationDashboard(), getDonationDashboard("2"), getDonationDashboard("999999"),
    getJardinBoskoProject(),
    query<{ kind: string; status: string; mapping: string; count: number; amount: string }>(`
      SELECT donation_type kind, status, mapping_status mapping, COUNT(*) count,
        CAST(SUM(gross_amount) AS STRING) amount
      FROM \`root-emissary-313321.comunidadGlovox.donation_payments\`
      WHERE live_mode IS TRUE AND currency = 'CLP'
      GROUP BY kind, status, mapping
    `),
  ]);
  const sum = (predicate: (row: typeof truth[number]) => boolean) => truth.filter(predicate)
    .reduce((total, row) => ({ count: total.count + Number(row.count), amount: total.amount + Number(row.amount) }), { count: 0, amount: 0 });
  assert.deepEqual(dashboard.totals.total, sum((row) => row.status === "approved"));
  assert.deepEqual(dashboard.totals.yoga, sum((row) => row.status === "approved" && row.kind === "yoga"));
  assert.deepEqual(dashboard.totals.cortesias, sum((row) => row.status === "approved" && row.kind === "courtesy"));
  assert.deepEqual(dashboard.totals.unmapped, sum((row) => row.status === "approved" && row.mapping !== "mapped"));
  assert.equal(dashboard.pagination.total, sum((row) => row.mapping !== "mapped").count);
  assert.equal(dashboard.paymentCount, sum(() => true).count);
  assert.equal(last.pagination.page, last.pagination.pages);
  assert.equal(last.unmapped.length, last.pagination.total - last.pagination.offset);
  if (dashboard.pagination.pages > 1) {
    const firstIds = new Set(dashboard.unmapped.map((row) => `${row.collectorId}:${row.id}`));
    assert.equal(second.unmapped.some((row) => firstIds.has(`${row.collectorId}:${row.id}`)), false);
  }
  assert.equal(project.allocatedGross, project.payments.reduce((total, row) => total + row.gross, 0));
  assert.ok(dashboard.collectedAt);
  console.log(JSON.stringify({
    result: "passed", totals: dashboard.totals,
    mappedEvents: dashboard.events.filter((row) => row.mappingStatus === "mapped").length,
    pendingHistoricalReview: dashboard.pendingReview,
    unmappedRecords: dashboard.pagination.total, pages: dashboard.pagination.pages,
    firstPageRows: dashboard.unmapped.length, lastPageRows: last.unmapped.length,
    collectedAt: dashboard.collectedAt, boskoPayments: project.allocatedCount,
  }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof assert.AssertionError ? error.message : "Donation dashboard integration check failed");
  process.exitCode = 1;
});
