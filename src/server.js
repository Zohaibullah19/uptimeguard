const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { validateUrl, checkSite, uptimePercent, avgResponseMs, shouldAlert } = require("./monitor");
const { sendAlert } = require("./alerts");

const PORT = process.env.PORT || 5000;
const ALLOW_PRIVATE = process.env.ALLOW_PRIVATE_URLS === "true";
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, "..", "data.json");
const MAX_CHECKS = 200; // per monitor, keeps the demo light

let monitors = [];
try { monitors = JSON.parse(fs.readFileSync(DATA_FILE, "utf8")); } catch { monitors = []; }
if (!monitors.length && process.env.SEED_DEMO !== "false") {
  monitors = [
    seed("Example.com", "https://example.com"),
    seed("InvoiceFlow demo", "https://invoiceflow-vo61.onrender.com"),
    seed("Broken page (demo incident)", "https://example.com/this-page-does-not-exist-uptimeguard"),
  ];
}
function seed(name, url) { return { id: crypto.randomUUID(), name, url, intervalSec: 300, paused: false, checks: [], incidents: [], lastUp: null, createdAt: new Date().toISOString() }; }
function save() { try { fs.writeFileSync(DATA_FILE, JSON.stringify(monitors, null, 2)); } catch (e) { console.error("save failed", e.message); } }

async function runCheck(monitor) {
  const check = await checkSite(monitor.url);
  const prev = monitor.lastUp;
  monitor.checks.push(check);
  if (monitor.checks.length > MAX_CHECKS) monitor.checks = monitor.checks.slice(-MAX_CHECKS);
  monitor.lastUp = check.up;
  if (shouldAlert(prev, check.up)) {
    monitor.incidents.unshift({ at: check.at, type: check.up ? "recovered" : "down", detail: check.error || `HTTP ${check.status}`, responseMs: check.responseMs });
    monitor.incidents = monitor.incidents.slice(0, 50);
    sendAlert(monitor, check).catch(e => console.error("alert failed", e.message));
  }
  save();
  return check;
}
function view(m) {
  return { ...m, uptimePercent: uptimePercent(m.checks), avgResponseMs: avgResponseMs(m.checks), lastCheck: m.checks[m.checks.length - 1] || null };
}

const app = express();
app.use(express.json({ limit: "16kb" }));
app.get("/api/health", (_req, res) => res.json({ ok: true, monitors: monitors.length }));
app.get("/api/monitors", (_req, res) => res.json(monitors.map(view)));
app.post("/api/monitors", async (req, res) => {
  try {
    const url = validateUrl(req.body.url || "", { allowPrivate: ALLOW_PRIVATE });
    const name = String(req.body.name || new URL(url).hostname).trim().slice(0, 80) || new URL(url).hostname;
    const intervalSec = Math.min(3600, Math.max(60, Number(req.body.intervalSec) || 300));
    if (monitors.some(m => m.url === url)) return res.status(409).json({ error: "That URL is already being monitored." });
    const monitor = { id: crypto.randomUUID(), name, url, intervalSec, paused: false, checks: [], incidents: [], lastUp: null, createdAt: new Date().toISOString() };
    monitors.unshift(monitor); save();
    await runCheck(monitor);
    res.status(201).json(view(monitor));
  } catch (e) { res.status(400).json({ error: e.message }); }
});
app.post("/api/monitors/:id/check", async (req, res) => {
  const m = monitors.find(x => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: "Monitor not found." });
  await runCheck(m); res.json(view(m));
});
app.patch("/api/monitors/:id", (req, res) => {
  const m = monitors.find(x => x.id === req.params.id);
  if (!m) return res.status(404).json({ error: "Monitor not found." });
  if (typeof req.body.paused === "boolean") m.paused = req.body.paused;
  save(); res.json(view(m));
});
app.delete("/api/monitors/:id", (req, res) => {
  monitors = monitors.filter(x => x.id !== req.params.id); save(); res.status(204).end();
});

// Scheduler: one modest tick; each monitor checks at its own interval (>= 60s).
setInterval(() => {
  const now = Date.now();
  for (const m of monitors) {
    if (m.paused) continue;
    const last = m.checks[m.checks.length - 1];
    if (!last || now - new Date(last.at).getTime() >= m.intervalSec * 1000) runCheck(m).catch(() => {});
  }
}, 15000).unref?.();

const dist = path.join(__dirname, "..", "client", "dist");
app.use(express.static(dist));
app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));

if (require.main === module) {
  app.listen(PORT, async () => {
    console.log(`UptimeGuard running at http://localhost:${PORT}`);
    for (const m of monitors) if (!m.checks.length) await runCheck(m).catch(() => {});
  });
}
module.exports = app;
