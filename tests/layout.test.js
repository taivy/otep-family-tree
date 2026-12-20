// Auto-layout (issue #5): spec §5.1 LAY-02–07, tests T14–T17.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutFamily, DEFAULTS, solvePlacement } from '../src/layout/index.js';
import { CASES, documentFor } from '../fixtures/layout-cases.js';
import { makeDoc } from '../fixtures/build.js';
import { addChild } from '../src/core/index.js';

const STRAIGHT = 0.5; // px: below this a drop is drawn straight
const cx = (b) => b.x + b.w / 2;
const lay = (id) => {
  const { doc } = documentFor(id);
  return layoutFamily(doc).then((layout) => ({ doc, layout }));
};

function assertNoOverlap(layout) {
  const boxes = Object.entries(layout.cards);
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const [ia, a] = boxes[i];
      const [ib, b] = boxes[j];
      const apart = a.x + a.w <= b.x + 0.01 || b.x + b.w <= a.x + 0.01 || a.y + a.h <= b.y || b.y + b.h <= a.y;
      assert.ok(apart, `${ia} overlaps ${ib}`);
    }
  }
}

/** Partners are side by side in one row with no card between them. */
function assertPartnersTogether(doc, layout) {
  for (const u of doc.unions) {
    const [a, b] = u.partners.map((id) => layout.cards[id]);
    assert.equal(a.y, b.y, `${u.id}: partners share a row`);
    if (!layout.unions[u.id].adjacent) continue;
    const [l, r] = a.x < b.x ? [a, b] : [b, a];
    const between = Object.entries(layout.cards).filter(([, c]) => c.y === l.y && c.x > l.x && c.x < r.x);
    assert.deepEqual(between.map(([id]) => id), [], `${u.id}: nobody between the partners`);
  }
}

/** Every child is below both parents (LAY-06). */
function assertGenerations(doc, layout) {
  for (const u of doc.unions) {
    for (const c of u.children) {
      for (const p of u.partners) assert.ok(layout.cards[c].y > layout.cards[p].y, `${c} below ${p}`);
    }
  }
}

/** Union x over the middle of its children's span (single child: straight below). */
function centreError(doc, layout, unionId) {
  const u = doc.unions.find((x) => x.id === unionId);
  const xs = u.children.map((c) => cx(layout.cards[c]));
  return layout.unions[unionId].x - (Math.min(...xs) + Math.max(...xs)) / 2;
}

for (const id of Object.keys(CASES)) {
  test(`${id}: no overlap, partners together, children below parents`, async () => {
    const { doc, layout } = await lay(id);
    assert.equal(Object.keys(layout.cards).length, doc.people.length, 'every person placed once');
    assertNoOverlap(layout);
    assertPartnersTogether(doc, layout);
    assertGenerations(doc, layout);
  });
}

test('T16 / F03: generations in order and the single-child lines are straight (LAY-04, GEO-03)', async () => {
  const { doc, layout } = await lay('F03');
  const { cards } = layout;
  assert.ok(cards.granny.y < cards.parent.y && cards.parent.y < cards.grandkid.y);
  assert.equal(layout.rank.granny, 0);
  assert.equal(layout.rank.grandkid, 2);
  for (const u of ['u1', 'u2']) assert.ok(Math.abs(centreError(doc, layout, u)) < STRAIGHT, `${u} straight`);
});

test('T16 / F04: three siblings centred under their parents, evenly packed', async () => {
  const { doc, layout } = await lay('F04');
  assert.ok(Math.abs(centreError(doc, layout, 'u1')) < STRAIGHT);
  const xs = ['amber', 'basil', 'clover'].map((c) => layout.cards[c].x).sort((a, b) => a - b);
  assert.ok(Math.abs(xs[1] - xs[0] - (xs[2] - xs[1])) < 1, 'balanced bus');
  const ys = new Set(['amber', 'basil', 'clover'].map((c) => layout.cards[c].y));
  assert.equal(ys.size, 1, 'siblings share a row');
});

test('F05: a person between two partners, each child under its own union', async () => {
  const { doc, layout } = await lay('F05');
  const order = ['partnera', 'person', 'partnerb'].sort((a, b) => layout.cards[a].x - layout.cards[b].x);
  assert.equal(order[1], 'person');
  for (const u of ['u1', 'u2', 'u3']) assert.ok(Math.abs(centreError(doc, layout, u)) < STRAIGHT, `${u} straight`);
});

test('T14 / F06: separate families get separate regions, each from its own first row (LAY-02)', async () => {
  const { doc, layout } = await lay('F06');
  assertNoOverlap(layout);
  const region = (ids) => {
    const b = ids.map((id) => layout.cards[id]);
    return { x1: Math.min(...b.map((c) => c.x)), x2: Math.max(...b.map((c) => c.x + c.w)), y1: Math.min(...b.map((c) => c.y)), y2: Math.max(...b.map((c) => c.y + c.h)) };
  };
  const groups = [['main1', 'main2', 'mainkid'], ['other1', 'other2', 'otherkid1', 'otherkid2'], ['lone']].map(region);
  for (let i = 0; i < groups.length; i++) {
    for (let j = i + 1; j < groups.length; j++) {
      const a = groups[i];
      const b = groups[j];
      assert.ok(a.x2 <= b.x1 || b.x2 <= a.x1 || a.y2 <= b.y1 || b.y2 <= a.y1, `regions ${i} and ${j} are disjoint`);
    }
  }
  assert.equal(layout.rank.other1, 0, 'the second family starts its own generations');
  assert.equal(layout.rank.lone, 0);
  assert.ok(Math.abs(centreError(doc, layout, 'u2')) < STRAIGHT);
});

test('T15 / F07: the Unknown partner sits right next to the known parent (LAY-03)', async () => {
  const { layout } = await lay('F07');
  const k = layout.cards.known;
  const u = layout.cards.unknown;
  assert.equal(k.y, u.y);
  assert.equal(Math.abs(k.x - u.x), DEFAULTS.cardWidth + DEFAULTS.partnerGap, 'adjacent at the normal partner gap');
  assert.ok(layout.unions.u1.adjacent);
  assert.notEqual(layout.cards.stranger.y === k.y && layout.cards.stranger.x > Math.min(k.x, u.x) && layout.cards.stranger.x < Math.max(k.x, u.x), true);
});

test('T17 / F08: shared ancestry, couple order follows parents, all lines straight', async () => {
  const { doc, layout } = await lay('F08');
  const { cards } = layout;
  assert.ok(cards.rowan.x < cards.willow.x, 'Rowan (left family) on the left, Willow on the right');
  for (const u of doc.unions) assert.ok(Math.abs(centreError(doc, layout, u.id)) < STRAIGHT, `${u.id} straight`);
  // Each partner sits on their own parents' side.
  assert.ok(cards.granny.x > cards.grandpa.x, 'Granny is on the side of her parents (Elder, to the right)');
});

test('T17 / F11: a partner ring lays out without overlap and reports the fallback (GEO-10)', async () => {
  const { layout } = await lay('F11');
  assertNoOverlap(layout);
  const notAdjacent = Object.entries(layout.unions).filter(([, u]) => !u.adjacent).map(([id]) => id);
  assert.deepEqual(notAdjacent, ['u2']);
  assert.ok(layout.notes.some((n) => n.includes('u2')));
});

test('F14 depth 2 viewer page: parents centred over every sibling group and straight single drops', async () => {
  const { doc, layout } = await lay('F14-d2');
  for (const u of doc.unions) {
    if (!u.children.length) continue;
    assert.ok(Math.abs(centreError(doc, layout, u.id)) < STRAIGHT, `${u.id} centred (off by ${centreError(doc, layout, u.id)})`);
  }
  // Collateral relatives are laid out like everyone else (V1-03).
  for (const id of ['aunt', 'uncle', 'cousin', 'nephew']) assert.ok(layout.cards[id]);
});

test('LAY-07: same input gives the same output, and layout never changes the document', async () => {
  const { doc } = documentFor('F14');
  const before = JSON.stringify(doc);
  const a = await layoutFamily(doc);
  const b = await layoutFamily(structuredClone(doc));
  assert.deepEqual(a, b);
  assert.equal(JSON.stringify(doc), before);
});

test('a line that skips a generation gets a lane through the row it crosses', async () => {
  // Pat's partner Lee comes from a deeper family, so Pat's parents' line to Pat
  // is fine, but Ann-Bob's child Pat sits two rows down from them.
  const doc = makeDoc(
    { g1: 'G1', g2: 'G2', lee0: 'Lee0', lee0b: 'Lee0b', lee: 'Lee', ann: 'Ann', bob: 'Bob', pat: 'Pat', kid: 'Kid', h1: 'H1', h2: 'H2' },
    [
      ['ug', 'g1', 'g2', ['lee0']],
      ['ul', 'lee0', 'lee0b', ['lee']],
      ['up', 'ann', 'bob', ['pat', 'h1']],
      ['uh', 'h1', 'h2', []],
      ['uk', 'pat', 'lee', ['kid']],
    ],
  );
  const layout = await layoutFamily(doc);
  assertNoOverlap(layout);
  assertGenerations(doc, layout);
  for (const u of doc.unions) {
    for (const t of layout.unions[u.id].trunk) {
      for (const [id, c] of Object.entries(layout.cards)) {
        const inRow = c.y === t.top;
        assert.ok(!(inRow && t.x > c.x - 1 && t.x < c.x + c.w + 1), `lane of ${u.id} misses ${id}`);
      }
    }
  }
});

test('layout follows edits: adding a child re-centres the parents', async () => {
  let doc = makeDoc({ a: 'A', b: 'B', c: 'C' }, [['u', 'a', 'b', ['c']]]);
  let layout = await layoutFamily(doc);
  assert.ok(Math.abs(layout.unions.u.x - cx(layout.cards.c)) < STRAIGHT);
  doc = addChild(doc, 'u', { name: 'D', id: 'd' }).doc;
  layout = await layoutFamily(doc);
  const mid = (cx(layout.cards.c) + cx(layout.cards.d)) / 2;
  assert.ok(Math.abs(layout.unions.u.x - mid) < STRAIGHT);
});

test('solvePlacement: centring term and separation constraints', () => {
  // Two items in a row that both want x = 0: they end up one gap apart, centred.
  const rows = [[{ w: 10, x0: 0 }, { w: 10, x0: 0 }], [{ w: 0, x0: 0 }]];
  const terms = [
    { vars: [0, 2], coef: [1, -1], k: 5, weight: 1 },
    { vars: [1, 2], coef: [1, -1], k: 5, weight: 1 },
  ];
  const { x } = solvePlacement(rows, () => 4, terms);
  assert.ok(Math.abs(x[1] - x[0] - 14) < 1e-6);
  assert.ok(Math.abs((x[0] + x[1]) / 2 + 5 - x[2]) < 1e-6);
});
