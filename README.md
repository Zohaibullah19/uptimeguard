# UptimeGuard 🛡️

**Know the moment your website goes down — before your customers do.**

UptimeGuard is a small, open-source website uptime monitor. Add your websites, and it checks them at a modest interval, tracks uptime % and response time, keeps an incident log, and can email you the moment a site goes down or comes back up.

![UptimeGuard dashboard](docs/screenshot-dashboard.png)

## Why

A shop, portfolio or client site can be down for hours before anyone notices — and every hour down is lost customers and trust. Paid monitors are great, but for a few sites you often just need something simple, self-hosted and free. That's UptimeGuard.

## Features

- ➕ Add any `http(s)` website with a check interval (1 min – 1 hour; never hammering target sites)
- 🟢 Live UP/DOWN status with last HTTP status code
- 📈 Uptime % , average response time and a response-time graph per monitor
- 🚨 Incident log — every down/recovery event with time and reason (HTTP 404, timeout, DNS…)
- ✉️ Optional email alerts via SMTP, sent **only when state changes** (no spam every check)
- ⏸️ Pause / resume / delete monitors, "Check now" on demand
- 🔒 SSRF protection: private/localhost addresses are blocked by default
- 🧪 Unit tests with mocked network responses (no real requests in tests)

## Tech stack

Node.js · Express · React (Vite) · nodemailer (optional SMTP) · Node's built-in test runner

## Quick start

```bash
npm install
npm run build
npm start          # http://localhost:5000
```

Development: `npm run dev` for the API, and `npx vite --config client/vite.config.js` for the client with hot reload.

Run tests:

```bash
npm test
```

## Configuration

Copy `.env.example` values into your environment. Everything is optional:

| Variable | Purpose |
|---|---|
| `PORT` | Server port (default 5000) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | SMTP server for email alerts |
| `ALERT_EMAIL_TO`, `ALERT_EMAIL_FROM` | Where alerts go / come from |
| `ALLOW_PRIVATE_URLS=true` | Allow monitoring localhost/private IPs (off by default) |
| `SEED_DEMO=false` | Start with an empty dashboard instead of demo monitors |

Email alerts stay **off** until `SMTP_HOST` and `ALERT_EMAIL_TO` are set.

## Honest note about the free demo

The live demo runs on Render's free plan, which **sleeps when idle** — so continuous 24/7 monitoring does not run there, and the first load can take a while to wake up. For real monitoring, run UptimeGuard on any always-on machine (a small VPS, a Raspberry Pi, or a paid host) — it's a single Node process.

## How it works

- `src/monitor.js` — pure check logic: URL validation (SSRF guard), one HTTP check with timeout, uptime maths, alert-on-state-change rule. Fully unit-tested with mocked `fetch`.
- `src/server.js` — Express API (`/api/monitors`), a modest scheduler tick, JSON persistence.
- `src/alerts.js` — optional SMTP alert on down/recovery only.
- `client/` — React dashboard (status cards, sparkline graph, incident log).

## License

MIT — see [LICENSE](LICENSE).

Built by **Zohaib Ullah** — Full-Stack Developer.
