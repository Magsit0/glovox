import assert from "node:assert/strict";
import test from "node:test";
import { buildDonationTotals, buildJardinBoskoProject, donationPage, donationDataIsStale, type DonationEvent } from "./report";

test("daily ingestion freshness becomes stale after 36 hours or missing coverage", () => {
  const now = Date.parse("2026-12-03T00:00:00Z");
  assert.equal(donationDataIsStale("2026-12-02T09:45:00Z", now), false);
  assert.equal(donationDataIsStale("2026-12-01T09:45:00Z", now), true);
  assert.equal(donationDataIsStale(null, now), true);
});

test("unmapped and conflicting payments stay in the approved total without invented subtypes", () => {
  const rows: DonationEvent[] = [
    { id: "GLO1", name: "Event", date: null, mappingStatus: "mapped", yoga: { count: 2, amount: 6000 }, cortesias: { count: 1, amount: 2000 }, total: { count: 3, amount: 8000 } },
    { id: null, name: "Sin evento", date: null, mappingStatus: "unmapped", yoga: { count: 1, amount: 3000 }, cortesias: { count: 2, amount: 5000 }, total: { count: 3, amount: 8000 } },
    { id: null, name: "Sin evento", date: null, mappingStatus: "conflict", yoga: { count: 0, amount: 0 }, cortesias: { count: 0, amount: 0 }, total: { count: 1, amount: 2000 } },
  ];
  assert.deepEqual(buildDonationTotals(rows), {
    yoga: { count: 3, amount: 9000 }, cortesias: { count: 3, amount: 7000 },
    total: { count: 7, amount: 18000 }, unmapped: { count: 4, amount: 10000 },
  });
  assert.deepEqual(buildDonationTotals([]).total, { count: 0, amount: 0 });
});

test("pagination bounds malformed, repeated, negative, huge and empty inputs", () => {
  for (const value of [undefined, "-1", "1.5", "1; DROP TABLE x", ["2", "3"], "999999999999999999999"]) {
    assert.deepEqual(donationPage(value, 3494, 50), { page: 1, pages: 70, offset: 0 });
  }
  assert.deepEqual(donationPage("71", 3494, 50), { page: 70, pages: 70, offset: 3450 });
  assert.deepEqual(donationPage("2", 3494, 50), { page: 2, pages: 70, offset: 50 });
  assert.deepEqual(donationPage("2", 0, 50), { page: 1, pages: 1, offset: 0 });
});

test("Bosko retains the historical gross threshold and estimated per-payment rounding", () => {
  const project = buildJardinBoskoProject([
    { id: "1", date: "2026-01-01T00:00:00Z", gross: 2000 },
    { id: "2", date: "2026-01-02T00:00:00Z", gross: 4000000 },
    { id: "3", date: "2026-01-03T00:00:00Z", gross: 5000 },
  ]);
  assert.equal(project.allocatedCount, 2);
  assert.equal(project.allocatedGross, 4002000);
  assert.equal(project.payments[0].fee, 64);
  assert.equal(project.payments[0].net, 1936);
  assert.equal(project.allocatedNet, 3874336);
  assert.equal(buildJardinBoskoProject([]).allocatedNet, 0);
});
