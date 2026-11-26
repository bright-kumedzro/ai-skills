// Bundles every rec-<name>.json in a folder into rec-data.js (window.REC = { name: { log, frames } }) for the ad page.
// Usage: node rec-data.cjs [dir]
const fs = require("node:fs");
const path = require("node:path");
const dir = path.resolve(process.argv[2] || ".");
const REC = {};
for (const f of fs.readdirSync(dir)) {
  const m = /^rec-(.+)\.json$/.exec(f);
  if (!m) continue;
  const { log, frames } = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
  REC[m[1]] = { log, frames: frames.slice().sort((a, b) => a[0] - b[0]) };
}
fs.writeFileSync(path.join(dir, "rec-data.js"), "window.REC = " + JSON.stringify(REC) + ";\n");
console.log("rec-data.js:", Object.keys(REC).join(", ") || "(no takes found)");
