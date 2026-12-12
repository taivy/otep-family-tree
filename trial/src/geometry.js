// Pedigree connector geometry (spec §4.3), computed once per union from the
// card boxes. Renderer-neutral: returns polylines that SVG, React Flow or a
// canvas can draw. GEO-01..04, GEO-06..08.

const BUS_GAP = 16;
const LANE = 9;

/**
 * @param {import('../../src/core/model.js').FamilyDocument} doc
 * @param {Map<string, {x:number,y:number,w:number,h:number}>} cards
 * @returns {Array<{ union: string, junction: {x:number,y:number}, lines: Array<Array<[number,number]>> }>}
 */
export function unionGeometry(doc, cards) {
  const result = [];
  for (const u of doc.unions) {
    const a0 = cards.get(u.partners[0]);
    const b0 = cards.get(u.partners[1]);
    if (!a0 || !b0) continue;
    const [a, b] = a0.x <= b0.x ? [a0, b0] : [b0, a0];
    const lines = [];
    let jx;
    let jy;

    const sameRow = Math.abs(a.y - b.y) < 1;
    const between = [...cards.values()].some(
      (c) => c !== a && c !== b && c.x > a.x && c.x < b.x && c.y < a.y + a.h && c.y + c.h > a.y,
    );

    if (sameRow && !between) {
      // Adjacent partners: one straight connector between facing sides, dot at its midpoint.
      jy = a.y + a.h / 2;
      const x1 = a.x + a.w;
      const x2 = b.x;
      jx = (x1 + x2) / 2;
      lines.push([[x1, jy], [x2, jy]]);
    } else {
      // Non-adjacent or different rows: route below both cards (GEO-06).
      const ax = a.x + a.w / 2;
      const bx = b.x + b.w / 2;
      jy = Math.max(a.y + a.h, b.y + b.h) + 10;
      jx = (ax + bx) / 2;
      lines.push([[ax, a.y + a.h], [ax, jy], [bx, jy], [bx, b.y + b.h]]);
    }
    const below = !(sameRow && !between);

    const kids = u.children.map((c) => cards.get(c)).filter(Boolean);
    const xs = kids.map((k) => k.x + k.w / 2);
    result.push({
      union: u.id,
      junction: { x: jx, y: jy },
      lines,
      below,
      bus: kids.length ? { kids, top: Math.min(...kids.map((k) => k.y)), lo: Math.min(jx, ...xs), hi: Math.max(jx, ...xs) } : null,
    });
  }

  // A junction routed below its cards must not share an x with another
  // union's junction, or the two trunks would merge into one line (GEO-06).
  for (const r of result) {
    if (!r.below) continue;
    while (result.some((o) => o !== r && Math.abs(o.junction.x - r.junction.x) < 12)) r.junction.x += 24;
  }

  // Distinct unions get distinct buses (GEO-04): buses above the same row whose
  // spans overlap go on separate lanes.
  const byRow = new Map();
  for (const r of result) if (r.bus) byRow.set(r.bus.top, [...(byRow.get(r.bus.top) ?? []), r]);
  for (const rows of byRow.values()) {
    rows.sort((a, b) => a.bus.lo - b.bus.lo);
    const laneEnds = [];
    for (const r of rows) {
      let lane = laneEnds.findIndex((end) => end < r.bus.lo - 6);
      if (lane < 0) lane = laneEnds.length;
      laneEnds[lane] = r.bus.hi;
      r.bus.lane = lane;
    }
  }
  for (const r of result) {
    if (!r.bus) continue;
    const { kids, top, lo, hi, lane } = r.bus;
    const { x: jx, y: jy } = r.junction;
    const busY = Math.max(jy + 8, top - BUS_GAP - lane * LANE);
    r.lines.push([[jx, jy], [jx, busY]]);
    if (hi - lo > 0.5) r.lines.push([[lo, busY], [hi, busY]]);
    for (const k of kids) r.lines.push([[k.x + k.w / 2, busY], [k.x + k.w / 2, k.y]]);
    delete r.bus;
    delete r.below;
  }
  return result;
}

export const toPath = (lines) => lines.map((l) => 'M' + l.map(([x, y]) => `${x},${y}`).join('L')).join('');
