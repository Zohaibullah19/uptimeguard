// Capture dashboard screenshots with headless Chrome (puppeteer-core).
// usage: CHROME=/path/to/chrome node scripts/capture.js [baseUrl] [outDir]
const puppeteer = require(process.env.PUPPETEER_MODULE || "puppeteer-core");
const path = require("path");
const base = process.argv[2] || "http://localhost:5055";
const out = process.argv[3] || path.join(__dirname, "..", "docs");
(async () => {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME, headless: true,
    args: ["--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--no-proxy-server"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1600, height: 900, deviceScaleFactor: 1 });
  await page.goto(base + "/", { waitUntil: "networkidle2", timeout: 30000 });
  await new Promise(r => setTimeout(r, 1200));
  await page.screenshot({ path: path.join(out, "screenshot-dashboard.png") });
  console.log("dashboard shot");
  // Type a new monitor into the form (does not submit) for the demo frame
  const inputs = await page.$$("form.add input");
  await inputs[0].type("My Shop", { delay: 30 });
  await inputs[1].type("https://example.org", { delay: 20 });
  await new Promise(r => setTimeout(r, 500));
  await page.screenshot({ path: path.join(out, "screenshot-add.png") });
  console.log("add shot");
  await page.evaluate(() => window.scrollTo(0, 420));
  await new Promise(r => setTimeout(r, 600));
  await page.screenshot({ path: path.join(out, "screenshot-cards.png") });
  console.log("cards shot");
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
