# Family Tree Builder — Technical Specification

**Version:** 0.2 · Draft for review  
**Date:** 2026-12-04  
**Approach:** Specification-driven development (SDD)  
**Status:** Requirements baseline; architecture proposals and open decisions are not yet approved.

## 1. Purpose and source coverage

Build a reusable interactive genealogy feature for the OTEP fan site on Neocities, plus a separate genealogy editor. The existing site is plain HTML/CSS/JavaScript and must remain compatible with static hosting. The shared genealogy engine should remain generic enough for fictional characters and ordinary family trees. The primary visual reference is a classic top-down pedigree with horizontal partner links, a central union marker, and orthogonal shared descendant connectors. The application must support arbitrary datasets rather than just one hardcoded example.

This specification consolidates the current implementation conversation (including supplied code and screenshots), retrieved excerpts from the earlier React Flow collapsible tree and December 2025 family-tree prototypes, and a November 2026 genealogy-library discussion. The full current conversation was available; other chats were available as retrieved excerpts, not exhaustive transcripts. The separate story DAG editor is excluded: its tags, curved edges, story popovers and shared publishing are not confirmed genealogy requirements.

### Requirement notation
- **Confirmed:** explicitly requested behavior in the conversations or a direct consequence of a stated rule.
- **Proposed:** engineering decision intended to meet confirmed requirements; review before implementation.
- **Open:** contradictory or insufficiently specified behavior; resolve before implementing the affected feature.
- **P0/P1/P2:** proposed delivery priority, not a user-approved commitment.

## 2. Product scope

### In scope
A URL-driven public family viewer, a separate editor, one shared published dataset, integration with existing character page templates, an interactive canvas, editing people and relationships, known and unknown parentage, multiple roots and partners, cross-branch connections, manual positioning, automatic hierarchical layout, per-person collapse/expand, expand all, shared sibling connectors, avatars, JSON export/load/default dataset, and editable/read-only modes.

### Not established / out of initial scope
Authentication, server/database, collaboration, automated publishing, shared editing, permissions, mobile-specific editing, genealogy file standards (GEDCOM), ancestry analysis, biological genetics simulation, sex/gender fields, relationship history, adoption/surrogacy semantics and automatic inference of relationships. Adoption/surrogate styles appear in reference images but were not explicitly requested as functionality. The Sex field was explicitly requested to be removed in an earlier prototype. Do not introduce it as a requirement.

## 3. Terminology and domain model

- **Person:** a unique individual/character, including an explicitly marked unknown placeholder if that policy is enabled.
- **Founder/root:** person with no recorded parents, not necessarily on the topmost visual row.
- **Union:** relationship linking exactly two distinct people; may have zero or more children. A union is not a person and does not itself have parents.
- **Parentage:** recorded link assigning a person either no known parent, one known parent, or a pair of parents associated with a union.
- **Descendant:** person reachable through one or more directed parent-child relationships. Partner links are not descendant links.
- **Sibling bus:** one shared connector from a parentage group to its visible children; not a sibling relationship in the domain model.
- **Generation:** a layout rank, not an assertion about age or birth dates.
- **Component:** a connected family subgraph; isolated people are components too.

### 3.1 Proposed canonical schema

```ts
type Id = string;
type Person = { id: Id; name: string; avatar?: string; unknown?: boolean; slug?: string; profileUrl?: string };
type Union = { id: Id; partners: [Id, Id] };
type Parentage =
  | { kind: 'single'; parentId: Id }
  | { kind: 'union'; unionId: Id };
type FamilyDocument = {
  schemaVersion: 1;
  persons: Record<Id, Person>;
  unions: Record<Id, Union>;
  parentageByChild: Record<Id, Parentage>;
  view: {
    positions: Record<Id, { x: number; y: number }>;
    collapsedPersonIds: Id[];
  };
};
```

Absence of parentage means no recorded parents. Derive children-by-union and children-by-parent indexes; do not independently persist union.children and singleParents alongside this canonical parentage mapping. Do not persist React Flow nodes/edges as the genealogy source of truth. Unknown placeholder identity is distinct from missing information. Use opaque stable IDs (e.g. UUIDs) rather than hardcoded counters or max+1 reuse; display names are independent of IDs.

### 3.2 Invariants (proposed formalization of requested behavior)

- INV-01: all references resolve; IDs unique; no orphan unions or render nodes.
- INV-02: each union has exactly two distinct existing people; unordered pair uniqueness for MVP (repeat unions between the same people are open).
- INV-03: a person has at most one parentage record; never simultaneously a single-parent child and a union child.
- INV-04: one or two recorded parents maximum; parentage is acyclic, no self-parentage. Partner relations are not included as directed ancestry edges.
- INV-05: people may have multiple unions and multiple children; disconnected people and multiple founders valid.
- INV-06: visibility, selection, layout and rendering never mutate genealogy.
- INV-07: changes are atomic; invalid commands reject without partial state mutation.
- INV-08: a child's parents are never inferred merely from a parent forming a new partnership.

### 3.3 Important conflict: two parents vs unknown parent

Initial requests required exactly two parents and an earlier prototype requested auto-created Unknown parents. The later current-thread requirement explicitly allows one known parent with a direct line and no union node. Proposed baseline: allow 0/1/2 recorded parents; use direct single-parent links by default, with explicit Unknown placeholder available as an optional action. Do not silently create a placeholder for every single-parent relationship. Confirm whether the latest preference supersedes automatic Unknown creation.

### 3.4 Website identity and published data (proposed schema extension)

Stable person IDs are independent of names and URLs. Each routable character has a unique slug, optionally a profile URL and an image path. Unknown placeholders need not have public routes. Slug aliases may preserve old links after renaming. Validate uniqueness and references during export. A published JSON file contains the entire genealogy; the viewer selects a projection, not a separate editable copy per character. Editor positions and collapsed state are authoring metadata; the viewer must not inherit accidental editor selection or collapse state. Relative image URLs must resolve against a documented site base, not the current character route.

## 4. Functional requirements

| ID | Priority | Status | Requirement |
|---|---|---|---|
| FR-01 | P0 | Confirmed | Display a top-down genealogy, with multiple founders, disconnected components and arbitrary depth. Earlier demo size/depth limits were preview constraints only. |
| FR-02 | P0 | Confirmed | Add person as a standalone editable node; do not require existing parents. |
| FR-03 | P0 | Confirmed | Select two distinct people and Make union; prevent accidental duplicate unions. |
| FR-04 | P0 | Confirmed | Add child with two selected people: use their existing union or create one automatically in the same action. |
| FR-05 | P0 | Confirmed | Add child with a selected union; repeated clicks add siblings to that same union. |
| FR-06 | P0 | Confirmed | Add child with one selected person; represent single-known-parent parentage without a union marker. |
| FR-07 | P0 | Confirmed | Connect an existing child to a union via drag-to-connect; direct person-to-child connection also supported by prior implementation discussion. |
| FR-08 | P0 | Confirmed | Delete a person; remove affected unions and preserve surviving parentage where one parent remains. |
| FR-09 | P0 | Confirmed | Delete a union and allow recreating it between the same people. Child disposition when both parents remain is open. |
| FR-10 | P0 | Confirmed | Drag people; all partner and child connectors remain attached and update live. |
| FR-11 | P0 | Confirmed | Collapse/expand each person's descendants, not the person or their immediate spouse/union. |
| FR-12 | P0 | Confirmed | Expand all; restore hidden branches, respecting current graph. |
| FR-13 | P0 | Confirmed | Auto-layout: top-down, collision-free, clean routing, visible descendants have reserved space; recompute on expand/collapse. |
| FR-14 | P0 | Confirmed | Horizontal partner line at the vertical center of both cards after layout; union marker at exact midpoint; classic orthogonal child bus. |
| FR-15 | P0 | Confirmed | Relayout preserves unrelated people/components rather than forcing them into generation zero or moving them arbitrarily. |
| FR-16 | P1 | Confirmed | Person avatars/image upload; images should be sufficiently large and legible. |
| FR-17 | P1 | Confirmed | JSON export/load and support loading a default dataset. |
| FR-18 | P1 | Confirmed | Read-only/non-editable mode hides editing union dots and handles; family lines remain intact. |
| FR-19 | P1 | Confirmed earlier; open default | Support Unknown parent placeholder; reconcile automatic creation with FR-06. |
| FR-20 | P1 | Proposed | Edit person name/avatar; delete nodes with explicit feedback; meaningful disabled controls and validation errors. |
| FR-21 | P1 | Proposed | Pan/zoom/fit view, keyboard multiselect, stable selection, clear selection context. |
| FR-22 | P2 | Proposed | Undo/redo, autosave/recovery, import validation UI, optional layout controls. |

| FR-23 | P0 | Confirmed | Deploy the family viewer as static assets on the existing Neocities fan site; no runtime server or rewrite of the site into React. |
| FR-24 | P0 | Confirmed | Opening a character-specific link automatically resolves that character and renders their family; no custom rendering code per character. |
| FR-25 | P0 | Confirmed | Provide a separate interactive family editor. |
| FR-26 | P0 | Proposed | Both viewer and editor consume the same versioned genealogy model; publish one shared dataset for all character views. |
| FR-27 | P0 | Proposed | Handle loading, missing/ambiguous character IDs, failed fetches, malformed data and isolated characters explicitly. |
| FR-28 | P1 | Proposed | Highlight the focal character; clicking another character can navigate to their family view or profile, according to approved UX. |
| FR-29 | P0 | Proposed | Export validated static JSON and referenced image assets; publish by uploading files to Neocities, without exposing credentials in browser code. |
| FR-30 | P0 | Proposed | Viewer works independently of editor assets, supports responsive sizing, pan/zoom and collapse without mutating published data. |

### 4.1 Command contract and selection

| Action | Preconditions | Atomic result |
|---|---|---|
| AddPerson | Edit mode | Create person with unique ID at free location; no parentage. |
| MakeUnion | Exactly two distinct existing people selected | Create or identify union, preserve current parentage; select union (proposed UX). |
| AddChild | Exactly one union selected | Create person and union parentage; retain union selection. |
| AddChild | Exactly two people selected | Ensure union, create child linked to it, select union for next click. |
| AddChild | Exactly one person selected | Create single-parent child, keep parent selected. |
| AttachChild | Existing union and existing person | Assign union parentage if valid; replace existing parentage only via explicit action/confirmation. |
| AttachSingleParent | Two distinct people, source parent and target child | Assign single parent if valid; do not silently remove second parent. |
| DeletePerson | Existing person | Apply deletion rules in §4.2. |
| DeleteUnion | Existing union | Apply approved child disposition policy; remove union entirely. |
| ToggleCollapse | Existing person | Toggle collapse flag only; compute visibility and layout. |
| ExpandAll | Any graph | Clear collapse flags and recompute layout. |
| AutoLayout | Any graph | Calculate positions for current visible graph; do not mutate parentage. |

Mixed or invalid selection must not accidentally use the one-person branch. Dragging, layout and adding nodes must not unexpectedly reset selection. On changing parentage, validate cycles and references before committing. If a selected parent is collapsed, proposed behavior: expand affected parent branch so a newly added child can be seen; confirm UX.

### 4.2 Deletion and re-parenting

**Delete person:** remove person, their own parentage, and any single-parent links where they were the only parent. For each union involving them, remove the union and its visual marker. For each surviving child of that union, replace its parentage with a single link to the surviving partner, or no parentage if neither partner survives. Remove deleted IDs from selection, collapse and positions. Preserve surviving people and their descendants. Apply batch deletion as one command (order independent). Recalculate layout once.

**Delete union alone:** the previous implementation detached children when both parents survived. This is not an approved product rule. Proposed safe MVP: empty union may be deleted immediately; union with children requires an explicit choice (detach parentage or retain one specified parent) or cancel. Never delete the children themselves implicitly.

**Create new union after parent deletion:** the screenshots show a user desire to return to a shared union-centered bus. However, a new partner does not logically become the parent of existing children by default. Proposed explicit action: select existing single-parent children and Attach to union / assign second parent. If a bulk promotion option is desired, expose it on union creation, with explicit confirmation. Do not merely draw single-parent children as if they belonged to the new union while leaving data unchanged.

Example: A+B have C,D. Delete B → A is sole known parent of C,D. Add E and create A+E → C,D remain A's children until assigned to A+E. Attach C,D explicitly → one union bus. Add F to A+E → one bus for C,D,F. This resolves the historical third-child overlap without inventing parentage.

## 5. Collapse and visibility

Confirmed: collapse hides descendants only, not the selected person, their spouse or immediate union. Descendant traversal follows parentage, never partnership. Include single-parent relationships. Collapse never deletes records. Union display requires both partners visible; a visible spouse of a hidden descendant is not itself hidden unless independently a descendant. Hide descendant unions whose endpoints are hidden.

Proposed baseline: compute the union of descendant sets for every collapsed person; keep nested collapse flags when reopening an ancestor; Expand all clears every flag. Shared descendants reached through another expanded ancestor are still hidden under this strict interpretation. Alternative reachability-based visibility is open if shared branches should stay visible. If a collapsed person is also a descendant of another collapsed person, ancestor collapse takes precedence. Do not expand visibility through spouse links. Validate acyclicity, and still use visited sets for traversal.

## 6. Visual specification and layout

### 6.1 Canonical geometry (after auto-layout)

```text
 [ Parent A ]──────●──────[ Parent B ]
                   │
          ┌────────┼────────┐
          │        │        │
       [Child 1] [Child 2] [Child 3]

 [ Known parent ]      [ Known parent ]
        │                    │
     [Child]           ┌─────┴─────┐
                    [Child 1]   [Child 2]
```

- Parents in the same row where ancestry permits, partner line exits facing side centers, not bottom handles. Dot centered in the gap; no drop from the parent row before the dot.
- Single child centered beneath its source with one vertical connector if aligned. Multiple children in a row with one shared horizontal bus and vertical stems; no repeated independent elbow edges or stray segments.
- Single-parent children use the parent bottom center, never an unrelated union. Grouping by known parent is visually useful, but must not imply a shared unknown second parent.
- Orthogonal routes, clean junctions, no detached segments or unintended diagonals. Marker shape may be circle or diamond; references show both, exact styling open.
- Read-only mode hides editing marker/handles, not the underlying junction. Keep connection geometry unchanged.

### 6.2 Geometry rules

Use actual measured border-box dimensions or a single fixed-size CSS/layout contract (`box-sizing: border-box`). Never use nominal 170×64 for layout while CSS adds padding/borders. Selected styling must not change box dimensions (use outline or consistent border). Use a consistent top-left coordinate system in graph space; viewport zoom/pan does not affect geometry. No arbitrary half-pixel snapping that shifts junctions independently.

For aligned equal-height cards, union center = midpoint of facing side anchors (equivalently center midpoint for equal-width cards). For unequal widths, gap midpoint and center midpoint differ; proposed use gap midpoint. During off-row dragging, keep side anchors attached and route orthogonally through a shared junction; exact horizontal alignment only guaranteed on a common row. A strictly horizontal line cannot connect both side centers if heights/positions differ. Proposed: free dragging with temporary elbows; auto-layout restores aligned rows. Union positions are derived, not independently draggable.

Sibling bus: calculate source junction, all visible child top centers, choose a horizontal lane in available gap, span includes source X and all child X values, draw one trunk, one bus and one stem per child. Handle one child as vertical or orthogonal path. If manually dragged into insufficient gap, route around nodes where possible and indicate need to relayout; do not clamp bus into node bodies. All path inputs must be reactive, including non-primary siblings and union positions. Do not subscribe only to a mutable store Map and memoize by its identity.

### 6.3 Layout engine requirements

- Compute hierarchy from actual parentage; partner links are same-row preferences, not directed parentage edges. Multiple partners may require a shared row or alternate routes.
- Reserve full measured bounds, descendant subtree widths and gaps before committing positions. Align siblings, center branches under their anchor where possible, avoid collision between union and single-parent groups and between different families.
- Support disconnected components, preserve their existing anchor/centroid or manually chosen placement where feasible, and resolve component overlap without resetting all positions.
- Respect topological ordering: parents above children after layout. Cross-generation partnerships or pedigree reconvergence may make simultaneous partner alignment and strict ancestry layering impossible; prioritize ancestry and no overlap, then minimize edge bends/crossings. Do not promise zero crossings for arbitrary nonplanar graphs.
- Recompute for visible graph when expanding/collapsing. Hidden people do not reserve visible space; retain their saved positions if useful for expansion. Recalculate after structural edits and avatar size changes. Drag updates geometry live without globally relaying out on every pointer move.
- Avoid the earlier ELK post-pass that overwrites independently computed positions for each union, then overwrites single-parent children again. This violates collision guarantees and makes result depend on iteration order. Use a constraint-aware layout or explicit generation/partner-group packing and branch lane routing, with final validation.
- Async layout results must be versioned/cancelled; apply only current positions, not stale full node arrays. Never restore deleted nodes or old selection from an earlier snapshot. Apply latest layout atomically; handle failure without blanking canvas.

### 6.4 Layout acceptance targets

No overlapping visible person boxes after auto-layout; no intersecting union markers/person boxes except deliberate attachment; no disconnected connector; no connector passing through unrelated person boxes in supported fixtures. Stable deterministic output for same document/settings, within tolerance. Harder graph crossing minimization is best effort and must be measured against test fixtures rather than assumed from library selection.

## 7. Proposed architecture

```text
User actions / canvas events
          ↓
Command layer + validation → canonical FamilyDocument
                                 ↓
                       visibility projection
                                 ↓
                       layout / routing engine
                                 ↓
                       renderer adapter / canvas
```

| Module | Responsibility |
|---|---|
| domain | Pure types, invariants, parentage indexes, ancestry traversal. |
| commands | Atomic add/delete/attach/union operations, undoable changes later. |
| visibility | Pure visible person/union/relationship projection. |
| layout | Generation constraints, dimensions, positions, component packing, collision checks. |
| routing | Partner geometry, shared child buses, obstacle handling. |
| renderer | React Flow or alternative adapter, custom nodes/edges, canvas events, selection, read-only mode. |
| persistence | Versioned JSON serialization, validation, migration, optional local persistence. |
| tests | Domain, geometry, layout fixtures, integration and browser regression tests. |

Library-independent domain and layout contracts are preferred. React Flow was used in prototypes, but the latest retrieved discussion allows plain JavaScript and considers BALKAN OrgChartJS and other genealogy libraries. Do not assume a library has all editing/layout semantics. Proposed spike: compare React Flow/custom layout versus a genealogy-focused library or custom SVG/JS renderer using the same fixtures. ELK may provide initial ordering/routing but not a guarantee after unconstrained manual repositioning. Choose based on layout quality, editing control, license, and integration cost. No external verification of library capabilities is claimed here.

Proposed state strategy: reducer or transactional store, canonical document separate from ephemeral selection and drag state; derive visual nodes/edges. Use stable node/edge type registrations. IDs remain stable across import/delete/recreate. TypeScript recommended if React is chosen; type-only imports for erased types under verbatimModuleSyntax, pin compatible package versions, no mixing reactflow v11 with @xyflow/react v12 APIs.

### 7.1 Static site integration and URL contract

Confirmed: the viewer derives character identity from the URL, with a single reusable implementation. The example `/char1` is a desired URL shape, not yet a verified hosting routing contract.

Proposed deployment layout:

```text
site/
  family-tree/index.html          # shared viewer shell
  family-tree/viewer.js           # browser bundle or native modules
  family-tree/viewer.css
  data/genealogy.json              # shared published source
  images/characters/              # existing portraits or exported assets
  epilogue-characters/...          # existing profile pages
  prologue-characters/...
```

Use `/family-tree/?character=char1` as the initial static-compatible route; `/family-tree/#char1` is an alternative. For embedding inside existing profiles such as `/epilogue-characters/foxglove`, a common script can derive the slug from `location.pathname`, removing trailing slash and `.html`, then mount in a shared container. Resolve full path or globally unique slug to avoid collisions between sections. Exact `/char1` or `/family-tree/char1` routes require actual served files or verified fallback/rewrite support; a client router alone cannot fix a server 404 on direct navigation. If clean paths are mandatory, generate identical viewer shells at build/publish time from the dataset (no hand-written per-character code). Verify the actual Neocities URL behavior before selecting the final route. Existing profile pages must not be overwritten.

Viewer startup: read URL → resolve ID → fetch and validate dataset → extract focal family → compute layout and connectors → fit visible graph. Unknown slug shows a useful not-found state, not an unrelated family. Direct links and browser refresh must work. On character navigation update focus and URL; browser back/forward should restore focus. Use site-root-relative or explicitly configured base URLs for shared assets. All character links should be generated from the same routing helper.

### 7.2 Family projection (open product decision)

A family view is a derived subgraph of the global genealogy, not a separately saved tree. Proposed initial scope: focal character's connected component through parentage and union relationships; highlight focal character, keep other components out of the view. This preserves complex family context but may produce very large trees. Alternatives include ancestors and descendants plus immediate partners/siblings, or configurable generation limits. Final scope and initial collapse behavior need approval. Projection must retain valid connector endpoints and must not imply parentage that does not exist. An isolated character renders as a single card.

### 7.3 Editor and publication workflow

The separate editor loads the same canonical JSON, supports all confirmed editing commands and can import/export datasets. It may run locally or as a static web app; local-only is the proposed initial distribution for maintainers. Draft changes are not public until explicitly exported and uploaded. Optionally keep local recovery drafts; do not present localStorage as shared storage. A public editor URL alone provides no authentication or access control; avoid exposing write credentials or relying on hidden URLs. No browser-side code can write arbitrary hosted files without an authorized publishing mechanism.

Workflow: open latest dataset → edit → validate → preview as selected character → export JSON and any new portraits → upload to site → verify direct character links. Keep backups/version history outside the public site or in a repository. The export must preserve stable IDs, validate references, and use portable image paths. Optional build-time generation of viewer shells and automatic deployment are later enhancements. React Flow remains a candidate: if selected, build a static JS/CSS bundle and embed it into existing HTML; React does not need to power the whole site.

## 8. Historical issues and regression register

| ID | Observed issue | Likely cause / lesson | Prevention / test |
|---|---|---|---|
| BUG-01 | Blank page; NodeProps runtime export error, TS1484 for Node/EdgeProps/etc. | Types imported as runtime values under verbatimModuleSyntax. | Type-only imports; typecheck + production build + smoke test. |
| BUG-02 | Shift-click multiselect and dragging failed. | Controlled nodes without change handler. | Controlled adapter persists positions and selections. |
| BUG-03 | Counter initialized manually to 3; ID concerns. | Seed and ID allocation coupled. | Stable opaque IDs, import/delete/recreate tests. |
| BUG-04 | New union/child appeared at origin; tangled lines. | New nodes at (0,0), missing layout triggers. | Atomic structural action + valid initial placement/layout. |
| BUG-05 | Deleted union could not be recreated. | Union record survived deletion of visual node. | Canonical transaction, derived rendering. |
| BUG-06 | Deleting parent leaves union dot or loses remaining parent link. | Duplicated state/cleanup; earlier updater-side-effect race. | Atomic deletion with parentage promotion. |
| BUG-07 | Blank screen after deletion: visibility.ts personId undefined. | Loop variable out of scope. | Pure traversal, typecheck and deletion-collapse tests. |
| BUG-08 | Second/third child mixed union and direct links. | Selection changed or old single-parent links remained; separate issue from geometry. | Retain selection; explicit re-parenting; parentage uniqueness. |
| BUG-09 | Sibling trunk disconnected. | Horizontal bus did not include source X; stale geometry possible. | Shared path includes source; geometry assertions. |
| BUG-10 | Partner line at card bottom, dot off center. | Bottom handles and inconsistent nominal/measured dimensions. | Side anchors, shared geometry, stable box sizing. |
| BUG-11 | Dragging parent or child disconnects/offsets union or siblings. | Union separate static node; mutable Map memoization risk. | Derived junctions, reactive geometry for every endpoint. |
| BUG-12 | Nodes overlap; Sage/Juniper overlap on recent preview. | Layout post-adjustments and insufficient subtree space (hypothesis). | Collision checks, visibility-aware packing. |
| BUG-13 | Unrelated people forced into first generation or shifted by layout. | Global layout ignoring component anchors. | Component-aware layout. |
| BUG-14 | Blinking labels, red-dot/handle clutter, awkward two-line connectors. | Earlier prototype rendering symptoms; exact cause unverified. | Stable components, no duplicate edges, read-only mode tests. |
| BUG-15 | Drag connections invisible / mate handles and child action lost. | Earlier prototype regression; exact cause unverified. | Browser tests for both editing and view modes. |
| BUG-16 | Async layout may overwrite newer edits. | Risk identified from supplied needsLayout effect and stale snapshots; not a confirmed observed incident. | Revision tokens, cancellation, position-only commits. |

The previous replies sometimes promised fixes without testing and conflated visual anchoring with genealogy. This register treats observations as evidence, and suspected causes as hypotheses unless directly shown by code/error.

## 9. Acceptance fixtures and test plan

Use fixed small JSON fixtures, not random-only demos. Add unit tests for commands/visibility, pure geometry tests, integration tests and browser interaction screenshots. Suggested identifiers:

| Test | Scenario and expected outcome |
|---|---|
| AT-01 | Empty canvas, add A/B, multi-select, create union; exactly two endpoints, one centered marker. |
| AT-02 | Select two unpartnered people, Add child twice then third time; one union, three children, same selection context and one bus. |
| AT-03 | Add child to selected union, first child direct vertical, subsequent children shared bracket. |
| AT-04 | Add one known parent with one then three children; no marker, aligned child row and shared direct-parent bus. |
| AT-05 | Delete one parent of three children; union removed, remaining parent linked to all three, no crash. |
| AT-06 | Delete both parents in one operation; children survive with no parentage. |
| AT-07 | Delete empty union, recreate same pair; no stale record. |
| AT-08 | Delete union with children; follow approved explicit policy, no silent data loss. |
| AT-09 | Delete B from A+B→C,D; create A+E; attach C,D explicitly, add F; shared union bus with three children. Before attach, branches stay semantically separate and do not overlap. |
| AT-10 | Drag either parent horizontally and vertically; marker and line update without detachment; drag non-first sibling and its stem follows. |
| AT-11 | Collapse A with partner B and children/grandchildren; A/B/union visible, descendant branches hidden. Expand restores; nested collapse remains; Expand all restores all. |
| AT-12 | Multiple partners A+B and A+E, plus single-parent children of A; separate buses and no box overlap. |
| AT-13 | Three generations with partners from independent branches; all parentage directions preserved, no node overlap. |
| AT-14 | Several disconnected components and isolated person placed far down; local edits/layout retain unrelated positions where feasible. |
| AT-15 | Attach existing child; reject self-parenting, ancestor cycle, missing endpoints, duplicate assignment; explicit replacement for conflicting parentage. |
| AT-16 | Expand a wide branch (including Sage/Juniper-style collision fixture); descendants reserve space and visible node bounds do not overlap. |
| AT-17 | Resize avatar / select card; union center and stems remain correct. |
| AT-18 | Export and reload JSON; same IDs, relationships, positions and collapse settings; malformed import rejected without replacing existing graph. |
| AT-19 | Read-only mode hides editing handles and markers, displays all connectors, blocks mutations, retains navigation/collapse (proposed). |
| AT-20 | Rapid add/delete while layout in progress; final revision contains correct graph, no resurrected nodes, no blank screen. |
| AT-21 | Typecheck, build, mount, browser console clean; test actual pinned renderer version. |
| AT-22 | Shared descendants and nested collapse; verify approved shared-visibility policy. |

Proposed nonfunctional criteria: interactive drag without noticeable lag on agreed target graph sizes; no unhandled exceptions; deterministic layout; accessible labeled controls and keyboard selection; readable contrast; versioned portable JSON; recoverable errors. Benchmark dataset sizes and performance budgets are open; start with 20, 100 and 500-person fixtures as proposed measurement points, not promised capacity.

Additional website acceptance tests:

| ID | Scenario |
|---|---|
| AT-23 | Open two different character URLs directly and refresh each; same viewer implementation resolves correct focus and family. |
| AT-24 | Add a character in editor, export/publish dataset; the shared query-route viewer opens the new character without custom JS. If clean paths selected, generated shells are deployed too. |
| AT-25 | Edit a relationship once; after publishing, all affected character views reflect the same relationship. |
| AT-26 | Unknown slug, isolated character, missing image, failed JSON request and malformed JSON show meaningful states; no blank screen. |
| AT-27 | Nested profile path and dedicated family page resolve assets correctly; existing site layout and navigation remain functional. |
| AT-28 | Viewer cannot modify published genealogy; editor draft changes remain unpublished until export/upload. No credentials in static assets. |
| AT-29 | Focal family projection excludes unrelated components, preserves all included parentage semantics, and highlights focus (subject to approved scope). |
| AT-30 | Character navigation and browser history resolve correct focus; mobile-width viewer remains usable. |

## 10. Implementation scope / work breakdown

| Stage | Deliverables | Exit gate |
|---|---|---|
| 0. Specification | Resolve open semantic decisions, confirm visual contract and MVP. | Approved requirements + fixtures. |
| 1. Domain foundation | Canonical schema, indexes, validation, commands, deletion and re-parenting. | AT-02,05–09,15 pass as domain tests. |
| 2. Layout spike | Compare candidate engines using static fixtures, measure dimensions, route partners/buses. | AT-01,03,04,12–14,16 geometry verified. |
| 3. Canvas editor | Renderer adapter, selection, add/union/child/delete, drag-to-connect, live routing. | AT-01–10,15,21 pass in browser. |
| 4. Visibility/layout integration | Collapse/expand, expand all, component preservation, versioned async layout. | AT-11,14,16,20,22 pass. |
| 5. Presentation & persistence | Avatars, JSON import/export/default dataset, edit/read-only modes. | AT-17–19 pass. |
| 6. Website integration | Shared viewer, URL resolver, family projection, static bundle, editor preview/export, Neocities deployment smoke tests. | AT-23–30 pass. |
| 7. Hardening | Regression suite, fixture gallery, performance profiling, error handling, docs. | All approved acceptance tests pass. |

Each stage should be implemented against the specification, not against a screenshot alone. Keep requirement IDs in issue/PR descriptions, add a regression test before fixing a reproduced bug, and update this document if semantics change. Suggested repo structure: `docs/spec.md`, `src/domain/`, `src/commands/`, `src/visibility/`, `src/layout/`, `src/routing/`, `src/renderer/`, `src/persistence/`, `tests/fixtures/`, `tests/e2e/`. A separate implementation plan can record selected libraries and actual task estimates after the spike.

## 11. Open decisions before implementation

| ID | Decision | Proposed default |
|---|---|---|
| OD-01 | Auto-create Unknown parent vs direct single-parent link? | Direct link default; explicit Unknown placeholder. |
| OD-02 | New union involving a single parent: automatically transfer existing children? | Explicit attach/bulk confirmation, not silent inference. |
| OD-03 | Delete union while both parents remain? | Require explicit child disposition or cancel. |
| OD-04 | Shared descendant collapse: hide if any collapsed ancestor, or preserve if reachable through expanded path? | Strict descendant hiding; review with fixture. |
| OD-05 | Off-row dragging and manual union positioning? | Free person dragging, orthogonal fallback, derived union marker. |
| OD-06 | Multiple partners across generations / impossible same-row constraints? | Prioritize ancestry rank and no collisions; same-row best effort. |
| OD-07 | Repeat unions between same people, adoption/surrogacy, non-biological partnership? | Unique pair and generic parentage in MVP; richer semantics deferred. |
| OD-08 | Layout scope: local component vs all, manual positions on relayout? | Affected components on edits; global button with component anchors. |
| OD-09 | Persistence: localStorage autosave, file only, embedded default, shared publishing? | JSON export/import/default first; autosave optional. |
| OD-10 | Library and implementation language? | Evaluate via static geometry spike; no premature commitment. |
| OD-11 | Read-only interaction and visual details? | Navigation/collapse enabled, edits disabled; circle/diamond configurable later. |
| OD-12 | Target dataset size, browser/device support, image limits and performance budgets? | Agree after fixture benchmarks. |
| OD-13 | Whether person metadata beyond name/avatar (details card, tags, etc.) belongs in genealogy? | Stable website slug and optional profile URL; defer other metadata. |
| OD-14 | URL shape and integration location: dedicated viewer, embedded profile, or both? | Dedicated query-route viewer first; shared profile embedding if wanted. Verify clean URL hosting. |
| OD-15 | Which relatives appear for a focal character? | Connected component initially; evaluate large families and generation limits. |
| OD-16 | Editor location and access? | Local maintainer editor, static export; no public write access. |
| OD-17 | Source of character metadata: existing site index or genealogy dataset? | Shared stable slug mapping; avoid duplicate profile content. |
| OD-18 | Publication workflow and image storage? | Manual validated JSON/asset upload; generated route shells only if needed. |

## 12. Definition of done

The MVP is done when confirmed P0 requirements and approved semantic decisions are implemented, all corresponding acceptance tests pass, and users can create/edit a multi-generation genealogy without invalid relationships, overlap after layout, disconnected lines during dragging, or regressions on deletion and collapse. P1 requirements complete the broader requested product scope. Do not mark a feature complete solely because a single screenshot looks correct.

Website completion additionally requires a reusable static viewer, working direct character links and refresh, a separate editor, and a verified edit/export/upload/view workflow on the target hosting environment. The current site files and Neocities routing configuration have not been inspected for this revision; proposed paths and deployment details require integration verification.
