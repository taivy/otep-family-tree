// Character-focused family view (spec §3.7, docs/specs/v1-decisions.md V1-03)
// and descendant collapse (V1-07). Both are presentation only: they read the
// master document and never change it.

import { buildIndex } from './model.js';

export const DEFAULT_DEPTH = 2;
export const MIN_DEPTH = 0;
export const MAX_DEPTH = 5;

/**
 * Pick the relatives to show for a focal character.
 *
 * A blood relative R is shown when some ancestor-or-self A of the focal person
 * is at most `depth` generations up, and R is at most `depth` generations below A.
 * So depth 1 = parents, siblings (incl. half-siblings) and children; depth 2 adds
 * grandparents, aunts/uncles, cousins, nieces/nephews and grandchildren.
 * Partners of every shown blood relative are added (not recursively), so each
 * shown couple is complete. A union is shown when both partners are shown.
 *
 * @param {import('./model.js').FamilyDocument} doc
 * @param {string} focalId
 * @param {number} [depth]
 * @returns {FamilyView}
 */
export function projectFamily(doc, focalId, depth = DEFAULT_DEPTH) {
  const index = buildIndex(doc);
  if (!index.personById.has(focalId)) throw new Error(`No person with id "${focalId}".`);
  const d = clampDepth(depth);

  // Ancestors (and self) within d generations up, with their smallest distance.
  const up = walk([focalId], d, (id) => index.parentsOf(id));

  // Everyone within d generations down from any of those ancestors.
  const blood = new Set();
  for (const ancestor of up.keys()) {
    for (const id of walk([ancestor], d, (x) => index.childrenOf(x)).keys()) blood.add(id);
  }

  const shown = new Set(blood);
  for (const id of blood) for (const partner of index.partnersOf(id)) shown.add(partner);

  const unions = doc.unions
    .filter((u) => shown.has(u.partners[0]) && shown.has(u.partners[1]))
    .map((u) => ({ ...u, children: u.children.filter((c) => shown.has(c)) }));

  return {
    focalId,
    depth: d,
    people: doc.people.filter((p) => shown.has(p.id)),
    unions,
    bloodIds: blood,
  };
}

/**
 * @typedef {object} FamilyView
 * @property {string} focalId
 * @property {number} depth
 * @property {import('./model.js').Person[]} people
 * @property {import('./model.js').Union[]} unions  Children limited to shown people.
 * @property {Set<string>} bloodIds  Shown people who are blood relatives (the rest are partners).
 */

/**
 * Apply collapse flags to a view. Strict rule (V1-07): every descendant of a
 * collapsed person is hidden, even if another expanded line also leads to them.
 * The collapsed person, their partners and their own unions stay visible.
 * The focal character's card always stays visible, even when an ancestor of
 * theirs is collapsed (their own descendants still follow the strict rule).
 * Partners who were shown only because of a now-hidden relative are hidden too,
 * so no card is left floating without a line.
 *
 * @param {FamilyView} view
 * @param {Iterable<string>} collapsedIds
 * @returns {FamilyView}
 */
export function applyCollapse(view, collapsedIds) {
  const childrenOf = new Map();
  for (const u of view.unions) {
    for (const p of u.partners) {
      if (!childrenOf.has(p)) childrenOf.set(p, []);
      childrenOf.get(p).push(...u.children);
    }
  }

  const hidden = new Set();
  for (const id of collapsedIds) {
    const below = walk([id], Infinity, (x) => childrenOf.get(x) ?? []);
    for (const desc of below.keys()) if (desc !== id) hidden.add(desc);
  }
  hidden.delete(view.focalId);

  // Hide in-laws whose every shown union now has a hidden partner.
  for (const p of view.people) {
    if (view.bloodIds.has(p.id) || hidden.has(p.id)) continue;
    const mine = view.unions.filter((u) => u.partners.includes(p.id));
    if (mine.length && mine.every((u) => u.partners.some((x) => x !== p.id && hidden.has(x)))) {
      hidden.add(p.id);
    }
  }

  return {
    ...view,
    people: view.people.filter((p) => !hidden.has(p.id)),
    unions: view.unions
      .filter((u) => !hidden.has(u.partners[0]) && !hidden.has(u.partners[1]))
      .map((u) => ({ ...u, children: u.children.filter((c) => !hidden.has(c)) })),
  };
}

/** @param {number} depth */
export function clampDepth(depth) {
  const n = Number.isFinite(depth) ? Math.trunc(depth) : DEFAULT_DEPTH;
  return Math.min(MAX_DEPTH, Math.max(MIN_DEPTH, n));
}

/**
 * Breadth-first walk up to maxSteps, returning id -> smallest step count.
 * Uses a visited map, so shared ancestry is handled without repeats.
 * @param {string[]} starts
 * @param {number} maxSteps
 * @param {(id: string) => readonly string[]} next
 */
function walk(starts, maxSteps, next) {
  const dist = new Map(starts.map((s) => [s, 0]));
  let frontier = [...starts];
  for (let step = 1; step <= maxSteps && frontier.length; step++) {
    const nextFrontier = [];
    for (const id of frontier) {
      for (const n of next(id)) {
        if (!dist.has(n)) {
          dist.set(n, step);
          nextFrontier.push(n);
        }
      }
    }
    frontier = nextFrontier;
  }
  return dist;
}
