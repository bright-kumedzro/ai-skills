// Renders an ad page frame by frame: calls window.render(t) and saves a JPEG per frame.
// Usage: node render.cjs <dir containing the page> [probe]
// Env: PAGE (ad.html), W/H (1920/1080), FPS (25), PROBE ("1.5,4,9.2" = probe times in s),
//      CHROME (path to chrome), PUPPETEER (path to puppeteer-core; defaults to require("puppeteer-core"))
// Output: <dir>/frames/0001.jpg… or <dir>/probe/0001.jpg…
const puppeteer = require(process.env.PUPPETEER || "puppeteer-core");
const fs = require("node:fs");
const path = require("node:path");

const dir = path.resolve(process.argv[2] || ".");
const probe = process.argv[3] === "probe";
const W = +(process.env.W || 1920), H = +(process.env.H || 1080), FPS = +(process.env.FPS || 25);
const PAGE = process.env.PAGE || "ad.html";
const CHROME = process.env.CHROME || ({
  win32: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
}[process.platform] || "/usr/bin/google-chrome");

(async () => {
  const b = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ["--allow-file-access-from-files", "--hide-scrollbars"] });
  const p = await b.newPage();
  p.on("pageerror", (e) => console.log("pageerror", String(e)));
  await p.setViewport({ width: W, height: H });
  // "?still" stops the page's own playback loop so render(t) alone decides each frame
  await p.goto("file:///" + path.join(dir, PAGE).replace(/\\/g, "/") + "?still", { waitUntil: "load", timeout: 90000 });
  await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.fonts].map((f) => f.load().catch(() => {}))); });
  const total = await p.evaluate(() => window.TOTAL);
  const out = path.join(dir, probe ? "probe" : "frames");
  fs.rmSync(out, { recursive: true, force: true });
  fs.mkdirSync(out, { recursive: true });
  const times = probe
    ? (process.env.PROBE || "1,3,6,10").split(",").map(Number)
    : Array.from({ length: Math.round(total * FPS) }, (_, i) => i / FPS);
  let n = 0;
  for (const t of times) {
    await p.evaluate((t) => window.render(t), t);
    await p.screenshot({ path: path.join(out, String(++n).padStart(4, "0") + ".jpg"), type: "jpeg", quality: 92 });
    if (n % 100 === 0) console.log(n, "/", times.length);
  }
  console.log("done", n, "frames,", total, "s");
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
