// The starter dataset (issue #16): it must load through the same validation as
// any import, and its character ids must match the site's existing URL names.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseDocument, resolveFocal } from '../src/core/index.js';

const doc = parseDocument(readFileSync(new URL('../data/genealogy.json', import.meta.url), 'utf8'));

// The 119 names used in the site's /<world>/bloodlines/<name>.html links (directory.html, Dec 2026).
const SITE_NAMES = {
  prologue: 'atlas azurite basalt bear bison blackberry canary cardinal coral cypress datura echeveria echinops eryx eudialyte fawn ferret glory hypericum indicolite kunzite lammergeier lilac lychee mamba mantis marmoset millipede mink moose newmoon olive orca pebble quartz ram raspberry rhinestone ribcage salmon septoria shrike sifaka slab spiderlily stoat sunspot tigerlily twig weevil willow wishbone wisteria wolf worm',
  epilogue: 'acorn albacore albatross ametrine ammonite anatase apple badger batflower binturong bubbles calabar carnelian cattail cherry cinnamon citrine clementine crystal dingo doe durian fern fig foxglove fullmoon garlic ginger goathead hoot indigo jackal kobb larkspur lavender mahi malachite marble marigold milkweed mulberry nightshade obsidian onion onyx opal pearl pepper pigeon rambutan rhyolite ripple salt shale snowbell sumac sunflower talc target thorn turmeric velvet vireo weaver',
};

// Unnamed characters listed on the site's group pages, given made-up ids.
const UNNAMED = ['hypericum-first-partner', 'tigerlily-stoat-mother', 'basalt-raspberry-first-son', 'onion-first-partner', 'ripple-rambutan-first-child', 'albacore-dad'];

test('every site character resolves on its own world tree page', () => {
  for (const [world, names] of Object.entries(SITE_NAMES)) {
    const list = names.split(' ');
    assert.equal(list.length, world === 'prologue' ? 55 : 64);
    for (const id of list) {
      const r = resolveFocal(doc, `?c=${id}`, world);
      assert.ok(r.ok, `${world}/${id} does not resolve: ${JSON.stringify(r)}`);
    }
  }
});

test('no characters beyond the site cast, the unnamed group-page characters and Unknown parents', () => {
  const known = new Set([...SITE_NAMES.prologue.split(' '), ...SITE_NAMES.epilogue.split(' '), ...UNNAMED]);
  const extra = doc.people.filter((p) => !p.unknown && !known.has(p.id)).map((p) => p.id);
  assert.deepEqual(extra, []);
});
