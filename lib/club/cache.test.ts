import test from "node:test";
import assert from "node:assert/strict";
import { createSourceCache } from "./cache";

function harness() {
  let time = 1000;
  const errors: string[] = [];
  const cache = createSourceCache<string>({ ttlMs: 60, retryMs: 30, now: () => time, onError: code => errors.push(code) });
  return { cache, errors, advance: (ms: number) => { time += ms; } };
}
test("warm failure serves stale data, backs off, and recovers", async () => {
  const h = harness(); let calls = 0;
  const load = async () => { calls++; if (calls === 2) throw Error("secret://must-not-log"); return `v${calls}`; };
  assert.deepEqual(await h.cache("a", load), { value: "v1", sourceError: false });
  h.advance(61);
  assert.deepEqual(await h.cache("a", load), { value: "v1", sourceError: true });
  assert.deepEqual(await h.cache("a", load), { value: "v1", sourceError: true });
  assert.equal(calls, 2); assert.deepEqual(h.errors, ["Error"]);
  h.advance(30);
  assert.deepEqual(await h.cache("a", load), { value: "v3", sourceError: false });
});
test("cold synchronous and asynchronous failures clear pending and retry after backoff", async () => {
  for (const sync of [true, false]) {
    const h = harness(); let calls = 0;
    const load = () => { calls++; if (calls === 1) { if (sync) throw Error("private payload"); return Promise.reject(Error("private payload")); } return Promise.resolve("ok"); };
    await assert.rejects(h.cache("a", load), /^Error: Club reporting source is unavailable$/);
    await assert.rejects(h.cache("a", load)); assert.equal(calls, 1);
    h.advance(30); assert.equal((await h.cache("a", load)).value, "ok");
  }
});
test("concurrent reads share work and a previous key cannot overwrite the current cache", async () => {
  const h = harness(); let resolve!: (value: string) => void; let calls = 0;
  const load = () => { calls++; return new Promise<string>(r => { resolve = r; }); };
  const a1 = h.cache("a", load), a2 = h.cache("a", load);
  await Promise.resolve(); assert.equal(calls, 1);
  assert.equal((await h.cache("b", async () => "B")).value, "B");
  resolve("A"); assert.deepEqual(await a1, await a2);
  assert.equal((await h.cache("b", async () => "wrong")).value, "B");
});
test("custom exception names cannot disclose credentials in diagnostics", async () => {
  const h = harness(); const error = Error("private"); error.name = "secret://credential";
  await assert.rejects(h.cache("a", () => Promise.reject(error)));
  assert.deepEqual(h.errors, ["UnknownError"]);
});
