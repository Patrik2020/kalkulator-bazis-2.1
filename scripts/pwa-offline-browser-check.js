const assert = require("node:assert/strict");
const { once } = require("node:events");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const checkPwaOffline = async ({ debuggerPort, createClient }) => {
  const worker = fs.readFileSync(path.join(__dirname, "..", "sw.js"));
  const offlineRequests = new Set();
  let online = true;
  let revision = "initial";
  const server = http.createServer((request, response) => {
    const pathname = new URL(request.url, "http://localhost").pathname;
    if (!online) {
      offlineRequests.add(pathname);
      request.socket.destroy();
      return;
    }
    if (pathname === "/sw.js") {
      response.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8" });
      response.end(worker);
      return;
    }
    if (pathname === "/") {
      response.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-cache",
      });
      response.end(`<!doctype html><html><body><main>${revision}</main></body></html>`);
      return;
    }
    response.writeHead(pathname === "/favicon.ico" ? 204 : 404);
    response.end();
  });

  const debuggerUrl = `http://127.0.0.1:${debuggerPort}`;
  let target;
  let client;
  try {
    await once(server.listen(0, "127.0.0.1"), "listening");
    const origin = `http://127.0.0.1:${server.address().port}`;
    const targetResponse = await fetch(`${debuggerUrl}/json/new?about:blank`, { method: "PUT" });
    assert.ok(targetResponse.ok, `PWA tab creation failed: HTTP ${targetResponse.status}`);
    target = await targetResponse.json();
    client = await createClient(target.webSocketDebuggerUrl);
    await client.send("Page.enable");
    await client.send("Runtime.enable");

    const navigateHome = async () => {
      const [navigation] = await Promise.all([
        client.send("Page.navigate", { url: `${origin}/` }),
        client.once("Page.loadEventFired", 15000),
      ]);
      assert.equal(navigation.errorText, undefined, "PWA home navigation failed");
    };
    const evaluate = async (expression) => {
      const { result, exceptionDetails } = await client.send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      assert.equal(exceptionDetails, undefined, result.description);
      return result.value;
    };
    const pageRevision = () => evaluate("document.querySelector('main')?.textContent");

    await navigateHome();
    assert.equal(await evaluate(`(async () => {
      await navigator.serviceWorker.register("/sw.js");
      const deadline = Date.now() + 10000;
      while (!navigator.serviceWorker.controller && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      return navigator.serviceWorker.controller?.scriptURL;
    })()`), `${origin}/sw.js`, "Service worker failed to control the page");

    await navigateHome();
    assert.equal(await pageRevision(), "initial", "Online navigation must load the initial page");

    online = false;
    await navigateHome();
    assert.equal(await pageRevision(), "initial", "Offline navigation must load the cached page");
    assert.ok(offlineRequests.has("/"), "The origin must be unreachable during the cached navigation");
    const fallback = await evaluate(`(async () => {
      const response = await fetch("/not-cached", { headers: { Accept: "text/html" } });
      return { status: response.status, body: await response.text() };
    })()`);
    assert.ok(offlineRequests.has("/not-cached"), "The uncached page must also encounter an unreachable origin");
    assert.equal(fallback.status, 503);
    assert.match(fallback.body, /<h1>Offline vagy<\/h1>/u);

    revision = "updated";
    online = true;
    await navigateHome();
    assert.equal(await pageRevision(), "updated", "Reconnection must load the updated page");

    online = false;
    await navigateHome();
    assert.equal(await pageRevision(), "updated", "The updated page must be available offline");
    console.log("Browser QA: PWA service worker registration, offline fallback and reconnection passed.");
  } finally {
    client?.close();
    if (target) {
      await fetch(`${debuggerUrl}/json/close/${target.id}`, { signal: AbortSignal.timeout(5000) }).catch(() => {});
    }
    await new Promise((resolve) => {
      server.close(resolve);
      server.closeAllConnections();
    });
  }
};

module.exports = { checkPwaOffline };
