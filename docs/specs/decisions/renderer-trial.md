# Renderer trial (issue #4)

Status: **decided: ELK.js + plain SVG** (Polina, 2026-12-20; V1-12). Date: 2026-12-12. Spec: §6.2, §9.1, DEC-10; V1-01, V1-03, V1-07, V1-11.

## What was tried

Each candidate drew the same §9.1 fixtures, built from the data core (`trial/src/fixtures.js`): F03, F04, F05, F06, F07, F08, F11, F14 (whole file), plus two viewer pages made by the data core's `projectFamily` + `applyCollapse`: F14 at depth 2, and F14 at depth 2 with Aunt and Kid collapsed. The code is in [`trial/`](../../../trial/) and builds each candidate into one static `.js` + `.css` page (no server).

| Candidate | Layout | Drawing |
|---|---|---|
| **family-chart** 0.9.0 (ISC) | its own (focal person, ancestors up, descendants down) | its own D3 cards and links |
| **ELK.js** 0.12.2 (EPL-2.0) **+ plain SVG** | ELK layered, with family steps of ours (see "Layout steps on top of ELK") | our SVG cards with an icon; one connector per union from shared geometry (`trial/src/geometry.js`, §4.3) |
| **React Flow** 13.1.0 (MIT) | none built in, so it uses the same ELK step | React Flow nodes; one custom edge per union drawing the same geometry |

Screened out before the trial: BALKAN FamilyTreeJS and GoJS (need a paid license; Polina, 2026-12-12, V1-11).

## Results

Images: family-chart on the left, ELK + SVG in the middle, React Flow on the right.

| Criterion | family-chart | ELK + plain SVG | React Flow (+ ELK) |
|---|---|---|---|
| Draws every person in the file (editor) | **No.** Only people connected to the focal person: F06 3 of 8, F07 3 of 4, F11 7 of 12, F14 19 of 30 | Yes, all | Yes, all |
| Viewer at depth 2 shows collateral relatives (V1-03) | **No.** 16 of 23: no aunt, uncle, cousins, nephew or sibling's partner | Yes, 23 of 23 | Yes, 23 of 23 |
| Shared ancestry without duplicate cards (F08) | **No.** Elder drawn twice ("x2") | Yes | Yes |
| Multiple partners clear (F05, GEO-06) | **No.** Partner B sits next to Partner A and their line runs on to Person, so it reads as if A and B are a couple | Yes: Partner A, Person, Partner B, each union its own dot | Same as ELK |
| Partner line, dot at midpoint, sibling bus (GEO-01–04) | Partly: no union dot, child lines elbow off the partner line | Yes, computed by us | Yes, same geometry |
| Separate families (F06, LAY-02) | Not drawn | Packed beside each other, each in its own region | Same |
| Ring of partners (F11, GEO-10) | 5 people missing | All shown; the one union that cannot sit side by side routes below the cards; buses on separate lanes. Busy but readable | Same |
| Collapse / depth redraw (COL-*, FOCUS-07) | Has its own ancestry/progeny toggles, not our strict rule; we fed it the pre-collapsed data | Click a card: full relayout, lines stay attached (checked: 23 → 21 → 23 cards) | Same check passed |
| Works from our JSON | Needs conversion to its per-person format **and a gender (M/F) on every person**, which our data does not have (DATA-03: no sex field) | Reads our document directly | Reads our document directly |
| Character icons on cards | Yes (built in) | Yes: the person's `image`, or a coloured initial when there is none | Yes, same |
| Static bundle (gzip) | **56 KB** + 13 KB CSS | **451 KB** (1.48 MB raw; ELK is almost all of it) | **609 KB** (1.96 MB raw) + 15 KB CSS. React is compiled into this one file; nothing is installed on the site |
| Viewer has no editing controls | Yes (we did not enable its editor) | Yes, nothing to edit | Yes, with dragging/connecting switched off |
| Building the editor on it | Has a built-in editor, but it uses its own model (gender, focal tree), so it would fight our data core | All editor UI is ours | Gives pan/zoom, selection and (later) dragging and connect handles; editor UI is still ours |
| Adding dragging later (not v1, V1-01) | Not supported for free placement | Our own pointer handling (moderate work) | Built in: the main thing React Flow adds |
| Maintenance | One maintainer; last release Oct 2025 | ELK: Eclipse project, release Nov 2026 | xyflow team, release Dec 2026 |

### Pictures

**F05 Two partners**
![F05](renderer-trial/F05.png)

**F06 Separate families**
![F06](renderer-trial/F06.png)

**F08 Shared ancestry**
![F08](renderer-trial/F08.png)

**F11 Complex multi-partner**
![F11](renderer-trial/F11.png)

**F14 viewer page, depth 2**
![F14 depth 2](renderer-trial/F14-d2.png)

**F14 depth 2 with Aunt and Kid collapsed**
![F14 collapsed](renderer-trial/F14-collapse.png)

More: [F03](renderer-trial/F03.png), [F04](renderer-trial/F04.png), [F07](renderer-trial/F07.png), [F14 whole file](renderer-trial/F14.png).

For comparison, plain ELK with no family step (people and union dots as separate nodes) splits couples: Childa and her partner end up on either side of Childb ([picture](renderer-trial/F05-plain-elk.png)). The family steps below fixed that in about 200 lines, which answers the issue's question about the cost of family-aware constraints on ELK.

### Layout steps on top of ELK

Plain ELK knows nothing about families, so the trial adds these steps (`trial/src/layout-elk.js`). They carry over to React Flow, which uses the same layout. Each one came from Polina's review of the first screenshots on 2026-12-12:

1. **Family blocks:** people joined by partnerships become one ELK node, so couples stay side by side (LAY-03).
2. **Block order:** after a first pass, a block is flipped when that puts its members nearer their own parents, then ELK runs again. F08 now reads Willow–Rowan, so the lines from both families no longer cross.
3. **Centred parents:** row by row from the bottom, parents slide to sit over the middle of their children (LAY-04). Every sibling group now gets the same shape: a trunk from the dot down to the middle of a sibling bus, then one drop per child. Before this fix, the trunk sometimes ran straight into one sibling and sometimes joined the bus a few pixels off.
4. **Straight only children:** row by row from the top, an only child slides under their parents' dot (GEO-03), as far as the neighbours in that row allow.
5. **Separate bus lanes:** two sibling buses over the same row never share a line (GEO-04).

### Still open (work for #5 and #6)

- F11: a partner ring is still busy, and the trunks for Gus and Lou run close together. It's a rare shape, so a rule for it can wait for #5/#6.
- In F08 the two parents of a couple both have only one child (Willow and Rowan), so one or both drops keep a small bend. Shifting the grandparents' rows as well would fix it.
- A child whose parent is in the child's own family block is drawn but does not constrain the layout. Rare; needs a rule in #5.

## Recommendation

**ELK.js + plain SVG.**

- family-chart is out: it only draws one focal person's direct tree, so it fails V1-03 (cousins, aunts, uncles), duplicates shared ancestors, cannot show separate families in the editor, and needs a gender field we do not have.
- ELK + SVG and React Flow draw identical pictures, because the layout and line geometry are ours in both. React Flow makes the viewer file 160 KB gzip bigger (React is compiled in; nothing gets installed on the site), and its main gain (dragging and connect handles) is out of scope for v1 (V1-01).
- Low lock-in: layout (`layout-elk.js`) and geometry (`geometry.js`) do not depend on the drawing layer. If dragging arrives later, the editor alone could switch to React Flow and keep both.
- The cost is ELK's size: 451 KB gzip once per visitor, then cached. If that matters, ELK can run in a web worker so the page stays responsive, or be replaced later by our own layout behind the same interface.

## Decision

**ELK.js + plain SVG**, chosen by Polina on 2026-12-20 and recorded as V1-12 in [v1-decisions.md](../v1-decisions.md), with a note under §6.2.

- Layout: ELK layered, with our own family steps on top. The trial's chained correction passes are a proof of concept. #5 replaces them with one placement step that balances all the rules together.
- Drawing: our own SVG cards and pedigree connectors (#6). Pan and zoom may use d3-zoom (about 15 KB), the useful part of D3 here; D3's tree layout does not fit two-parent families.
- React Flow is not used in v1. If dragging is added later, the editor alone can take it on and keep the layout and geometry.
