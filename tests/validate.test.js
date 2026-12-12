import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateDocument } from '../src/core/index.js';
import { makeDoc, depthFixture, sharedAncestryFixture } from '../fixtures/build.js';

const errorsOf = (doc) => validateDocument(doc).errors.join('\n');

test('valid fixtures pass', () => {
  assert.deepEqual(validateDocument(depthFixture()), { ok: true, errors: [] });
  assert.deepEqual(validateDocument(sharedAncestryFixture()), { ok: true, errors: [] });
  assert.equal(validateDocument({ schemaVersion: 1, people: [], unions: [] }).ok, true);
});

test('rejects non-objects and wrong schema version', () => {
  assert.equal(validateDocument(null).ok, false);
  assert.equal(validateDocument([]).ok, false);
  assert.match(errorsOf({ schemaVersion: 2, people: [], unions: [] }), /schemaVersion/);
});

test('rejects duplicate and malformed ids', () => {
  const doc = makeDoc({ a: 'A', b: 'B' }, [['a', 'a', 'b', []]]);
  assert.match(errorsOf(doc), /Duplicate id "a"/);
  assert.match(errorsOf(makeDoc({ 'Bad Id': 'X' }, [])), /invalid id/);
});

test('rejects missing references, self-union and three partners', () => {
  assert.match(errorsOf(makeDoc({ a: 'A' }, [['u1', 'a', 'ghost', []]])), /missing partner "ghost"/);
  assert.match(errorsOf(makeDoc({ a: 'A' }, [['u1', 'a', 'a', []]])), /with themselves/);
  const doc = makeDoc({ a: 'A', b: 'B', c: 'C' }, []);
  doc.unions.push({ id: 'u1', partners: ['a', 'b', 'c'], children: [] });
  assert.match(errorsOf(doc), /exactly two partners/);
  assert.match(errorsOf(makeDoc({ a: 'A', b: 'B' }, [['u1', 'a', 'b', ['nobody']]])), /missing child/);
});

test('rejects duplicate pairs, duplicate children and two birth unions', () => {
  const pair = makeDoc({ a: 'A', b: 'B' }, [['u1', 'a', 'b', []], ['u2', 'b', 'a', []]]);
  assert.match(errorsOf(pair), /already have a union/);
  const twice = makeDoc({ a: 'A', b: 'B', c: 'C' }, [['u1', 'a', 'b', ['c', 'c']]]);
  assert.match(errorsOf(twice), /lists child "c" twice/);
  const two = makeDoc({ a: 'A', b: 'B', c: 'C', d: 'D', e: 'E' }, [
    ['u1', 'a', 'b', ['e']],
    ['u2', 'c', 'd', ['e']],
  ]);
  assert.match(errorsOf(two), /two birth unions/);
});

test('rejects self-parenting and ancestry loops', () => {
  assert.match(errorsOf(makeDoc({ a: 'A', b: 'B' }, [['u1', 'a', 'b', ['a']]])), /own parent/);
  const loop = makeDoc({ a: 'A', b: 'B', c: 'C', d: 'D' }, [
    ['u1', 'a', 'b', ['c']],
    ['u2', 'c', 'd', ['a']],
  ]);
  assert.match(errorsOf(loop), /Ancestry loop/);
});

test('allows partner chains and shared ancestors (not cycles)', () => {
  const doc = makeDoc({ a: 'A', b: 'B', c: 'C' }, [['u1', 'a', 'b', []], ['u2', 'b', 'c', []], ['u3', 'c', 'a', []]]);
  assert.equal(validateDocument(doc).ok, true);
});

test('rejects unions that mix prologue and epilogue', () => {
  const doc = makeDoc({ a: 'A', b: 'B' }, [['u1', 'a', 'b', []]]);
  doc.people[1].world = 'prologue';
  assert.match(errorsOf(doc), /mixes worlds/);
});

test('rejects bad worlds, names and paths', () => {
  const doc = makeDoc({ a: 'A' }, []);
  doc.people[0].world = 'sequel';
  doc.people[0].name = '  ';
  doc.people[0].profile = 'javascript:alert(1)';
  const errors = errorsOf(doc);
  assert.match(errors, /world/);
  assert.match(errors, /needs a name/);
  assert.match(errors, /invalid profile path/);
});

test('handles a very deep family without stack overflow', () => {
  const people = {};
  const unions = [];
  for (let i = 0; i < 20000; i++) people[`p${i}`] = `P${i}`;
  for (let i = 0; i < 20000; i++) people[`m${i}`] = `M${i}`;
  for (let i = 0; i < 19999; i++) unions.push([`u${i}`, `p${i}`, `m${i}`, [`p${i + 1}`]]);
  assert.equal(validateDocument(makeDoc(people, unions)).ok, true);
});
