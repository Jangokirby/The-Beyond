#!/usr/bin/env node
/* Puts repainted stills into the game. Takes the folder the repaint tool wrote its <wall>-painted.png files into (the same folders stills.js made)
   and writes game-sized JPEGs to public/assets/stills/<case>/<scene>/<north|east|south|west>.jpg. The first-person room view uses them when they exist.
     node tools/room3d/install-stills.js <stills-folder>          (a room with fewer than four painted walls is skipped)                       */
const { chromium } = require("playwright"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..", ".."), src = process.argv[2];
if (!src || !fs.existsSync(src)) { console.error("usage: install-stills.js <stills-folder>"); process.exit(1); }
const FACES = ["north", "east", "south", "west"];
/* a folder is <case>-<scene>; case ids contain hyphens too, so find the split that matches a real map index */
const split = (name) => { for (let i = name.indexOf("-"); i > 0; i = name.indexOf("-", i + 1)) { const c = name.slice(0, i), s = name.slice(i + 1), f = path.join(root, "public/lab/maps", c, "index.json"); if (fs.existsSync(f) && JSON.parse(fs.readFileSync(f, "utf8"))[s]) return [c, s]; } return null; };
(async () => {
  const b = await chromium.launch(), p = await b.newPage(); await p.setContent("<canvas id=c></canvas>"); let n = 0;
  for (const d of fs.readdirSync(src, { withFileTypes: true }).filter((e) => e.isDirectory())) {
    const cs = split(d.name), dir = path.join(src, d.name); if (!cs) { console.log(`${d.name}: no matching map, skipped`); continue; }
    if (!FACES.every((f) => fs.existsSync(path.join(dir, `${f}-painted.png`)))) { console.log(`${d.name}: needs all four *-painted.png, skipped`); continue; }
    const out = path.join(root, "public/assets/stills", cs[0], cs[1]); fs.mkdirSync(out, { recursive: true });
    for (const f of FACES) { const url = "data:image/png;base64," + fs.readFileSync(path.join(dir, `${f}-painted.png`)).toString("base64");
      const jpg = await p.evaluate(async (u) => { const im = new Image(); await new Promise((r, j) => { im.onload = r; im.onerror = j; im.src = u; }); const c = document.getElementById("c"); c.width = 1600; c.height = 1000; c.getContext("2d").drawImage(im, 0, 0, 1600, 1000); return c.toDataURL("image/jpeg", .82); }, url);
      fs.writeFileSync(path.join(out, `${f}.jpg`), Buffer.from(jpg.split(",")[1], "base64")); }
    console.log(`${cs[0]}/${cs[1]}: installed (${FACES.map((f) => Math.round(fs.statSync(path.join(out, f + ".jpg")).size / 1024) + " KB").join(", ")})`); n++;
  }
  await b.close(); console.log(`${n} room(s) installed`);
})();
