// Document validation. Every command and every import goes through this, so an
// invalid graph is never committed (spec v0.3 REL-09, DATA-04, NFR-01).

import { SCHEMA_VERSION, WORLDS, buildIndex } from './model.js';

const ID_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const PATH_PATTERN = /^\/[^\s"'<>\\]*$/;

/**
 * @param {unknown} doc
 * @returns {{ ok: boolean, errors: string[] }}
 */
export function validateDocument(doc) {
  const errors = [];
  const fail = (msg) => errors.push(msg);

  if (!isObject(doc)) return { ok: false, errors: ['Document must be a JSON object.'] };
  const d = /** @type {any} */ (doc);
  if (d.schemaVersion !== SCHEMA_VERSION) fail(`schemaVersion must be ${SCHEMA_VERSION}.`);
  if (!Array.isArray(d.people)) fail('"people" must be an array.');
  if (!Array.isArray(d.unions)) fail('"unions" must be an array.');
  if (errors.length) return { ok: false, errors };

  const ids = new Set();
  const claimId = (id, what) => {
    if (typeof id !== 'string' || !ID_PATTERN.test(id)) {
      fail(`${what} has an invalid id ${JSON.stringify(id)} (use lowercase letters, digits and dashes).`);
      return false;
    }
    if (ids.has(id)) {
      fail(`Duplicate id "${id}".`);
      return false;
    }
    ids.add(id);
    return true;
  };

  for (const p of d.people) {
    if (!isObject(p)) { fail('Every person must be an object.'); continue; }
    claimId(p.id, 'A person');
    if (typeof p.name !== 'string' || !p.name.trim()) fail(`Person "${p.id}" needs a name.`);
    if (!WORLDS.includes(p.world)) fail(`Person "${p.id}" has world ${JSON.stringify(p.world)}; expected one of ${WORLDS.join(', ')}.`);
    for (const key of ['image', 'profile']) {
      if (p[key] !== undefined && (typeof p[key] !== 'string' || !PATH_PATTERN.test(p[key]))) {
        fail(`Person "${p.id}" has an invalid ${key} path; use a site-root path like "/epilogue/foxglove.html".`);
      }
    }
    if (p.unknown !== undefined && typeof p.unknown !== 'boolean') fail(`Person "${p.id}": "unknown" must be true or false.`);
  }

  const personIds = new Set(d.people.filter(isObject).map((p) => p.id));
  const pairs = new Set();
  const childSeen = new Map();

  for (const u of d.unions) {
    if (!isObject(u)) { fail('Every union must be an object.'); continue; }
    claimId(u.id, 'A union');
    if (!Array.isArray(u.partners) || u.partners.length !== 2) {
      fail(`Union "${u.id}" must have exactly two partners.`);
      continue;
    }
    const [a, b] = u.partners;
    for (const pid of u.partners) if (!personIds.has(pid)) fail(`Union "${u.id}" refers to missing partner "${pid}".`);
    if (a === b) fail(`Union "${u.id}" pairs "${a}" with themselves.`);
    const key = [a, b].sort().join('|');
    if (pairs.has(key)) fail(`"${a}" and "${b}" already have a union; a pair can only have one.`);
    pairs.add(key);

    if (!Array.isArray(u.children)) { fail(`Union "${u.id}" must have a "children" array.`); continue; }
    for (const cid of u.children) {
      if (!personIds.has(cid)) fail(`Union "${u.id}" refers to missing child "${cid}".`);
      if (cid === a || cid === b) fail(`"${cid}" cannot be their own parent (union "${u.id}").`);
      if (childSeen.has(cid)) {
        fail(childSeen.get(cid) === u.id
          ? `Union "${u.id}" lists child "${cid}" twice.`
          : `"${cid}" has two birth unions ("${childSeen.get(cid)}" and "${u.id}"); a person has at most one.`);
      } else childSeen.set(cid, u.id);
    }
  }
  if (errors.length) return { ok: false, errors };

  // Worlds are separate casts: a union and its children stay in one world.
  const index = buildIndex(d);
  for (const u of d.unions) {
    const world = index.personById.get(u.partners[0]).world;
    for (const pid of [...u.partners, ...u.children]) {
      if (index.personById.get(pid).world !== world) {
        fail(`Union "${u.id}" mixes worlds: "${pid}" is not in ${world}.`);
      }
    }
  }

  const cycle = findAncestryCycle(d, index);
  if (cycle) fail(`Ancestry loop: ${cycle.join(' → ')}. Nobody can be their own ancestor.`);

  return { ok: errors.length === 0, errors };
}

/**
 * Returns one cycle in the parent → child graph, or null.
 * @param {import('./model.js').FamilyDocument} doc
 * @param {import('./model.js').FamilyIndex} index
 */
export function findAncestryCycle(doc, index) {
  const WHITE = 0, GREY = 1, BLACK = 2;
  const color = new Map(doc.people.map((p) => [p.id, WHITE]));
  const stack = [];

  for (const start of doc.people) {
    if (color.get(start.id) !== WHITE) continue;
    // Iterative DFS so deep families cannot overflow the call stack.
    const work = [[start.id, 0]];
    while (work.length) {
      const top = work[work.length - 1];
      const [id, i] = top;
      if (i === 0) { color.set(id, GREY); stack.push(id); }
      const kids = index.childrenOf(id);
      if (i < kids.length) {
        top[1] = i + 1;
        const k = kids[i];
        if (color.get(k) === GREY) return [...stack.slice(stack.indexOf(k)), k];
        if (color.get(k) === WHITE) work.push([k, 0]);
      } else {
        color.set(id, BLACK);
        stack.pop();
        work.pop();
      }
    }
  }
  return null;
}

/** @param {unknown} v */
function isObject(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
