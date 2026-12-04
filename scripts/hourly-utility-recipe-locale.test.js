"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const api = require("../js/altalanos/everyday-locale");

test("hourly wage, shared costs and recipe labels translate without changing amounts or user data", () => {
  assert.equal(api.translate("oraber-kalkulator", "Bruttó alapórabér", "en"), "Gross regular hourly wage");
  assert.equal(api.translate("oraber-kalkulator", "2 976 Ft/óra", "de"), "2 976 Ft/Stunde");
  assert.equal(api.translate("oraber-kalkulator", "2026. augusztus 8.", "en"), "8 August 2026");
  assert.equal(api.translate("oraber-kalkulator", "Fizetett órára vetítve", "de"), "Je bezahlter Stunde");
  assert.equal(api.translate("rezsi-megosztas-kalkulator", "C része", "en"), "Person C share");
  assert.equal(api.translate("rezsi-megosztas-kalkulator", "A személy lakónapjai", "de"), "Aufenthaltstage Person A");
  assert.equal(api.translate("rezsi-megosztas-kalkulator", "Ellenőrző összeg", "en"), "Check total");
  assert.equal(api.translate("recept-adag-kalkulator", "Átszámítási szorzó:", "de"), "Umrechnungsfaktor:");
  assert.equal(api.translate("recept-adag-kalkulator", "Liszt", "en"), null);
  assert.equal(api.translate("recept-adag-kalkulator", "Pálinka mennyisége: az érték legyen nagyobb nullánál.", "en"), "Pálinka: the amount must be greater than zero.");
  assert.equal(api.translate("recept-adag-kalkulator", "A(z) 3. sor formátuma hibás.", "en"), "Line 3 has an invalid format.");
});

test("shared-cost metadata and WebPage schema copy have natural English and German translations", () => {
  const page = "rezsi-megosztas-kalkulator";
  const title = "Rezsi megosztás kalkulátor | Közös költségek elosztása";
  const description = "Rezsi megosztás kalkulátor lakótársaknak és családoknak. Oszd el a közös kiadásokat egyenlően vagy a megadott létszám szerint.";

  assert.equal(api.translate(page, title, "en"), "Shared Household Costs Calculator | Split Shared Expenses");
  assert.equal(api.translate(page, title, "de"), "Nebenkostenrechner | Gemeinsame Kosten aufteilen");
  assert.match(api.translate(page, description, "en"), /housemates and families/);
  assert.match(api.translate(page, description, "de"), /Wohngemeinschaften und Familien/);
  assert.equal(api.translate(page, title, "hu"), null);
});

test("recipe-serving metadata and WebPage schema title have natural English and German translations", () => {
  const page = "recept-adag-kalkulator";
  const title = "Recept adag átszámító kalkulátor | Kalkulátor Bázis";

  assert.equal(api.translate(page, title, "en"), "Recipe Serving Converter | Kalkulátor Bázis");
  assert.equal(api.translate(page, title, "de"), "Rezeptportionen umrechnen | Kalkulátor Bázis");
  assert.equal(api.translate(page, title, "hu"), null);
});

test("electricity-cost metadata and WebPage schema title have natural English and German translations", () => {
  const page = "villanyfogyasztas-koltseg-kalkulator";
  const title = "Villanyfogyasztás költség kalkulátor | Kalkulátor Bázis";

  assert.equal(api.translate(page, title, "en"), "Electricity Cost Calculator | Kalkulátor Bázis");
  assert.equal(api.translate(page, title, "de"), "Stromkostenrechner | Kalkulátor Bázis");
  assert.equal(api.translate(page, title, "hu"), null);
});
