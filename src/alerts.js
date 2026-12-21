// Optional SMTP email alerts. Off unless SMTP_* env vars are set.
async function sendAlert(monitor, check) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, ALERT_EMAIL_TO, ALERT_EMAIL_FROM } = process.env;
  if (!SMTP_HOST || !ALERT_EMAIL_TO) return { sent: false, reason: "SMTP not configured" };
  const nodemailer = require("nodemailer");
  const transport = nodemailer.createTransport({
    host: SMTP_HOST, port: Number(SMTP_PORT || 587), secure: Number(SMTP_PORT) === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
  });
  const state = check.up ? "is back UP" : "is DOWN";
  await transport.sendMail({
    from: ALERT_EMAIL_FROM || SMTP_USER || "uptimeguard@localhost",
    to: ALERT_EMAIL_TO,
    subject: `[UptimeGuard] ${monitor.name} ${state}`,
    text: `${monitor.name} (${monitor.url}) ${state} at ${check.at}.\nStatus: ${check.status ?? "-"}  Response: ${check.responseMs} ms${check.error ? `\nError: ${check.error}` : ""}`,
  });
  return { sent: true };
}
module.exports = { sendAlert };
