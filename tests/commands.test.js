import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addPerson, updatePerson, makeUnion, addUnknownPartner, attachChild, attachChildToOneParent,
  addChild, detachChild, deleteUnion, deletePerson, slugify, emptyDocument, CommandError,
  validateDocument, buildIndex,
} from '../src/core/index.js';
import { makeDoc, depthFixture } from '../fixtures/build.js';

const frozen = (doc) => JSON.stringify(doc);

test('slugify matches site page names', () => {
  assert.equal(slugify('Foxglove'), 'foxglove');
  assert.equal(slugify('Full Moon'), 'fullmoon');
  assert.equal(slugify('Spider-Lily'), 'spiderlily');
  assert.equal(slugify('Éclair'), 'eclair');
});

test('addPerson works on an empty document and rejects id clashes', () => {
  const { doc, id } = addPerson(emptyDocument(), { name: 'Foxglove', world: 'epilogue' });
  assert.equal(id, 'foxglove');
  assert.equal(doc.people.length, 1);
  assert.throws(() => addPerson(doc, { name: 'Foxglove', world: 'epilogue' }), CommandError);
  assert.throws(() => addPerson(doc, { name: '???', world: 'epilogue' }), /at least one letter/);
});

test('updatePerson keeps the id and can remove optional fields', () => {
  let { doc } = addPerson(emptyDocument(), { name: 'Fox', world: 'epilogue', image: '/a.png' });
  doc = updatePerson(doc, 'fox', { name: 'Foxglove', image: null, profile: '/epilogue/foxglove.html' });
  assert.deepEqual(doc.people[0], { id: 'fox', name: 'Foxglove', world: 'epilogue', profile: '/epilogue/foxglove.html' });
});

test('makeUnion creates exactly one union per pair, in either order', () => {
  const base = makeDoc({ a: 'A', b: 'B' }, []);
  const first = makeUnion(base, 'a', 'b');
  const again = makeUnion(first.doc, 'b', 'a');
  assert.equal(again.unionId, first.unionId);
  assert.equal(again.doc.unions.length, 1);
  assert.throws(() => makeUnion(base, 'a', 'a'), CommandError);
  assert.throws(() => makeUnion(base, 'a', 'ghost'), CommandError);
});

test('generated ids stay unique across many operations', () => {
  let doc = makeDoc({ a: 'A' }, []);
  for (let i = 0; i < 200; i++) doc = addUnknownPartner(doc, 'a').doc;
  const ids = [...doc.people, ...doc.unions].map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(validateDocument(doc).ok, true);
});

test('addChild adds a new person to a union in the union\'s world', () => {
  const base = makeDoc({ a: 'A', b: 'B' }, [['u1', 'a', 'b', []]], 'prologue');
  const { doc, id } = addChild(base, 'u1', { name: 'Kit' });
  assert.equal(id, 'kit');
  assert.equal(doc.people.find((p) => p.id === 'kit').world, 'prologue');
  assert.deepEqual(doc.unions[0].children, ['kit']);
});

test('attachChild rejects a child who already has parents, and loops', () => {
  const base = makeDoc({ a: 'A', b: 'B', c: 'C', d: 'D' }, [['u1', 'a', 'b', ['c']], ['u2', 'c', 'd', []]]);
  assert.throws(() => attachChild(base, 'u2', 'c'), /already has parents|own parent/);
  assert.throws(() => attachChild(base, 'u2', 'a'), /Ancestry loop/);
  assert.equal(attachChild(base, 'u1', 'c'), base, 'attaching to the same union is a no-op');
  const before = frozen(base);
  try { attachChild(base, 'u2', 'a'); } catch {}
  assert.equal(frozen(base), before, 'failed command leaves the document untouched');
});

test('one known parent gets an Unknown partner, shared by later siblings', () => {
  let doc = makeDoc({ mom: 'Mom', k1: 'K1', k2: 'K2' }, []);
  doc = attachChildToOneParent(doc, 'mom', 'k1').doc;
  doc = attachChildToOneParent(doc, 'mom', 'k2').doc;
  const unknowns = doc.people.filter((p) => p.unknown);
  assert.equal(unknowns.length, 1);
  assert.equal(unknowns[0].name, 'Unknown');
  assert.equal(doc.unions.length, 1);
  assert.deepEqual(doc.unions[0].children, ['k1', 'k2']);
});

test('deleteUnion keeps people; children lose that parentage only', () => {
  const doc = deleteUnion(depthFixture(), 'u-f1');
  const index = buildIndex(doc);
  assert.ok(index.personById.has('mate'));
  assert.ok(index.personById.has('kid'));
  assert.equal(index.birthUnionOf.has('kid'), false);
  assert.ok(index.unionById.has('u-f2'), 'other unions untouched');
});

test('deletePerson removes the person and their unions; children survive', () => {
  const doc = deletePerson(depthFixture(), 'focal');
  const index = buildIndex(doc);
  assert.equal(index.personById.has('focal'), false);
  assert.equal(index.unionById.has('u-f1'), false);
  assert.equal(index.unionById.has('u-f2'), false);
  assert.ok(index.personById.has('kid') && index.personById.has('mate'));
  assert.equal(index.birthUnionOf.has('kid'), false);
  assert.deepEqual(index.unionById.get('u-p').children, ['sib'], 'removed from parents\' union');
});

test('deleting a person drops an Unknown partner left with nothing', () => {
  let doc = makeDoc({ mom: 'Mom', kid: 'Kid' }, []);
  doc = attachChildToOneParent(doc, 'mom', 'kid').doc;
  doc = deletePerson(doc, 'mom');
  assert.deepEqual(doc.people.map((p) => p.id), ['kid']);
  assert.equal(doc.unions.length, 0);
});

test('detachChild keeps an Unknown partner that still has a union', () => {
  let doc = makeDoc({ mom: 'Mom', kid: 'Kid' }, []);
  doc = attachChildToOneParent(doc, 'mom', 'kid').doc;
  doc = detachChild(doc, 'kid');
  assert.equal(doc.people.filter((p) => p.unknown).length, 1, 'union with mom still exists');
  assert.equal(buildIndex(doc).birthUnionOf.has('kid'), false);
});
