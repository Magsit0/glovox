import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { createElement, type ComponentType } from "react";
import * as jsx from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";
import { filterQuery } from "./filters";
import type { Money } from "./types";

test("actual Amounts rendering distinguishes zero, known money and missing currency", () => {
  const exports: Record<string, unknown> = {};
  const code = ts.transpileModule(fs.readFileSync("components/club/Report.tsx", "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  const modules: Record<string, unknown> = { "react/jsx-runtime": jsx, "next/link": {}, "lucide-react": {}, "@/lib/club/filters": { filterQuery }, "./Filters": {}, "./Evolution": {}, "./theme.module.css": { default: {} } };
  vm.runInNewContext(code, { exports, require: (name: string) => { if (!(name in modules)) throw Error(name); return modules[name]; } });
  const Amounts = exports.Amounts as ComponentType<{ money: Money; empty: string }>;
  const render = (money: Money) => renderToStaticMarkup(createElement(Amounts, { money, empty: "0" }));
  assert.equal(render({}), "0"); assert.ok(render({ UNKNOWN: 100 }).includes("Sin moneda identificada"));
  assert.ok(!render({ UNKNOWN: 100 }).includes("100"));
  assert.ok(render({ CLP: 100, UNKNOWN: 200 }).includes("CLP"));
  assert.ok(render({ CLP: 100, UNKNOWN: 200 }).includes("Sin moneda identificada"));
});
