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

export const CARD_W = 150;
export const CARD_H = 52;
const GAP = 34; // horizontal gap between partners inside a block (room for the dot)

const elk = new ELK();
const QS = typeof location !== 'undefined' ? new URLSearchParams(location.search) : new URLSearchParams();
const RAW = QS.get('elk') === 'raw';

const OPTIONS = {
  'elk.algorithm': 'layered',
  'elk.direction': 'DOWN',
  'elk.layered.layering.strategy': 'NETWORK_SIMPLEX',
  'elk.layered.nodePlacement.strategy': QS.get('np') || 'LINEAR_SEGMENTS',
  ...(QS.get('bk') ? { 'elk.layered.nodePlacement.bk.fixedAlignment': QS.get('bk') } : {}),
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
  // Pass 1 with each family block in its natural order; then flip any block
  // whose members sit closer to their own parents the other way round (so
  // Willow-Rowan instead of Rowan-Willow when Rowan's parents are on the
  // right), and lay out again. Finally straighten only children.
  let blocks = familyBlocks(doc);
  let first = await elkPass(doc, blocks);
  if (QS.get('flip') !== 'off') {
    const flipped = blocks.map((members) => (members.length > 1 && prefersFlip(doc, members, first.cards) ? [...members].reverse() : members));
    if (flipped.some((m, i) => m !== blocks[i])) {
      blocks = flipped;
      first = await elkPass(doc, blocks);
    }
  }
  if (QS.get('straighten') !== 'off') {
    centerParents(doc, blocks, first.cards);
    straightenOnlyChildren(doc, blocks, first.cards);
  }
  return bounds(first.cards);
}

/** Does reversing this block bring its members nearer to their parents' unions? */
function prefersFlip(doc, members, cards) {
  const parentX = new Map();
  for (const u of doc.unions) {
    const a = cards.get(u.partners[0]);
    const b = cards.get(u.partners[1]);
    const ux = (a.x + a.w / 2 + b.x + b.w / 2) / 2;
    for (const c of u.children) parentX.set(c, ux);
  }
  const left = Math.min(...members.map((id) => cards.get(id).x));
  const step = CARD_W + GAP;
  let keep = 0;
  let flip = 0;
  members.forEach((id, i) => {
    if (!parentX.has(id)) return;
    const px = parentX.get(id);
    keep += Math.abs(left + i * step + CARD_W / 2 - px);
    flip += Math.abs(left + (members.length - 1 - i) * step + CARD_W / 2 - px);
  });
  return flip + 1 < keep;
}

/**
 * Row by row from the top, slide each block so an only child sits straight
 * under its parents' union (GEO-03), as far as the neighbours in the row allow.
 */
function straightenOnlyChildren(doc, blocks, cards) {
  const only = new Map();
  for (const u of doc.unions) if (u.children.length === 1) only.set(u.children[0], u);
  const unionX = (u) => {
    const a = cards.get(u.partners[0]);
    const b = cards.get(u.partners[1]);
    return (a.x + a.w / 2 + b.x + b.w / 2) / 2;
  };
  shiftRows(blocks, cards, 'down', (members) => {
    const d = members.filter((id) => only.has(id)).map((id) => unionX(only.get(id)) - (cards.get(id).x + CARD_W / 2));
    return d.length ? d.reduce((s, v) => s + v, 0) / d.length : 0;
  });
}

/**
 * Row by row from the bottom, slide each block so the union of a sibling group
 * sits over the middle of that group (LAY-04: centred group, balanced bus).
 */
function centerParents(doc, blocks, cards) {
  const unionsOf = new Map();
  for (const u of doc.unions) {
    if (u.children.length < 2) continue;
    unionsOf.set(u.partners[0], [...(unionsOf.get(u.partners[0]) ?? []), u]);
  }
  const cxOf = (id) => cards.get(id).x + CARD_W / 2;
  shiftRows(blocks, cards, 'up', (members) => {
    const d = members.flatMap((id) => unionsOf.get(id) ?? []).map((u) => {
      const xs = u.children.map(cxOf);
      return (Math.min(...xs) + Math.max(...xs)) / 2 - (cxOf(u.partners[0]) + cxOf(u.partners[1])) / 2;
    });
    return d.length ? d.reduce((s, v) => s + v, 0) / d.length : 0;
  });
}

/** Move whole blocks row by row by want(members), keeping a minimum gap in each row. */
function shiftRows(blocks, cards, direction, want) {
  const rows = new Map();
  for (const members of blocks) {
    const y = cards.get(members[0]).y;
    rows.set(y, [...(rows.get(y) ?? []), members]);
  }
  const MIN = 28;
  const ys = [...rows.keys()].sort((a, b) => (direction === 'down' ? a - b : b - a));
  for (const y of ys) {
    const row = rows.get(y).sort((a, b) => cards.get(a[0]).x - cards.get(b[0]).x);
    const dx = row.map((members) => want(members));
    // Resolve left to right so shifted blocks never overlap.
    const xs = row.map((m, i) => cards.get(m[0]).x + dx[i]);
    const width = (m) => m.length * CARD_W + (m.length - 1) * GAP;
    for (let i = 1; i < row.length; i++) xs[i] = Math.max(xs[i], xs[i - 1] + width(row[i - 1]) + MIN);
    row.forEach((members, i) => members.forEach((id, k) => (cards.get(id).x = xs[i] + k * (CARD_W + GAP))));
  }
}

function bounds(cards) {
  const all = [...cards.values()];
  const minX = Math.min(...all.map((c) => c.x));
  const minY = Math.min(...all.map((c) => c.y));
  for (const c of all) (c.x -= minX), (c.y -= minY);
  return {
    cards,
    width: Math.max(...all.map((c) => c.x + c.w)),
    height: Math.max(...all.map((c) => c.y + c.h)),
  };
}

async function elkPass(doc, blocks) {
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
  return { cards };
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
