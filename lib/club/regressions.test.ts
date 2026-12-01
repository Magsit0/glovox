import test from "node:test";
import assert from "node:assert/strict";
import { applyEventCountries } from "./countries";
import { buildReport } from "./model";
import { parseFilters } from "./filters";
import { csvCell, csvParams, sellerCsv } from "./csv";
import { loadLegacyEarnings } from "./legacy-earnings";
import { fixture, filters, member } from "./testing";
import type { CountryMonthlyRow } from "../queries/comunidad";

test("central event country overrides operational defaults before access and currency", () => {
  const d = fixture();
  d.events = applyEventCountries(d.events, [{ externalId: "GLO1", countries: [" br "] }, { externalId: "777904", countries: ["PE"] }]);
  const cl = buildReport(d, filters({ lockedCountry: "CL" }), "bigquery");
  assert.equal(cl.summary.tickets, 0); assert.deepEqual(cl.options.events, []);
  const br = buildReport(d, filters({ lockedCountry: "BR", countries: ["CL"] }), "bigquery");
  // Both restrictions apply: a forged CL filter cannot bypass the BR session.
  assert.equal(br.summary.tickets, 0);
  const allowed = buildReport(d, filters({ lockedCountry: "BR" }), "bigquery");
  assert.equal(allowed.summary.tickets, 9); assert.deepEqual(allowed.summary.money, { BRL: 9000 });
  assert.deepEqual(allowed.options.countries, ["BR"]);
});
test("missing or ambiguous catalog country stays unknown and invisible to restricted viewers", () => {
  const d = fixture();
  d.events = applyEventCountries(d.events, [{ externalId: "GLO1", countries: ["CL"] }, { externalId: "GLO1", countries: ["PE"] }]);
  assert.ok(d.events.every(e => e.country === null));
  assert.equal(buildReport(d, filters({ lockedCountry: "CL" }), "bigquery").summary.tickets, 0);
  const r = buildReport(d, filters(), "bigquery");
  assert.equal(r.summary.unclassifiedTickets, 10); assert.deepEqual(r.summary.money, { UNKNOWN: 9030 });
});
test("member-country choices survive empty sales periods without exposing outside populations", () => {
  const d = fixture(); d.sales = [];
  d.members.push(member("hidden", { country: "BR", excludedFromMembership: true }), member("deleted", { country: "AR", deletedAt: "2026-11-01T12:00:00Z" }));
  const r = buildReport(d, filters(), "bigquery");
  assert.deepEqual(r.options.memberCountries, ["CL", "PE"]);
  assert.equal(buildReport(d, filters({ memberCountries: ["PE"] }), "bigquery").summary.registered, 1);
  assert.deepEqual(buildReport(d, filters({ lockedCountry: "CL" }), "bigquery").options.memberCountries, ["CL"]);
});
test("cross-country sellers remain visible only through their authorized events", () => {
  const d = fixture(); d.members[0].country = "BR";
  const r = buildReport(d, filters({ lockedCountry: "CL" }), "bigquery");
  assert.equal(r.sellers[0].id, "a"); assert.equal(r.summary.registered, 0);
  assert.deepEqual(r.options.memberCountries, ["BR", "UNKNOWN"]);
});
test("CSV repeated and comma-separated filter values match page semantics", () => {
  const now = new Date("2026-12-01T15:00:00Z");
  const params = csvParams(new URLSearchParams("country=CL&country=PE,BR&event=GLO1&event=777904"));
  const parsed = parseFilters(params, null, now);
  assert.deepEqual(parsed.countries, ["CL", "PE", "BR"]); assert.deepEqual(parsed.events, ["GLO1", "777904"]);
  assert.deepEqual(parsed, parseFilters({ country: ["CL", "PE,BR"], event: ["GLO1", "777904"] }, null, now));
});
test("CSV escapes formulas, quotes, line breaks, deleted status and unclassified amounts", () => {
  for (const input of ["=1+1", " +1", "@SUM(A1)", "-1", "\tname", "\nname"]) assert.ok(csvCell(input).startsWith('"\''));
  assert.equal(csvCell('a,"b"\nc'), '"a,""b""\nc"');
  const d = fixture(); d.events = []; d.members[0].deletedAt = "2026-11-01T12:00:00Z";
  const csv = sellerCsv(buildReport(d, filters(), "bigquery", false, false));
  assert.ok(csv.startsWith("\uFEFF")); assert.ok(csv.includes("Dada de baja")); assert.ok(csv.includes('"7000"'));
  assert.ok(csv.includes("Monto sin moneda identificada (no comparable)"));
});
test("legacy earnings keep existing unrestricted data and do not fetch unscoped payments for country viewers", async () => {
  const rows: CountryMonthlyRow[] = [{ month: "2026-11", country: "chile", tickets: 2, revenue: 100 }, { month: "2026-11", country: "peru", tickets: 3, revenue: 200 }];
  let calls = 0; const countries: (string | null)[] = [];
  const deps = { sales: async (country: string | null) => { countries.push(country); return rows; }, payments: async () => { calls++; return [{ month: "2026-11", amount: 9, count: 1 }]; } };
  const all = await loadLegacyEarnings(null, deps);
  assert.deepEqual(all.data, rows); assert.equal(all.mpData.length, 1);
  for (const country of ["CL", "PE", "BR"]) {
    const r = await loadLegacyEarnings(country, deps);
    assert.equal(r.mpAvailable, false); assert.deepEqual(r.mpData, []);
    assert.ok(r.data.every(row => row.country === (country === "CL" ? "chile" : country === "PE" ? "peru" : null)));
  }
  assert.equal(calls, 1); assert.deepEqual(countries, [null, "CL", "PE", "BR"]);
});

test("catalogued feed events without Club metadata keep their country, currency and access", () => {
  const d = fixture(); d.events = []; d.eventCountries = { GLO1: "CL", "777904": "PE" };
  const pe = buildReport(d, filters({ lockedCountry: "PE" }), "bigquery");
  assert.equal(pe.summary.tickets, 1); assert.deepEqual(pe.summary.money, { PEN: 30 });
  assert.equal(pe.summary.unclassifiedTickets, 0); assert.equal(pe.events[0].date, null);
  assert.equal(pe.events[0].country, "PE"); assert.deepEqual(pe.options.events.map(e => e.value), ["777904"]);
  const unknown = buildReport({ ...d, eventCountries: {} }, filters({ lockedCountry: "PE" }), "bigquery");
  assert.equal(unknown.summary.tickets, 0);
});
test("legacy country URLs preserve their meaning without widening access", () => {
  assert.deepEqual(parseFilters({ country: ["chile", "peru"] }, null).countries, ["CL", "PE"]);
  assert.deepEqual(parseFilters({ country: "all" }, null).countries, []);
  assert.deepEqual(parseFilters({ country: "chile" }, "PE").countries, ["PE"]);
  for (const country of ["constructor", "toString", "valueOf", "__proto__"]) {
    const parsed = parseFilters({ country }, null);
    assert.deepEqual(parsed.countries, [country]);
    assert.ok(parsed.countries.every(value => typeof value === "string"));
  }
});
test("hourly ticket freshness is independent of the daily dimension threshold", () => {
  const d = fixture(); d.extractedAt = new Date(Date.now() - 5 * 3600000).toISOString(); d.ticketTableModifiedAt = new Date().toISOString();
  assert.equal(buildReport(d, filters(), "bigquery").stale, false);
  d.ticketTableModifiedAt = new Date(Date.now() - 4 * 3600000).toISOString();
  assert.equal(buildReport(d, filters(), "bigquery").stale, true);
});
