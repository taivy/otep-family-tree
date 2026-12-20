// Small helpers shared by the candidate pages.
import { CASES, caseFromUrl } from './fixtures.js';
import { projectFamily, applyCollapse } from '../../src/core/index.js';

export function currentCase() {
  const id = caseFromUrl();
  return { id, ...CASES[id] };
}

/** Document to draw for a case and a set of collapsed ids (viewer cases re-project). */
export function docWith(c, collapsed) {
  if (!c.view) return c.doc;
  const v = applyCollapse(projectFamily(c.doc, c.focal, c.view.depth), collapsed);
  return { schemaVersion: 1, people: v.people, unions: v.unions };
}

export function header(candidate, c) {
  const h = document.createElement('header');
  h.innerHTML = `<b>${candidate}</b> · ${c.title}<br><small>${c.note}</small>`;
  document.body.prepend(h);
}

/** Signals the screenshot script that drawing has finished. */
export function done(extra = {}) {
  window.__trial = { ready: true, ...extra };
}

/** Placeholder portrait: the person's own icon if the data has one, else a coloured initial. */
export function avatar(p) {
  if (p.image) return { src: p.image };
  if (p.unknown) return { initial: '?', color: '#b9ad9c' };
  let h = 0;
  for (const ch of p.id) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return { initial: p.name[0].toUpperCase(), color: `hsl(${h} 35% 55%)` };
}
