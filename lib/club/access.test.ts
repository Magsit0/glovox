import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as filters from "./filters";
import * as model from "./model";
import * as csv from "./csv";
import * as permissions from "../permissions";
import { fixture, member, sale } from "./testing";
import type { DashboardPermissions } from "../permissions";
import type { SearchParams, ClubReport } from "./types";

type Session = { user: { permissions: DashboardPermissions; country: string | null } } | null;
// Execute the actual report and route modules; only framework/session/source I/O
// are substituted. No test hooks or authentication bypass enter application code.
function loadModule(file: string, modules: Record<string, unknown>) {
  const exports: Record<string, unknown> = {};
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, URL, Response, require: (name: string) => {
    if (!(name in modules)) throw new Error(`Unexpected test import ${name}`);
    return modules[name];
  } });
  return exports;
}
function harness(initial: Session) {
  let session = initial, reads = 0; const data = fixture();
  const report = loadModule("lib/club/report.ts", {
    "server-only": {}, "next/navigation": { redirect: (url: string) => { throw new Error(`redirect:${url}`); } },
    "@/lib/auth": { auth: async () => session }, "@/lib/permissions": permissions,
    "./filters": filters, "./model": model,
    "./source": { loadClubSnapshot: async () => { reads++; return { data, source: "bigquery", sourceError: false }; } },
  }) as { getClubReport: (params: SearchParams, event?: string, paginate?: boolean) => Promise<ClubReport> };
  const route = loadModule("app/club/export/route.ts", { "@/lib/club/report": report, "@/lib/club/csv": csv }) as { GET: (request: Request) => Promise<Response> };
  return { ...report, ...route, data, reads: () => reads, setSession: (value: Session) => { session = value; } };
}
const params = { period: "custom", from: "2026-11-01", to: "2026-11-30" };
const query = new URLSearchParams(params).toString();
test("anonymous, denied, and revoked viewers cannot read the source or export", async () => {
  for (const session of [null, { user: { permissions: [] as string[], country: null } }]) {
    const h = harness(session);
    await assert.rejects(h.getClubReport(params), /redirect:/);
    await assert.rejects(h.GET(new Request(`https://example.invalid/club/export?${query}`)), /redirect:/);
    assert.equal(h.reads(), 0);
  }
  const h = harness({ user: { permissions: ["/club"], country: null } });
  await h.getClubReport(params); h.setSession({ user: { permissions: [], country: null } });
  await assert.rejects(h.GET(new Request(`https://example.invalid/club/export?${query}`)), /unauthorized/);
  assert.equal(h.reads(), 1);
});
test("forged country filters and event detail stay inside the session in page and CSV", async () => {
  const h = harness({ user: { permissions: ["/club"], country: "PE" } });
  const page = await h.getClubReport({ ...params, country: ["CL", "PE"] });
  assert.equal(page.summary.tickets, 1); assert.deepEqual(page.options.countries, ["PE"]);
  const outside = await h.getClubReport(params, "GLO1"); assert.equal(outside.summary.tickets, 0); assert.equal(outside.events.length, 0);
  const response = await h.GET(new Request(`https://example.invalid/club/export?${query}&country=CL&country=PE`));
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(Buffer.from(await response.arrayBuffer()).toString("utf8"), csv.sellerCsv(page));
});
test("CSV exports every matching seller and repeated parameters match the page", async () => {
  const h = harness({ user: { permissions: "all", country: null } });
  for (let i = 0; i < 30; i++) { h.data.members.push(member(`extra-${i}`)); h.data.codes.push({ code: `FFX${i}`, memberId: `extra-${i}`, kind: "current" }); h.data.sales.push(sale(`FFX${i}`, i + 1)); }
  const page = await h.getClubReport({ ...params, country: ["CL", "PE"] }); assert.equal(page.sellers.length, 25);
  const all = await h.getClubReport({ ...params, country: ["CL", "PE"] }, undefined, false); assert.equal(all.sellers.length, 32);
  const response = await h.GET(new Request(`https://example.invalid/club/export?${query}&country=CL&country=PE&page=2`));
  assert.equal(Buffer.from(await response.arrayBuffer()).toString("utf8"), csv.sellerCsv(all));
});
test("legacy country SQL constrains events with the shared authority using bound parameters", async () => {
  const calls: { sql: string; params?: Record<string, unknown> }[] = [];
  const exports: Record<string, unknown> = {};
  const code = ts.transpileModule(fs.readFileSync("lib/queries/comunidad.ts", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(code, { exports, process: { env: { BIGQUERY_PROJECT_ID: "synthetic" } }, require: () => ({ query: async (sql: string, params?: Record<string, unknown>) => { calls.push({ sql, params }); return []; } }) });
  const queryLegacy = exports.getMonthlyEarningsByCountry as (country?: string) => Promise<unknown>;
  await queryLegacy("PE"); await queryLegacy();
  assert.ok(calls[0].sql.includes("categoriaEvento")); assert.ok(calls[0].sql.includes("= @lockedCountry"));
  assert.deepEqual(calls[0].params?.lockedCountry, "PE"); assert.equal(calls[1].params, undefined);
});
