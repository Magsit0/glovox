import test from "node:test";
import assert from "node:assert/strict";
import { buildReport, validateSnapshot } from "./model";
import { dayStart, localDay, parseFilters, previousWindow } from "./filters";

import { fixture, filters, member, sale } from "./testing";

test("legacy and opaque aliases collapse to one owner; unknown attribution and currencies survive", () => {
  const data = fixture(); validateSnapshot(data);
  const r = buildReport(data, filters(), "local");
  assert.equal(r.sellers.length, 2); assert.equal(r.sellers[0].tickets, 7);
  assert.deepEqual(r.sellers[0].codes, ["FF1", "FFABCDEFGH"]);
  assert.equal(r.summary.tickets, 10); assert.equal(r.summary.attributed, 8); assert.equal(r.summary.unresolved, 2);
  assert.equal(r.summary.attributed + r.summary.unresolved, r.summary.tickets);
  assert.deepEqual(r.summary.money, { CLP: 9000, PEN: 30 }); assert.equal(r.summary.allTickets, 20);
});
test("conflicting aliases and duplicate event keys block publication", () => {
  const a = fixture(); a.codes.push({ code: " ff1 ", memberId: "b", kind: "current" });
  assert.throws(() => validateSnapshot(a), /conflicting/);
  const b = fixture(); b.events[1].externalId = "GLO1";
  assert.throws(() => validateSnapshot(b), /external event/);
  const c = fixture(); c.sources.sales = false;
  assert.throws(() => validateSnapshot(c), /incomplete/);
});
test("access scope filters sales, denominators, dimensions and option labels before response", () => {
  const r = buildReport(fixture(), filters({ lockedCountry: "PE", countries: ["CL", "PE"] }), "local");
  assert.equal(r.summary.tickets, 1); assert.equal(r.summary.allTickets, 1);
  assert.equal(r.summary.registered, 1); assert.equal(r.sellers.length, 1);
  assert.deepEqual(r.options.events.map(e => e.value), ["777904"]);
  assert.deepEqual(r.summary.money, { PEN: 30 });
  const forged = parseFilters({ country: "CL" }, "PE"); assert.deepEqual(forged.countries, ["PE"]);
});
test("soft-deleted accounts retain attribution but do not inflate current membership", () => {
  const data = fixture(); data.members[0].deletedAt = "2026-11-20T12:00:00.000Z";
  const r = buildReport(data, filters(), "local");
  assert.equal(r.summary.registered, 1); assert.equal(r.summary.attributed, 8); assert.equal(r.sellers[0].deleted, true);
});
test("ranking sorts the full population before pagination and exposes ticket ranks on other sorts", () => {
  const d = fixture();
  for (let i = 0; i < 30; i++) { d.members.push(member(`m${i}`)); d.codes.push({ code: `FFX${i}`, memberId: `m${i}`, kind: "current" }); d.sales.push(sale(`FFX${i}`, i + 10, { amount: 1 })); }
  const r = buildReport(d, filters(), "local");
  assert.equal(r.sellers.length, 25); assert.equal(r.sellers[0].id, "m29"); assert.equal(r.sellerCount, 32);
  const sorted = buildReport(d, filters({ sort: "amount", currency: "CLP" }), "local");
  assert.equal(sorted.sellers[0].id, "a"); assert.equal(sorted.sellers[0].rank, 31);
  const exported = buildReport(d, filters(), "local", false, false); assert.equal(exported.sellers.length, 32);
});
test("first-sale and dormant flags look behind the selected period", () => {
  const d = fixture(); d.sales.push(sale("FF1", 1, { day: "2026-04-01", lastSaleAt: "2026-04-01T12:00:00.000Z" }));
  assert.equal(buildReport(d, filters(), "local").firstSellers, 1);
  d.sales = d.sales.filter(s => s.code !== "FF2");
  d.sales.push(sale("FF2", 1, { externalId: "777904", day: "2026-07-01", lastSaleAt: "2026-07-01T12:00:00.000Z" }));
  const r = buildReport(d, filters({ segment: "dormant" }), "local");
  assert.equal(r.dormantSellers, 1); assert.equal(r.sellers[0].id, "b"); assert.equal(r.sellers[0].tickets, 0);
});
test("PRIME counts linked covered members once, normalizes annual fees and separates cash", () => {
  const d = fixture();
  d.charges = [{ id: "1", memberId: "a", payerKey: "a", at: "2026-11-01T12:00:00.000Z", amount: 3990, currency: "CLP", cadence: "MONTHLY", inferredCadence: false }, { id: "2", memberId: "a", payerKey: "a", at: "2026-11-15T12:00:00.000Z", amount: 36000, currency: "CLP", cadence: "YEARLY", inferredCadence: false }, { id: "3", memberId: null, payerKey: "unlinked", at: "2026-11-15T12:00:00.000Z", amount: 1000, currency: "CLP", cadence: "MONTHLY", inferredCadence: true }];
  const r = buildReport(d, filters(), "local");
  assert.equal(r.prime.covered, 1); assert.equal(r.prime.yearly, 1); assert.equal(r.prime.mrr.CLP, 3000);
  assert.equal(r.prime.cash.CLP, 40990); assert.equal(r.prime.unlinked, 1);
});
test("zero-point redemptions count and later returns do not rewrite an earlier cutoff", () => {
  const d = fixture();
  d.redemptions = [{ id: "r", memberId: "a", eventId: "e1", at: "2026-11-10T15:00:00.000Z", benefit: "VIP_SELF", benefitName: "Acceso VIP", status: "REFUNDED", pointsSpent: 0, unlockMethod: "TIER", returnedAt: "2026-12-01T12:00:00.000Z", validatedAt: null }];
  d.points = [{ id: "p", memberId: "a", eventId: "e1", at: "2026-11-10T12:00:00.000Z", delta: 1000, category: "migration_baseline" }];
  const r = buildReport(d, filters(), "local");
  assert.equal(r.benefits.redemptions, 1); assert.equal(r.benefits.returned, 0); assert.equal(r.benefits.issued, 0);
});
test("dates honor Santiago DST and partial-month comparisons", () => {
  assert.equal(localDay("2026-11-01T01:00:00Z"), "2026-10-31");
  assert.equal(dayStart("2026-07-01").toISOString(), "2026-07-01T04:00:00.000Z");
  assert.equal(dayStart("2026-12-01").toISOString(), "2026-12-01T03:00:00.000Z");
  assert.equal(localDay(dayStart("2026-09-06")), "2026-09-06");
  assert.deepEqual(previousWindow(filters({ from: "2026-12-01", to: "2026-12-10", preset: "month" }), "2026-12-08T15:00:00.000Z"), { from: "2026-11-01", to: "2026-11-08" });
  assert.equal(parseFilters({ period: "custom", from: "2026-02-31", to: "2026-03-01" }, null).preset, "year");
  assert.equal(parseFilters({ sort: "amount" }, null).sort, "tickets");
});

test("daily and monthly chart buckets reconcile to the filtered tickets", () => {
  const d = fixture();
  const daily = buildReport(d, filters(), "local");
  assert.equal(daily.months.length, 30);
  assert.equal(daily.months.reduce((sum, row) => sum + row.tickets, 0), daily.summary.tickets);
  assert.equal(daily.comparisonAvailable, false);
  const annual = buildReport(d, filters({ from: "2026-01-01", preset: "year" }), "local");
  assert.equal(annual.months.length, 11);
  assert.ok(annual.months.every(row => row.month.length === 7));
});

test("ties retain ticket rank after search and currency limits benefit scope", () => {
  const d = fixture();
  d.sales.push(sale("FF2", 6, { externalId: "777904", day: "2026-11-11", lastSaleAt: "2026-11-11T12:00:00.000Z" }));
  assert.deepEqual(buildReport(d, filters(), "local").sellers.map(s => s.rank), [1, 1]);
  const searched = buildReport(d, filters({ search: "FFABCDEFGH" }), "local");
  assert.equal(searched.sellers.length, 1); assert.equal(searched.sellers[0].rank, 1);
  d.points = [{ id: "p", memberId: "a", eventId: "e1", at: "2026-11-10T12:00:00.000Z", delta: 10, category: "ticket_sale" }];
  assert.equal(buildReport(d, filters({ currency: "PEN" }), "local").benefits.issued, 0);
});

test("an old ticket feed marks a fresh dimensions snapshot stale", () => {
  const data = fixture();
  data.extractedAt = new Date().toISOString();
  data.ticketTableModifiedAt = new Date(Date.now() - 48 * 3600000).toISOString();
  assert.equal(buildReport(data, filters(), "bigquery").stale, true);
  data.ticketTableModifiedAt = data.extractedAt;
  const report = buildReport(data, filters(), "bigquery");
  assert.equal(report.stale, false);
  assert.equal(report.ticketTableModifiedAt, data.ticketTableModifiedAt);
});
