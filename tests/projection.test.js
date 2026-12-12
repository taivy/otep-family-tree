import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectFamily, applyCollapse, clampDepth, validateDocument } from '../src/core/index.js';
import { depthFixture, sharedAncestryFixture } from '../fixtures/build.js';

const ids = (view) => view.people.map((p) => p.id).sort();

test('depth 0: the focal character and their partners', () => {
  const view = projectFamily(depthFixture(), 'focal', 0);
  assert.deepEqual(ids(view), ['focal', 'mate', 'mate2']);
  assert.deepEqual(view.unions.map((u) => u.id).sort(), ['u-f1', 'u-f2']);
  assert.ok(view.unions.every((u) => u.children.length === 0), 'children outside the view are dropped');
});

test('depth 1: parents, siblings incl. half-siblings, children, and their partners', () => {
  const view = projectFamily(depthFixture(), 'focal', 1);
  assert.deepEqual(ids(view), [
    'expartner', 'focal', 'halfkid', 'halfsib', 'kid', 'kidmate', 'mate', 'mate2',
    'parenta', 'parentc', 'sib', 'sibmate',
  ]);
});

test('depth 2: adds grandparents, aunts/uncles, cousins, nieces/nephews, grandchildren', () => {
  const view = projectFamily(depthFixture(), 'focal', 2);
  const shown = ids(view);
  for (const id of ['ga', 'gb', 'gc', 'gd', 'aunt', 'uncle', 'cousin', 'cousinmate', 'nephew', 'grandkid', 'gkmate']) {
    assert.ok(shown.includes(id), `${id} should be shown`);
  }
  for (const id of ['gga', 'ggb', 'cousinkid', 'greatgrandkid', 'za', 'zb', 'zc']) {
    assert.ok(!shown.includes(id), `${id} should not be shown`);
  }
});

test('every shown union is complete and every shown child line is real', () => {
  const doc = depthFixture();
  for (let depth = 0; depth <= 5; depth++) {
    const view = projectFamily(doc, 'focal', depth);
    const shown = new Set(ids(view));
    assert.equal(shown.size, view.people.length, 'no duplicates');
    for (const u of view.unions) {
      assert.ok(u.partners.every((p) => shown.has(p)));
      const original = doc.unions.find((x) => x.id === u.id);
      assert.ok(u.children.every((c) => shown.has(c) && original.children.includes(c)));
    }
  }
});

test('unrelated families never appear; the master document is not changed', () => {
  const doc = depthFixture();
  const before = JSON.stringify(doc);
  const view = projectFamily(doc, 'focal', 5);
  assert.ok(!ids(view).includes('za'));
  assert.equal(JSON.stringify(doc), before);
  assert.equal(validateDocument(doc).ok, true);
});

test('shared ancestors appear once', () => {
  const view = projectFamily(sharedAncestryFixture(), 'fern', 2);
  assert.deepEqual(ids(view), ['elm', 'fern', 'grandpa', 'granny', 'oak', 'rowan', 'willow']);
});

test('depth is clamped to 0..5', () => {
  assert.equal(clampDepth(-3), 0);
  assert.equal(clampDepth(99), 5);
  assert.equal(clampDepth(NaN), 2);
  assert.equal(clampDepth(2.7), 2);
});

test('collapse hides descendants across all unions, keeps person, partners and unions', () => {
  const view = projectFamily(depthFixture(), 'focal', 2);
  const collapsed = applyCollapse(view, ['focal']);
  const shown = ids(collapsed);
  for (const id of ['focal', 'mate', 'mate2']) assert.ok(shown.includes(id));
  for (const id of ['kid', 'halfkid', 'grandkid', 'kidmate', 'gkmate']) assert.ok(!shown.includes(id), id);
  assert.ok(collapsed.unions.some((u) => u.id === 'u-f1' && u.children.length === 0));
  assert.ok(shown.includes('sib'), 'siblings unaffected');
});

test('strict collapse: a shared descendant hides even if another line is expanded', () => {
  // Fern's whole family, viewed as if Oak (Willow's parent) were the focal character.
  const view = { ...projectFamily(sharedAncestryFixture(), 'fern', 2), focalId: 'oak' };
  const collapsed = applyCollapse(view, ['granny']);
  const shown = ids(collapsed);
  assert.ok(!shown.includes('rowan'));
  assert.ok(!shown.includes('fern'), 'Fern hides although Willow\'s side is expanded');
  assert.ok(shown.includes('willow'));
  assert.ok(!collapsed.unions.some((u) => u.id === 'u-c'), 'no union with a hidden partner');
});

test('the focal character stays visible when their ancestor is collapsed', () => {
  const view = projectFamily(depthFixture(), 'focal', 2);
  const collapsed = applyCollapse(view, ['ga']);
  const shown = ids(collapsed);
  assert.ok(shown.includes('focal'));
  assert.ok(!shown.includes('parenta') && !shown.includes('sib'), 'other descendants of ga hide');
  assert.ok(!shown.includes('kid'), 'focal\'s own descendants still follow the strict rule');
});

test('expanding again restores the view exactly', () => {
  const view = projectFamily(depthFixture(), 'focal', 3);
  assert.deepEqual(applyCollapse(view, []), { ...view });
});
