// Candidate 2: ELK.js layout + our own plain SVG drawing. No framework.
import { layoutElk } from './layout-elk.js';
import { unionGeometry, toPath } from './geometry.js';
import { currentCase, docWith, header, done } from './common.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs = {}, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.appendChild(e);
  return e;
};

const c = currentCase();
header('ELK.js + plain SVG', c);
const host = document.getElementById('chart');
const collapsed = new Set(c.view?.collapsed ?? []);

async function draw() {
  const t0 = performance.now();
  const doc = docWith(c, collapsed);
  const { cards, width, height } = await layoutElk(doc);
  const geo = unionGeometry(doc, cards);
  const pad = 20;
  host.replaceChildren();
  const svg = el('svg', { viewBox: `${-pad} ${-pad} ${width + 2 * pad} ${height + 2 * pad}`, width: '100%', height: '100%' }, host);
  const lines = el('g', { class: 'lines' }, svg);
  for (const g of geo) {
    el('path', { d: toPath(g.lines), class: 'link' }, lines);
    el('circle', { cx: g.junction.x, cy: g.junction.y, r: 3.5, class: 'dot' }, lines);
  }
  const hasKids = new Set(doc.unions.filter((u) => u.children.length).flatMap((u) => u.partners));
  for (const p of doc.people) {
    const b = cards.get(p.id);
    const g = el('g', { class: `card${p.id === c.focal ? ' focal' : ''}${p.unknown ? ' unknown' : ''}`, transform: `translate(${b.x},${b.y})` }, svg);
    el('rect', { width: b.w, height: b.h, rx: 8 }, g);
    el('text', { x: b.w / 2, y: b.h / 2 + 5, 'text-anchor': 'middle' }, g).textContent = p.unknown ? 'Unknown' : p.name;
    if (c.view && (hasKids.has(p.id) || collapsed.has(p.id))) {
      const t = el('text', { x: b.w - 10, y: 14, class: 'toggle', 'text-anchor': 'middle' }, g);
      t.textContent = collapsed.has(p.id) ? '+' : '−';
      g.style.cursor = 'pointer';
      g.addEventListener('click', () => {
        collapsed.has(p.id) ? collapsed.delete(p.id) : collapsed.add(p.id);
        draw();
      });
    }
  }
  done({ ms: Math.round(performance.now() - t0), people: doc.people.length, drawn: doc.people.length });
}
draw();
