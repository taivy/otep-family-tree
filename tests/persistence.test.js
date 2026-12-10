import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDocument, serializeDocument, resolveFocal, treeUrl, ImportError } from '../src/core/index.js';
import { depthFixture, makeDoc } from '../fixtures/build.js';

test('export then import round-trips', () => {
  const doc = depthFixture();
  doc.people[0].image = '/epilogue/foxgICON.png';
  doc.people[0].name = 'Quote " and\nnewline ünïcode';
  const again = parseDocument(serializeDocument(doc));
  assert.equal(serializeDocument(again), serializeDocument(doc));
  assert.equal(again.people.length, doc.people.length);
});

test('export is stable regardless of input order', () => {
  const doc = depthFixture();
  const shuffled = { ...doc, people: [...doc.people].reverse(), unions: [...doc.unions].reverse() };
  assert.equal(serializeDocument(shuffled), serializeDocument(doc));
});

test('bad JSON and invalid graphs are rejected with details', () => {
  assert.throws(() => parseDocument('{nope'), ImportError);
  const bad = makeDoc({ a: 'A' }, [['u1', 'a', 'ghost', []]]);
  assert.throws(() => parseDocument(JSON.stringify(bad)), (err) => err instanceof ImportError && err.details.length > 0);
});

test('resolveFocal reads ?c= and depth from the URL', () => {
  const doc = makeDoc({ foxglove: 'Foxglove' }, []);
  assert.deepEqual(resolveFocal(doc, '?c=foxglove', 'epilogue'), { ok: true, focalId: 'foxglove', depth: 2 });
  assert.deepEqual(resolveFocal(doc, '?c=Foxglove&depth=4', 'epilogue'), { ok: true, focalId: 'foxglove', depth: 4 });
  assert.deepEqual(resolveFocal(doc, '?c=foxglove&depth=99', 'epilogue'), { ok: true, focalId: 'foxglove', depth: 5 });
  assert.equal(resolveFocal(doc, '', 'epilogue').reason, 'missing');
  assert.equal(resolveFocal(doc, '?c=nobody', 'epilogue').reason, 'unknown');
  assert.equal(resolveFocal(doc, '?c=foxglove', 'prologue').reason, 'other-world');
});

test('resolveFocal never opens an Unknown placeholder', () => {
  const doc = makeDoc({ 'unknown-1a2b3c4d': 'Unknown' }, [], 'epilogue', ['unknown-1a2b3c4d']);
  assert.equal(resolveFocal(doc, '?c=unknown-1a2b3c4d', 'epilogue').reason, 'placeholder');
});

test('treeUrl builds the agreed link format', () => {
  assert.equal(treeUrl({ id: 'foxglove', name: 'Foxglove', world: 'epilogue' }), '/epilogue/bloodlines.html?c=foxglove');
});
