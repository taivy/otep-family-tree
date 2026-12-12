// JSON import/export and URL resolution for the tree pages.

import { validateDocument } from './validate.js';
import { clampDepth, DEFAULT_DEPTH } from './projection.js';

/**
 * Parse and validate a genealogy JSON file. Throws with every problem listed;
 * the caller keeps its current document when this throws (spec DATA-04).
 * @param {string} text
 * @returns {import('./model.js').FamilyDocument}
 */
export function parseDocument(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new ImportError(`This file is not valid JSON: ${err.message}`, []);
  }
  const result = validateDocument(data);
  if (!result.ok) throw new ImportError(`This file has ${result.errors.length} problem(s).`, result.errors);
  return data;
}

export class ImportError extends Error {
  /** @param {string} message @param {string[]} details */
  constructor(message, details) {
    super(message);
    this.name = 'ImportError';
    this.details = details;
  }
}

/**
 * Stable, readable JSON: people sorted by world then name, unions by id, so
 * diffs in the site repo stay small. Only known fields are written.
 * @param {import('./model.js').FamilyDocument} doc
 */
export function serializeDocument(doc) {
  const people = [...doc.people]
    .sort((a, b) => a.world.localeCompare(b.world) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
    .map(({ id, name, world, image, profile, unknown }) =>
      Object.fromEntries(
        Object.entries({ id, name, world, image, profile, unknown }).filter(([, v]) => v !== undefined),
      ),
    );
  const unions = [...doc.unions]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(({ id, partners, children }) => ({ id, partners: [...partners], children: [...children] }));
  return JSON.stringify({ schemaVersion: doc.schemaVersion, people, unions }, null, 2) + '\n';
}

/**
 * Read the focal character and depth from a tree page URL, e.g.
 * /epilogue/bloodlines.html?c=foxglove&depth=3.
 * @param {import('./model.js').FamilyDocument} doc
 * @param {string} search  location.search
 * @param {import('./model.js').World} world  the world of the page being viewed
 * @returns {{ ok: true, focalId: string, depth: number } | { ok: false, reason: 'missing' | 'unknown' | 'other-world' | 'placeholder', id?: string }}
 */
export function resolveFocal(doc, search, world) {
  const params = new URLSearchParams(search);
  const raw = (params.get('c') ?? '').trim().toLowerCase().replace(/\.html$/, '');
  const depthParam = params.get('depth');
  const depth = depthParam === null ? DEFAULT_DEPTH : clampDepth(Number(depthParam));
  if (!raw) return { ok: false, reason: 'missing' };
  const person = doc.people.find((p) => p.id === raw);
  if (!person) return { ok: false, reason: 'unknown', id: raw };
  if (person.unknown) return { ok: false, reason: 'placeholder', id: raw };
  if (person.world !== world) return { ok: false, reason: 'other-world', id: raw };
  return { ok: true, focalId: person.id, depth };
}

/**
 * The tree page URL for a character. All links should come from here.
 * @param {import('./model.js').Person} person
 */
export function treeUrl(person) {
  return `/${person.world}/bloodlines.html?c=${encodeURIComponent(person.id)}`;
}
