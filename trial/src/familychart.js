// Candidate 1: family-chart (D3). Uses the library's own layout and drawing.
import * as f3 from 'family-chart';
import 'family-chart/styles/family-chart.css';
import { currentCase, docWith, header, done } from './common.js';

const c = currentCase();
header('family-chart', c);

/** Convert our canonical document to family-chart's per-person format. */
export function toFamilyChart(doc) {
  const rec = new Map(
    doc.people.map((p) => [p.id, { id: p.id, data: { 'first name': p.unknown ? 'Unknown' : p.name, gender: undefined }, rels: { parents: [], spouses: [], children: [] } }]),
  );
  for (const u of doc.unions) {
    const [a, b] = u.partners;
    // family-chart requires gender 'M' | 'F' to order parents. Our data has no sex
    // field (spec DATA-03), so derive it from partner slot; a person in two unions
    // keeps the first slot they were seen in.
    rec.get(a).data.gender ??= 'M';
    rec.get(b).data.gender ??= rec.get(a).data.gender === 'M' ? 'F' : 'M';
    rec.get(a).rels.spouses.push(b);
    rec.get(b).rels.spouses.push(a);
    for (const ch of u.children) {
      rec.get(a).rels.children.push(ch);
      rec.get(b).rels.children.push(ch);
      rec.get(ch).rels.parents.push(a, b);
    }
  }
  for (const r of rec.values()) r.data.gender ??= 'M';
  return [...rec.values()];
}

const doc = docWith(c, c.view?.collapsed ?? []);
const t0 = performance.now();
const chart = f3
  .createChart('#chart', toFamilyChart(doc))
  .setTransitionTime(0)
  .setCardXSpacing(260)
  .setCardYSpacing(110)
  .setShowSiblingsOfMain(true);
chart.setCardHtml().setCardDisplay([['first name']]);
if (c.view) chart.setAncestryDepth(c.view.depth).setProgenyDepth(c.view.depth);
chart.updateMainId(c.focal);
chart.updateTree({ initial: true, tree_position: 'fit' });

setTimeout(() => {
  const ids = [...document.querySelectorAll('#chart .card_cont')].map((n) => n.__data__?.data?.id).filter(Boolean);
  const drawn = new Set(ids).size;
  done({ ms: Math.round(performance.now() - t0), people: doc.people.length, drawn, duplicates: ids.length - drawn });
}, 300);
