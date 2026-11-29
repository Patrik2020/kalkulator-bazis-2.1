"use strict";

const assert = require("node:assert/strict");
const { execFile } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { test } = require("node:test");
const { promisify } = require("node:util");
const { pageChecks, redirectDestinationMatches } = require("./production-smoke-audit");

const root = path.resolve(__dirname, "..");
const sourceByPublicPath = {
  "/": "index.html",
  "/kalkulatorok/atlag-kalkulator": "kalkulatorok/atlag-kalkulator.html",
  "/kalkulatorok/mertekegyseg-atvalto-kalkulator": "kalkulatorok/mertekegyseg-atvalto-kalkulator.html",
  "/kalkulatorok/netto-brutto-kalkulator": "kalkulatorok/netto-brutto-kalkulator.html",
};

test("every required live marker is present in the canonical committed HTML", () => {
  assert.deepEqual(
    new Set(pageChecks.map((check) => check.path)),
    new Set(Object.keys(sourceByPublicPath)),
    "The monitoring page list must not silently shrink or add an untested route"
  );

  for (const check of pageChecks) {
    const sourcePath = sourceByPublicPath[check.path];
    assert.ok(sourcePath, `No canonical source mapped for ${check.path}`);
    const html = fs.readFileSync(path.join(root, sourcePath), "utf8");
    assert.ok(Array.isArray(check.markers) && check.markers.length > 0,
      `No required markers configured for ${check.path}`);
    for (const marker of check.markers) {
      assert.ok(html.includes(marker),
        `${check.path}: production marker is stale or absent from source: ${marker}`);
    }
    for (const forbidden of check.forbidden || []) {
      assert.doesNotMatch(html, forbidden,
        `${check.path}: known stale content pattern returned to committed source`);
    }
  }
});


test("production smoke times out when response headers arrive but the body stalls", async (t) => {
  let requests = 0;
  const server = http.createServer((request, response) => {
    requests += 1;
    response.writeHead(200, { "Content-Type": "application/javascript" });
    response.write("const KB_SW_VERSION = ");
  });
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });

  await assert.rejects(promisify(execFile)(process.execPath, ["scripts/production-smoke-audit.js"], {
    cwd: root,
    env: {
      ...process.env,
      KB_PRODUCTION_BASE_URL: `http://127.0.0.1:${server.address().port}`,
      KB_PRODUCTION_ATTEMPTS: "2",
      KB_PRODUCTION_RETRY_DELAY_MS: "0",
      KB_PRODUCTION_REQUEST_TIMEOUT_MS: "1000",
      KB_MONITOR_TOKEN: "",
    },
    timeout: 8_000,
  }), (error) => {
    assert.equal(error.code, 1, error.message);
    assert.match(error.stderr, /Production smoke attempt 1\/2 failed: .*abort/i);
    assert.match(error.stderr, /Production smoke attempt 2\/2 failed: .*abort/i);
    return true;
  });
  assert.equal(requests, 2);
});


test("redirect audit checks the complete destination, including the time converter section", () => {
  const base = "https://kalkulatorbazis.hu";
  const target = "/kalkulatorok/mertekegyseg-atvalto-kalkulator";
  const rule = { from: "/kalkulatorok/ido-atvalto-kalkulator.html", to: target + "#ido" };

  for (const location of [rule.to, base + rule.to, "mertekegyseg-atvalto-kalkulator#ido", target + "/#ido"]) {
    assert.equal(redirectDestinationMatches(rule, location, base), true, location);
  }

  for (const location of [
    target,
    target + "#hossz",
    target + "?type=length#ido",
    "/kalkulatorok/atlag-kalkulator#ido",
    "https://example.test" + rule.to,
  ]) {
    assert.equal(redirectDestinationMatches(rule, location, base), false, location);
  }
});
