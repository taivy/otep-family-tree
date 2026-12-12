# Family Tree Builder — Technical Specification

Version: 0.2.0 | Status: Draft for review | Method: Spec-Driven Development (SDD)

## 1. Purpose and source coverage

Build a reusable interactive genealogy viewer and separate visual editor for the OTEP fan site hosted on Neocities. Replace the previous patch-by-patch prototypes with a specification-led implementation whose domain rules, layout behavior, editing operations and regression tests are defined before selecting a rendering engine.

This specification consolidates the current React Flow collapsible tree discussion (December 2025 and November 27, 2026), retrieved excerpts from the December 1–3, 2025 family-tree implementation discussions, and Family Tree Builder React (December 25, 2025). The earlier Best DAG layout tools conversation concerns a separate story DAG; only its JSON parsing failure is included as a transferable engineering lesson. Full historical transcripts and the final prototype repository were not available for inspection; retrieved excerpts are not an exhaustive audit. No previous implementation is assumed to be correct or complete.

Status labels: **C** = confirmed user requirement or accepted behavior; **P** = proposed specification/design, not yet approved; **O** = open decision. Requirements identified as C are the baseline; proposed behavior must be reviewed rather than silently treated as historical requirements. IDs are stable identifiers for issue tracking and tests.

## 2. Product goals and scope

### 2.1 Goals

- Create and explore character genealogies visually, not merely view a static diagram.
- Model children as the result of two parents, with multiple relationships per person and support for unknown parents.
- Preserve a readable family-diagram convention: partners joined horizontally where feasible; children branch from a shared union via a sibling bus.
- Support both automatic layout and manual arrangement; do not sacrifice one to implement the other.
- Make expansion/collapse useful for exploring large genealogies without deleting or altering underlying relationships.
- Save, restore and exchange data using JSON; offer a read-only viewing experience.
- Keep the solution generic for valid user-supplied graphs, not a hardcoded demonstration.

### 2.2 Scope baseline

In scope: person and union creation, connecting existing people/children, unknown-parent creation, relationship removal, descendant visibility, draggable people and unions, automatic layout, orthogonal union and sibling rendering, images, edit/view modes, JSON export/import/reset, and regression coverage. Add person / Make union / Add child actions and direct connection gestures must be considered together, not as substitutes for each other.

Proposed MVP boundary: public read-only character-page viewer and single-user maintainer editor, both browser-based with static hosting and no runtime backend; zoom, pan and fit-view; person name/image editing; validation and clear feedback. Backend accounts, collaboration, cloud storage, automated publishing, GEDCOM import/export, genetic calculations, undo/redo, advanced search/filtering and mobile editing are not confirmed and are deferred or open. No artificial two-root or three-generation limit: those were demo requests, not product limits.

### 2.3 Site integration and delivery scope (new)

The viewer is a feature of the existing OTEP site, not a replacement for it. Existing character HTML, navigation, styling and URLs must remain functional. The editor manages the shared genealogy dataset; the public viewer consumes the published snapshot. Sections 16–18 specify the new integration requirements and acceptance gates, which supplement the earlier requirements. The viewer is not an editing surface by default.

## 3. Domain model and invariants

### 3.1 Terminology

- Person: a unique character node, optionally with an image.
- Founder/root: a person with no recorded birth union. Several founders and disconnected components are valid.
- Union: an explicit relationship between two distinct people, with zero or more children. It is a graph junction, not a character.
- Birth union: the union from which a child's parentage is derived.
- Partner/mate: the other person in a union; not necessarily a spouse, nor assigned a sex or gender.
- Sibling bus: the shared horizontal connector from a union to its children, with separate vertical drops.
- Descendant: a person reachable by following parent-to-child relationships, recursively; spouse links alone do not establish ancestry.
- Component: a connected set of people/unions, ignoring edge direction for component membership.

### 3.2 Rules

| ID | Status | Rule |
|---|---|---|
| D-01 | C | Every recorded child originates from a union of exactly two parents. Standalone people may have no parents. |
| D-02 | C | A person can participate in multiple unions; no single-partner restriction. |
| D-03 | C | An unknown parent can be automatically created as an actual person node named Unknown when only one parent is supplied. |
| D-04 | C | No Sex field or sex-based parent roles; relationship logic must not depend on gender. |
| D-05 | P | A person has at most one biological birth union; parent pair members must be distinct and existing IDs. |
| D-06 | P | Parentage is acyclic; reject self-parentage and any connection that creates an ancestry cycle. A union graph may have undirected cycles and shared ancestors. |
| D-07 | P | IDs are unique, stable and opaque across creation, deletion, import and reload. Never derive IDs from hardcoded initial counters or array length. |
| D-08 | C | Removing a union removes relationship connections, not the people or children. Children of a removed birth union become people without recorded parentage unless reattached. |
| D-09 | P | All mutations are atomic: validate the candidate graph before committing it. No dangling references. |

D-08's resulting founder state is a proposed interpretation of the confirmed non-destructive deletion behavior. Rules for deleting people, merging duplicate unions and replacing unknown parents are open.

### 3.3 Proposed canonical data contract

Keep the domain independent of React Flow, D3, ELK, BALKAN or any other engine. Persist a flat graph, not nested subtrees or renderer-specific edges.

```json
{
  "schemaVersion": 1,
  "people": [
    {"id": "p1", "name": "Rowan", "image": null},
    {"id": "p2", "name": "Willow", "image": null},
    {"id": "p3", "name": "Fern", "image": null},
    {"id": "p4", "name": "Unknown", "image": null, "isUnknown": true}
  ],
  "unions": [
    {"id": "u1", "parents": ["p1", "p2"], "children": ["p3"]},
    {"id": "u2", "parents": ["p3", "p4"], "children": []}
  ],
  "layout": {
    "positions": {"p1": {"x": 0, "y": 0}},
    "unionPositions": {},
    "pinnedIds": []
  },
  "view": {"collapsedPersonIds": []}
}
```

The schema is illustrative, not an agreed wire format. Store relationship facts once; derive parent/child/partner indexes and visual edges. Layout and visibility metadata are independent of domain facts. Unknown is a marker, not a unique global person. Proposed: create a fresh unknown identity unless the user explicitly links an existing one; replacing it must not accidentally merge unrelated families.

## 4. Functional requirements — editing

| ID | Status | Requirement and acceptance behavior |
|---|---|---|
| E-01 | C | Add person: create a standalone draggable node, including in an empty canvas. A new unrelated person must remain in its own location/group when another family is laid out. |
| E-02 | C | Make union: select two people and invoke Make union; a visible relationship junction appears. Multi-selection must actually work. |
| E-03 | C | Drag-to-connect: visible mate/relationship handles allow creating a union directly between people. Do not replace direct interaction with button-only operations. |
| E-04 | C | Add child: create a new person from an existing union; the child gets both parents and joins the sibling bus. |
| E-05 | C | Attach existing child: connect a union to an existing person. The existing person must not be duplicated. |
| E-06 | C | Unknown parent: when adding a child from one known parent, automatically create an Unknown person and a valid two-parent union. |
| E-07 | C | Multiple partners: one person can create more than one union; children remain associated with their own union. |
| E-08 | C | Move person: drag a person to a new position; relationship and sibling lines remain attached throughout and after the drag. |
| E-09 | C | Move union: union dots are draggable; connected geometry follows without losing parent/child relationships. |
| E-10 | C | Delete union: remove its relationships and visual connectors; all person nodes survive. |
| E-11 | C | Image/avatar support with larger images than in previous prototypes. Exact dimensions and image source options open. |
| E-12 | C | Restore/retain person mate handles and child-creation controls in editable mode. |
| E-13 | P | Edit person name/image, with no sex input. Changes do not recreate node IDs or reset graph state. |
| E-14 | P | Invalid gestures or commands show a clear reason and leave data and layout unchanged. |

### 4.1 Interaction contract (proposed mapping)

| Gesture | Intended operation |
|---|---|
| Add person toolbar action | Create standalone person |
| Select two people + Make union | Create union between selected IDs |
| Person mate handle → another person's compatible handle | Same create-union command |
| Union child handle → existing person | Attach existing child |
| Add child on union | Create child and attach in one transaction |
| Add child on person without chosen union | Create/select an appropriate union; unknown-parent workflow if needed |
| Drag person or union body | Update position only |
| Click person collapse control | Toggle visibility only; must not drag or create links |
| Delete selected union | Delete only relationship facts and derived connectors |

Exact handle positions, selection modifiers, keyboard shortcuts, and what happens when a person has multiple existing unions are open UX decisions. Do not infer parentage from spatial proximity. Keep connection gestures separate from moving a node.

## 5. Expansion and collapse

| ID | Status | Requirement |
|---|---|---|
| V-01 | C | Every person with descendants can be collapsed individually, not only unions. |
| V-02 | C | Collapse hides descendants only, including descendants from all relationships of that person. The selected person remains. |
| V-03 | C | The collapsed person's spouse(s) and own union(s) remain visible. Collapsing is not deleting. |
| V-04 | C | Toggle back restores descendants; provide Expand all. |
| V-05 | C | Individual subtree focus/visibility must work without losing the underlying graph. |
| V-06 | P | Nested collapse choices persist when an ancestor is temporarily hidden; Expand all clears every collapse flag. |
| V-07 | P | Hidden nodes and edges are excluded from hit testing and visible layout. A visible edge must never have a hidden endpoint. |
| V-08 | P | Collapse all is a convenience control; exact policy for founders and partners is open. |

### 5.1 Critical ambiguity: shared descendants

Earlier union-only previews are not the final behavior: person-level collapse across all relationships was explicitly requested. There is a genuine unresolved case when a descendant of A is also reachable through a branch that was not collapsed. Two policies are plausible:

- Strict descendant hiding: a collapse masks all descendants of A regardless of other ancestry paths. Clear interpretation of “all descendants”; can suppress a shared descendant from another branch.
- Reachability/branch hiding: a descendant remains visible if an independent, expanded route justifies it. Better graph exploration but can conflict with the literal all-descendants rule.

Proposed baseline for simple families: strict descendant masking, no traversal across spouse links. Keep partners/unions of the collapsed person, but do not allow an otherwise hidden descendant to be restored merely because its partner is visible. Shared-descendant precedence, nested collapse, and visibility of unrelated partners of hidden descendants must be explicitly approved before implementation. Define whether collapsed flags persist in JSON. Do not silently make hidden nodes roots or reclassify their parentage.

### 5.2 Acceptance examples

A+B have children C,D; C+X have child E. Collapse C: C, X and their union stay; E disappears; D unaffected. Collapse A: A and B and their union stay; C,D,E hidden unless an approved shared-descendant exception applies. Expand A: restore C,D; E stays hidden if C's collapse is preserved. Expand all: all people and valid relationship connectors return. Tests must cover an individual with three unions and a descendant with ancestry in two branches.

## 6. Layout and connector specification

| ID | Status | Requirement |
|---|---|---|
| L-01 | C | Automatic top-to-bottom genealogical layout; no hardcoded coordinates for arbitrary graphs. |
| L-02 | C | No overlapping person nodes in automatic layout, including across neighboring family branches. |
| L-03 | C | Multiple roots, disconnected components and multiple relationships must work. |
| L-04 | C | Preserve location/group of unrelated people when relaying out another component. |
| L-05 | C | Manual dragging of person and union nodes is supported. |
| L-06 | C | Layout and edge geometry must coexist: dragging cannot disconnect or shift a union line incorrectly. |
| L-07 | C | Children use a shared straight, orthogonal sibling bus/bracket, not separate diagonal parent-child edges. |
| L-08 | C | Marriage/union connections should be symmetric, proportional and centered, matching reference diagrams. |
| L-09 | P | Use actual measured node bounds (including large images) and configurable minimum gaps; all auto-placed bounding boxes must be disjoint. |
| L-10 | P | Minimize crossings and unnecessary bends, prioritize same-generation partner alignment and consistent sibling ordering where constraints allow. |
| L-11 | P | Keep the layout deterministic for a given graph/configuration; avoid unnecessary movement and viewport resets. |
| L-12 | P | Relayout affected components only for structural changes; explicit global auto-layout may rearrange all components. |

### 6.1 Visual grammar

```text
        [ Parent A ] ---- ( union ) ---- [ Parent B ]
                              |
                   +----------+----------+
                   |          |          |
               [ Child 1 ] [ Child 2 ] [ Child 3 ]
```

For a union with a single child, use a single drop or orthogonal elbow when needed. For zero children, show only the parental relationship. For multiple unions, render one distinct junction/bus per union; shared people are not duplicated in canonical data. A person can have a parent input and multiple mate outputs. Keep visual edges distinct from structural edges: the bus is derived display geometry, not extra ancestry facts.

### 6.2 Geometry contract (proposed)

- A default union between horizontally aligned partners is centered between their facing connection anchors. The line joins those anchors and the junction continuously.
- The child bus is an orthogonal path from the union to a horizontal segment spanning the visible children, with vertical drops ending at each child's top anchor. Include the union x-coordinate in the bus span when needed.
- Recompute geometry from live node bounds/positions and current union offsets, not cached coordinates or independent stale edge state.
- Dragging a child changes its branch, not the union's location. Dragging a parent changes the relationship line but does not mutate parentage. Dragging a union changes the junction and all incident paths consistently.
- A manually dragged union may be off-center; distinguish default auto-centered behavior from explicit manual offsets. Parent movement policy for manually positioned unions is open (absolute vs relative offset). Align parents with a common y when possible; route orthogonally if not aligned.
- An explicit auto-layout may remove manual overrides only under an approved policy. Manual overlaps may be allowed or constrained; collision-free requirement currently applies to auto-layout.

### 6.3 Why generic layout is difficult

A genealogy is a directed acyclic ancestry graph, not a rooted tree: two parents, multiple partners, and shared ancestors invalidate independent recursive subtree width assumptions. A generic DAG layout may avoid rectangular overlap but still place partners on different ranks or produce poor marriage/bus geometry. Same-rank partnership is not always simultaneously satisfiable with strict ancestry ranks (e.g. partners whose ancestry paths imply different depths). Define a fallback that preserves identity and ancestry, rather than silently duplicating nodes or rejecting valid graphs. Edge crossing elimination is an optimization, not a universal guarantee.

### 6.4 Layout implementation contract (proposed)

Input: visible people/unions, measured dimensions, structural links, existing positions, pinned/manual offsets and affected component IDs. Output: positions, routed edge geometry or sufficient anchors, bounds and diagnostics. No domain mutations. Separate placement from routing. Treat hidden members as absent from current layout but preserve saved positions for restoration. On drag update routing immediately, without automatically relaying out the whole graph. Guard async layout results with a graph revision so stale results cannot overwrite newer edits.

## 7. Modes and persistence

| ID | Status | Requirement |
|---|---|---|
| M-01 | C | Editable and non-editable modes. |
| M-02 | C | Non-editable mode hides union editing handles. |
| M-03 | P | View mode also disables structural mutations, person/union movement and edit controls; retains navigation, person collapse/expand and image display. Verify exact desired restrictions. |
| M-04 | C | Switching back to edit mode restores mate handles and child-creation controls. |
| P-01 | C | Export family graph to JSON. |
| P-02 | C | Import family graph from JSON. |
| P-03 | C | Reset to default graph. |
| P-04 | P | Version schema; validate imports atomically; report invalid references, duplicates, cycles or malformed input without changing existing data. |
| P-05 | P | Export/import round trip preserves identities, relationships, images and manually arranged positions. Persist collapse/view settings if approved. |
| P-06 | P | Reset uses a deliberate confirmation to avoid accidental loss. Local autosave and storage mechanism remain open. |

Import should parse actual JSON text directly. Do not embed exported JSON in a JavaScript template literal without escaping; a prior story-DAG prototype failed when escaped newline sequences became literal control characters. Treat external image URLs as untrusted; decide whether images are embedded, external, or managed separately. Handle missing images and storage limits gracefully.

## 8. Architecture and technology decisions

### 8.1 Preferred architecture (proposed)

```text
UI gestures / toolbar commands / import
                |
        Command + validation layer
                |
          Canonical graph store
           /        |         \
   persistence   visibility   relationship indexes
                     |
            visible graph projection
                     |
        component-aware layout adapter
                     |
       live geometry / rendering adapter
                     |
          interactive browser canvas
```

Suggested modules: `domain` (types, validation, graph traversal), `commands` (pure create/delete/attach/update operations), `store` (canonical state, subscriptions, revision), `visibility` (collapse policies), `layout` (engine adapter and component placement), `geometry` (relationship and sibling paths), `renderer` (nodes/handles/edges/events), `persistence` (schema validation/migrations/import/export), `ui` (toolbar/modes/dialogs), `fixtures` and `tests`. Maintain one authoritative position source; renderer events must update that source rather than introduce a second competing state.

### 8.2 Candidate engines (historical shortlist, not a verified selection)

| Candidate | Why consider | Key uncertainty |
|---|---|---|
| family-chart | Genealogy-specific, D3-based, vanilla JS, MIT core in prior review | Focused-person navigation, full graph, arbitrary drag/edit and visibility control |
| BALKAN FamilyTreeJS 2 | Dedicated family model and automatic layout, vanilla JS | Licensing, gender-neutral domain mapping, per-person descendant collapse, movable unions and stable positions |
| BALKAN OrgChartJS | User-suggested; organization chart with extended connection options | Whether genealogy semantics can be expressed without fragile workarounds |
| GoJS Genogram | Existing marriage-aware graph layout example | Commercial license, custom collapse/edit/persistence work |
| ELK.js + SVG/D3 | General layered layout, explicit ports and dimensions, vanilla JS | Same-rank couples, multiple unions, component stability, custom routing and UI effort |
| d3-dag + D3 | DAG layout and existing family-tree reference implementation | Genealogy constraints and manual position support require custom work |
| React Flow + layout adapter | Mature node interactions and prior prototype knowledge | React dependency, custom genealogy layout/edges, controlled state synchronization |
| Dagre / d3-hierarchy | Easy initial prototypes | Dagre lacks genealogy constraints; d3-hierarchy is unsuitable as canonical arbitrary DAG layout |

Latest user preference is vanilla JS if practical, not an absolute ban on React. The earlier Vite + React + TypeScript decision belonged to a previous implementation. Do not select an engine on the strength of a simple demo. Licensing and actual API support must be rechecked during the technical spike. Earlier review links: https://balkan.app/OrgChartJS ; https://balkan.app/FamilyTreeJS2 ; https://github.com/donatso/family-chart ; https://gojs.net/latest/samples/genogram ; https://github.com/kieler/elkjs ; https://github.com/BenPortner/js_family_tree ; https://github.com/erikbrinkman/d3-dag .

### 8.3 Decision gate

Implement the same fixture and operation sequence in 2–3 shortlisted engines (suggested: family-chart, BALKAN FamilyTreeJS 2, and ELK + vanilla SVG if both fail). Score each on collision avoidance, couple/union/sibling geometry, arbitrary DAG coverage, drag continuity, selective relayout, per-person collapse, edit hooks, persistence independence, license and required custom code. A candidate fails if a core confirmed requirement cannot be satisfied without modifying the library's internal state or sacrificing another requirement. Record results and rationale in an architecture decision record (ADR). No candidate has yet been verified against the full baseline.

## 9. Historical issues and regression register

These issues are recovered from the discussions, not reproduced against a current codebase. Suggested causes are diagnoses or hypotheses, not independently verified root causes.

| ID | Historical symptom / failure | Prevention and regression acceptance | Requirements |
|---|---|---|---|
| BUG-01 | Child cards overlap in the November 2026 inline preview (Briar/Sage in screenshot). Fixed x positions ignore actual widths. | Lay out unequal sibling groups; assert all auto-placed rectangles are non-overlapping after expand/collapse and image resizing. | L-01, L-02, L-09 |
| BUG-02 | Initial tree/forest model does not represent a child of two parents. Later recursive family-width fix still assumes independent subtrees. | Use flat person/union graph; exercise shared ancestors, multiple partners and merged branches without duplicate person identities. | D-01, D-02, L-03 |
| BUG-03 | Select both people → Make union did not work in December 25 React prototype. | Select two nodes using documented gesture and create union; verify selected IDs and exactly one union. | E-02 |
| BUG-04 | Nodes were not draggable or failed to retain position in controlled React Flow. | Drag, release, perform unrelated action; positions survive. If React Flow is selected, wire controlled change handlers and exclude interactive controls from drag. | E-08, L-05 |
| BUG-05 | Hardcoded `personCounter.current = 3` rejected as brittle. | Import nonsequential IDs, add/delete/add people repeatedly; no duplicates or overwrite. | D-07 |
| BUG-06 | Union line disconnected during node dragging (December 25). User showed custom `SiblingBusEdge.tsx` and `UnionNode.tsx` with invisible top target and bottom source. | During parent, child and union drags, every incident path stays attached. Test intermediate pointer moves as well as final state. Do not assume the specific handle implementation was the sole cause. | E-08, E-09, L-06 |
| BUG-07 | Moving children shifted union/marriage lines incorrectly (December 3). | Drag a child horizontally and vertically; union junction and mate line remain unchanged; only child routing updates. | L-06, L-08 |
| BUG-08 | Unrelated newly added people were moved/reorganized by relayout. | Record coordinates of disconnected component; modify/layout another family; assert unrelated coordinates unchanged. | E-01, L-04 |
| BUG-09 | Collapse behavior incomplete or wrong; early examples collapsed unions or required both parents expanded, whereas user wanted person-level descendants-only collapse. | Collapse any person with one/multiple unions; keep person, partners and own unions. Restore descendants and preserve confirmed graph data. | V-01–V-05 |
| BUG-10 | Missing or incorrect mate/child handles; controls disappeared after earlier changes. | Switch view/edit repeatedly; assert valid edit handles and child operations return without losing selection/relationships. | E-03, E-04, E-12, M-02, M-04 |
| BUG-11 | Union geometry not symmetric/proportional/centered; requested straight orthogonal sibling bus. | Compare geometry with reference convention for aligned couples, one child, several children and dragged nodes. | L-07, L-08 |
| BUG-12 | Images too small, unwanted Sex field. | Check larger image display, no sex input, and correct node bounds in layout. | D-04, E-11 |
| BUG-13 | Prior story-DAG JSON.parse failed with “Bad control character in string literal” due to escaped newline inside a JS template literal. Separate project artifact, included as a transferable lesson. | Round-trip names/metadata with quotes, Unicode, newlines and image URLs; parse exported JSON directly. | P-01, P-02, P-04 |
| RISK-01 | Fixing one interaction while breaking another, as described in the current request. | Run the full regression suite after changes to layout, edge geometry, editing or visibility; add failing case before fixing. | All |

## 10. Test specification and fixtures

### 10.1 Minimal canonical fixtures (proposed)

Maintain checked-in JSON fixture files independent of the selected library. Each fixture has expected structural facts and relevant visual invariants; exact pixel snapshots are secondary to geometry assertions.

| Fixture | People / unions | Purpose |
|---|---|---|
| F01 Empty / singleton | No people; then one founder | Creation, reset, fit view |
| F02 Basic family | A+B → C,D | Two parents, symmetric marriage, sibling bus |
| F03 Unequal subtrees | A+B → C,D; C+X → E,F,G; D+Y → H,I | Reproduce overlap between adjacent families; three generations |
| F04 Multiple partners | A+B → C; A+D → E,F; A+G → H | Half-siblings, three unions, per-person collapse |
| F05 Disconnected | F02 plus unrelated P,Q and standalone R | Component-local layout and manual-position preservation |
| F06 Cross-branch union | A+B → C; D+E → F; C+F → G | Two founding families connected through offspring |
| F07 Shared ancestry | A+B → C,D; C+X → E; D+Y → F; E+F → G | Shared ancestors, DAG traversal and collapse policy |
| F08 Unequal generation depths | Two partners with different ancestry depths | Rank conflict and routing fallback |
| F09 Unknown parent | A+Unknown → C; independent X+Unknown2 → Y | Placeholder creation and independent identities |
| F10 Invalid graphs | Missing IDs, duplicate IDs, self-parent, ancestry cycle, duplicate birth union | Atomic rejection and feedback |
| F11 Variable dimensions | Long names, large/missing avatars, mixed card sizes | Measured bounds and collision avoidance |
| F12 Scale | At least 100 people, multiple unions and disconnected components | Performance smoke test; not a product maximum |

F07 is a structural stress fixture, not a requirement for specific family relationships. F08 must not require an ancestry cycle. Generate larger acyclic fixtures deterministically rather than relying on random demos.

### 10.2 Acceptance scenarios (Given / When / Then)

- T01 / E-01, D-07: Given an empty or imported graph, when Add person is invoked, then a unique standalone draggable person appears and all existing IDs survive.
- T02 / E-02, E-03: Given two distinct people, when selecting them and choosing Make union or connecting mate handles, then both methods yield equivalent canonical union data and a visible junction.
- T03 / E-04, E-05: Given A+B with one child, when a new child and an existing founder are attached, then both join that birth union and the bus spans all three. Existing person identity and metadata survive.
- T04 / E-06: Given a person without a chosen mate, when adding a child via the accepted unknown-parent workflow, then the graph gains one Unknown node, one union and the child, with two distinct parents.
- T05 / E-07, V-02: Given F04, when A collapses, then descendants of all three unions are hidden, while A and its partners/unions remain. Expanding restores appropriate descendants.
- T06 / V-01–V-07: Given F03, when C collapses, then only C's descendant branch disappears, not C/X or D's branch. Collapse A and reopen A; verify approved nested behavior. Expand all restores all nodes.
- T07 / V-02: Given F07, when one ancestry branch collapses, then shared descendant visibility follows the approved policy consistently. Block final sign-off until policy is chosen.
- T08 / E-08, E-09, L-06: Given F03, when a parent, union and child are each dragged, then connectors remain attached during movement and after release; domain graph is unchanged.
- T09 / L-07, L-08: Given F02, when layout is applied, then parental line is continuous and centered by default, and both children connect to one orthogonal bus. Move only a child; union position remains unaffected.
- T10 / L-02, L-04: Given F03 and F05, when expanding, attaching a child or relaying out one component, then automatic placements do not overlap and unaffected component coordinates remain unchanged.
- T11 / E-10, D-08: Given a union with children, when deleting it, then its people and children survive and only its relationship facts/derived connectors disappear. No other union is deleted.
- T12 / M-01–M-04: Given editable graph, when toggling view mode and back, then edit handles hide/restore, navigation and collapse work in view mode, and graph data stays unchanged.
- T13 / P-01–P-05: Given a graph containing images and manual placement, when export/import occurs, then all approved persisted fields round-trip. Invalid JSON or invalid references leave current graph intact.
- T14 / P-03: Given a modified graph, when Reset is confirmed, then the documented default graph replaces it and no stale connectors remain.
- T15 / D-05, D-06, D-09: Given valid graph, when a proposed relation violates parentage rules, then mutation is rejected with reason and no partial changes.
- T16 / E-11, L-09: Given F11, when images load or fail, then card dimensions are correct, fallback displays and any automatic layout remains collision-free.
- T17 / L-11: Given same fixture and config, when auto-layout runs repeatedly without changes, then geometry is deterministic within a defined numeric tolerance.
- T18 / F12: Given a 100-person graph, when expanding, collapsing, dragging and editing, then interface remains responsive under measured performance budgets; exact budgets to be approved after spike.

### 10.3 Regression mechanics

Use unit tests for graph validation, commands, ancestry/visibility and persistence; geometry tests for rectangle intersection, shared sibling paths, anchors and unaffected components; browser integration tests for gestures, selection, dragging, modes and JSON import/export. A test of connector attachment should sample intermediate drag frames, not only final screenshot. Visual regression snapshots cover representative aligned/off-center and collapsed arrangements. Prefer assertions on IDs, node counts, position deltas and endpoints to brittle exact coordinates. Each bug fix adds a minimal reproducible fixture/test before patching; all previous tests rerun in CI.

## 11. Implementation roadmap

Stages are dependency order, not time estimates. Each stage has an exit gate. No library-specific production implementation before requirements and engine selection gates.

| Stage | Scope | Deliverable / exit gate |
|---|---|---|
| S0 Specification | Review C/P/O labels, decide collapse and layout policies | Approved requirements, explicit open issues, test catalog |
| S1 Technical spike | Build same F02–F08/F11 fixtures in shortlisted engines, test editing and manual positions, review licenses | Decision matrix and ADR; demonstration of core interactions |
| S2 Domain foundation | Flat graph model, stable IDs, validation, commands, graph indexes, persistence schema | Domain tests pass without renderer |
| S3 Rendering / layout | Person and union nodes, images, component-local layout, orthogonal bus, live edge geometry, pan/zoom | F02–F08/F11 render; drag tests and collision invariants pass |
| S4 Editor | Add person, selection, make union, connect existing child, add child/unknown parent, multi-partner support, delete union | Editing scenarios T01–T04, T08, T11, T15 pass |
| S5 Visibility | Person collapse, all relationships, spouse retention, nested/shared descendants, Expand all | T05–T07 and layout regressions pass |
| S6 Modes / persistence | View/edit mode, image editing, JSON export/import/reset; chosen local persistence | T12–T14, T16 pass; structural and layout state round-trip |
| S7 Hardening | Combined workflows, accessibility, scale, error states, documentation | All confirmed requirements traced to passing tests; no known blocking regressions |

Important: S1 must prototype collapse, editing and drag continuity before finalizing rendering choice. S3 cannot be considered done if the layout only works before editing or collapse. Develop vertical slices with full regression runs rather than treating these stages as independent disposable prototypes.

## 12. Open decisions register

Resolve high-impact decisions before implementing their dependent components. Suggested defaults are proposals only.

| ID | Decision | Suggested baseline / consideration |
|---|---|---|
| O-01 | Strict or path-aware collapse for shared descendants? | Strict descendant masking is closest to literal request; review cross-branch examples. |
| O-02 | What about partners of hidden descendants who are otherwise visible or unrelated? | Do not hide unrelated people automatically; specify context and union visibility. |
| O-03 | Nested collapse persistence; Collapse all semantics? | Preserve nested flags; Expand all clears flags. Define Collapse all for all founders or all parents. |
| O-04 | Union position when parent moves after union dragged? | Store offset relative to parent midpoint or absolute position; choose and test. |
| O-05 | How much does auto-layout move connected/manual nodes? | Preserve unaffected components; choose pinned-node behavior and explicit reset of manual positions. |
| O-06 | Dragging may cause overlap? | Auto-layout must not overlap; manual overlap policy undecided. |
| O-07 | Same-rank partner constraints impossible in some DAGs; fallback? | Prefer unique person identity and correct ancestry over perfect horizontal symmetry. |
| O-08 | Attach child already having a birth union? | Reject by default or require explicit reparent operation. |
| O-09 | Delete person semantics? | Not confirmed; design non-destructive handling of associated unions/children before exposing action. |
| O-10 | Duplicate union between same two parents? | Decide if one union per unordered pair or distinct relationship instances. |
| O-11 | Unknown replacement and reuse? | Fresh unknown placeholder per unspecified identity; explicit replace/merge. |
| O-12 | Add child when person has multiple unions? | Require choice of existing union or create a new one. |
| O-13 | What is editable vs view-only? | View mode hides edit handles, disallows mutation/drag, allows collapse/navigation. |
| O-14 | Person metadata and image source? | Name + optional image as baseline; no sex. URL/upload/embedded images, labels and descriptions to decide. |
| O-15 | Persist position, pinned state, collapse, viewport, mode? | Preserve positions and relationships; decide which view preferences belong in shared JSON. |
| O-16 | Local autosave, multiple named graphs, import merge vs replace? | MVP replace import with confirmation; autosave/multiple graphs not confirmed. |
| O-17 | Framework and engine? | Prefer vanilla JS; choose by spike, licensing and feature coverage. |
| O-18 | Browser/device targets and performance thresholds? | Desktop-first proposed; measure 100-person fixture and set budgets. |
| O-19 | Reset default dataset, confirmation behavior? | Use a small deterministic fixture and document destructive nature. |
| O-20 | Unions without children and relationship categories? | Allow zero-child unions; additional relationship types are not specified. |

## 13. Nonfunctional requirements (proposed)

- Correctness: domain invariants always hold after accepted operations; layout and visibility must never mutate ancestry.
- Responsiveness: measure layout latency and drag-frame responsiveness with F12; avoid synchronous full-graph layout on pointer movement. Establish numerical budgets during spike rather than inventing guaranteed capacity.
- Robustness: invalid input and layout engine failures produce recoverable errors; retain previous valid graph/positions. Avoid destructive resets after rendering errors.
- Accessibility: keyboard-accessible editing/collapse controls, explicit labels, visible focus and non-color-only relationship indicators. Support selection without precise pointer input where practical.
- Portability: keep data JSON and application domain independent of library, schema-versioned and testable; document dependencies and licenses.
- Maintainability: separation of graph facts, layout state, visibility and visual routing. No DOM-derived parentage or hardcoded IDs/coordinates as domain logic.
- Security/privacy: treat imported names and image sources as untrusted input; render text safely, validate supported URL/data types, document external-image network requests and local storage behavior.

## 14. SDD workflow and definition of done

Suggested repository documentation structure:

```text
docs/
  specification.md          # approved functional/domain requirements
  decisions/                # ADRs and explicit ambiguity resolutions
  implementation-plan.md    # stage breakdown and dependency order
  acceptance-tests.md        # fixtures, scenarios and regression IDs
src/
  domain/ commands/ visibility/ layout/ geometry/ persistence/ ui/
fixtures/
tests/
```

Keep this document as the initial combined specification; split it when the repository is initialized. Before each feature, identify requirement IDs, write expected behavior and tests, then implement. When a new requirement contradicts an existing one, update specification and acceptance tests explicitly before changing implementation. Record actual library constraints in an ADR, not as silent product compromises. Link each PR or coding-agent task to its requirement/test IDs. Review combined workflows, e.g. import → create couple → add child → collapse → drag → export → reimport. Never mark a feature complete solely because a preview renders.

Definition of done for MVP (proposed): all confirmed requirements implemented and mapped to passing tests; critical open decisions resolved; invalid graphs rejected safely; no automatic-layout node overlaps in fixtures; drag/union/sibling geometry stable; unrelated components retain positions; visibility does not alter domain data; JSON round-trip preserves approved state; editing controls remain functional across mode switches; engine choice and licenses documented; limitations explicitly recorded.

## 15. Source traceability

| Source | Recovered evidence |
|---|---|
| React Flow collapsible tree, Dec 1 2025 / Nov 27 2026 (current conversation) | Top-down expandable tree; multiple roots; two-parent genealogy; overlap screenshot; generic solution, preference for vanilla JS, OrgChartJS question; library alternatives and data-model proposals. |
| Family-tree implementation discussions, Dec 1–3 2025 (retrieved excerpts; exact chat title not returned) | Unknown parent accepted; person-level collapse across all relationships, keeping descendants-only semantics; drag-to-connect; create union/new child/attach existing child; draggable union dots; non-destructive union deletion; sibling buses; centered connections; unrelated people maintain position; image/avatar enlargement; remove Sex; JSON import/export/reset; mode-specific handles. |
| Family Tree Builder React, Dec 25 2025 (retrieved excerpts and visible project context) | Vite React TypeScript from scratch at that time; Add person/Make union/Add child; every person collapsible with spouse/union retained; sibling bus; failed multi-select; dragging requirement; rejected hardcoded counter; disconnected union line during dragging, custom SiblingBusEdge and UnionNode. |
| Best DAG layout tools, Dec 1 2025 (retrieved excerpts) | Related engineering lesson: malformed embedded JSON due to control character/newline escaping. Not evidence for family-tree-only fields or story-DAG features. |

No exact source quotes are invented. Historical chat retrieval did not return the full transcripts or all source code, so additional requirements may exist. Review the open-decision register and compare with any omitted conversations before declaring this specification authoritative.


## 16. OTEP site integration and routing

New source: user clarification, December 4, 2026: this is a feature for the OTEP fan site on Neocities; a character URL must automatically open that character's family tree, without custom code per character; an editor is required.

| ID | Status | Requirement |
|---|---|---|
| SITE-01 | C | Integrate with the existing plain Neocities site; no mandatory runtime backend or framework migration. |
| SITE-02 | C | A direct character URL identifies the focal character and automatically renders their family tree. |
| SITE-03 | C | One reusable component handles all character pages; no per-character JavaScript, graph definitions or hardcoded branches. |
| SITE-04 | C | Provide an editor for maintaining family relationships and visual arrangement. |
| SITE-05 | P | One canonical published dataset serves all character pages and the editor, avoiding inconsistent duplicate family definitions. |
| SITE-06 | P | Support existing nested character URLs, clean paths, .html aliases and trailing slashes where applicable; resolve via explicit normalized route-to-ID mapping. |
| SITE-07 | P | Public viewer is read-only with pan, zoom, fit, expand/collapse, focal character highlighting and links to related character pages. |
| SITE-08 | P | The component is embeddable in the common character-page template and uses scoped styles; no changes to unrelated site navigation or content. |
| SITE-09 | P | Handle missing character mapping, no family data, invalid data, unavailable assets and load errors without breaking the surrounding page. |
| SITE-10 | P | Responsive container; all necessary assets served statically, preferably same-origin, without a runtime dependency on a development server. |

### 16.1 Route resolution

Proposed contract: immutable character ID is distinct from mutable URL slug. A route index maps normalized paths to IDs; use the entire path rather than only the last segment to avoid collisions. Example paths based on existing site discussions (not a verified inventory): `/epilogue-characters/foxglove`, `/prologue-characters/rhinestone`. Normalize .html and trailing slash consistently; handle invalid encodings safely; ignore query parameters and fragments for character identity. Resolve aliases explicitly. Do not infer relationships from names or folders. Unknown route must not silently select the first person.

The shared character template can contain the same mount element and module on every page:

```html
<div id="family-tree"></div>
<script type="module" src="/family-tree/viewer.js"></script>
```

The module reads `window.location.pathname`, loads the common dataset/route index, resolves the focus ID, extracts its relevant family graph and mounts the renderer. No per-character custom logic is needed. A custom element is another possible implementation; API is not yet fixed.

Neocities serves static files and supports extensionless URLs for existing HTML files (https://blog.neocities.org/blog/2022/12/30/cleaner-links). An arbitrary new path does not automatically create a page. If a character page already exists, reuse it. Otherwise generate static HTML pages from a common template and character registry at build/publish time. A single `/family-tree?character=char1` or hash-based route is an optional fallback, not a replacement for required existing character URLs. Avoid relying on custom 404 routing. Verify actual file layout and hosting-plan file-type support; if JSON uploads are restricted, use a static JavaScript data module containing the same canonical data, retaining JSON editor import/export.

### 16.2 Character-centric family projection

Separate focus selection from graph visibility. Proposed initial family scope: all persons/unions in the focal character's connected family component, with unrelated disconnected families excluded, focus visually highlighted and viewport fitted to the initial view. A character with no relationships renders a single node or an informative empty state. Reuse one identity per character, even if reached through multiple relationships. Preserve existing collapse rules; never mutate published relationships in the viewer. For large connected components, initial generation limits or ancestor/descendant filters may be necessary; exact scope and initial expansion remain open (O-21). Do not assume every connected relative must be visible by default.

## 17. Editor and publication workflow

The editor is a separate maintainer surface using the same domain, layout and rendering modules. All existing E-*, D-*, L-*, M-* and P-* requirements remain applicable subject to their existing status and open decisions. The editor should be able to view the entire dataset, select a focal character and preview the exact public view before export. Existing character-page references should be assignable in the editor, with unique route mapping validation; unknown placeholder nodes may have no public page. New character creation in the editor does not automatically create a site page unless a generator is added.

| ID | Status | Requirement |
|---|---|---|
| PUB-01 | P | Load published data or import a local JSON file into a draft; editing never changes the published snapshot automatically. |
| PUB-02 | P | Validate graph and route integrity before export; preserve stable IDs, relationships and approved layout metadata. |
| PUB-03 | P | Export a complete deployable data snapshot; maintainer uploads it through Neocities dashboard or a trusted local deployment tool. |
| PUB-04 | P | Keep unpublished drafts separate from live data; optional local autosave with explicit recovery and clear-draft behavior. |
| PUB-05 | P | No Neocities credentials or publishing tokens in public JavaScript or exported data. |
| PUB-06 | P | Editor can run locally; hosting editor publicly does not provide access control. If private access is required, use a separate access-controlled host or local editor. |
| PUB-07 | P | Preview a character by ID or route using the same viewer pipeline and draft dataset. |
| PUB-08 | P | Preserve a backup of the prior published snapshot; publishing and rollback are deliberate maintainer actions. |

Neocities provides an upload API (https://neocities.org/api); direct automated publication is optional future work and must run in a trusted environment, not expose credentials in client-side code. A browser editor cannot persist modifications to hosted static files simply by mutating in-memory state or localStorage. Visitor-side localStorage never constitutes shared publication.

Proposed static artifact layout (adapt to actual site):

```text
family-tree/
  viewer.js
  styles.css
  data/family-data.json
  core/                 # shared graph, validation, projection, layout
  vendor/               # selected library assets, if necessary
# Editor source may live outside the deployed public tree
editor/
  index.html
  editor.js
```

Extend the canonical schema with optional person `pagePath` (or a separate route index) and aliases; stable ID remains the relationship key. Layout data should be kept separate from genealogy facts. Decide whether per-focus layout overrides are needed rather than automatically duplicating coordinates per character. The public data export must exclude unpublished/private notes and credentials.

## 18. Integration acceptance tests, roadmap and open decisions

| ID | Given / When / Then |
|---|---|
| T-SITE-01 | Two existing character pages with identical shared component markup / open each directly / each resolves its own focus and relevant family without per-page code. |
| T-SITE-02 | Nested paths, .html and supported clean URL aliases / load or refresh / same character identity is resolved. |
| T-SITE-03 | Two characters in the same family and another disconnected family / open a character page / correct shared relationships and focus, unrelated component excluded under proposed policy. |
| T-SITE-04 | Missing mapping, malformed data or failed fetch / mount viewer / surrounding site remains usable and meaningful fallback appears. |
| T-SITE-05 | Public viewer / expand, collapse and navigate / no domain mutation or edit handles. |
| T-SITE-06 | Editor draft / change union, export, publish snapshot / all affected character pages show consistent updated relationships after reload. |
| T-SITE-07 | Edit draft without publishing / reload public viewer / previous published state remains unchanged. |
| T-SITE-08 | Narrow viewport and existing page CSS / render family tree / no unintended page-wide overflow or style leakage. |
| T-SITE-09 | Direct URL on deployed Neocities / refresh / static page resolves successfully without SPA fallback or backend. |
| T-SITE-10 | Editor creates character or updates route / export / no duplicate path mappings, dangling references or accidental page reassignment. |

Roadmap addition: before S1, inspect the actual OTEP character template, URL inventory and hosting constraints. Include embedded viewer and direct URL loading in S1 library spike. Implement focus projection and route resolution alongside S2; integrate public template after S3/S5; deliver editor draft/publication flow in S6; require T-SITE tests at S7. No site deployment without approval.

| ID | Open decision | Proposed baseline |
|---|---|---|
| O-21 | Which relatives appear initially: entire connected family, ancestors/descendants, siblings/partners or limited generations? | Connected component as dataset scope; choose initial visible projection using real examples. |
| O-22 | Exact route and mount convention: embedded character page vs dedicated family page? | Reuse existing character URL and shared template; no duplicate manual pages. |
| O-23 | Character registry ownership and mapping to existing site pages? | Stable IDs plus explicit route index; derive from site registry if one exists. |
| O-24 | Editor location, access and collaboration requirements? | Local single-maintainer editor for MVP; separate hosted access only if needed. |
| O-25 | Publication workflow and hosting plan asset restrictions? | Export snapshot and manual upload; verify actual plan before choosing data file extension. |
| O-26 | Global arrangement vs per-character layout overrides? | Shared deterministic layout first; evaluate focus-specific overrides only if needed. |
| O-27 | Clicking relative card opens character page or refocuses in place? | Separate explicit navigation link from selection/collapse; confirm desired UX. |

Source coverage limitation: this revision incorporates the new user clarification and the existing v0.1.0 document. Actual OTEP source files, page inventory, hosting account configuration and editor access policy have not been inspected; integration examples and proposed workflows must be validated before implementation. Neocities documentation was consulted for clean URL and upload API behavior; no deployment or implementation has been performed.
