// The §9.1 hard cases used by the renderer trial (issue #4). Every candidate
// draws exactly these documents, built with the data core's fixture helper.
import { makeDoc, depthFixture, sharedAncestryFixture } from '../../fixtures/build.js';
import { validateDocument, projectFamily, applyCollapse } from '../../src/core/index.js';

const n = (ids) => Object.fromEntries(ids.map((id) => [id, id[0].toUpperCase() + id.slice(1)]));

/**
 * Each case: doc (master document), focal (who a focal-only library centres on),
 * and optionally view = { depth, collapsed } to draw a projected viewer page.
 */
export const CASES = {
  F03: {
    title: 'F03 Generations',
    note: 'Founders, a child, the child\'s partner, a grandchild.',
    focal: 'grandkid',
    doc: makeDoc(n(['granny', 'grandpa', 'parent', 'inlaw', 'grandkid']), [
      ['u1', 'granny', 'grandpa', ['parent']],
      ['u2', 'parent', 'inlaw', ['grandkid']],
    ]),
  },
  F04: {
    title: 'F04 Siblings',
    note: 'One union, three children: one shared sibling bus.',
    focal: 'ma',
    doc: makeDoc(n(['ma', 'pa', 'amber', 'basil', 'clover']), [
      ['u1', 'ma', 'pa', ['amber', 'basil', 'clover']],
    ]),
  },
  F05: {
    title: 'F05 Two partners',
    note: 'Person with two unions and separate children, plus a grandchild.',
    focal: 'person',
    doc: makeDoc(n(['partnera', 'person', 'partnerb', 'childa', 'childb', 'childamate', 'grandkid']), [
      ['u1', 'partnera', 'person', ['childa']],
      ['u2', 'person', 'partnerb', ['childb']],
      ['u3', 'childa', 'childamate', ['grandkid']],
    ]),
  },
  F06: {
    title: 'F06 Separate families',
    note: 'A main family, a disconnected family, and a standalone Unknown.',
    focal: 'main1',
    doc: makeDoc(
      n(['main1', 'main2', 'mainkid', 'other1', 'other2', 'otherkid1', 'otherkid2', 'lone']),
      [
        ['u1', 'main1', 'main2', ['mainkid']],
        ['u2', 'other1', 'other2', ['otherkid1', 'otherkid2']],
      ],
      'epilogue',
      ['lone'],
    ),
  },
  F07: {
    title: 'F07 Unknown partner',
    note: 'A child with an Unknown parent; an unrelated person sits between the partners in file order.',
    focal: 'kid',
    doc: makeDoc(n(['known', 'stranger', 'unknown', 'kid']), [['u1', 'known', 'unknown', ['kid']]], 'epilogue', [
      'unknown',
    ]),
  },
  F08: {
    title: 'F08 Shared ancestry',
    note: 'Two families meet in a later union; nobody is duplicated.',
    focal: 'fern',
    doc: (() => {
      // Extend the core fixture so the two lines share a great-grandparent.
      const d = sharedAncestryFixture();
      const more = makeDoc(n(['elder', 'elderpartner', 'elderpartner2']), [
        ['u-e1', 'elder', 'elderpartner', ['granny']],
        ['u-e2', 'elder', 'elderpartner2', ['oak']],
      ]);
      return { ...d, people: [...more.people, ...d.people], unions: [...more.unions, ...d.unions] };
    })(),
  },
  F11: {
    title: 'F11 Complex multi-partner',
    note: 'A ring of partners (Ash-Bea-Dee-Cal-Ash) that cannot all sit side by side, and half-relatives marrying.',
    focal: 'ivy',
    doc: makeDoc(n(['ash', 'bea', 'cal', 'dee', 'eve', 'fin', 'gus', 'hal', 'ivy', 'jay', 'kit', 'lou']), [
      ['u1', 'ash', 'bea', ['eve', 'fin']],
      ['u2', 'ash', 'cal', ['gus']],
      ['u3', 'cal', 'dee', ['hal']],
      ['u4', 'fin', 'hal', ['ivy']],
      ['u5', 'eve', 'jay', ['kit']],
      ['u6', 'bea', 'dee', ['lou']],
    ]),
  },
  F14: {
    title: 'F14 Depth view (whole file)',
    note: 'Focal character with every kind of relative, plus an unrelated family.',
    focal: 'focal',
    doc: depthFixture(),
  },
  'F14-d2': {
    title: 'F14 Viewer page, depth 2',
    note: 'What /epilogue/bloodlines.html?c=focal would show at the default depth.',
    focal: 'focal',
    doc: depthFixture(),
    view: { depth: 2, collapsed: [] },
  },
  'F14-collapse': {
    title: 'F14 Depth 2, Aunt and Kid collapsed',
    note: 'Strict collapse (V1-07): cousins and grandchildren hide.',
    focal: 'focal',
    doc: depthFixture(),
    view: { depth: 2, collapsed: ['aunt', 'kid'] },
  },
};

for (const [id, c] of Object.entries(CASES)) {
  const r = validateDocument(c.doc);
  if (!r.ok) throw new Error(`Fixture ${id} is invalid: ${JSON.stringify(r.errors)}`);
}

/** The document a candidate should draw for a case: whole file, or the projected viewer page. */
export function documentFor(caseId) {
  const c = CASES[caseId];
  if (!c) throw new Error(`Unknown case ${caseId}`);
  if (!c.view) return { doc: c.doc, focal: c.focal, collapsed: [] };
  const view = applyCollapse(projectFamily(c.doc, c.focal, c.view.depth), c.view.collapsed);
  return {
    doc: { schemaVersion: 1, people: view.people, unions: view.unions },
    focal: c.focal,
    collapsed: c.view.collapsed,
  };
}

export function caseFromUrl() {
  return new URLSearchParams(location.search).get('f') || 'F05';
}
