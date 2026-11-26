// Records one "take" of a real web app for the ad: a screencast of every repaint plus a log of where each click lands.
//
// Run a take:   node capture.cjs <take-script.cjs> <start URL>
// Sign in once: node capture.cjs login <start URL>   (a visible Chrome opens; sign in, then close it)
// Set REC=1 to save frames. Output: rec-<name>/00001.jpg… and rec-<name>.json { W, H, log: [[t, x, y, click]], frames: [[t, file]] }
//
// A take script exports async (take, page) => { … } and a name, for example:
//   module.exports = { name: "request", run: async (take, page) => {
//     await take.press("New request"); await take.press("Project name"); await take.type("Fintech platform rebuild"); } };
//
// Env: API (regex of the app's API host; non-GET requests to it are blocked), VW (CSS viewport width, 900),
//      OUT_W (frame width, 1800), CHROME, PUPPETEER, PROFILE (Chrome profile dir, .chrome-profile)
const puppeteer = require(process.env.PUPPETEER || "puppeteer-core");
const fs = require("node:fs");
const path = require("node:path");

const CHROME = process.env.CHROME || ({
  win32: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
}[process.platform] || "/usr/bin/google-chrome");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Finds the smallest visible element whose text, placeholder or aria-label contains `q`, inside shadow roots too
async function locate(page, q) {
  return page.evaluate((q) => {
    const hits = [];
    const visit = (root) => {
      for (const e of root.querySelectorAll("*")) {
        if (e.shadowRoot) visit(e.shadowRoot);
        const r = e.getBoundingClientRect();
        if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue;
        const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(" ");
        const label = [own, e.getAttribute("placeholder"), e.getAttribute("aria-label"), e.value && e.type === "submit" ? e.value : ""].join(" ");
        if (label.replace(/\s+/g, " ").includes(q)) hits.push({ x: r.x + r.width / 2, y: r.y + r.height / 2, a: r.width * r.height });
      }
    };
    visit(document);
    hits.sort((a, b) => a.a - b.a);
    return hits[0] || null;
  }, q);
}

async function makeTake(page, name, { api = process.env.API, vw = +(process.env.VW || 900), outW = +(process.env.OUT_W || 1800), hide = [] } = {}) {
  const W = vw, H = Math.round(vw * 660 / 900), DPR = outW / vw;
  const log = [], frames = [];
  let t0 = Date.now(), cdp = null;
  const now = () => +((Date.now() - t0) / 1000).toFixed(3);

  // Block writes: the take can fill forms freely, nothing reaches the server
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    if (req.isInterceptResolutionHandled()) return;
    const m = req.method();
    if (api && new RegExp(api).test(req.url()) && m !== "GET" && m !== "OPTIONS") { console.log("BLOCKED", m, req.url()); return req.abort(); }
    req.continue();
  });

  const hideCss = ["[class*='feedback' i]", "[id*='feedback' i]", "[class*='intercom' i]", "[id*='hubspot' i]", ...hide].join(", ") + " { display: none !important; }";
  const tidy = () => page.evaluate((css) => {
    if (document.getElementById("__promo_css")) return;
    const s = document.createElement("style"); s.id = "__promo_css"; s.textContent = css; document.head.appendChild(s);
  }, hideCss).catch(() => {});

  return {
    W, H,
    async setup() { await page.setViewport({ width: W, height: H, deviceScaleFactor: DPR }); await wait(800); await tidy(); },
    async start() {
      await tidy();
      // The clock starts after a 0.4 s pre-roll, so frame times stay in order (pre-roll frames get negative times)
      t0 = Date.now() + (process.env.REC ? 400 : 0);
      if (process.env.REC) {
        const dir = `rec-${name}`;
        fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
        cdp = await page.createCDPSession();
        cdp.on("Page.screencastFrame", (f) => {
          const file = String(frames.length + 1).padStart(5, "0") + ".jpg";
          fs.writeFileSync(path.join(dir, file), Buffer.from(f.data, "base64"));
          frames.push([now(), file]);
          cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }).catch(() => {});
        });
        await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: outW, maxHeight: Math.round(H * DPR), everyNthFrame: 1 });
        await wait(400);
      }
    },
    // Moves like a person: glide, short pause, click. Logs the point so the ad can draw its own cursor.
    async press(q) {
      let pt = null;
      for (let i = 0; i < 6 && !pt; i++) { pt = await locate(page, q); if (!pt) await wait(400); }
      if (!pt) throw new Error("no element matching: " + q);
      await wait(650); pt = (await locate(page, q)) || pt; // let smooth scrolls settle
      await page.mouse.move(pt.x, pt.y, { steps: 16 }); await wait(140);
      log.push([now(), Math.round(pt.x), Math.round(pt.y), 1]);
      await page.mouse.click(pt.x, pt.y); await wait(250);
      return pt;
    },
    async type(s, cps = 16) { await page.keyboard.type(s, { delay: 1000 / cps }); },
    wait,
    async stop() {
      if (cdp) { await cdp.send("Page.stopScreencast").catch(() => {}); await cdp.detach().catch(() => {}); }
      fs.writeFileSync(`rec-${name}.json`, JSON.stringify({ W, H, log, frames }));
      console.log(`take ${name}: ${frames.length} frames, ${log.length} clicks`);
    },
  };
}

module.exports = { makeTake, locate };

if (require.main === module) (async () => {
  const [arg, url] = process.argv.slice(2);
  const b = await puppeteer.launch({ executablePath: CHROME, headless: false, userDataDir: process.env.PROFILE || ".chrome-profile", defaultViewport: null, args: ["--window-size=1400,1000"] });
  const [page] = await b.pages();
  if (arg === "login") {
    await page.goto(url);
    console.log("Sign in in the Chrome window, then close it.");
    await new Promise((r) => b.on("disconnected", r));
    return;
  }
  const script = require(path.resolve(arg));
  const take = await makeTake(page, script.name, script.options || {});
  await page.goto(url, { waitUntil: "networkidle2", timeout: 60000 }).catch(() => {});
  await take.setup();
  if (script.prepare) await script.prepare(take, page); // e.g. scroll into position before recording
  await take.start();
  await script.run(take, page);
  await wait(800);
  await take.stop();
  await b.close();
})().catch((e) => { console.error(e); process.exit(1); });
