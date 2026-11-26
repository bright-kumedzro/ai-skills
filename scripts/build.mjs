#!/usr/bin/env node
// Validate every skill and zip each one into site/downloads/<name>.zip. Zero dependencies.
import { readdirSync, readFileSync, statSync, mkdirSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';
import { buildExamples } from './examples.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const skillsDir = join(root, 'skills');
const outDir = join(root, 'site', 'downloads');

let errors = 0;
const fail = (msg) => { console.error('ERROR: ' + msg); errors++; };

// ---------- frontmatter ----------
function parseFrontmatter(text) {
  const m = text.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  if (!m) return null;
  const out = {};
  const lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const kv = lines[i].match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (!kv) continue;
    let val = kv[2].trim();
    if (val === '>' || val === '|' || val === '>-' || val === '|-') {
      const parts = [];
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1])) parts.push(lines[++i].trim());
      val = parts.join(' ');
    } else if (/^(["']).*\1$/.test(val)) val = val.slice(1, -1);
    out[kv[1]] = val;
  }
  return out;
}

function validate(dir) {
  const file = join(skillsDir, dir, 'SKILL.md');
  if (!existsSync(file)) return fail(`${dir}: missing SKILL.md`);
  const fm = parseFrontmatter(readFileSync(file, 'utf8'));
  if (!fm) return fail(`${dir}/SKILL.md: no frontmatter (it must start with --- and end with ---)`);
  if (!fm.name) fail(`${dir}/SKILL.md: missing "name"`);
  else {
    if (fm.name !== dir) fail(`${dir}/SKILL.md: name "${fm.name}" must equal the folder name "${dir}"`);
    if (fm.name.length > 64) fail(`${dir}/SKILL.md: name is ${fm.name.length} characters, the limit is 64`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fm.name)) fail(`${dir}/SKILL.md: name "${fm.name}" must be lowercase letters, digits and single hyphens`);
  }
  if (!fm.description) fail(`${dir}/SKILL.md: missing "description"`);
  else if (fm.description.length > 1024) fail(`${dir}/SKILL.md: description is ${fm.description.length} characters, the limit is 1024`);
  return fm;
}

// ---------- zip writer ----------
const crcTable = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function crc32(buf) { let c = 0xffffffff; for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

function makeZip(entries) { // entries: [{ name, data: Buffer }]
  const chunks = [], central = [];
  let offset = 0;
  const date = new Date(); // DOS time
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const dosDate = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const deflated = deflateRawSync(data, { level: 9 });
    const useDeflate = deflated.length < data.length;
    const body = useDeflate ? deflated : data;
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(useDeflate ? 8 : 0, 8); local.writeUInt16LE(dosTime, 10); local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(body.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28);
    chunks.push(local, nameBuf, body);
    const cen = Buffer.alloc(46);
    cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(20, 4); cen.writeUInt16LE(20, 6); cen.writeUInt16LE(0x0800, 8);
    cen.writeUInt16LE(useDeflate ? 8 : 0, 10); cen.writeUInt16LE(dosTime, 12); cen.writeUInt16LE(dosDate, 14);
    cen.writeUInt32LE(crc, 16); cen.writeUInt32LE(body.length, 20); cen.writeUInt32LE(data.length, 24);
    cen.writeUInt16LE(nameBuf.length, 28); cen.writeUInt32LE(offset, 42);
    central.push(cen, nameBuf);
    offset += 30 + nameBuf.length + body.length;
  }
  const cenBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(cenBuf.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...chunks, cenBuf, end]);
}

function collect(dir, base, out = []) {
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith('.')) continue;                 // dotfiles
    const full = join(dir, name);
    if (statSync(full).isDirectory()) {
      if (name === 'examples' || name === 'node_modules') continue;
      collect(full, base, out);
    } else out.push({ name: relative(base, full).split(sep).join('/'), data: readFileSync(full) });
  }
  return out;
}

// ---------- run ----------
const dirs = readdirSync(skillsDir).filter((d) => statSync(join(skillsDir, d)).isDirectory() && !d.startsWith('.'));
if (!dirs.length) fail('no skills found in skills/');
const skills = [];
for (const d of dirs) { const fm = validate(d); if (fm) skills.push({ dir: d, fm }); }
if (errors) { console.error(`\nBuild failed: ${errors} problem(s).`); process.exit(1); }

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
for (const { dir } of skills) {
  const base = join(skillsDir, dir);
  const entries = collect(base, skillsDir); // paths start with <name>/
  const zip = makeZip(entries);
  writeFileSync(join(outDir, `${dir}.zip`), zip);
  console.log(`${dir}.zip  ${entries.length} files  ${(zip.length / 1024).toFixed(1)} KB`);
}
buildExamples(root);
console.log(`\nOK:${skills.length} skills validated and zipped to site/downloads/`);
