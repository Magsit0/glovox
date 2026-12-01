import test from "node:test";
import assert from "node:assert/strict";
import type { BigQuery } from "@google-cloud/bigquery";
import { readClubWarehouse, warehouseConfig } from "./warehouse";
import { buildReport } from "./model";
import { parseFilters } from "./filters";
const at = "2026-12-01T20:00:00Z";
function mock({ missingFlags = false, incomplete = false, missingRun = false, feedOnly = false } = {}) {
  const calls: { query: string; params?: Record<string, unknown> }[] = [];
  const payloads = {
    members: [{ id: "m", legacy_id: 1, name: "Member", surname: "Test", instagram: null, country: "CL", created_at: at, source_updated_at: at, profile_completed_at: null, deleted_at: null, ...(missingFlags ? {} : { synthetic: false, excluded_from_membership: false }) }],
    referral_codes: [{ code: "FF1", member_id: "m", kind: "legacy" }],
    events: [{ id: "e", external_id: "E1", slug: "event", name: "Event", country: "CL", event_date: at, created_at: at, active: true, cancelled_at: null }],
  };
  const client = {
    query: async (q: { query: string; params?: Record<string, unknown> }) => {
      calls.push(q);
      if (q.query.includes('._runs`')) return [missingRun ? [] : [{ run_id: "published-run", extracted_at: { value: at }, counts: JSON.stringify({ members: 1, referral_codes: 1, events: 1 }) }]];
      for (const key of ["members", "referral_codes", "events"] as const) if (q.query.includes(`._${key}\``)) return [incomplete && key === "events" ? [] : payloads[key].map(payload => ({ payload: JSON.stringify(payload) }))];
      if (q.query.includes("categoriaEvento")) return [[{ externalId: "E1", countries: ["BR"] }, { externalId: "E2", countries: ["PE"] }]];
      return [[{ day: "2026-11-10", externalId: feedOnly ? "E2" : "E1", eventName: "Event", code: "FF1", tickets: 3, amount: 3000, refunds: 1, refundedAmount: 1000, missingAmounts: 0, lastSaleAt: "2026-11-10T12:00:00Z" }]];
    },
    dataset: () => ({ table: () => ({ getMetadata: async () => [{ location: "US", lastModifiedTime: String(Date.parse(at)) }] }) }),
  } as unknown as BigQuery;
  return { client, calls };
}
test("warehouse pins all dimensions and leaves unconnected ledgers unavailable", async () => {
  const { client, calls } = mock();
  const d = await readClubWarehouse(client, warehouseConfig("project"));
  assert.equal(d.runId, "published-run");
  assert.equal(d.sales[0].tickets, 3); assert.equal(d.sales[0].refunds, 1);
  assert.equal(d.events[0].country, "BR");
  assert.deepEqual(d.sources, { members: true, sales: true, payments: false, benefits: false });
  const dimensions = calls.filter(c => c.query.includes("SELECT payload"));
  assert.equal(dimensions.length, 3);
  assert.ok(dimensions.every(c => c.params?.runId === "published-run"));
  assert.ok(calls.every(c => !c.query.includes("club_reporting")));
});
test("identical ticket versions produce stable query parameters for BigQuery result caching", async () => {
  const { client, calls } = mock();
  await readClubWarehouse(client, warehouseConfig("project"));
  await readClubWarehouse(client, warehouseConfig("project"));
  const sales = calls.filter(c => c.query.includes("FROM `project.glovox.tickets`"));
  assert.equal(sales.length, 2); assert.deepEqual(sales[0], sales[1]);
  assert.equal((sales[0].params!.cutoff as Date).toISOString(), new Date(at).toISOString());
});
test("warehouse wires catalog-only feed events through to restricted reports", async () => {
  const data = await readClubWarehouse(mock({ feedOnly: true }).client, warehouseConfig("project"));
  assert.equal(data.events.some(event => event.externalId === "E2"), false);
  assert.equal(data.eventCountries?.E2, "PE");
  const report = buildReport(data, parseFilters({ period: "previous" }, "PE", new Date(at)), "bigquery");
  assert.equal(report.summary.tickets, 3); assert.deepEqual(report.summary.money, { PEN: 3000 });
  assert.deepEqual(report.options.events.map(event => event.value), ["E2"]);
});
test("warehouse rejects incomplete manifests and missing eligibility instead of showing false totals", async () => {
  for (const options of [{ incomplete: true }, { missingFlags: true }, { missingRun: true }]) {
    await assert.rejects(readClubWarehouse(mock(options).client, warehouseConfig("project")));
  }
});
test("warehouse identifiers cannot contain SQL and the daily dataset is the default", () => {
  assert.deepEqual(warehouseConfig("root-emissary-313321"), { project: "root-emissary-313321", dataset: "club_core" });
  assert.throws(() => warehouseConfig("project", "dataset`; SELECT 1"));
  assert.throws(() => warehouseConfig(undefined));
});
