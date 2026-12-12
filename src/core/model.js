// Canonical genealogy document and derived indexes.
//
// The document stores facts once: people, and unions of exactly two partners
// with their birth children. v1 has no stored positions (auto-layout only) and
// birth parentage only; adoptive links are a later requirement (docs/specs/v1-decisions.md, V1-09).

/**
 * @typedef {'prologue' | 'epilogue'} World
 *
 * @typedef {object} Person
 * @property {string} id        Stable ID. For characters this is also the URL key (?c=<id>).
 * @property {string} name
 * @property {World} world
 * @property {string} [image]   Site-root-relative image path, e.g. "/epilogue/foxgICON.png".
 * @property {string} [profile] Site-root-relative profile page, e.g. "/epilogue/foxglove.html".
 * @property {boolean} [unknown] True for an "Unknown" parent placeholder.
 *
 * @typedef {object} Union
 * @property {string} id
 * @property {[string, string]} partners
 * @property {string[]} children  Birth children of this pair.
 *
 * @typedef {object} FamilyDocument
 * @property {1} schemaVersion
 * @property {Person[]} people
 * @property {Union[]} unions
 */

export const SCHEMA_VERSION = 1;
export const WORLDS = /** @type {const} */ (['prologue', 'epilogue']);

/** @returns {FamilyDocument} */
export function emptyDocument() {
  return { schemaVersion: SCHEMA_VERSION, people: [], unions: [] };
}

/**
 * Derived lookup tables. Never persisted.
 * @param {FamilyDocument} doc
 */
export function buildIndex(doc) {
  /** @type {Map<string, Person>} */
  const personById = new Map();
  /** @type {Map<string, Union>} */
  const unionById = new Map();
  /** @type {Map<string, Union[]>} unions where the person is a partner */
  const unionsByPerson = new Map();
  /** @type {Map<string, Union>} the union a person was born to */
  const birthUnionOf = new Map();

  for (const p of doc.people) {
    personById.set(p.id, p);
    unionsByPerson.set(p.id, []);
  }
  for (const u of doc.unions) {
    unionById.set(u.id, u);
    for (const pid of u.partners) unionsByPerson.get(pid)?.push(u);
    for (const cid of u.children) birthUnionOf.set(cid, u);
  }

  return {
    personById,
    unionById,
    unionsByPerson,
    birthUnionOf,
    /** @param {string} id */
    parentsOf(id) {
      return birthUnionOf.get(id)?.partners ?? [];
    },
    /** @param {string} id */
    childrenOf(id) {
      return (unionsByPerson.get(id) ?? []).flatMap((u) => u.children);
    },
    /** @param {string} id */
    partnersOf(id) {
      return (unionsByPerson.get(id) ?? []).map((u) => otherPartner(u, id));
    },
  };
}

/** @typedef {ReturnType<typeof buildIndex>} FamilyIndex */

/**
 * @param {Union} union
 * @param {string} personId
 */
export function otherPartner(union, personId) {
  return union.partners[0] === personId ? union.partners[1] : union.partners[0];
}

/**
 * Deep copy so commands never mutate their input.
 * @param {FamilyDocument} doc
 * @returns {FamilyDocument}
 */
export function cloneDocument(doc) {
  return structuredClone(doc);
}
