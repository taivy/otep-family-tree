// Automatic layout of a family document (spec §5, issue #5; renderer V1-12).
//
// A classic layered drawing in four steps, each with one job:
//
//   1. Family blocks: people joined by partnerships stay consecutive in their
//      row, so partners, Unknown ones included, are always side by side and
//      nobody can come between them (LAY-03).
//   2. Ranks: ELK's network-simplex layering on the blocks. Child lines run from
//      a parent block down to the child's block, so a child is always below both
//      parents (LAY-06). Each connected component is ranked on its own (LAY-02).
//   3. Order: ELK's crossing minimisation decides the left-to-right order in
//      each row. Lines that skip a generation get one waypoint per row they
//      cross, so they keep a clear lane.
//   4. Placement: one least-squares problem for the whole component (place.js)
//      decides every x at once. Main rule: each union sits over the middle of
//      its children, a single child exactly below (LAY-04, GEO-03). Much weaker
//      rules settle what that leaves open: children lean towards their union,
//      couples close up, rows close up. Cards never overlap (LAY-05). Where
//      rules conflict, the error is shared out by weight instead of one rule
//      winning by the order of passes.
//      Which way round each couple goes is chosen on the placed result: fewest
//      sibling buses running over someone who isn't their child (GEO-06), then
//      the lowest objective. That is what keeps couple order following parents.
//
// Finally the components are packed into separate regions, in document order.
// Layout reads the document and never changes it (LAY-07).
import ELK from 'elkjs/lib/elk.bundled.js';
import { solvePlacement } from './place.js';

export const DEFAULTS = Object.freeze({
  cardWidth: 150,
  cardHeight: 52,
  partnerGap: 34, // between partners in a block: room for the union dot
  blockGap: 32, // between neighbouring blocks in a row
  laneGap: 16, // between a skip-generation waypoint and its neighbours
  rowGap: 72, // between generations: room for the sibling buses
  componentGap: 80,
});

// Relative weights of the soft rules in the placement problem.
const W_CENTRE = 1; // union over the middle of its children (and waypoint chains)
const W_KIN = 0.00002; // each child leans towards its union
const W_PARTNER = 0.0001; // partners close up unless pulled apart by centring
const W_COMPACT = 0.000002; // rows close up where nothing else matters (tie-breaker)

const elk = new ELK();

const ELK_OPTIONS = {
  'elk.algorithm': 'layered',
  'elk.direction': 'DOWN',
  'elk.layered.layering.strategy': 'NETWORK_SIMPLEX',
  'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
  'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES',
  'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
  'elk.layered.thoroughness': '20',
  'elk.randomSeed': '1',
  'elk.separateConnectedComponents': 'false',
  'elk.spacing.nodeNode': '32',
  'elk.layered.spacing.nodeNodeBetweenLayers': '60',
};

/**
 * @typedef {{ x: number, y: number, w: number, h: number }} Box
 * @typedef {object} UnionPlace
 * @property {number} x         union dot: midway between the partners' centres
 * @property {number} y         union dot: middle of the partners' row
 * @property {boolean} adjacent partners are next to each other with nothing between
 * @property {Array<{ x: number, top: number, bottom: number }>} trunk
 *           lane through rows between the union and children more than one generation down
 * @typedef {object} Layout
 * @property {Record<string, Box>} cards    person id -> card box (top-left origin)
 * @property {Record<string, UnionPlace>} unions
 * @property {Record<string, number>} rank  person id -> generation row within its component
 * @property {number} width
 * @property {number} height
 * @property {string[]} notes   compromises made (e.g. a union that cannot sit side by side)
 */

/**
 * @param {import('../core/model.js').FamilyDocument} doc
 * @param {Partial<typeof DEFAULTS>} [options]
 * @returns {Promise<Layout>}
 */
export async function layoutFamily(doc, options = {}) {
  const opt = { ...DEFAULTS, ...options };
  const parts = [];
  for (const comp of components(doc)) parts.push(await layoutComponent(comp, opt));
  return pack(parts, opt);
}

/** Connected components through partner and child links, in document order. */
function components(doc) {
  const parent = new Map(doc.people.map((p) => [p.id, p.id]));
  const find = (a) => {
    while (parent.get(a) !== a) a = parent.set(a, parent.get(parent.get(a))).get(a);
    return a;
  };
  const join = (a, b) => parent.set(find(a), find(b));
  for (const u of doc.unions) {
    join(u.partners[0], u.partners[1]);
    for (const c of u.children) join(u.partners[0], c);
  }
  const byRoot = new Map();
  for (const p of doc.people) {
    const r = find(p.id);
    if (!byRoot.has(r)) byRoot.set(r, { people: [], unions: [] });
    byRoot.get(r).people.push(p.id);
  }
  for (const u of doc.unions) byRoot.get(find(u.partners[0])).unions.push(u);
  return [...byRoot.values()];
}

/**
 * Step 1. Groups of people linked by partnerships, each as a left-to-right
 * path: start from an end and walk, so a chain A–B–C keeps B between A and C.
 */
function familyBlocks(comp) {
  const partners = new Map(comp.people.map((id) => [id, []]));
  for (const u of comp.unions) {
    partners.get(u.partners[0]).push(u.partners[1]);
    partners.get(u.partners[1]).push(u.partners[0]);
  }
  const seen = new Set();
  const blocks = [];
  for (const id of comp.people) {
    if (seen.has(id)) continue;
    const members = [];
    const stack = [id];
    seen.add(id);
    while (stack.length) {
      const cur = stack.pop();
      members.push(cur);
      for (const q of partners.get(cur)) if (!seen.has(q)) (seen.add(q), stack.push(q));
    }
    members.sort((a, b) => comp.people.indexOf(a) - comp.people.indexOf(b));
    const start = members.find((m) => partners.get(m).length === 1) ?? members[0];
    const order = [];
    const placed = new Set();
    const visit = (m) => {
      placed.add(m);
      order.push(m);
      const next = partners.get(m).filter((q) => !placed.has(q)).sort((a, b) => partners.get(a).length - partners.get(b).length);
      for (const q of next) if (!placed.has(q)) visit(q);
    };
    visit(start);
    blocks.push(order);
  }
  return blocks;
}

async function layoutComponent(comp, opt) {
  if (comp.people.length === 1) {
    // A person with no relatives here: nothing to arrange.
    const id = comp.people[0];
    const cards = { [id]: { x: 0, y: 0, w: opt.cardWidth, h: opt.cardHeight } };
    return { cards, unions: {}, rank: { [id]: 0 }, notes: [], size: 1, ...extent(cards) };
  }
  const pitch = opt.cardWidth + opt.partnerGap;
  const half = opt.cardWidth / 2;
  const blocks = familyBlocks(comp);
  const blockOf = new Map();
  const reindex = () => blocks.forEach((members, b) => members.forEach((id) => blockOf.set(id, b)));
  reindex();
  const slot = (id) => blocks[blockOf.get(id)].indexOf(id);
  const centre = (id) => slot(id) * pitch + opt.cardWidth / 2; // within its block
  const unionOffset = (u) => (centre(u.partners[0]) + centre(u.partners[1])) / 2;
  const blockWidth = (b) => blocks[b].length * pitch - opt.partnerGap;

  // Child links between blocks. A child in its parents' own block (possible
  // only through unusual partner chains) is drawn but cannot constrain layout.
  const links = [];
  for (const u of comp.unions) {
    for (const c of u.children) {
      const from = blockOf.get(u.partners[0]);
      const to = blockOf.get(c);
      if (from !== to) links.push({ u, child: c, from, to });
    }
  }

  // Step 2: ranks, plus a first order to decide which way round couples go.
  const first = await elkBlocks(blocks, links, blockWidth, unionOffset, centre, opt);
  const rankOf = first.rank;

  // Starting orientation for step 4's choice: turn a block round when that puts
  // its members nearer their own parents' unions in ELK's first drawing.
  const orientBlocks = (unionX, blockLeft) => {
    const parentX = new Map();
    for (const { u, child } of links) parentX.set(child, unionX(u));
    let turned = false;
    blocks.forEach((members, b) => {
      if (members.length < 2) return;
      let keep = 0;
      let flip = 0;
      members.forEach((id, i) => {
        if (!parentX.has(id)) return;
        const px = parentX.get(id);
        keep += Math.abs(blockLeft(b) + i * pitch + half - px);
        flip += Math.abs(blockLeft(b) + (members.length - 1 - i) * pitch + half - px);
      });
      if (flip + 1 < keep) (members.reverse(), (turned = true));
    });
    if (turned) reindex();
    return turned;
  };
  orientBlocks((u) => first.x[blockOf.get(u.partners[0])] + unionOffset(u), (b) => first.x[b]);

  // A link is laid out only if it points down; ELK may have had to break a
  // cycle that partner blocks create (e.g. someone partnered with a grandparent's
  // partner). Those lines are still drawn, via the fallback route (GEO-10).
  const notes = [];
  const down = links.filter((l) => rankOf[l.to] > rankOf[l.from]);
  if (down.length < links.length) notes.push('Some child lines run upward because of a partner loop; they cannot shape the layout.');

  // Step 3: one trunk waypoint per row crossed by each union's skip-generation lines.
  const trunks = new Map(); // union id -> [{ rank }]
  for (const l of down) {
    const r0 = rankOf[l.from];
    const deepest = Math.max(...down.filter((d) => d.u === l.u).map((d) => rankOf[d.to]));
    if (deepest - r0 > 1 && !trunks.has(l.u.id)) {
      trunks.set(l.u.id, Array.from({ length: deepest - r0 - 1 }, (_, i) => ({ rank: r0 + 1 + i })));
    }
  }
  const second = await elkOrder(blocks, down, trunks, rankOf, blockWidth, unionOffset, centre, opt);

  // Step 4: placement. Every card and waypoint is one variable; rows keep ELK's
  // order, and a block's members stay consecutive, so nobody can come between
  // partners. Partners may move apart when that lets a union sit over its
  // children (the partner line just gets longer).
  const solve = (start) => {
    const maxRank = Math.max(...rankOf);
    const rows = Array.from({ length: maxRank + 1 }, () => []);
    blocks.forEach((members, b) => {
      const x0 = second.x.get(`b${b}`);
      rows[rankOf[b]].push({ x0, items: members.map((id, i) => ({ key: `p:${id}`, block: b, w: opt.cardWidth, x0: x0 + i * pitch })) });
      // Warm start from an earlier solution; the row order still comes from ELK.
      if (start) for (const it of rows[rankOf[b]].at(-1).items) it.x0 = start(it.key) ?? it.x0;
    });
    for (const [uid, ts] of trunks) {
      ts.forEach((t, i) => {
        const k = `t:${uid}:${i}`;
        rows[t.rank].push({ x0: second.x.get(k), items: [{ key: k, block: -1, w: 0, x0: second.x.get(k) }] });
      });
    }
    const itemRows = rows.map((row) =>
      row.sort((a, b) => a.x0 - b.x0 || (a.items[0].key < b.items[0].key ? -1 : 1)).flatMap((g) => g.items),
    );
    const varOf = new Map();
    let v = 0;
    for (const row of itemRows) for (const it of row) varOf.set(it.key, v++);
    const gapOf = (a, b) => (a.block >= 0 && a.block === b.block ? opt.partnerGap : a.block < 0 || b.block < 0 ? opt.laneGap : opt.blockGap);

    const terms = [];
    // Rows close up where nothing else matters; couples close up a little more firmly.
    for (const row of itemRows) {
      for (let i = 1; i < row.length; i++) {
        const a = row[i - 1];
        const b = row[i];
        const together = a.block >= 0 && a.block === b.block;
        terms.push({ vars: [varOf.get(b.key), varOf.get(a.key)], coef: [1, -1], k: -(a.w + gapOf(a, b)), weight: together ? W_PARTNER : W_COMPACT });
      }
    }
    // A point is a linear form over the variables: { [var]: coef, k }.
    // (half: card centre offset)
    const personPt = (id) => ({ c: [[varOf.get(`p:${id}`), 1]], k: half });
    const unionPt = (u) => ({ c: [[varOf.get(`p:${u.partners[0]}`), 0.5], [varOf.get(`p:${u.partners[1]}`), 0.5]], k: half });
    const trunkPt = (uid, i) => ({ c: [[varOf.get(`t:${uid}:${i}`), 1]], k: 0 });
    // Each union, and each trunk waypoint, sits over the middle of what hangs
    // directly below it: the outermost children (or next waypoint) in the next row.
    for (const u of comp.unions) {
      const r0 = rankOf[blockOf.get(u.partners[0])];
      const ts = trunks.get(u.id) ?? [];
      const carriers = [{ pt: unionPt(u), rank: r0 }, ...ts.map((t, i) => ({ pt: trunkPt(u.id, i), rank: t.rank, v: varOf.get(`t:${u.id}:${i}`) }))];
      carriers.forEach((car, ci) => {
        const below = [];
        for (const l of down) if (l.u === u && rankOf[l.to] === car.rank + 1) below.push({ v: varOf.get(`p:${l.child}`), pt: personPt(l.child) });
        if (ci + 1 < carriers.length) below.push({ v: carriers[ci + 1].v, pt: carriers[ci + 1].pt });
        if (!below.length) return;
        // Weakly, each child also leans towards the union: sibling groups stay
        // together under their parents and a partner who has parents here sits
        // on their side (couple order follows parents).
        for (const b of below) {
          const coefK = new Map();
          b.pt.c.forEach(([vv, c]) => coefK.set(vv, (coefK.get(vv) ?? 0) + c));
          car.pt.c.forEach(([vv, c]) => coefK.set(vv, (coefK.get(vv) ?? 0) - c));
          terms.push({ vars: [...coefK.keys()], coef: [...coefK.values()], k: b.pt.k - car.pt.k, weight: W_KIN });
        }
        below.sort((a, b) => a.v - b.v); // outermost in row order
        const lo = below[0].pt;
        const hi = below[below.length - 1].pt;
        const coef = new Map();
        const add = (pt, f) => pt.c.forEach(([vv, c]) => coef.set(vv, (coef.get(vv) ?? 0) + f * c));
        add(lo, 0.5);
        add(hi, 0.5);
        add(car.pt, -1);
        terms.push({ vars: [...coef.keys()], coef: [...coef.values()], k: (lo.k + hi.k) / 2 - car.pt.k, weight: W_CENTRE });
      });
    }

    const { x, cost } = solvePlacement(itemRows, gapOf, terms);
    return { xs: x, cost, varOf };
  };

  // Which way round each couple goes is decided on the placed result: first,
  // fewer sibling buses that run over someone who is not their child (GEO-06:
  // a married-in partner must not sit under their in-laws' bus); then a lower
  // placement objective. Local search, turning one block at a time, two sweeps
  // at most. ELK's first pass gave the starting orientation above.
  const score = (res) => {
    const x = (key) => res.xs[res.varOf.get(key)];
    let foreign = 0;
    for (const u of comp.unions) {
      const r = rankOf[blockOf.get(u.partners[0])] + 1;
      const kids = u.children.filter((c) => rankOf[blockOf.get(c)] === r && down.some((l) => l.child === c && l.u === u));
      if (!kids.length) continue;
      const ux = (x(`p:${u.partners[0]}`) + x(`p:${u.partners[1]}`)) / 2 + half;
      const xs = kids.map((c) => x(`p:${c}`) + half);
      const lo = Math.min(ux, ...xs);
      const hi = Math.max(ux, ...xs);
      for (const id of comp.people) {
        if (rankOf[blockOf.get(id)] !== r || kids.includes(id)) continue;
        const c = x(`p:${id}`) + half;
        if (c > lo && c < hi) foreign++;
      }
    }
    return { ...res, foreign };
  };
  const better = (a, b) => a.foreign < b.foreign || (a.foreign === b.foreign && a.cost < b.cost * (1 - 1e-9) - 1e-9);
  let best = score(solve());
  for (let sweep = 0; sweep < 2; sweep++) {
    let improved = false;
    for (const members of blocks) {
      if (members.length < 2) continue;
      members.reverse();
      reindex();
      const prevX = (key) => (best.varOf.has(key) ? best.xs[best.varOf.get(key)] : undefined);
      const trial = score(solve(prevX));
      if (better(trial, best)) (best = trial), (improved = true);
      else members.reverse(), reindex();
    }
    if (!improved) break;
  }
  const { xs, varOf } = best;

  const xOf = (key) => xs[varOf.get(key)];

  // Read out boxes.
  const rowPitch = opt.cardHeight + opt.rowGap;
  const cards = {};
  const rank = {};
  blocks.forEach((members, b) => {
    for (const id of members) {
      cards[id] = { x: xOf(`p:${id}`), y: rankOf[b] * rowPitch, w: opt.cardWidth, h: opt.cardHeight };
      rank[id] = rankOf[b];
    }
  });
  const unions = {};
  for (const u of comp.unions) {
    const b = blockOf.get(u.partners[0]);
    const adjacent = Math.abs(slot(u.partners[0]) - slot(u.partners[1])) === 1;
    if (!adjacent) notes.push(`Partners of ${u.id} cannot sit side by side; their line goes below the cards.`);
    unions[u.id] = {
      x: (xOf(`p:${u.partners[0]}`) + xOf(`p:${u.partners[1]}`)) / 2 + half,
      y: rankOf[b] * rowPitch + opt.cardHeight / 2,
      adjacent,
      trunk: (trunks.get(u.id) ?? []).map((t, i) => ({
        x: xOf(`t:${u.id}:${i}`),
        top: t.rank * rowPitch,
        bottom: t.rank * rowPitch + opt.cardHeight,
      })),
    };
  }
  return { cards, unions, rank, notes, size: comp.people.length, ...extent(cards) };
}

function extent(cards) {
  const all = Object.values(cards);
  return {
    width: Math.max(...all.map((c) => c.x + c.w)) - Math.min(...all.map((c) => c.x)),
    height: Math.max(...all.map((c) => c.y + c.h)),
  };
}

function elkNode(id, width, opt, ports) {
  return {
    id,
    width,
    height: opt.cardHeight,
    layoutOptions: { 'elk.portConstraints': 'FIXED_POS' },
    ports: [...new Map(ports.map((p) => [p.id, p])).values()].map((p) => ({
      id: p.id,
      x: p.x,
      y: p.side === 'SOUTH' ? opt.cardHeight : 0,
      width: 0,
      height: 0,
      layoutOptions: { 'elk.port.side': p.side },
    })),
  };
}

/** Step 2: ELK on the block graph; returns each block's rank and x. */
async function elkBlocks(blocks, links, blockWidth, unionOffset, centre, opt) {
  const ports = blocks.map(() => []);
  const edges = [];
  for (const { u, child, from, to } of links) {
    ports[from].push({ id: `${u.id}:out`, x: unionOffset(u), side: 'SOUTH' });
    ports[to].push({ id: `${child}:in`, x: centre(child), side: 'NORTH' });
    edges.push({ id: `${u.id}>${child}`, sources: [`${u.id}:out`], targets: [`${child}:in`] });
  }
  const out = await elk.layout({
    id: 'root',
    layoutOptions: ELK_OPTIONS,
    children: blocks.map((_, b) => elkNode(`b${b}`, blockWidth(b), opt, ports[b])),
    edges,
  });
  const ys = [...new Set(out.children.map((n) => Math.round(n.y)))].sort((a, b) => a - b);
  const rank = [];
  const x = [];
  for (const n of out.children) {
    const b = Number(n.id.slice(1));
    rank[b] = ys.indexOf(Math.round(n.y));
    x[b] = n.x;
  }
  return { rank, x };
}

/**
 * Step 3: ELK crossing minimisation on the ranked graph. Lines that skip a
 * generation pass through small waypoint nodes, one per row, so every edge
 * spans exactly one row.
 */
async function elkOrder(blocks, links, trunks, rankOf, blockWidth, unionOffset, centre, opt) {
  const ports = blocks.map(() => []);
  const nodes = [];
  const edges = [];
  for (const [uid, ts] of trunks) {
    ts.forEach((t, i) => nodes.push({ id: `t:${uid}:${i}`, width: 1, height: opt.cardHeight}));
  }
  const seenOut = new Set();
  for (const { u, child, from, to } of links) {
    const out = `${u.id}:out`;
    if (!seenOut.has(out)) {
      seenOut.add(out);
      ports[from].push({ id: out, x: unionOffset(u), side: 'SOUTH' });
      const ts = trunks.get(u.id) ?? [];
      ts.forEach((_, i) => edges.push({ id: `${u.id}~${i}`, sources: [i ? `t:${u.id}:${i - 1}` : out], targets: [`t:${u.id}:${i}`] }));
    }
    ports[to].push({ id: `${child}:in`, x: centre(child), side: 'NORTH' });
    const span = rankOf[to] - rankOf[from];
    const src = span === 1 ? out : `t:${u.id}:${span - 2}`;
    edges.push({ id: `${u.id}>${child}`, sources: [src], targets: [`${child}:in`] });
  }
  const children = blocks.map((_, b) =>
    elkNode(`b${b}`, blockWidth(b), opt, ports[b]),
  );
  const out = await elk.layout({ id: 'root', layoutOptions: ELK_OPTIONS, children: [...children, ...nodes], edges });
  const x = new Map(out.children.map((n) => [n.id, n.x + (n.id.startsWith('t:') ? 0.5 : 0)]));
  // Rows are built from our own ranks; only the left-to-right order is read
  // from ELK. With every edge spanning one row, ELK's layering reproduces those
  // ranks within a connected graph anyway.
  return { x };
}

/**
 * Separate families get separate regions (LAY-02), in document order (so a
 * newly added family goes after the existing ones), in shelves, each component
 * keeping its own generation rows.
 */
function pack(parts, opt) {
  const order = parts.map((p) => ({ p }));
  const area = parts.reduce((s, p) => s + (p.width + opt.componentGap) * (p.height + opt.componentGap), 0);
  const limit = Math.max(...parts.map((p) => p.width), Math.sqrt(area) * 1.6);
  const out = { cards: {}, unions: {}, rank: {}, notes: [], width: 0, height: 0 };
  let x = 0;
  let y = 0;
  let shelf = 0;
  for (const { p } of order) {
    if (x > 0 && x + p.width > limit) (x = 0), (y += shelf + opt.componentGap), (shelf = 0);
    const minX = Math.min(...Object.values(p.cards).map((c) => c.x));
    const dx = x - minX;
    for (const [id, c] of Object.entries(p.cards)) out.cards[id] = { ...c, x: c.x + dx, y: c.y + y };
    for (const [id, u] of Object.entries(p.unions)) {
      out.unions[id] = { ...u, x: u.x + dx, y: u.y + y, trunk: u.trunk.map((t) => ({ x: t.x + dx, top: t.top + y, bottom: t.bottom + y })) };
    }
    Object.assign(out.rank, p.rank);
    out.notes.push(...p.notes);
    out.width = Math.max(out.width, x + p.width);
    out.height = Math.max(out.height, y + p.height);
    shelf = Math.max(shelf, p.height);
    x += p.width + opt.componentGap;
  }
  // Round for stable output; exact alignments stay exact (offsets are whole numbers).
  const r = (n) => Math.round(n * 100) / 100;
  for (const c of Object.values(out.cards)) (c.x = r(c.x)), (c.y = r(c.y));
  for (const u of Object.values(out.unions)) {
    (u.x = r(u.x)), (u.y = r(u.y));
    for (const t of u.trunk) (t.x = r(t.x)), (t.top = r(t.top)), (t.bottom = r(t.bottom));
  }
  out.width = r(out.width);
  out.height = r(out.height);
  return out;
}
