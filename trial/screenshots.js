// Serves dist/ statically and screenshots every candidate on every case.
// Writes dist/shots/<case>-<candidate>.png and dist/results.json.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { createServer } from 'node:http';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { CASES } from './src/fixtures.js';

const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const server = createServer((req, res) => {
  const path = join('dist', decodeURIComponent(new URL(req.url, 'http://x').pathname));
  try {
    res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }).end(readFileSync(path));
  } catch {
    res.writeHead(404).end();
  }
}).listen(0);
const base = `http://localhost:${server.address().port}`;

const candidates = (process.env.ONLY || 'familychart,elk-svg,reactflow').split(',');
const cases = process.env.CASES ? process.env.CASES.split(',') : Object.keys(CASES);
mkdirSync('dist/shots', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 620 }, deviceScaleFactor: 2 });
const results = {};
for (const caseId of cases) {
  for (const cand of candidates) {
    const errors = [];
    page.removeAllListeners('console');
    page.removeAllListeners('pageerror');
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`${base}/${cand}.html?f=${caseId}`);
    let info = null;
    try {
      await page.waitForFunction(() => window.__trial?.ready, null, { timeout: 8000 });
      info = await page.evaluate(() => window.__trial);
    } catch {
      errors.push('did not finish drawing within 8s');
    }
    await page.waitForTimeout(250);
    await page.screenshot({ path: `dist/shots/${caseId}-${cand}.png` });
    results[`${caseId}/${cand}`] = { ...info, errors };
    console.log(caseId, cand, JSON.stringify(info), errors.slice(0, 2).join(' | '));
  }
}
writeFileSync('dist/results.json', JSON.stringify(results, null, 2));
await browser.close();
server.close();
