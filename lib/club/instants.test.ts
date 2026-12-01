import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { sourceInstant } from "./instants";

test("legacy naive source instants remain UTC across host timezones and DST", () => {
  const code = `const { sourceInstant } = require('./lib/club/instants.ts'); const { localDay } = require('./lib/club/filters.ts');
    const values=['2026-11-01T02:00:00','2026-09-06T03:30:00','2026-04-05T03:30:00','2026-11-01T00:00:00-03:00'];
    console.log(JSON.stringify(values.map(v=>[sourceInstant(v),localDay(sourceInstant(v))])));`;
  const results = ["UTC", "America/Santiago"].map(TZ => JSON.parse(execFileSync(process.execPath, ["--import", "tsx", "-e", code], { env: { ...process.env, TZ }, encoding: "utf8" })));
  assert.deepEqual(results[0], results[1]);
  assert.deepEqual(results[0], [
    ["2026-11-01T02:00:00.000Z", "2026-10-31"], ["2026-09-06T03:30:00.000Z", "2026-09-05"],
    ["2026-04-05T03:30:00.000Z", "2026-04-04"], ["2026-11-01T03:00:00.000Z", "2026-11-01"],
  ]);
});
test("BQ timestamp wrappers and explicit offsets normalize; malformed dates reject", () => {
  assert.equal(sourceInstant({ value: "2026-11-01T01:00:00-03:00" }), "2026-11-01T04:00:00.000Z");
  for (const value of [null, {}, "yesterday", "2026-11-01"]) assert.throws(() => sourceInstant(value));
});
