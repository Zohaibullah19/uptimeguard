const test = require("node:test");
const assert = require("node:assert/strict");
const { validateUrl, checkSite, uptimePercent, avgResponseMs, shouldAlert } = require("../src/monitor");

const fake = (status) => async () => ({ status, body: { cancel: async () => {} } });

test("validateUrl accepts https and rejects junk / non-http", () => {
  assert.equal(validateUrl("https://example.com"), "https://example.com/");
  assert.throws(() => validateUrl("not a url"), /valid URL/);
  assert.throws(() => validateUrl("ftp://example.com"), /Only http/);
});
test("validateUrl blocks private addresses (SSRF) unless allowed", () => {
  assert.throws(() => validateUrl("http://localhost:5000"), /Private/);
  assert.throws(() => validateUrl("http://192.168.1.1/admin"), /Private/);
  assert.equal(validateUrl("http://localhost:5000", { allowPrivate: true }), "http://localhost:5000/");
});
test("checkSite: 200 is up, 404/500 are down", async () => {
  assert.equal((await checkSite("https://x.test", { fetchImpl: fake(200) })).up, true);
  const down = await checkSite("https://x.test", { fetchImpl: fake(404) });
  assert.equal(down.up, false); assert.equal(down.error, "HTTP 404");
  assert.equal((await checkSite("https://x.test", { fetchImpl: fake(500) })).up, false);
});
test("checkSite: network error and timeout are down with a reason", async () => {
  const err = await checkSite("https://x.test", { fetchImpl: async () => { const e = new Error("boom"); e.cause = { code: "ENOTFOUND" }; throw e; } });
  assert.equal(err.up, false); assert.equal(err.error, "ENOTFOUND");
  const slow = await checkSite("https://x.test", { timeoutMs: 20, fetchImpl: (u, o) => new Promise((_, rej) => o.signal.addEventListener("abort", () => { const e = new Error("aborted"); e.name = "AbortError"; rej(e); })) });
  assert.equal(slow.up, false); assert.match(slow.error, /Timed out/);
});
test("uptimePercent and avgResponseMs", () => {
  const checks = [{ up: true, responseMs: 100 }, { up: true, responseMs: 300 }, { up: false, responseMs: 900 }, { up: true, responseMs: 200 }];
  assert.equal(uptimePercent(checks), 75);
  assert.equal(avgResponseMs(checks), 200);
  assert.equal(uptimePercent([]), null);
});
test("shouldAlert only on state change (first down counts)", () => {
  assert.equal(shouldAlert(true, true), false);
  assert.equal(shouldAlert(true, false), true);
  assert.equal(shouldAlert(false, true), true);
  assert.equal(shouldAlert(null, true), false);
  assert.equal(shouldAlert(null, false), true);
});
