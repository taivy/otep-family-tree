// ELK.js layered layout for a family document. Shared by the "ELK + SVG" and
// "React Flow" candidates so they differ only in drawing.
//
// Plain ELK does not know that partners belong side by side (LAY-03), so each
// group of people joined by partnerships becomes one ELK node (a "family
// block") with the members in a fixed left-to-right order. Child edges leave the
// block from a port at the union's midpoint and enter the child's own slot in
// its block, so ELK's crossing reduction and placement work on whole couples.
// ?elk=raw switches the block step off to show what plain ELK does.
import ELK from 'elkjs/lib/elk.bundled.js';

export const CARD_W = 120;
export const CARD_H = 48;
const GAP = 34; // horizontal gap between partners inside a block (room for the dot)

const elk = new ELK();
const RAW = typeof location !== 'undefined' && new URLSearchParams(location.search).get('elk') === 'raw';

const OPTIONS = {
  'elk.algorithm': 'layered',
  'elk.direction': 'DOWN',
  'elk.layered.layering.strategy': 'NETWORK_SIMPLEX',
  'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
  'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
  'elk.spacing.nodeNode': '28',
  'elk.layered.spacing.nodeNodeBetweenLayers': '56',
  'elk.separateConnectedComponents': 'true',
  'elk.spacing.componentComponent': '60',
};

/** @param {import('../../src/core/model.js').FamilyDocument} doc */
export async function layoutElk(doc) {
  return RAW ? layoutRaw(doc) : layoutBlocks(doc);
}

/** Groups of people linked by partnerships, each in a left-to-right order. */
function familyBlocks(doc) {
  const partners = new Map(doc.people.map((p) => [p.id, []]));
  for (const u of doc.unions) {
    partners.get(u.partners[0]).push(u.partners[1]);
    partners.get(u.partners[1]).push(u.partners[0]);
  }
  const seen = new Set();
  const blocks = [];
  for (const p of doc.people) {
    if (seen.has(p.id)) continue;
    // Collect the component, then order it as a path: start from an end
    // (someone with one partner) and walk, so chains like A-B-C stay in order.
    const comp = [];
    const stack = [p.id];
    seen.add(p.id);
    while (stack.length) {
      const id = stack.pop();
      comp.push(id);
      for (const q of partners.get(id)) if (!seen.has(q)) (seen.add(q), stack.push(q));
    }
    const start = comp.find((id) => partners.get(id).length === 1) ?? comp[0];
    const order = [];
    const placed = new Set();
    const visit = (id) => {
      placed.add(id);
      order.push(id);
      // Visit the partner with fewest other partners first so a chain unrolls.
      const next = partners.get(id).filter((q) => !placed.has(q)).sort((a, b) => partners.get(a).length - partners.get(b).length);
      for (const q of next) if (!placed.has(q)) visit(q);
    };
    visit(start);
    blocks.push(order);
  }
  return blocks;
}

async function layoutBlocks(doc) {
  const blocks = familyBlocks(doc);
  const blockOf = new Map();
  const slot = new Map();
  blocks.forEach((members, bi) => members.forEach((id, i) => (blockOf.set(id, bi), slot.set(id, i))));
  const cx = (id) => slot.get(id) * (CARD_W + GAP) + CARD_W / 2;

  const ports = blocks.map(() => []);
  const edges = [];
  for (const u of doc.unions) {
    const bi = blockOf.get(u.partners[0]);
    const ux = (cx(u.partners[0]) + cx(u.partners[1])) / 2;
    if (u.children.length) ports[bi].push({ id: `${u.id}:out`, x: ux, y: CARD_H, side: 'SOUTH' });
    for (const ch of u.children) {
      const cb = blockOf.get(ch);
      if (cb === bi) continue; // child in its parents' own block (rare); drawn, but not a layout constraint
      ports[cb].push({ id: `${ch}:in`, x: cx(ch), y: 0, side: 'NORTH' });
      edges.push({ id: `${u.id}>${ch}`, sources: [`${u.id}:out`], targets: [`${ch}:in`] });
    }
  }

  const graph = {
    id: 'root',
    layoutOptions: OPTIONS,
    children: blocks.map((members, bi) => ({
      id: `b${bi}`,
      width: members.length * CARD_W + (members.length - 1) * GAP,
      height: CARD_H,
      layoutOptions: { 'elk.portConstraints': 'FIXED_POS' },
      ports: dedupe(ports[bi]).map((p) => ({
        id: p.id,
        x: p.x,
        y: p.y,
        width: 0,
        height: 0,
        layoutOptions: { 'elk.port.side': p.side },
      })),
    })),
    edges,
  };
  const out = await elk.layout(graph);
  const cards = new Map();
  out.children.forEach((n, bi) => {
    blocks[bi].forEach((id, i) => cards.set(id, { x: n.x + i * (CARD_W + GAP), y: n.y, w: CARD_W, h: CARD_H }));
  });
  return { cards, width: out.width, height: out.height };
}

const dedupe = (ps) => [...new Map(ps.map((p) => [p.id, p])).values()];

/** Plain ELK: people and union dots as separate nodes, no family knowledge. */
async function layoutRaw(doc) {
  const graph = {
    id: 'root',
    layoutOptions: { ...OPTIONS, 'elk.layered.spacing.nodeNodeBetweenLayers': '22' },
    children: [
      ...doc.people.map((p) => ({ id: p.id, width: CARD_W, height: CARD_H })),
      ...doc.unions.map((u) => ({ id: u.id, width: 8, height: 8 })),
    ],
    edges: doc.unions.flatMap((u) => [
      ...u.partners.map((p, i) => ({ id: `${u.id}-p${i}`, sources: [p], targets: [u.id] })),
      ...u.children.map((c) => ({ id: `${u.id}-c-${c}`, sources: [u.id], targets: [c] })),
    ]),
  };
  const out = await elk.layout(graph);
  const people = new Set(doc.people.map((p) => p.id));
  const cards = new Map();
  for (const n of out.children) if (people.has(n.id)) cards.set(n.id, { x: n.x, y: n.y, w: n.width, h: n.height });
  return { cards, width: out.width, height: out.height };
}
