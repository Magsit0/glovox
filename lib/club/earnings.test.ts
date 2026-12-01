import test from "node:test";
import assert from "node:assert/strict";
import { earningsCsv, earningsMonths, earningsTotals, earningsYear, monthlyPenToClp, parseBcrpDaily, type DailyFx } from "./earnings";
import { parseFilters } from "./filters";
import { scopeLegacyEarnings } from "./legacy-earnings";
import type { CountryMonthlyRow } from "../queries/comunidad";

const day = (day: string, unitsPerUsd: number): DailyFx => ({ day, unitsPerUsd });
const sales: CountryMonthlyRow[] = [
  { month: "2026-01", country: "chile", revenue: 1000, tickets: 2 },
  { month: "2026-01", country: "peru", revenue: 10, tickets: 1 },
  { month: "2026-02", country: "peru", revenue: 20, tickets: 2 },
  { month: "2025-12", country: "peru", revenue: 99, tickets: 9 },
];
const rates = [{ month: "2026-01", rate: 250, days: 20, through: "2026-01-30" }, { month: "2026-02", rate: 260, days: 19, through: "2026-02-27" }];

test("Club defaults to Santiago year to date while explicit month and previous links still work", () => {
  const now = new Date("2026-12-01T15:00:00Z");
  for (const params of [{}, { period: "unknown" }, { period: "custom", from: "bad", to: "bad" }]) {
    const f = parseFilters(params, null, now);
    assert.equal(f.preset, "year"); assert.equal(f.from, "2026-01-01"); assert.equal(f.to, "2026-12-01");
  }
  assert.equal(parseFilters({ period: "month" }, null, now).from, "2026-12-01");
  assert.equal(parseFilters({ period: "previous" }, null, now).from, "2026-11-01");
  assert.equal(parseFilters({}, null, new Date("2027-01-01T02:00:00Z")).from, "2026-01-01");
});
test("annual earnings defaults and bounds cannot select unavailable or future years", () => {
  for (const value of [undefined, "2027", "2024", "x", "2025.5"]) assert.equal(earningsYear(value, "2026-06-01"), 2026);
  assert.equal(earningsYear("2025", "2026-06-01"), 2025);
  assert.equal(earningsYear(["2025", "2026"], "2026-06-01"), 2025);
});
test("BCRP parsing excludes unpublished, invalid and nonpositive observations", () => {
  const rows = parseBcrpDaily({ periods: [
    { name: "02.Jan.26", values: ["3.5"] }, { name: "03.Jan.26", values: ["n.d."] },
    { name: "31.Feb.26", values: ["3.5"] }, { name: "04.Jan.26", values: ["0"] },
    { name: "05.Jan.26", values: ["Infinity"] }, { name: "06.Jan.26", values: ["-1"] }, null,
    { name: "01.Set.26", values: ["3.4"] }, { name: "07.Jan.26", values: [true] },
  ] });
  assert.deepEqual(rows, [day("2026-01-02", 3.5), day("2026-09-01", 3.4)]);
  assert.throws(() => parseBcrpDaily({ message: "Unavailable" }));
});
test("monthly FX averages same-day crosses and never borrows a rate from another month", () => {
  const clp = [day("2026-01-02", 1000), day("2026-01-03", 900), day("2026-02-02", 800), day("2026-02-03", 1000)];
  const pen = [day("2026-01-02", 4), day("2026-01-03", 3), day("2026-02-02", 4), day("2026-03-02", 4)];
  assert.deepEqual(monthlyPenToClp(clp, pen, "2026-01-01", "2026-02-28"), [
    { month: "2026-01", rate: 275, days: 2, through: "2026-01-03" },
    { month: "2026-02", rate: 200, days: 1, through: "2026-02-02" },
  ]);
  assert.deepEqual(monthlyPenToClp(clp, pen, "2026-03-01", "2026-03-31"), []);
});
test("conflicting daily rates fail closed and exact duplicates do not change weighting", () => {
  const clp = [day("2026-01-02", 1000), day("2026-01-02", 1001), day("2026-01-03", 900), day("2026-01-03", 900)];
  const pen = [day("2026-01-02", 4), day("2026-01-03", 3)];
  assert.deepEqual(monthlyPenToClp(clp, pen, "2026-01-01", "2026-01-31"), [{ month: "2026-01", rate: 300, days: 1, through: "2026-01-03" }]);
});
test("each month converts its own PEN amount and totals sum those conversions", () => {
  const rows = earningsMonths(sales, [{ month: "2026-01", amount: 100, count: 1 }], rates, 2026, "2026-02-28", true);
  assert.equal(rows.length, 2); assert.equal(rows[0].peruClp, 2500); assert.equal(rows[1].peruClp, 5200);
  assert.deepEqual(earningsTotals(rows), { chile: 1000, peru: 30, peruClp: 7700, memberships: 100, total: 8800 });
});
test("missing FX preserves PEN and makes converted totals unavailable, not zero or partial", () => {
  const rows = earningsMonths(sales, [], rates.slice(0, 1), 2026, "2026-03-01", true);
  assert.equal(rows[1].peru, 20); assert.equal(rows[1].peruClp, null); assert.equal(rows[1].total, null);
  assert.equal(rows[2].peruClp, 0); assert.equal(rows[2].total, 0);
  assert.equal(earningsTotals(rows).peruClp, null); assert.equal(earningsTotals(rows).total, null);
  const csv = earningsCsv(rows);
  assert.ok(csv.includes('"No disponible"')); assert.ok(csv.includes('"2026-02","0","20","No disponible"'));
});
test("country-scoped annual conversion never restores excluded sales or global memberships", () => {
  const rows = earningsMonths(scopeLegacyEarnings(sales, "PE"), [{ month: "2026-01", amount: 999, count: 1 }], rates, 2026, "2026-02-28", false);
  assert.deepEqual(earningsTotals(rows), { chile: 0, peru: 30, peruClp: 7700, memberships: null, total: 7700 });
  assert.ok(earningsCsv(rows).includes('"No disponible","2500"'));
});
test("annual CSV includes every month, precise rate and provenance with original PEN cents", () => {
  const rows = earningsMonths([{ month: "2025-01", country: "peru", revenue: 1.25, tickets: 1 }], [], [{ month: "2025-01", rate: 250.123456, days: 21, through: "2025-01-31" }], 2025, "2026-12-01", true);
  assert.equal(rows.length, 12);
  const csv = earningsCsv(rows);
  assert.equal(csv.split("\r\n").length, 13);
  assert.ok(csv.includes('"1.25","250.123456","21","2025-01-31","312.65"'));
});
test("negative monetary corrections remain numeric in CSV, not spreadsheet text", () => {
  const rows = earningsMonths([{ month: "2026-01", country: "peru", revenue: -1.25, tickets: 1 }], [], rates, 2026, "2026-01-31", true);
  const csv = earningsCsv(rows);
  assert.ok(csv.includes('"-1.25"')); assert.ok(csv.includes('"-312.5"')); assert.ok(!csv.includes("'-"));
});
