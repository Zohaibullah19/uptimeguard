import React, { useEffect, useState, useCallback } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";

const api = async (path, opts = {}) => {
  const r = await fetch(path, { headers: { "content-type": "application/json" }, ...opts });
  if (r.status === 204) return null;
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || "Something went wrong");
  return data;
};

function Sparkline({ checks }) {
  const pts = checks.slice(-30);
  if (pts.length < 2) return <div className="spark-empty">Response-time graph appears after a few checks</div>;
  const max = Math.max(...pts.map(c => c.responseMs), 100);
  const coords = pts.map((c, i) => `${(i / (pts.length - 1)) * 100},${36 - (c.responseMs / max) * 32}`).join(" ");
  return (<svg className="spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-label="Response time graph">
    <polyline points={coords} fill="none" stroke="#38bdf8" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
    {pts.map((c, i) => !c.up && <circle key={i} cx={(i / (pts.length - 1)) * 100} cy={36 - (c.responseMs / max) * 32} r="1.8" fill="#f87171" />)}
  </svg>);
}

function App() {
  const [monitors, setMonitors] = useState([]);
  const [name, setName] = useState(""); const [url, setUrl] = useState("");
  const [intervalSec, setIntervalSec] = useState(300);
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setMonitors(await api("/api/monitors")); } catch {} }, []);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);

  const add = async (e) => {
    e.preventDefault(); setBusy(true); setError("");
    try { await api("/api/monitors", { method: "POST", body: JSON.stringify({ name, url, intervalSec: Number(intervalSec) }) }); setName(""); setUrl(""); await load(); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  const act = async (path, opts) => { await api(path, opts).catch(err => setError(err.message)); load(); };
  const up = monitors.filter(m => m.lastUp).length, down = monitors.filter(m => m.lastUp === false).length;

  return (<div className="wrap">
    <header>
      <div className="logo">🛡️</div>
      <div><h1>UptimeGuard</h1><p>Know the moment your website goes down — before your customers do.</p></div>
      <div className="summary"><span className="pill green">{up} up</span><span className="pill red">{down} down</span><span className="pill">{monitors.length} monitors</span></div>
    </header>

    <form className="add" onSubmit={add}>
      <input placeholder="Name (e.g. My shop)" value={name} onChange={e => setName(e.target.value)} />
      <input placeholder="https://your-website.com" value={url} onChange={e => setUrl(e.target.value)} required />
      <select value={intervalSec} onChange={e => setIntervalSec(e.target.value)}>
        <option value={60}>Every 1 min</option><option value={300}>Every 5 min</option><option value={900}>Every 15 min</option><option value={3600}>Every hour</option>
      </select>
      <button disabled={busy}>{busy ? "Checking…" : "+ Add monitor"}</button>
    </form>
    {error && <div className="error">{error}</div>}

    <main>
      {monitors.map(m => (<section className="card" key={m.id}>
        <div className="card-head">
          <span className={"dot " + (m.paused ? "paused" : m.lastUp ? "up" : m.lastUp === false ? "down" : "")} />
          <div className="grow"><h2>{m.name}</h2><a href={m.url} target="_blank" rel="noreferrer">{m.url}</a></div>
          <span className={"status " + (m.lastUp ? "up" : "down")}>{m.paused ? "PAUSED" : m.lastUp ? "UP" : m.lastUp === false ? "DOWN" : "…"}</span>
        </div>
        <div className="stats">
          <div><b>{m.uptimePercent ?? "—"}%</b><span>uptime</span></div>
          <div><b>{m.avgResponseMs ?? "—"} ms</b><span>avg response</span></div>
          <div><b>{m.lastCheck?.status ?? "—"}</b><span>last status</span></div>
          <div><b>{m.checks.length}</b><span>checks</span></div>
        </div>
        <Sparkline checks={m.checks} />
        {m.incidents.length > 0 && <ul className="incidents">{m.incidents.slice(0, 3).map((i, k) =>
          <li key={k}><span className={i.type}>{i.type === "down" ? "🔴 Down" : "🟢 Recovered"}</span> {new Date(i.at).toLocaleString()} — {i.detail}</li>)}</ul>}
        <div className="actions">
          <button onClick={() => act(`/api/monitors/${m.id}/check`, { method: "POST" })}>Check now</button>
          <button onClick={() => act(`/api/monitors/${m.id}`, { method: "PATCH", body: JSON.stringify({ paused: !m.paused }) })}>{m.paused ? "Resume" : "Pause"}</button>
          <button className="danger" onClick={() => act(`/api/monitors/${m.id}`, { method: "DELETE" })}>Delete</button>
        </div>
      </section>))}
      {!monitors.length && <p className="empty">No monitors yet — add your first website above.</p>}
    </main>
    <footer>Built by Zohaib Ullah — Full-Stack Developer · Email alerts via SMTP (optional, off in demo) · Checks run at a modest interval, never hammering target sites.</footer>
  </div>);
}
createRoot(document.getElementById("root")).render(<App />);
