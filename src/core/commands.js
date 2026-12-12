// Editing operations. Each one is pure: it takes a document and returns a new
// one, or throws CommandError and leaves the input untouched. Every result is
// validated before it is returned, so a command can never commit an invalid graph.

import { buildIndex, cloneDocument, otherPartner } from './model.js';
import { validateDocument } from './validate.js';

export class CommandError extends Error {
  /** @param {string} message @param {string[]} [details] */
  constructor(message, details = []) {
    super(message);
    this.name = 'CommandError';
    this.details = details;
  }
}

/**
 * Turn a display name into a character id / URL key: "Full Moon" -> "fullmoon".
 * Matches the site's existing page names (e.g. /epilogue/fullmoon.html).
 * @param {string} name
 */
export function slugify(name) {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

/**
 * Random id with a prefix, unique within the document.
 * @param {import('./model.js').FamilyDocument} doc
 * @param {string} prefix
 */
export function newId(doc, prefix) {
  const taken = new Set([...doc.people.map((p) => p.id), ...doc.unions.map((u) => u.id)]);
  for (;;) {
    const bytes = crypto.getRandomValues(new Uint8Array(4));
    const id = `${prefix}-${[...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
    if (!taken.has(id)) return id;
  }
}

/**
 * @param {import('./model.js').FamilyDocument} doc
 * @param {{ name: string, world: import('./model.js').World, id?: string, image?: string, profile?: string }} data
 * @returns {{ doc: import('./model.js').FamilyDocument, id: string }}
 */
export function addPerson(doc, data) {
  const next = cloneDocument(doc);
  const id = data.id ?? slugify(data.name);
  if (!id) throw new CommandError('A person needs a name with at least one letter or digit.');
  if (next.people.some((p) => p.id === id) || next.unions.some((u) => u.id === id)) {
    throw new CommandError(`The id "${id}" is already used. Choose a different id for this character.`);
  }
  next.people.push(compact({ id, name: data.name, world: data.world, image: data.image, profile: data.profile }));
  return { doc: commit(next), id };
}

/**
 * Change name, image or profile. The id never changes, so links keep working.
 * Pass `null` to remove an optional field.
 * @param {import('./model.js').FamilyDocument} doc
 * @param {string} id
 * @param {{ name?: string, image?: string | null, profile?: string | null }} changes
 */
export function updatePerson(doc, id, changes) {
  const next = cloneDocument(doc);
  const person = next.people.find((p) => p.id === id);
  if (!person) throw new CommandError(`No person with id "${id}".`);
  for (const key of /** @type {const} */ (['name', 'image', 'profile'])) {
    if (!(key in changes)) continue;
    if (changes[key] === null) delete person[key];
    else person[key] = changes[key];
  }
  return commit(next);
}

/**
 * Create a union between two people. Returns the existing union if they already have one.
 * @param {import('./model.js').FamilyDocument} doc
 * @param {string} a
 * @param {string} b
 * @returns {{ doc: import('./model.js').FamilyDocument, unionId: string }}
 */
export function makeUnion(doc, a, b) {
  if (a === b) throw new CommandError('Pick two different people to make a union.');
  const existing = findUnion(doc, a, b);
  if (existing) return { doc, unionId: existing.id };
  const next = cloneDocument(doc);
  const unionId = newId(next, 'u');
  next.unions.push({ id: unionId, partners: [a, b], children: [] });
  return { doc: commit(next), unionId };
}

/**
 * Create an "Unknown" placeholder and a union with it. Used when only one parent
 * is known (V1-02: always add an Unknown second parent).
 * @param {import('./model.js').FamilyDocument} doc
 * @param {string} personId
 */
export function addUnknownPartner(doc, personId) {
  const person = doc.people.find((p) => p.id === personId);
  if (!person) throw new CommandError(`No person with id "${personId}".`);
  const next = cloneDocument(doc);
  const unknownId = newId(next, 'unknown');
  next.people.push({ id: unknownId, name: 'Unknown', world: person.world, unknown: true });
  const unionId = newId(next, 'u');
  next.unions.push({ id: unionId, partners: [personId, unknownId], children: [] });
  return { doc: commit(next), unionId, unknownId };
}

/**
 * Attach an existing person as a birth child of a union.
 * @param {import('./model.js').FamilyDocument} doc
 * @param {string} unionId
 * @param {string} childId
 */
export function attachChild(doc, unionId, childId) {
  const index = buildIndex(doc);
  const union = index.unionById.get(unionId);
  if (!union) throw new CommandError(`No union with id "${unionId}".`);
  if (!index.personById.has(childId)) throw new CommandError(`No person with id "${childId}".`);
  const current = index.birthUnionOf.get(childId);
  if (current?.id === unionId) return doc;
  if (current) {
    throw new CommandError(
      `"${childId}" already has parents. Detach them from their current parents first.`,
    );
  }
  const next = cloneDocument(doc);
  next.unions.find((u) => u.id === unionId).children.push(childId);
  return commit(next);
}

/**
 * Attach an existing person as the child of one known parent. Reuses that
 * parent's union with an Unknown partner if there is exactly one, so siblings
 * with the same unknown second parent share it; otherwise creates a new Unknown.
 * @param {import('./model.js').FamilyDocument} doc
 * @param {string} parentId
 * @param {string} childId
 */
export function attachChildToOneParent(doc, parentId, childId) {
  const index = buildIndex(doc);
  if (!index.personById.has(parentId)) throw new CommandError(`No person with id "${parentId}".`);
  const unknownUnions = (index.unionsByPerson.get(parentId) ?? []).filter(
    (u) => index.personById.get(otherPartner(u, parentId))?.unknown,
  );
  if (unknownUnions.length === 1) {
    return { doc: attachChild(doc, unknownUnions[0].id, childId), unionId: unknownUnions[0].id };
  }
  const created = addUnknownPartner(doc, parentId);
  return { doc: attachChild(created.doc, created.unionId, childId), unionId: created.unionId };
}

/**
 * Remove a person's birth parentage without deleting anyone.
 * @param {import('./model.js').FamilyDocument} doc
 * @param {string} childId
 */
export function detachChild(doc, childId) {
  const next = cloneDocument(doc);
  for (const u of next.unions) u.children = u.children.filter((c) => c !== childId);
  return commit(removeOrphanUnknowns(next));
}

/**
 * Delete a union. Both partners and all children survive; the children lose
 * that parentage (spec DOM-09).
 * @param {import('./model.js').FamilyDocument} doc
 * @param {string} unionId
 */
export function deleteUnion(doc, unionId) {
  if (!doc.unions.some((u) => u.id === unionId)) throw new CommandError(`No union with id "${unionId}".`);
  const next = cloneDocument(doc);
  next.unions = next.unions.filter((u) => u.id !== unionId);
  return commit(removeOrphanUnknowns(next));
}

/**
 * Delete a person and every union they are a partner in (V1-06). Their children
 * survive without that parentage. Unknown placeholders left with no
 * relationships are removed too.
 * @param {import('./model.js').FamilyDocument} doc
 * @param {string} personId
 */
export function deletePerson(doc, personId) {
  if (!doc.people.some((p) => p.id === personId)) throw new CommandError(`No person with id "${personId}".`);
  const next = cloneDocument(doc);
  next.people = next.people.filter((p) => p.id !== personId);
  next.unions = next.unions
    .filter((u) => !u.partners.includes(personId))
    .map((u) => ({ ...u, children: u.children.filter((c) => c !== personId) }));
  return commit(removeOrphanUnknowns(next));
}

/**
 * @param {import('./model.js').FamilyDocument} doc
 * @param {string} a
 * @param {string} b
 */
export function findUnion(doc, a, b) {
  return doc.unions.find((u) => u.partners.includes(a) && u.partners.includes(b));
}

/** An Unknown placeholder with no unions and no parents means nothing; drop it. */
function removeOrphanUnknowns(doc) {
  const index = buildIndex(doc);
  const orphan = (p) =>
    p.unknown && !index.unionsByPerson.get(p.id)?.length && !index.birthUnionOf.has(p.id);
  return { ...doc, people: doc.people.filter((p) => !orphan(p)) };
}

function commit(doc) {
  const result = validateDocument(doc);
  if (!result.ok) throw new CommandError(result.errors[0], result.errors);
  return doc;
}

function compact(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

/**
 * Create a new person as a child of a union, in one step.
 * @param {import('./model.js').FamilyDocument} doc
 * @param {string} unionId
 * @param {{ name: string, id?: string, image?: string, profile?: string }} data
 */
export function addChild(doc, unionId, data) {
  const union = doc.unions.find((u) => u.id === unionId);
  if (!union) throw new CommandError(`No union with id "${unionId}".`);
  const world = doc.people.find((p) => p.id === union.partners[0]).world;
  const created = addPerson(doc, { ...data, world });
  return { doc: attachChild(created.doc, unionId, created.id), id: created.id };
}
