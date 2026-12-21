// Core monitoring logic — pure and unit-tested with mocked fetch.
const PRIVATE_HOST = /^(localhost|.*\.local|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|169\.254\.\d+\.\d+|0\.0\.0\.0|::1)$/i;

function validateUrl(raw, { allowPrivate = false } = {}) {
  let url;
  try { url = new URL(String(raw).trim()); } catch { throw new Error("That does not look like a valid URL."); }
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Only http:// and https:// URLs can be monitored.");
  if (!allowPrivate && PRIVATE_HOST.test(url.hostname)) throw new Error("Private / localhost addresses are blocked (SSRF protection). Set ALLOW_PRIVATE_URLS=true for local testing.");
  return url.toString();
}

// One check. fetchImpl is injectable so tests never hit the network.
async function checkSite(url, { fetchImpl = fetch, timeoutMs = 20000 } = {}) {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { method: "GET", redirect: "follow", signal: controller.signal, headers: { "user-agent": "UptimeGuard/1.0 (+uptime monitor)" } });
    // Drain/cancel body so sockets are freed; we only need the status.
    try { if (res.body && res.body.cancel) await res.body.cancel(); } catch {}
    const responseMs = Date.now() - started;
    const up = res.status >= 200 && res.status < 400;
    return { at: new Date().toISOString(), up, status: res.status, responseMs, error: up ? null : `HTTP ${res.status}` };
  } catch (err) {
    return { at: new Date().toISOString(), up: false, status: null, responseMs: Date.now() - started, error: err.name === "AbortError" ? `Timed out after ${timeoutMs} ms` : String(err.cause?.code || err.message || err) };
  } finally { clearTimeout(timer); }
}

function uptimePercent(checks) {
  if (!checks.length) return null;
  return Math.round((checks.filter(c => c.up).length / checks.length) * 10000) / 100;
}
function avgResponseMs(checks) {
  const ok = checks.filter(c => c.up);
  if (!ok.length) return null;
  return Math.round(ok.reduce((s, c) => s + c.responseMs, 0) / ok.length);
}
// Alert only when state flips (unknown -> up is not an incident).
function shouldAlert(previousUp, nextUp) {
  if (previousUp === null || previousUp === undefined) return nextUp === false;
  return previousUp !== nextUp;
}
module.exports = { validateUrl, checkSite, uptimePercent, avgResponseMs, shouldAlert };
