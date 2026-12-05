#!/usr/bin/env node
"use strict";
const fs=require("node:fs");
const path=require("node:path");
const assert=require("node:assert/strict");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const page=read("kalkulatorok/netto-brutto-kalkulator.html");
const home=read("index.html");
const fragment=read("fragments/home-redesign-v17-main.inc");
const fullClient=read("js/penzugyi/netto-brutto-shadow.js");
const entrypoint=read("js/penzugyi/netto-brutto.js");
const quickClient=read("js/home-redesign-salary.js");
for(const [label,source,id] of [["Full calculator",page,"salary-tax-rate"],["Homepage",home,"heroSalaryTaxRate"],["Home fragment",fragment,"heroSalaryTaxRate"]]){
 assert.match(source,new RegExp('id="'+id+'"'),label+" missing tax-rate selector");
 assert.match(source,/value="15" selected/);
 assert.match(source,/value="9"/);
}
assert.match(fullClient,/szjaRatePercent: taxYear === 2026 && Number\(fields\["salary-tax-rate"\]\.value/);
assert.match(page,/id="salary-tax-year"/);
assert.match(page,/<option value="2026" selected>2026<\/option>/);
assert.match(page,/<option value="2027">2027<\/option>/);
assert.match(entrypoint,/2027-01-01T00:00:00\+01:00/);
assert.match(fullClient,/data.taxYear !== job\.payload\.taxYear/);
assert.match(fullClient,/confirmedRate !== 9/);
assert.match(quickClient,/szjaRatePercent:selectedRate/);
assert.match(quickClient,/returnedRate!==9/);
assert.match(quickClient,/if\(selectedRate===9\)/);
console.log("Salary 15%/9% selectors, request payload and API-mismatch guard OK.");

const vm = require("node:vm");
const rollover = Date.parse("2026-12-31T23:00:00Z");
function openPage(openedAt) {
  const events = {};
  const elements = new Map();
  const element = (id) => {
    if (!elements.has(id)) elements.set(id, {
      value: id === "salary-tax-year" ? "2026" : ["gross", "net-input", "family-claim-percent"].includes(id) ? "" : id === "mother-benefit" ? "none" : "0",
      validity: { valid: true },
      classList: { remove() {}, add() {} },
      removeAttribute() {},
      setAttribute() {},
      addEventListener(type, cb) { events[id + ":" + type] = cb; },
    });
    return elements.get(id);
  };
  const time = { now: openedAt };
  const window = { setTimeout() {}, clearTimeout() {} };
  const ui = { direction: "gross-to-net" };
  const document = {
    getElementById: element,
    querySelector(selector) { return selector.includes("calc-type") ? { value: ui.direction } : null; },
    querySelectorAll() { return []; },
    createElement() { return {}; },
    head: { appendChild() {} },
  };
  const resultHook = "  window.KBSalaryApi =";
  assert.ok(fullClient.includes(resultHook));
  const code = fullClient.replace(resultHook, "  window.testCurrentJob = currentJob; window.testRenderResult = renderApiResult;\n" + resultHook);
  const context = vm.createContext({ document, window, Date: { parse: Date.parse, now: () => time.now } });
  vm.runInContext(entrypoint, context);
  vm.runInContext(code, context);
  return { element, events, time, ui, window };
}
const before = openPage(rollover - 1);
assert.equal(before.element("salary-tax-year").value, "2026");
before.time.now = rollover;
before.events["salary-tax-year:change"]();
assert.equal(before.element("salary-tax-year").value, "2026", "Leaving the page open must not change its year");
const after = openPage(rollover);
assert.equal(after.element("salary-tax-year").value, "2027");
assert.equal(after.element("salary-rate-scenarios").hidden, true);
after.element("gross").value = "600000";
after.element("salary-tax-rate").value = "9";
assert.equal(after.window.testCurrentJob().payload.szjaRatePercent, 15);
after.element("salary-tax-year").value = "2026";
after.events["salary-tax-year:change"]();
assert.equal(after.element("salary-tax-year").value, "2026");
assert.equal(after.element("salary-rate-scenarios").hidden, false);
assert.equal(after.window.testCurrentJob().payload.taxYear, 2026);
assert.equal(after.window.testCurrentJob().payload.szjaRatePercent, 9);
const skeleton = { taxes: {}, benefits: { family: {} }, employer: {} };
assert.equal(after.window.testRenderResult(after.window.testCurrentJob(), { ...skeleton, taxYear: 2027 }), false);
after.element("salary-tax-year").value = "2027";
after.events["salary-tax-year:change"]();
assert.equal(after.window.testRenderResult(after.window.testCurrentJob(), { ...skeleton, taxYear: 2026 }), false);
assert.equal(after.window.testRenderResult(after.window.testCurrentJob(), { ...skeleton, taxYear: 2027 }), false);
const sample2027 = {
  taxYear: 2027, gross: 500000, net: 344140,
  taxes: { szjaRatePercent: 15, szja: 63360, tb: 92500, wageTaxCredit: 11640 },
  benefits: { family: {} }, employer: { totalCost: 565000 },
};
after.element("gross").value = "500000";
assert.equal(after.window.testRenderResult(after.window.testCurrentJob(), sample2027), true);
assert.equal(after.element("result-net").textContent.replace(/\s/g, ""), "344140Ft");
assert.match(after.element("result-diff").textContent, /2027-es adójóváírás/u);
after.ui.direction = "net-to-gross";
after.element("net-input").value = "344140";
after.events["net-input:change"]();
assert.equal(after.element("result-net").textContent, "Számítás…", "Clear the previous direction's amount during the request");
assert.equal(after.window.testCurrentJob().payload.desiredNet, 344140);
assert.equal(after.window.testRenderResult(after.window.testCurrentJob(), sample2027), true);
assert.equal(after.element("result-net").textContent.replace(/\s/g, ""), "500000Ft");
console.log("Tax-year defaults, persistent selection, both directions and wrong-year response guards verified.");

const salaryLocale = require("../js/penzugyi/netto-brutto-locale.js");
const pageKey = "netto-brutto-kalkulator";
for (const label of [
  "Saját rész az első házasok adókedvezményéből (Ft)",
  "Forintban, adókedvezményként",
  "A nyilatkozaton szereplő családi adókedvezmény összege (Ft)",
]) {
  assert.ok(page.includes(label));
  for (const language of ["en", "de"]) assert.ok(salaryLocale.translate(pageKey, label, language));
}
