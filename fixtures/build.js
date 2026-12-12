// Small fixture builders shared by the tests. Fixtures use the canonical format
// directly so they double as format examples.

/**
 * @param {Record<string, string>} people  id -> name
 * @param {Array<[string, string, string, string[]]>} unions  [id, partnerA, partnerB, children]
 * @param {'prologue' | 'epilogue'} [world]
 * @param {string[]} [unknownIds]
 */
export function makeDoc(people, unions, world = 'epilogue', unknownIds = []) {
  return {
    schemaVersion: 1,
    people: Object.entries(people).map(([id, name]) => ({
      id,
      name,
      world,
      ...(unknownIds.includes(id) ? { unknown: true } : {}),
    })),
    unions: unions.map(([id, a, b, children]) => ({ id, partners: [a, b], children })),
  };
}

const names = (ids) => Object.fromEntries(ids.map((id) => [id, id[0].toUpperCase() + id.slice(1)]));

/** Spec F14: a focal character with every kind of relative, plus an unrelated family. */
export function depthFixture() {
  return makeDoc(
    names([
      'gga', 'ggb', 'ga', 'gb', 'gc', 'gd', 'parenta', 'parentc', 'aunt', 'uncle', 'cousin',
      'cousinmate', 'cousinkid', 'focal', 'sib', 'sibmate', 'nephew', 'halfsib', 'expartner',
      'mate', 'mate2', 'kid', 'halfkid', 'kidmate', 'grandkid', 'gkmate', 'greatgrandkid',
      'za', 'zb', 'zc',
    ]),
    [
      ['u-gg', 'gga', 'ggb', ['ga']],
      ['u-g1', 'ga', 'gb', ['parenta', 'aunt']],
      ['u-g2', 'gc', 'gd', ['parentc']],
      ['u-p', 'parenta', 'parentc', ['focal', 'sib']],
      ['u-ex', 'parenta', 'expartner', ['halfsib']],
      ['u-aunt', 'aunt', 'uncle', ['cousin']],
      ['u-cousin', 'cousin', 'cousinmate', ['cousinkid']],
      ['u-sib', 'sib', 'sibmate', ['nephew']],
      ['u-f1', 'focal', 'mate', ['kid']],
      ['u-f2', 'focal', 'mate2', ['halfkid']],
      ['u-kid', 'kid', 'kidmate', ['grandkid']],
      ['u-gk', 'grandkid', 'gkmate', ['greatgrandkid']],
      ['u-z', 'za', 'zb', ['zc']],
    ],
  );
}

/** Spec F07/F08: shared ancestry. Rowan (family A) and Willow (family B) have Fern. */
export function sharedAncestryFixture() {
  return makeDoc(
    names(['granny', 'grandpa', 'rowan', 'oak', 'elm', 'willow', 'fern']),
    [
      ['u-a', 'granny', 'grandpa', ['rowan']],
      ['u-b', 'oak', 'elm', ['willow']],
      ['u-c', 'rowan', 'willow', ['fern']],
    ],
  );
}
