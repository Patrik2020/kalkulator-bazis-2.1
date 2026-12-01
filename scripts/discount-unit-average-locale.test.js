"use strict";
const assert = require("node:assert/strict");
const { test } = require("node:test");
const api = require("../js/altalanos/everyday-locale");

test("supported calculators translate form labels without changing input and prices", () => {
  assert.deepEqual(api.pages, ["ar-kedvezmeny-kalkulator", "egysegar-kalkulator", "atlag-kalkulator", "arany-kalkulator", "szazalekos-valtozas-kalkulator", "borravalo-kalkulator", "arres-kalkulator", "haszonkulcs-kalkulator", "fedezeti-pont-kalkulator", "datum-hozzaadas-kivonas-kalkulator", "eletkor-kalkulator", "datum-kulonbseg-kalkulator", "munkaido-kalkulator", "munkanap-kalkulator", "tulora-kalkulator", "oraber-kalkulator", "rezsi-megosztas-kalkulator", "recept-adag-kalkulator", "villanyfogyasztas-koltseg-kalkulator", "vizfogyasztas-koltseg-kalkulator", "megtakaritasi-cel-kalkulator", "vesztartalek-kalkulator"]);
  assert.equal(api.translate("ar-kedvezmeny-kalkulator", "Első kedvezmény (%)", "en"), "First discount (%)");
  assert.equal(api.translate("ar-kedvezmeny-kalkulator", "Végső ár", "de"), "Endpreis");
  assert.equal(api.translate("egysegar-kalkulator", "Egységre vetítés", "en"), "Comparison quantity");
  assert.equal(api.translate("atlag-kalkulator", "Számtani átlag:", "de"), "Arithmetisches Mittel:");
  assert.equal(api.translate("atlag-kalkulator", "Súlyok összege:", "en"), "Sum of weights:");
});

test("discount metadata and schema copy have natural English and German translations", () => {
  const title = "Árkedvezmény kalkulátor | Akciós ár és megtakarítás";
  const description = "Árkedvezmény kalkulátor akciós árhoz: add meg az eredeti árat és a kedvezmény százalékát, majd lásd a fizetendő összeget és megtakarítást.";
  assert.equal(api.translate("ar-kedvezmeny-kalkulator", title, "en"),
    "Discount Calculator | Sale Price and Savings");
  assert.equal(api.translate("ar-kedvezmeny-kalkulator", title, "de"),
    "Rabattrechner | Angebotspreis und Ersparnis");
  assert.match(api.translate("ar-kedvezmeny-kalkulator", description, "en"), /amount to pay and how much you save/);
  assert.match(api.translate("ar-kedvezmeny-kalkulator", description, "de"), /wie viel du zahlst und sparst/);
  assert.equal(api.translate("ar-kedvezmeny-kalkulator", title, "hu"), null);
});

test("unit price metadata and WebPage schema copy have natural English and German translations", () => {
  const page = "egysegar-kalkulator";
  const title = "Egységár kalkulátor | Kiszerelések összehasonlítása";
  const description = "Egységár kalkulátor eltérő árú és kiszerelésű termékekhez. Hasonlítsd össze, melyik ajánlat kerül kevesebbe kilogrammonként vagy literenként.";
  assert.equal(api.translate(page, title, "en"), "Unit Price Calculator | Compare Pack Sizes");
  assert.equal(api.translate(page, title, "de"), "Grundpreisrechner | Packungsgrößen vergleichen");
  assert.match(api.translate(page, description, "en"), /costs less per kilogram or litre/u);
  assert.match(api.translate(page, description, "de"), /pro Kilogramm oder Liter günstiger/u);
  assert.equal(api.translate(page, title, "hu"), null);
});

test("retail calculator SEO titles use the page-specific translations", () => {
  for (const [slug, hu, en, de] of [
    ["arres", "Árrés kalkulátor", "Profit Margin Calculator", "Handelsspannen-Rechner"],
    ["haszonkulcs", "Haszonkulcs kalkulátor", "Markup Calculator", "Aufschlagsrechner"],
    ["fedezeti-pont", "Fedezeti pont kalkulátor", "Break-even Point Calculator", "Break-even-Rechner"],
  ]) {
    const page = slug + "-kalkulator";
    const title = hu + " | Kalkulátor Bázis";
    assert.equal(api.translate(page, title, "en"), en + " | Kalkulátor Bázis");
    assert.equal(api.translate(page, title, "de"), de + " | Kalkulátor Bázis");
    assert.equal(api.translate(page, title, "hu"), null);
  }
});

test("dynamic product rankings preserve prices, amounts and units", () => {
  assert.equal(api.translate("egysegar-kalkulator", "1. termék", "en"), "1. product");
  assert.equal(api.translate("egysegar-kalkulator", "2. termék", "de"), "2. Produkt");
  assert.equal(api.translate("egysegar-kalkulator", ": 6 798 Ft / megadott egység – legjobb ár", "en"),
    ": 6 798 Ft / selected quantity – best price");
  assert.equal(api.translate("egysegar-kalkulator", ": 7 196 Ft / megadott egység", "de"),
    ": 7 196 Ft / Vergleichsmenge");
  assert.equal(api.translate("egysegar-kalkulator", ": 6 798 Ft / megadott egység", "hu"), null);
  assert.equal(api.translate("egysegar-kalkulator", "7999 Ft", "en"), null);
});

test("average calculator errors translate and values stay source-formatted", () => {
  assert.match(api.translate("atlag-kalkulator", "Adj meg érvényes értékeket a súlyozott átlaghoz.", "en"), /weighted mean/);
  assert.equal(api.translate("atlag-kalkulator", "A súlyok összege legyen nagyobb nullánál.", "de"),
    "Die Summe der Gewichte muss größer als null sein.");
  assert.equal(api.translate("atlag-kalkulator", "1,05; 0,98; 1,12", "en"), null);
});

test("average calculator metadata and schema copy have natural English and German translations", () => {
  const page = "atlag-kalkulator";
  const description = "Számtani, súlyozott és mértani átlag egy helyen. Számolj számlistából, súlyokkal vagy pozitív növekedési tényezőkkel, mediánnal és ellenőrző adatokkal.";
  const applicationName = "Átlag kalkulátor központ";
  const applicationDescription = "Számtani, súlyozott és mértani átlag számítása egy közös eszközben.";
  assert.match(api.translate(page, description, "en"), /median and supporting statistics/u);
  assert.match(api.translate(page, description, "de"), /inklusive Median und Kontrollwerten/u);
  assert.equal(api.translate(page, applicationName, "en"), "Average calculator hub");
  assert.equal(api.translate(page, applicationName, "de"), "Mittelwert-Rechner");
  assert.equal(api.translate(page, applicationDescription, "en"),
    "Calculate arithmetic, weighted and geometric means in one tool.");
  assert.equal(api.translate(page, applicationDescription, "de"),
    "Berechne arithmetische, gewichtete und geometrische Mittelwerte in einem gemeinsamen Tool.");
  assert.equal(api.translate(page, description, "hu"), null);
});

test("tip calculator metadata and WebPage schema copy have natural English and German translations", () => {
  const page = "borravalo-kalkulator";
  const title = "Borravaló kalkulátor | Számla és fejenkénti összeg";
  const description = "Borravaló kalkulátor éttermi számlához. Válassz százalékot, add meg a létszámot, és számold ki a teljes és fejenként fizetendő összeget.";
  assert.equal(api.translate(page, title, "en"), "Tip Calculator | Bill Total and Per-Person Amount");
  assert.equal(api.translate(page, title, "de"), "Trinkgeldrechner | Rechnung und Betrag pro Person");
  assert.match(api.translate(page, description, "en"), /enter each person's spending/u);
  assert.match(api.translate(page, description, "de"), /Verzehr pro Person/u);
  assert.equal(api.translate(page, title, "hu"), null);
});

test("age calculator metadata and WebPage schema copy have natural English and German translations", () => {
  const page = "eletkor-kalkulator";
  const title = "Életkor kalkulátor | Pontos kor évben, hónapban, napban";
  const description = "Életkor kalkulátor születési dátumból. Nézd meg a betöltött éveket, valamint a pontos életkort években, hónapokban és napokban.";
  assert.equal(api.translate(page, title, "en"), "Age Calculator | Exact Age in Years, Months and Days");
  assert.equal(api.translate(page, title, "de"), "Altersrechner | Genaues Alter in Jahren, Monaten und Tagen");
  assert.match(api.translate(page, description, "en"), /completed years and exact age/u);
  assert.match(api.translate(page, description, "de"), /vollendeten Jahre sowie dein genaues Alter/u);
  assert.equal(api.translate(page, title, "hu"), null);
});

test("date difference metadata and WebPage schema copy have natural English and German translations", () => {
  const page = "datum-kulonbseg-kalkulator";
  const title = "Dátumkülönbség kalkulátor | Napok két dátum között";
  const description = "Dátumkülönbség kalkulátor két időpont távolságához. Válassz kezdő- és záródátumot, majd nézd meg a közöttük eltelt napok számát.";
  assert.equal(api.translate(page, title, "en"), "Date Difference Calculator | Days Between Two Dates");
  assert.equal(api.translate(page, title, "de"), "Datumsdifferenz-Rechner | Tage zwischen zwei Daten");
  assert.match(api.translate(page, description, "en"), /number of days between them/u);
  assert.match(api.translate(page, description, "de"), /Anzahl der dazwischenliegenden Tage/u);
  assert.equal(api.translate(page, title, "hu"), null);
});

test("working hours metadata and WebPage schema copy have natural English and German translations", () => {
  const page = "munkaido-kalkulator";
  const title = "Munkaidő kalkulátor | Heti és havi óraszám";
  const description = "Munkaidő kalkulátor heti és havi munkaórák becsléséhez. Hasonlíts össze teljes és részmunkaidős beosztásokat, és értsd meg a 4,33 hetes havi átlag korlátait.";
  assert.equal(api.translate(page, title, "en"), "Working Hours Calculator | Weekly and Monthly Hours");
  assert.equal(api.translate(page, title, "de"), "Arbeitszeitrechner | Wochen- und Monatsstunden");
  assert.match(api.translate(page, description, "en"), /limitations of the 4\.33-week monthly average/u);
  assert.match(api.translate(page, description, "de"), /Grenzen des Monatsdurchschnitts von 4,33 Wochen/u);
  assert.equal(api.translate(page, title, "hu"), null);
});

test("dictionary entries are reviewed pairs and unknown text falls back to Hungarian", () => {
  for (const dictionary of [api.shared, api.content, ...Object.values(api.dictionaries)]) {
    for (const [source, pair] of Object.entries(dictionary)) {
      assert.ok(source.trim());
      assert.equal(pair.length, 2, source);
      assert.ok(pair.every(s => typeof s === "string" && s.trim()), source);
    }
  }
  assert.equal(api.translate("atlag-kalkulator", "Részletes jogi szöveg", "de"), null);
  assert.equal(api.translate("not-a-calculator", "Számítás", "en"), null);
});

// Explanations and dynamic auxiliary units must follow repeated language changes.
test("content lookup tolerates layout whitespace while preserving numbers", () => {
  assert.equal(api.translate("atlag-kalkulator", "Példák", "en"), "Examples");
  assert.equal(api.translate("atlag-kalkulator", "Példák", "de"), "Beispiele");
  const source = Object.keys(api.content).find(s => s.startsWith("Tedd el"));
  assert.equal(api.translate("atlag-kalkulator", source.replace(/ /g, "\n  "), "en"), api.content[source][0]);
  assert.equal(api.translate("egysegar-kalkulator", "3,75 Ft/egység", "de"), "3,75 HUF/Einheit");
  assert.equal(api.translate("egysegar-kalkulator", "3,75 Ft/egység", "en"), "3,75 HUF/unit");
  assert.equal(api.translate("egysegar-kalkulator", "3,75 Ft/egység", "hu"), null);
});
