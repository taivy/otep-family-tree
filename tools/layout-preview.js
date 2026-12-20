// Dev preview for the auto-layout (issue #5): draws each §9.1 fixture with
// plain lines and saves PNGs. Lines here are a rough stand-in until the real
// connectors land in #6. Needs Playwright with Chromium available.
// Usage: npm run layout:preview -- [outDir] [case...]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { layoutFamily } from '../src/layout/index.js';
import { CASES, documentFor } from '../fixtures/layout-cases.js';

const outDir = process.argv[2] || 'dist/layout-preview';
const only = process.argv.slice(3);

export function toSvg(doc, layout, title) {
  const pad = 24;
  const head = 30;
  const parts = [];
  const line = (pts, cls = 'l') => parts.push(`<polyline class="${cls}" points="${pts.map((p) => p.join(',')).join(' ')}"/>`);
  for (const u of doc.unions) {
    const p = layout.unions[u.id];
    const [a, b] = u.partners.map((id) => layout.cards[id]).sort((m, n) => m.x - n.x);
    let jy = p.y;
    if (p.adjacent) line([[a.x + a.w, p.y], [b.x, p.y]]);
    else {
      jy = a.y + a.h + 10;
      line([[a.x + a.w / 2, a.y + a.h], [a.x + a.w / 2, jy], [b.x + b.w / 2, jy], [b.x + b.w / 2, b.y + b.h]], 'l far');
    }
    // trunk through skipped rows, then a bus above each children row
    let x = p.x;
    let y = jy;
    for (const t of p.trunk) {
      line([[x, y], [x, t.top - 14], [t.x, t.top - 14], [t.x, t.bottom]]);
      x = t.x;
      y = t.bottom;
    }
    const rows = new Map();
    for (const c of u.children) {
      const k = layout.cards[c];
      if (!k) continue;
      rows.set(k.y, [...(rows.get(k.y) ?? []), k]);
    }
    for (const [top, kids] of rows) {
      const busY = top - 18;
      const xs = kids.map((k) => k.x + k.w / 2);
      line([[x, y], [x, busY]]);
      line([[Math.min(x, ...xs), busY], [Math.max(x, ...xs), busY]]);
      for (const cx of xs) line([[cx, busY], [cx, top]]);
    }
    parts.push(`<circle cx="${p.x}" cy="${jy}" r="4" class="dot"/>`);
  }
  for (const person of doc.people) {
    const c = layout.cards[person.id];
    parts.push(`<rect x="${c.x}" y="${c.y}" width="${c.w}" height="${c.h}" rx="8" class="card${person.unknown ? ' unk' : ''}"/>`);
    parts.push(`<text x="${c.x + c.w / 2}" y="${c.y + c.h / 2 + 5}">${person.unknown ? 'Unknown' : person.name}</text>`);
  }
  const w = layout.width + 2 * pad;
  const h = layout.height + 2 * pad + head;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad - head} ${w} ${h}" width="${w}" height="${h}">
<style>.l{fill:none;stroke:#555;stroke-width:1.6}.far{stroke-dasharray:4 3}.dot{fill:#c0392b}.card{fill:#fff;stroke:#7a6a9a;stroke-width:1.5}.unk{fill:#eee;stroke-dasharray:4 3}
text{font:14px sans-serif;text-anchor:middle;fill:#222}.t{font-weight:bold;text-anchor:start}</style>
<rect x="${-pad}" y="${-pad - head}" width="${w}" height="${h}" fill="#faf8f3"/>
<text class="t" x="0" y="-18">${title}</text>${parts.join('')}</svg>`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 2 });
  for (const id of only.length ? only : Object.keys(CASES)) {
    const { doc } = documentFor(id);
    const layout = await layoutFamily(doc);
    const svg = toSvg(doc, layout, CASES[id].title);
    await page.setContent(`<body style="margin:0">${svg}</body>`);
    await page.locator('svg').screenshot({ path: `${outDir}/${id}.png` });
    console.log(id, layout.notes.join(' '));
  }
  await browser.close();
}
