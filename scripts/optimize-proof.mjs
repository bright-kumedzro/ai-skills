#!/usr/bin/env node
// One-off helper: makes web-sized JPGs (<= 200 KB) of the flyer PNGs in proof/flyer/.
// Needs puppeteer-core and a local Chrome/Edge (not run on Vercel; the results are committed in site/examples/assets/).
// Usage: PUPPETEER_DIR=path/to/node_modules node scripts/optimize-proof.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const nm = process.env.PUPPETEER_DIR || join(root, '..', 'holeshot', 'node_modules');
const { default: puppeteer } = await import(pathToFileURL(join(nm, 'puppeteer-core', 'lib', 'esm', 'puppeteer', 'puppeteer-core.js')).href);
const chrome = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const jobs = [['flyer/cake-offer-post.png', 'flyer/cake-offer-post.jpg', 900], ['flyer/cake-offer-story.png', 'flyer/cake-offer-story.jpg', 720],
  ['product-promo-video/reveal-ad-poster.jpg', 'promo/reveal-ad-poster.jpg', 1280], ['product-promo-video/probe-sheet.jpg', 'promo/probe-sheet.jpg', 1400], ['product-promo-video/final-sheet.jpg', 'promo/final-sheet.jpg', 1600]];
const browser = await puppeteer.launch({ executablePath: chrome, headless: true });
const page = await browser.newPage();
for (const [src, dst, width] of jobs) {
  const b64 = readFileSync(join(root, 'proof', src)).toString('base64');
  const out = await page.evaluate(async (b64, width) => {
    const img = new Image(); img.src = 'data:image/*;base64,' + b64; await img.decode();
    const c = document.createElement('canvas'); c.width = width; c.height = Math.round(img.height * width / img.width);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    let q = 0.9, blob;
    for (; q > 0.4; q -= 0.05) { blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', q)); if (blob.size <= 190000) break; }
    const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const x of buf) s += String.fromCharCode(x);
    return { b64: btoa(s), w: c.width, h: c.height, q };
  }, b64, width);
  writeFileSync(join(root, 'site', 'examples', 'assets', dst), Buffer.from(out.b64, 'base64'));
  console.log(dst, out.w + 'x' + out.h, 'q=' + out.q.toFixed(2), (Buffer.from(out.b64, 'base64').length / 1024).toFixed(0) + ' KB');
}
await browser.close();
