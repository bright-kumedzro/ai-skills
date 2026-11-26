// Footage capture for the Reveal ad. Output: cap/<clip>/0001.jpg ... at 25 fps, viewport 1120x821 (shown 840 wide in the ad).
// Usage: node capture-reveal.cjs <clip,clip,...>   clips: fire clone curl words count chrome use
const { createRequire } = require('node:module');
const puppeteer = createRequire('C:/Users/BrightKumedzro/Downloads/Projects/Development/holeshot/node_modules/')('puppeteer-core');
const fs = require('node:fs'), path = require('node:path');
const BASE = 'http://localhost:5179', W = 1120, H = 821, DT = 40;
const ease = (t) => t * t * (3 - 2 * t);
const want = (process.argv[2] || 'fire,clone,curl,words,count,chrome,use').split(',');
const log = {};
const ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--hide-scrollbars'];
const shot = async (tab, dir, n) => { await tab.screenshot({ path: path.join(dir, String(n).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 90 }); };
const out = (name) => { const d = path.join(__dirname, 'cap', name); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); return d; };

// virtual clock so time-driven scroll effects (chrome) advance deterministically
const VCLOCK = () => {
  let vt = 0, q = [], id = 0;
  performance.now = () => vt;
  window.requestAnimationFrame = (cb) => { q.push([++id, cb]); return id; };
  window.cancelAnimationFrame = (i) => { q = q.filter((x) => x[0] !== i); };
  window.__step = (dt) => { vt += dt; const run = q; q = []; for (const [, cb] of run) cb(vt); };
};

(async () => {
  const browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: 'new', args: ARGS });
  // image reveals on the site's deterministic capture clock (60 frames = 2.4 s of motion + holds, 78 frames = 3.1 s)
  for (const id of ['fire', 'clone', 'curl'].filter((x) => want.includes(x))) {
    const dir = out(id), N = 78, HOLD0 = 4, HOLD1 = 12, PEND = 0.95;
    const tab = await browser.newPage();
    await tab.setViewport({ width: W, height: H });
    tab.on('pageerror', (e) => console.log(id, 'pageerror', e.message));
    await tab.goto(`${BASE}/${id}.html?capture=${id}`, { waitUntil: 'networkidle0' });
    await tab.waitForFunction(() => window.__capture, { polling: 300, timeout: 30000 });
    await tab.evaluate(() => window.__capture.prime(0, 3000));
    const run = N - HOLD0 - HOLD1;
    for (let i = 0; i < N; i++) {
      const k = Math.min(1, Math.max(0, (i - HOLD0) / run));
      let pv = (id === 'fire' ? 0.005 + (PEND - 0.005) * ease(Math.max(0, k * 1.15 - 0.15)) : PEND * ease(k)) * (i < HOLD0 ? 0 : 1);
      if (id === 'fire' && i >= HOLD0) pv = Math.max(pv, 0.005);
      await tab.evaluate((p, t) => window.__capture.frame(p, t, 0), pv, 4000 + i * DT);
      await shot(tab, dir, i + 1);
    }
    console.log('done', id, N); await tab.close();
  }
  // scroll effects: scroll position per frame on the virtual clock
  const scrollClip = async (name, { section, a, b, N, hold = 6, setup }) => {
    const VW = 840, VH = 616;
    const dir = out(name);
    const tab = await browser.newPage();
    await tab.evaluateOnNewDocument(VCLOCK);
    await tab.setViewport({ width: VW, height: VH });
    tab.on('pageerror', (e) => console.log(name, 'pageerror', e.message));
    // the demo page's stale stat reads "17 reveal effects"; show 18 (the true count) in this footage only
    await tab.setRequestInterception(true);
    tab.on('request', async (req) => {
      if (req.isNavigationRequest() && req.url().endsWith('/scroll.html')) {
        const html = (await (await fetch(req.url())).text()).replace(/(<dt class="sd-n">)17(<\/dt><dd>reveal effects)/, '$118$2');
        return req.respond({ status: 200, contentType: 'text/html', body: html });
      }
      req.continue();
    });
    await tab.goto(`${BASE}/scroll.html`, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 800));
    if (setup) await setup(tab);
    if (name === 'count') await tab.evaluate(() => document.querySelectorAll('#count dd').forEach((d) => { d.textContent = d.textContent.replace(/^17 reveal/, '18 reveal'); }));
    const top = await tab.$eval(`#${section}`, (e) => e.getBoundingClientRect().top + scrollY);
    const settle = async () => { for (let k = 0; k < 2; k++) { await tab.evaluate((dt) => window.__step(dt), DT / 2); await new Promise((r) => setTimeout(r, 40)); } };
    // warm-up: sit at the start for a moment so effects initialise
    await tab.evaluate((y) => scrollTo(0, y), top + VH * a); for (let k = 0; k < 6; k++) await settle();
    for (let i = 0; i < N; i++) {
      const k = Math.min(1, i / (N - hold - 1));
      await tab.evaluate((y) => scrollTo(0, y), top + VH * (a + (b - a) * ease(k)));
      await settle();
      await shot(tab, dir, i + 1);
    }
    console.log('done', name, N); await tab.close();
  };
  if (want.includes('words')) await scrollClip('words', { section: 'words', a: 0.0, b: 0.75, N: 78, hold: 14 });
  if (want.includes('count')) await scrollClip('count', { section: 'count', a: -0.25, b: 0.3, N: 66, hold: 20 });
  if (want.includes('chrome')) await scrollClip('chrome', { section: 'chrome', a: -0.1, b: 0.5, N: 66, hold: 20, setup: async (tab) => { await tab.click('.sd-tints [data-tint="#d4af37"]'); await new Promise((r) => setTimeout(r, 500)); } });
  // developer page: the real /use "Add it" block; the command is typed into the page's own <pre>, then the snippet shows
  if (want.includes('use')) {
    const dir = out('use'), N = 105;
    const tab = await browser.newPage();
    await tab.setViewport({ width: 700, height: 513, deviceScaleFactor: 1.2 });
    await tab.goto(`${BASE}/use.html`, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 800));
    await tab.evaluate(() => {
      const h = document.querySelector("pre");
      const pres = [...document.querySelectorAll('pre')];
      const p1 = pres.find((p) => p.textContent.startsWith('npm install')), p2 = p1.nextElementSibling;
      window.__cmd = p1.textContent; window.__p1 = p1; window.__p2 = p2;
      p1.textContent = ''; p2.style.visibility = 'hidden';
      scrollTo(0, h.getBoundingClientRect().top + scrollY - 44);
    });
    for (let i = 0; i < N; i++) {
      await tab.evaluate((i) => {
        const n = Math.min(window.__cmd.length, Math.max(0, Math.round((i - 14) * 1.6)));
        window.__p1.textContent = window.__cmd.slice(0, n) + (i < 55 && (i >> 3) % 2 === 0 ? '▌' : '');
        window.__p2.style.visibility = i >= 52 ? 'visible' : 'hidden';
        window.__p2.style.opacity = Math.min(1, Math.max(0, (i - 52) / 8));
      }, i);
      await new Promise((r) => setTimeout(r, 30));
      await shot(tab, dir, i + 1);
    }
    console.log('done use', N); await tab.close();
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
