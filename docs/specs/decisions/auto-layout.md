# Auto-layout (issue #5)

Status: **built** in `src/layout/`. Date: 2026-12-20. Spec: §5.1 LAY-02–08, §5.2; GEO-03, GEO-06, GEO-10; V1-01, V1-03, V1-12.

## What it does

`layoutFamily(doc)` takes any valid document (the editor's whole world, or the viewer's depth-projected, collapsed view) and returns a box for every card, a dot position for every union, lanes for lines that skip a generation, and `notes` listing any compromise. It never changes the document, and the same input always gives the same output.

```js
import { layoutFamily } from './src/layout/index.js';
const { cards, unions, rank, width, height, notes } = await layoutFamily(doc);
// cards.foxglove = { x, y, w, h }; unions['u-p'] = { x, y, adjacent, trunk: [{ x, top, bottom }] }
```

## How it works

The trial (#4) put ELK first and then chained five correction passes on top (flip couples, centre parents bottom-up, straighten only children top-down, ...). Each pass undid a bit of the one before, and the order of the passes decided which rule won. This replaces those passes with one placement step.

1. **Family blocks.** People joined by partnerships stay consecutive in their row, in a path order (A–B–C keeps B in the middle). Nobody can come between partners (LAY-03).
2. **Ranks.** ELK's network-simplex layering on the blocks. A child's block is always below the parents' block (LAY-06). Each connected component is ranked on its own and gets its own region (LAY-02).
3. **Order.** ELK's crossing minimisation sets the left-to-right order in each row. A line that skips a generation gets one waypoint per row it crosses, so it has its own lane between cards.
4. **Placement: one problem for all the rules.** Every card's x is chosen at once by minimising a weighted sum of squared errors, with "no overlap" as hard gaps:

   | Rule | Weight |
   |---|---|
   | A union sits over the middle of the children directly below it (one child: exactly below). Lane waypoints follow the same rule. | 1 |
   | Partners close up (a partner line can get longer when centring needs it) | 0.0001 |
   | Each child leans towards their union (keeps sibling groups together) | 0.00002 |
   | Rows close up | 0.000002 |

   The weights are far apart on purpose: the weak rules only decide what centring leaves open, so a line that can be straight comes out straight (to within 0.1 px). The problem is convex, so it has one best answer, which an exact active-set solver finds.

   **Couple order** is chosen on the placed result. Each couple is tried both ways round, and the better one is kept: first, fewer sibling buses running over someone who isn't their child (GEO-06; for example a married-in partner under their in-laws' bus); then a lower placement cost. This is what puts each partner on the side of their own parents.

Everything for a 30-person viewer page takes about 50 ms in Node, most of it in ELK.

## Pictures

These are drawn by `tools/layout-preview.js` with rough stand-in lines (dashed: a union whose partners cannot sit side by side). The real connectors, with separate bus lanes, come in #6.

**F08 Shared ancestry:** every line straight. Rowan and Willow sit under their own parents, and their partner line stretches to make room.
![F08](auto-layout/F08.png)

**F14 viewer page, depth 2:** every union centred over its children, aunt, uncle and cousin included. Sib stands on the side of their parents, with Sibmate outside.
![F14 depth 2](auto-layout/F14-d2.png)

**F05 Two partners**
![F05](auto-layout/F05.png)

**F06 Separate families:** each family in its own region, in document order.
![F06](auto-layout/F06.png)

**F11 Partner ring:** Ash–Cal cannot sit side by side; this is reported in `notes` and drawn below the cards.
![F11](auto-layout/F11.png)

More: [F14 depth 2 with Aunt and Kid collapsed](auto-layout/F14-collapse.png), [F14 whole file](auto-layout/F14.png).

## Trade-offs and open points

- **Long partner lines.** When a couple's children sit far apart (Parentc and Parenta in F14), the partners move apart so that their union stays centred, rather than leaving the drop line bent. If Polina prefers tighter couples with some bent lines, raise the partner weight in `layout.js`. That is a one-number change.
- **A bus can still run over an unrelated card** when the row order leaves no other choice (Ga–Gb's bus over Expartner in F14). The couple-order step keeps these to a minimum.
- **Partner rings (F11)** stay busy. Drawing them more clearly is #6's routing fallback (GEO-10).
- **Bundle size:** ELK is the 450 KB gzip from the trial. Layout is async, so ELK could move to a web worker later without changing callers.
