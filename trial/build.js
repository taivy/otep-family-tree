// Builds each candidate into a static page in dist/ (one .js + one .css, no server).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const candidates = { familychart: 'src/familychart.js', 'elk-svg': 'src/elk-svg.js', reactflow: 'src/reactflow.jsx' };
mkdirSync('dist', { recursive: true });
copyFileSync('trial.css', 'dist/trial.css');
const sizes = {};
for (const [name, entry] of Object.entries(candidates)) {
  await build({
    entryPoints: [entry],
    bundle: true,
    minify: true,
    format: 'iife',
    outfile: `dist/${name}.js`,
    jsx: 'automatic',
    define: { 'process.env.NODE_ENV': '"production"' },
    logLevel: 'warning',
  });
  writeFileSync(`dist/${name}.html`, readFileSync('page.html', 'utf8').replaceAll('__NAME__', name));
  const js = readFileSync(`dist/${name}.js`);
  let css = Buffer.alloc(0);
  try { css = readFileSync(`dist/${name}.css`); } catch { writeFileSync(`dist/${name}.css`, ''); }
  sizes[name] = { jsKB: +(js.length / 1024).toFixed(1), jsGzipKB: +(gzipSync(js).length / 1024).toFixed(1), cssKB: +(css.length / 1024).toFixed(1) };
}
writeFileSync('dist/sizes.json', JSON.stringify(sizes, null, 2));
console.table(sizes);
