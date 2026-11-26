#!/usr/bin/env node
// Render a flyer HTML file to PNG or PDF with headless Chrome, Edge or Chromium.
// Zero dependencies. Node 18 or later.
//
//   node scripts/render.mjs flyer.html --out flyer.png [--size post|square|story|a4|a5|WxH] [--scale N]
//   node scripts/render.mjs flyer.html --out flyer.pdf
//
// Chrome is found from the CHROME_PATH environment variable first, then the usual install places.

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { resolve, extname, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';

const SIZES = {
  post: { w: 1080, h: 1350, print: false },
  square: { w: 1080, h: 1080, print: false },
  story: { w: 1080, h: 1920, print: false },
  a4: { w: 794, h: 1123, print: true, mmW: 210, mmH: 297 },
  a5: { w: 559, h: 794, print: true, mmW: 148, mmH: 210 },
};

function fail(msg) {
  console.error('\nError: ' + msg + '\n');
  process.exit(1);
}

function usage() {
  console.log(`Usage: node scripts/render.mjs <flyer.html> --out <file.png|file.pdf> [options]

Options:
  --out <file>     Output file. The extension (.png or .pdf) picks the format.
  --size <size>    post, square, story, a4, a5, or WxH in pixels (e.g. 1200x630).
                   Default: read from <body class="size-...">. A named size here overrides the class.
  --scale <n>      Pixel density for PNG. Default 1 (300 dpi for a4 and a5).
  --help           Show this help.

Needs Chrome, Edge or Chromium. Set CHROME_PATH if it is not found.`);
}

function parseArgs(argv) {
  const args = { file: null, out: null, size: null, scale: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') { usage(); process.exit(0); }
    else if (a === '--out' || a === '-o') args.out = argv[++i];
    else if (a === '--size') args.size = argv[++i];
    else if (a === '--scale') args.scale = Number(argv[++i]);
    else if (a.startsWith('--')) fail(`Unknown option ${a}. Run with --help.`);
    else if (!args.file) args.file = a;
    else fail(`Unexpected argument ${a}.`);
  }
  if (!args.file) { usage(); process.exit(1); }
  if (!args.out) fail('Missing --out. Example: --out flyer.png or --out flyer.pdf');
  if (args.scale !== null && !(args.scale > 0 && args.scale <= 8)) fail('--scale must be a number between 0 and 8.');
  return args;
}

function which(cmd) {
  const r = spawnSync(process.platform === 'win32' ? 'where' : 'which', [cmd], { encoding: 'utf8' });
  if (r.status === 0) {
    const line = r.stdout.split(/\r?\n/).find(Boolean);
    if (line && existsSync(line.trim())) return line.trim();
  }
  return null;
}

function findBrowser() {
  if (process.env.CHROME_PATH) {
    if (existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
    fail(`CHROME_PATH is set to "${process.env.CHROME_PATH}" but that file does not exist.`);
  }
  const candidates = [];
  if (process.platform === 'win32') {
    const pf = process.env['ProgramFiles'] || 'C:\\Program Files';
    const pf86 = process.env['ProgramFiles(x86)'] || 'C:\\Program Files (x86)';
    const local = process.env['LOCALAPPDATA'];
    candidates.push(
      `${pf}\\Google\\Chrome\\Application\\chrome.exe`,
      `${pf86}\\Google\\Chrome\\Application\\chrome.exe`,
      `${pf86}\\Microsoft\\Edge\\Application\\msedge.exe`,
      `${pf}\\Microsoft\\Edge\\Application\\msedge.exe`,
    );
    if (local) candidates.push(`${local}\\Google\\Chrome\\Application\\chrome.exe`);
  } else if (process.platform === 'darwin') {
    candidates.push(
      '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
      '/Applications/Chromium.app/Contents/MacOS/Chromium',
    );
  }
  for (const c of candidates) if (existsSync(c)) return c;
  if (process.platform !== 'win32') {
    for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge']) {
      const p = which(name);
      if (p) return p;
    }
  }
  fail(`Could not find Chrome, Edge or Chromium.

Fix it one of these ways:
  1. Install Google Chrome (https://www.google.com/chrome) and run this again.
  2. Set CHROME_PATH to the browser file, e.g.  CHROME_PATH="C:\\path\\to\\chrome.exe"
  3. No install at all: open the HTML file in Chrome, press Ctrl+P (Cmd+P on Mac),
     choose "Save as PDF", set Margins to None and turn Headers and footers off.
     For an image, take a screenshot of the page instead.`);
}

function sizeFromBody(html) {
  const m = html.match(/<body\b[^>]*\bclass\s*=\s*["']([^"']*)["']/i);
  if (!m) return null;
  const hit = m[1].split(/\s+/).map((c) => c.match(/^size-(post|square|story|a4|a5)$/)).find(Boolean);
  return hit ? hit[1] : null;
}

function resolveSize(spec) {
  const key = String(spec).toLowerCase();
  if (SIZES[key]) return { name: key, ...SIZES[key] };
  const m = key.match(/^(\d{2,5})x(\d{2,5})$/);
  if (m) return { name: key, w: +m[1], h: +m[2], print: false };
  fail(`Unknown size "${spec}". Use post, square, story, a4, a5 or WxH such as 1200x630.`);
}

function pngSize(file) {
  const b = readFileSync(file);
  if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47) return null;
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

const args = parseArgs(process.argv.slice(2));
const input = resolve(args.file);
if (!existsSync(input)) fail(`Cannot find ${args.file}`);
const out = resolve(args.out);
const ext = extname(out).toLowerCase();
if (ext !== '.png' && ext !== '.pdf') fail('--out must end in .png or .pdf');

const html = readFileSync(input, 'utf8');
const sizeSpec = args.size || sizeFromBody(html);
if (!sizeSpec) fail('No size given and no size class on <body>. Pass --size post|square|story|a4|a5|WxH, or add class="size-post" to <body>.');
const size = resolveSize(sizeSpec);

const chrome = findBrowser();
const profile = mkdtempSync(join(tmpdir(), 'flyer-render-'));

// If --size names a different size class than <body class>, render a temporary copy with the class swapped,
// next to the original so photo.jpg, logo files and so on still resolve.
let page = input;
let tempPage = null;
if (SIZES[String(sizeSpec).toLowerCase()] && sizeFromBody(html) !== size.name) {
  const swapped = html.replace(/(<body(?=[\s>])[^>]*?[\s]class\s*=\s*["'])([^"']*)(["'])/i, (m, a, cls, c) => {
    const rest = cls.split(/\s+/).filter((x) => x && !/^size-/.test(x));
    return a + ['size-' + size.name, ...rest].join(' ') + c;
  });
  tempPage = join(dirname(input), `.render-${process.pid}.html`);
  writeFileSync(tempPage, swapped);
  page = tempPage;
}
const url = pathToFileURL(page).href;
const base = [
  '--headless=new',
  '--disable-gpu',
  '--no-first-run',
  '--no-default-browser-check',
  '--hide-scrollbars',
  '--allow-file-access-from-files',
  `--user-data-dir=${profile}`,
  '--virtual-time-budget=5000', // lets web fonts and images load
];

function run(extra) {
  const r = spawnSync(chrome, [...base, ...extra, url], { encoding: 'utf8', timeout: 120000 });
  return r;
}

try {
  if (ext === '.png') {
    // A4 and A5 render at 300 dpi unless --scale says otherwise.
    const scale = args.scale ?? (size.print ? 300 / 96 : 1);
    const r = run([
      `--screenshot=${out}`,
      `--window-size=${size.w},${size.h}`,
      `--force-device-scale-factor=${scale}`,
    ]);
    if (!existsSync(out)) fail(`Chrome did not write the PNG.\n${(r.stderr || '').slice(-600)}`);
    const dim = pngSize(out);
    const want = { w: Math.round(size.w * scale), h: Math.round(size.h * scale) };
    if (!dim) console.warn('Warning: output does not look like a PNG.');
    else if (Math.abs(dim.w - want.w) > 2 || Math.abs(dim.h - want.h) > 2) {
      console.warn(`Warning: expected about ${want.w}x${want.h}px but got ${dim.w}x${dim.h}px. Check the size class on <body> and that the layout has no scrollbars or extra margin.`);
    }
    console.log(`Wrote ${out}${dim ? ` (${dim.w}x${dim.h}px)` : ''}`);
  } else {
    // Print layout comes from the page's own @page rule. Social sizes get a page of their own size.
    const flag = (name) => [`--${name}`];
    let r = run([`--print-to-pdf=${out}`, ...flag('no-pdf-header-footer')]);
    if (!existsSync(out)) r = run([`--print-to-pdf=${out}`, ...flag('print-to-pdf-no-header')]);
    if (!existsSync(out)) fail(`Chrome did not write the PDF.\n${(r.stderr || '').slice(-600)}`);
    if (!size.print) console.warn('Note: this is a social size. The PDF uses the page size set inside the HTML (@page), which may differ from the screen size.');
    console.log(`Wrote ${out} (${(statSync(out).size / 1024).toFixed(0)} KB)`);
  }
} finally {
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* ignore */ }
  if (tempPage) { try { rmSync(tempPage, { force: true }); } catch { /* ignore */ } }
}
